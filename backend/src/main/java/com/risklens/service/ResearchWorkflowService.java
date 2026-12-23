package com.risklens.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.risklens.domain.UserEntity;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.*;

/** Research-only readmission estimates. Clinical input rows are never persisted or sent with identifiers to ML. */
@Service
public class ResearchWorkflowService {
    public static final List<String> FIELDS = List.of("member_id", "age", "number_inpatient", "number_emergency",
            "number_outpatient", "time_in_hospital", "num_lab_procedures", "num_medications", "number_diagnoses", "A1Cresult");
    private static final Set<String> MODELS = Set.of("type1_diabetes", "type2_diabetes", "hypertension");
    private static final Map<String, Integer> MAX = Map.of("number_inpatient", 100, "number_emergency", 100,
            "number_outpatient", 200, "time_in_hospital", 14, "num_lab_procedures", 200,
            "num_medications", 100, "number_diagnoses", 30);
    private final CsvParserService csv;
    private final RestClient ml;
    private final JdbcTemplate db;
    private final ObjectMapper json;
    private final CurrentUserService current;
    private final AuditService audit;

    public ResearchWorkflowService(CsvParserService csv, RestClient ml, JdbcTemplate db, ObjectMapper json,
                                   CurrentUserService current, AuditService audit) {
        this.csv = csv; this.ml = ml; this.db = db; this.json = json; this.current = current; this.audit = audit;
    }

    public record Preview(List<String> headers, List<String> requiredFields, int rowCount) {}
    public record Factor(String label, String direction) {}
    public record Run(UUID id, String modelId, String modelVersion, int rowCount, Instant createdAt) {}
    public record Estimate(UUID id, String memberRef, int score, double probability, List<Factor> factors,
                           Instant reviewedAt) {}
    public record RunDetail(Run run, List<Estimate> estimates) {}

    private CsvParserService.ParsedCsv parse(MultipartFile file) {
        if (file == null || file.getSize() > 1024 * 1024) throw bad("Choose a CSV of at most 1 MB.");
        var parsed = csv.parse(file);
        if (parsed.rows().size() > 250) throw bad("Provide 1–250 encounter rows.");
        if (parsed.headers().size() != FIELDS.size()) {
            boolean clinicalOnly = parsed.headers().size() == FIELDS.size() - 1
                    && new HashSet<>(parsed.headers()).equals(new HashSet<>(FIELDS.subList(1, FIELDS.size())));
            if (clinicalOnly) throw bad("This is a Disease risk analysis CSV. For Research worklist, select the original CSV with the member_id column from the RiskLens CSV folder.");
            throw bad("Research worklist requires ten columns, including a pseudonymous member_id. Use the research CSV template and remove names and other identifiers.");
        }
        return parsed;
    }

    public Preview preview(MultipartFile file) {
        var parsed = parse(file);
        return new Preview(parsed.headers(), FIELDS, parsed.rows().size());
    }

