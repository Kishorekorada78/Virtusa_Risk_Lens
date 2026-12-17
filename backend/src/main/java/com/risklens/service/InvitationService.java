package com.risklens.service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class InvitationService {
    private final JdbcTemplate jdbc;

    public InvitationService(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    /** Called inside the registration transaction so a failed registration rolls back consumption. */
    public UUID redeem(String token, String email, String role) {
        if (token == null || !token.matches("[a-f0-9]{64}")) throw invalid();
        String hash;
        try {
            hash = HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                    .digest(token.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException(ex);
        }
        List<UUID> organizations = jdbc.query("""
                UPDATE registration_invitations SET consumed_at = NOW()
                WHERE token_hash = ? AND lower(email) = ? AND role = ?
                  AND consumed_at IS NULL AND expires_at > NOW()
                RETURNING organization_id
                """, (rs, row) -> rs.getObject("organization_id", UUID.class), hash, email, role);
        if (organizations.size() != 1) throw invalid();
        return organizations.getFirst();
    }

    private static ResponseStatusException invalid() {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invitation is invalid, expired, or already used.");
    }
}
