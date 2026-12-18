package com.pollachi.api;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

@Service
public class AuthService {

    public record Caller(String username, boolean main) {}

    private final AdminUserRepository users;
    private final String adminUsername;
    private final String adminPassword;
    private final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder();

    public AuthService(AdminUserRepository users,
                       @Value("${admin.username}") String adminUsername,
                       @Value("${admin.password}") String adminPassword) {
        this.users = users;
        String u = adminUsername == null ? "" : adminUsername.trim();
        if (!u.matches("[6-9][0-9]{9}")) {
            throw new IllegalStateException("ADMIN_USERNAME must be a 10 digit phone number (example: 9876543210)");
        }
        if (adminPassword == null || adminPassword.length() < 8 || "change-me".equals(adminPassword)) {
            throw new IllegalStateException("ADMIN_PASSWORD must be set (at least 8 characters, not the default)");
        }
        this.adminUsername = u;
        this.adminPassword = adminPassword;
    }

    public boolean isMainUsername(String username) {
        return adminUsername.equals(username);
    }

    public String hash(String password) {
        return encoder.encode(password);
    }

    public Caller require(String user, String pw) {
        if (pw == null || pw.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Login pannunga");
        }
        String name = user == null ? "" : user.trim().toLowerCase();
        if (!name.matches("[6-9][0-9]{9}")) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Phone number mattum username-ah kudukkanum");
        }
        if (name.equals(adminUsername)) {
            if (sameText(pw, adminPassword)) return new Caller(adminUsername, true);
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Username illa password thappu");
        }
        AdminUser u = users.findByUsername(name).orElse(null);
        if (u == null || !encoder.matches(pw, u.getPasswordHash())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Username illa password thappu");
        }
        if (!"APPROVED".equals(u.getStatus())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Main admin innum permission kudukkala");
        }
        return new Caller(u.getUsername(), false);
    }

    public Caller requireMain(String user, String pw) {
        Caller c = require(user, pw);
        if (!c.main()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Main admin mattum idha panna mudiyum");
        }
        return c;
    }

    public Caller tryAuth(String user, String pw) {
        try {
            return require(user, pw);
        } catch (ResponseStatusException e) {
            return null;
        }
    }

    private boolean sameText(String a, String b) {
        return MessageDigest.isEqual(a.getBytes(StandardCharsets.UTF_8), b.getBytes(StandardCharsets.UTF_8));
    }
}