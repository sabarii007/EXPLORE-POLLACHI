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
    private final String adminPassword;
    private final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder();

    public AuthService(AdminUserRepository users, @Value("${admin.password}") String adminPassword) {
        this.users = users;
        this.adminPassword = adminPassword;
    }

    public String hash(String password) {
        return encoder.encode(password);
    }

    public Caller require(String user, String pw) {
        if (pw == null || pw.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Login pannunga");
        }
        String name = user == null ? "" : user.trim().toLowerCase();
        if (name.isEmpty() || name.equals("admin")) {
            if (sameText(pw, adminPassword)) return new Caller("admin", true);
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
