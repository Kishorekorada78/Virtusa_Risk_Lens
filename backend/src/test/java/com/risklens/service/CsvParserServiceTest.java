package com.risklens.service;

import com.risklens.service.CsvParserService.CsvValidationException;
import com.risklens.service.CsvParserService.ParsedCsv;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

import java.nio.charset.StandardCharsets;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class CsvParserServiceTest {

    private final CsvParserService parser = new CsvParserService();

    @Test
    void parsesValidCsvAndStripsUtf8BomAndPath() {
        byte[] bom = new byte[]{(byte) 0xEF, (byte) 0xBB, (byte) 0xBF};
        byte[] body = "member_id,age,diabetes\nMBR-1,64,1\nMBR-2,52,0\n".getBytes(StandardCharsets.UTF_8);
        byte[] combined = new byte[bom.length + body.length];
        System.arraycopy(bom, 0, combined, 0, bom.length);
        System.arraycopy(body, 0, combined, bom.length, body.length);

        MockMultipartFile file = new MockMultipartFile(
                "file",
                "../../evil/customer_a.csv",
                "text/csv",
                combined
        );

        ParsedCsv parsed = parser.parse(file);
        assertEquals("customer_a.csv", parsed.safeFilename());
        assertEquals(3, parsed.headers().size());
        assertEquals(2, parsed.rows().size());
        assertEquals("MBR-1", parsed.rows().get(0).get("member_id"));
        assertEquals("64", parsed.rows().get(0).get("age"));
    }

    @Test
    void rejectsNonCsvExtension() {
        MockMultipartFile file = new MockMultipartFile(
                "file",
                "cohort.xlsx",
                "application/octet-stream",
                "member_id,age\nMBR-1,60\n".getBytes(StandardCharsets.UTF_8)
        );

        CsvValidationException ex = assertThrows(CsvValidationException.class, () -> parser.parse(file));
        assertEquals("UNSUPPORTED_FILE_TYPE", ex.getCode());
    }

    @Test
    void rejectsDuplicateHeadersCaseInsensitively() {
        MockMultipartFile file = new MockMultipartFile(
                "file",
                "dup.csv",
                "text/csv",
                "member_id,Age,age\nMBR-1,60,61\n".getBytes(StandardCharsets.UTF_8)
        );

        CsvValidationException ex = assertThrows(CsvValidationException.class, () -> parser.parse(file));
        assertEquals("DUPLICATE_HEADERS", ex.getCode());
    }

    @Test
    void rejectsHeaderOnlyCsv() {
        MockMultipartFile file = new MockMultipartFile(
                "file",
                "empty_rows.csv",
                "text/csv",
                "member_id,age\n".getBytes(StandardCharsets.UTF_8)
        );

        CsvValidationException ex = assertThrows(CsvValidationException.class, () -> parser.parse(file));
        assertEquals("EMPTY_ROWS", ex.getCode());
    }

    @Test
    void rejectsMalformedRowColumnCount() {
        MockMultipartFile file = new MockMultipartFile(
                "file",
                "malformed.csv",
                "text/csv",
                "member_id,age\nMBR-1,60,extra\n".getBytes(StandardCharsets.UTF_8)
        );

        CsvValidationException ex = assertThrows(CsvValidationException.class, () -> parser.parse(file));
        assertEquals("MALFORMED_CSV", ex.getCode());
    }
}