    @Transactional
    public Run score(MultipartFile file, String modelId, String mappingJson, boolean confirmed, UUID managerId) {
        current.checkManager(managerId);
        if (!MODELS.contains(modelId == null ? "" : modelId)) throw bad("Choose a supported disease cohort.");
        if (!confirmed) throw bad("Confirm that all encounters meet the selected cohort and discharge criteria.");
        var parsed = parse(file);
        Map<String, String> mapping;
        try { mapping = json.readValue(mappingJson, new TypeReference<>() {}); }
        catch (Exception ex) { throw bad("Provide a valid column mapping."); }
        if (mapping == null || !mapping.keySet().equals(new HashSet<>(FIELDS))
                || !new HashSet<>(mapping.values()).equals(new HashSet<>(parsed.headers()))) {
            throw bad("Map each required field to one distinct CSV column.");
        }
        List<String> refs = new ArrayList<>();
        List<Map<String, Object>> features = new ArrayList<>();
        Set<String> seen = new HashSet<>();
        for (var row : parsed.rows()) {
            int rowNumber = features.size() + 1;
            String ref = row.get(mapping.get("member_id"));
            if (ref == null || !ref.matches("[A-Za-z0-9_.-]{1,64}") || !seen.add(ref))
                throw bad("Use a unique pseudonymous member ID at row " + rowNumber + ".");
            refs.add(ref);
            Map<String, Object> values = new LinkedHashMap<>();
            for (String field : FIELDS.subList(1, FIELDS.size())) {
                String value = row.get(mapping.get(field));
                if (field.equals("age")) {
                    if (value == null || !value.matches("\\[(0|10|20|30|40|50|60|70|80|90)-(10|20|30|40|50|60|70|80|90|100)\\)"))
                        throw bad("Invalid age band at row " + rowNumber + ".");
                    int lower = Integer.parseInt(value.substring(1, value.indexOf('-')));
                    if (!value.equals("[" + lower + "-" + (lower + 10) + ")")) throw bad("Invalid age band at row " + rowNumber + ".");
                    values.put(field, value);
                } else if (field.equals("A1Cresult")) {
                    if (!Set.of("not_recorded", "Norm", ">7", ">8").contains(value == null ? "" : value))
                        throw bad("Invalid HbA1c category at row " + rowNumber + ".");
                    values.put(field, value);
                } else {
                    int number;
                    try { number = Integer.parseInt(value); }
                    catch (Exception ex) { throw bad("Invalid " + field + " at row " + rowNumber + "."); }
                    int min = field.equals("time_in_hospital") ? 1 : 0;
                    if (number < min || number > MAX.get(field)) throw bad("Out-of-range " + field + " at row " + rowNumber + ".");
                    values.put(field, number);
                }
            }
            features.add(values);
        }
        Map<String, Object> response;
        try {
            response = ml.post().uri("/ml/disease-risk/score-batch")
                    .body(Map.of("modelId", modelId, "rows", features, "cohortConfirmed", true))
                    .retrieve().body(new ParameterizedTypeReference<>() {});
        } catch (RestClientResponseException ex) {
            if (ex.getStatusCode().value() == 422 || ex.getStatusCode().value() == 400) throw bad("The model rejected the clinical fields.");
            throw unavailable();
        } catch (RestClientException ex) { throw unavailable(); }
        if (response == null || !(response.get("results") instanceof List<?> results) || results.size() != refs.size()) throw unavailable();
        record Scored(String ref, int score, double probability, String factors) {}
        List<Scored> scored = new ArrayList<>();
        String version = null;
        try {
            for (int i = 0; i < results.size(); i++) {
                Map<?, ?> result = (Map<?, ?>) results.get(i);
                if (!modelId.equals(result.get("modelId")) || ((Number) result.get("rowNumber")).intValue() != i + 1) throw unavailable();
                String nextVersion = (String) result.get("version");
                if (nextVersion == null || nextVersion.isBlank() || nextVersion.length() > 120 || (version != null && !version.equals(nextVersion))) throw unavailable();
                version = nextVersion;
                int score = ((Number) result.get("score")).intValue();
                double probability = ((Number) result.get("probability")).doubleValue();
                if (score < 0 || score > 100 || !Double.isFinite(probability) || probability < 0 || probability > 1) throw unavailable();
                List<Factor> factors = json.convertValue(result.get("factors"), new TypeReference<>() {});
                if (factors == null || factors.size() > 4 || factors.stream().anyMatch(f -> f == null || f.label() == null || !Set.of("raises", "lowers").contains(f.direction() == null ? "" : f.direction()))) throw unavailable();
                scored.add(new Scored(refs.get(i), score, probability, json.writeValueAsString(factors)));
            }
        } catch (ResponseStatusException ex) { throw ex; }
        catch (Exception ex) { throw unavailable(); }
        UserEntity user = current.requireCurrentUser();
        UUID id = UUID.randomUUID();
        Instant now = Instant.now();
        db.update("INSERT INTO research_runs(id, organization_id, created_by, model_id, model_version, row_count, created_at, manager_id) VALUES (?,?,?,?,?,?,?,?)",
                id, user.getOrganization().getId(), user.getId(), modelId, version, scored.size(), java.sql.Timestamp.from(now), managerId);
        db.batchUpdate("INSERT INTO research_estimates(id, run_id, member_ref, score, probability, factors_json) VALUES (?,?,?,?,?,?)",
                scored, 250, (statement, row) -> {
                    statement.setObject(1, UUID.randomUUID());
                    statement.setObject(2, id);
                    statement.setString(3, row.ref());
                    statement.setInt(4, row.score());
                    statement.setDouble(5, row.probability());
                    statement.setString(6, row.factors());
                });
        audit.record(user.getOrganization(), user, "model", "Research cohort scored", "Model " + modelId + ", encounters " + scored.size() + ".");
        return new Run(id, modelId, version, scored.size(), now);
    }

