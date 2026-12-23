package com.risklens.service;

import java.util.regex.Pattern;

public final class EngineerEmail {
    private EngineerEmail() {}

    private static final Pattern ADDRESS = Pattern.compile(
            "[a-z0-9]+(?:[._-][a-z0-9]+)*@dataengineer\\.com", Pattern.CASE_INSENSITIVE);

    public static boolean valid(String email) {
        return email != null && email.indexOf('@') <= 64 && ADDRESS.matcher(email).matches();
    }
}
