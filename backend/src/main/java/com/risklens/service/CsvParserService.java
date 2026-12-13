package com.risklens.service;

import org.apache.commons.csv.CSVFormat;
import org.apache.commons.csv.CSVParser;
import org.apache.commons.csv.CSVRecord;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.Reader;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

@Service
public class CsvParserService {

    public static final long MAX_FILE_BYTES = 50L * 1024L * 1024L;

    public ParsedCsv parse(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new CsvValidationException("EMPTY_FILE", "Uploaded CSV file is empty.");
        }
        if (file.getSize() > MAX_FILE_BYTES) {
            throw new CsvValidationException("FILE_TOO_LARGE", "CSV file exceeds the 50 MB upload limit.");
        }

        String safeFilename = sanitizeFilename(file.getOriginalFilename());
        if (!safeFilename.toLowerCase(Locale.ROOT).endsWith(".csv")) {
            throw new CsvValidationException("UNSUPPORTED_FILE_TYPE", "Only .csv files are supported.");
        }

        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException ex) {
            throw new CsvValidationException("READ_ERROR", "Unable to read uploaded file bytes.");
        }

        if (bytes.length == 0) {
            throw new CsvValidationException("EMPTY_FILE", "Uploaded CSV file contains 0 bytes.");
        }

        // Strip UTF-8 BOM if present
        int offset = 0;
        if (bytes.length >= 3 && (bytes[0] & 0xFF) == 0xEF && (bytes[1] & 0xFF) == 0xBB && (bytes[2] & 0xFF) == 0xBF) {
            offset = 3;
        }
        if (bytes.length - offset == 0) {
            throw new CsvValidationException("EMPTY_FILE", "Uploaded CSV file contains no content.");
        }

        CSVFormat format = CSVFormat.DEFAULT.builder()
                .setHeader()
                .setSkipHeaderRecord(true)
                .setTrim(true)
                .setIgnoreEmptyLines(true)
                .setIgnoreSurroundingSpaces(true)
                .build();

        try (Reader reader = new InputStreamReader(
                new ByteArrayInputStream(bytes, offset, bytes.length - offset),
                StandardCharsets.UTF_8
        );
             CSVParser parser = format.parse(reader)) {

            List<String> rawHeaders = parser.getHeaderNames();
            if (rawHeaders == null || rawHeaders.isEmpty()) {
                throw new CsvValidationException("MISSING_HEADERS", "CSV file does not contain a valid header row.");
            }

            List<String> headers = new ArrayList<>(rawHeaders.size());
            Set<String> seen = new LinkedHashSet<>();
            for (String h : rawHeaders) {
                String trimmed = h == null ? "" : h.trim();
                if (trimmed.isEmpty()) {
                    throw new CsvValidationException("BLANK_HEADER", "CSV contains an empty column header.");
                }
                if (!seen.add(trimmed.toLowerCase(Locale.ROOT))) {
                    throw new CsvValidationException("DUPLICATE_HEADERS", "Duplicate CSV column header detected: '" + trimmed + "'.");
                }
                headers.add(trimmed);
            }

            List<Map<String, String>> rows = new ArrayList<>();
            for (CSVRecord record : parser) {
                if (record.size() != headers.size()) {
                    throw new CsvValidationException(
                            "MALFORMED_CSV",
                            "Malformed CSV at row " + record.getRecordNumber() + ": expected " + headers.size()
                                    + " column(s) but found " + record.size() + "."
                    );
                }
                Map<String, String> rowMap = new LinkedHashMap<>();
                for (int i = 0; i < headers.size(); i++) {
                    String val = record.get(i);
                    rowMap.put(headers.get(i), val == null ? "" : val.trim());
                }
                rows.add(rowMap);
            }

            if (rows.isEmpty()) {
                throw new CsvValidationException("EMPTY_ROWS", "CSV contains headers but 0 data rows.");
            }

            int sizeKb = Math.max(1, (int) Math.round(bytes.length / 1024.0));
            return new ParsedCsv(safeFilename, sizeKb, headers, rows);
        } catch (CsvValidationException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new CsvValidationException("MALFORMED_CSV", "Malformed CSV content: " + ex.getMessage());
        }
    }

    public static String sanitizeFilename(String original) {
        String name = (original == null || original.isBlank()) ? "upload.csv" : original.trim();
        int slash = Math.max(name.lastIndexOf('/'), name.lastIndexOf('\\'));
        if (slash >= 0) {
            name = name.substring(slash + 1);
        }
        String sanitized = name.replaceAll("[^A-Za-z0-9._-]", "_");
        if (sanitized.isBlank() || sanitized.startsWith(".")) {
            sanitized = "dataset_" + sanitized;
        }
        if (sanitized.length() > 180) {
            sanitized = sanitized.substring(sanitized.length() - 180);
        }
        return sanitized;
    }

    public record ParsedCsv(
            String safeFilename,
            int sizeKb,
            List<String> headers,
            List<Map<String, String>> rows
    ) {
    }

    public static class CsvValidationException extends RuntimeException {
        private final String code;

        public CsvValidationException(String code, String message) {
            super(message);
            this.code = code;
        }

        public String getCode() {
            return code;
        }
    }
}