    @Transactional(readOnly = true)
    public List<Run> runs() {
        UserEntity viewer = current.requireCurrentUser();
        UUID org = viewer.getOrganization().getId();
        return db.query("SELECT * FROM research_runs WHERE organization_id=? AND (? OR manager_id=?) ORDER BY created_at DESC LIMIT 50", (rs, n) ->
                new Run(rs.getObject("id", UUID.class), rs.getString("model_id"), rs.getString("model_version"),
                        rs.getInt("row_count"), rs.getTimestamp("created_at").toInstant()), org, "data_engineer".equals(viewer.getRole()), viewer.getId());
    }

    @Transactional(readOnly = true)
    public RunDetail detail(UUID id) {
        UserEntity viewer = current.requireCurrentUser();
        UUID org = viewer.getOrganization().getId();
        List<Run> runs = db.query("SELECT * FROM research_runs WHERE id=? AND organization_id=? AND (? OR manager_id=?)", (rs, n) ->
                new Run(rs.getObject("id", UUID.class), rs.getString("model_id"), rs.getString("model_version"),
                        rs.getInt("row_count"), rs.getTimestamp("created_at").toInstant()), id, org, "data_engineer".equals(viewer.getRole()), viewer.getId());
        if (runs.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Research run not found.");
        List<Estimate> estimates = db.query("SELECT * FROM research_estimates WHERE run_id=? ORDER BY score DESC, member_ref", (rs, n) -> {
            try {
                var reviewed = rs.getTimestamp("reviewed_at");
                return new Estimate(rs.getObject("id", UUID.class), rs.getString("member_ref"), rs.getInt("score"),
                        rs.getDouble("probability"), json.readValue(rs.getString("factors_json"), new TypeReference<List<Factor>>() {}),
                        reviewed == null ? null : reviewed.toInstant());
            } catch (Exception ex) { throw new IllegalStateException("Invalid stored research estimate.", ex); }
        }, id);
        return new RunDetail(runs.get(0), estimates);
    }

    @Transactional
    public void review(UUID id) {
        UserEntity user = current.requireCurrentUser();
        int updated = db.update("UPDATE research_estimates SET reviewed_at=?, reviewed_by=? WHERE id=? AND run_id IN (SELECT id FROM research_runs WHERE organization_id=? AND manager_id=?) AND reviewed_at IS NULL",
                java.sql.Timestamp.from(Instant.now()), user.getId(), id, user.getOrganization().getId(), user.getId());
        if (updated == 0) {
            Integer count = db.queryForObject("SELECT COUNT(*) FROM research_estimates e JOIN research_runs r ON r.id=e.run_id WHERE e.id=? AND r.organization_id=? AND r.manager_id=?", Integer.class, id, user.getOrganization().getId(), user.getId());
            if (count == null || count == 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Research estimate not found.");
            return;
        }
        audit.record(user.getOrganization(), user, "model", "Research estimate reviewed", "A research estimate was reviewed.");
    }

    @Transactional
    public int reviewAll(UUID runId) {
        UserEntity user = current.requireCurrentUser();
        UUID orgId = user.getOrganization().getId();
        Integer exists = db.queryForObject("SELECT COUNT(*) FROM research_runs WHERE id=? AND organization_id=? AND manager_id=?", Integer.class, runId, orgId, user.getId());
        if (exists == null || exists == 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Research run not found.");
        int updated = db.update("UPDATE research_estimates SET reviewed_at=?, reviewed_by=? WHERE run_id=? AND reviewed_at IS NULL",
                java.sql.Timestamp.from(Instant.now()), user.getId(), runId);
        if (updated > 0) audit.record(user.getOrganization(), user, "model", "Research estimates reviewed",
                updated + " estimates in a research run were marked reviewed.");
        return updated;
    }

    private static ResponseStatusException bad(String message) { return new ResponseStatusException(HttpStatus.BAD_REQUEST, message); }
    private static ResponseStatusException unavailable() { return new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Research model is unavailable."); }
}
