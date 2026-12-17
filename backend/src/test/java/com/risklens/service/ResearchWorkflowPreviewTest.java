package com.risklens.service;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.server.ResponseStatusException;

import static org.junit.jupiter.api.Assertions.*;

class ResearchWorkflowPreviewTest {
    private final ResearchWorkflowService service =
            new ResearchWorkflowService(new CsvParserService(), null, null, null, null, null);

    private MockMultipartFile csv(String headers, String values) {
        return new MockMultipartFile("file", "sample.csv", "text/csv", (headers + "\n" + values + "\n").getBytes(java.nio.charset.StandardCharsets.UTF_8));
    }

    @Test
    void acceptsResearchInput() {
        var preview = service.preview(csv(String.join(",", ResearchWorkflowService.FIELDS),
                "SYN-001,[60-70),1,0,2,4,30,12,7,not_recorded"));
        assertEquals(10, preview.headers().size());
        assertEquals(1, preview.rowCount());
    }

    @Test
    void explainsClinicalOnlyFile() {
        var ex = assertThrows(ResponseStatusException.class, () -> service.preview(csv(
                String.join(",", ResearchWorkflowService.FIELDS.subList(1, 10)),
                "[60-70),1,0,2,4,30,12,7,not_recorded")));
        assertTrue(ex.getReason().contains("member_id"));
        assertTrue(ex.getReason().contains("RiskLens CSV"));
    }
}
