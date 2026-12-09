package com.pollachi.api;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admins")
public class AdminController {

    public record RegisterRequest(String username, String password) {}

    public record AdminDto(String username, String status) {}

    private final AdminUserRepository users;
    private final AuthService auth;

    public AdminController(AdminUserRepository users, AuthService auth) {
        this.users = users;
        this.auth = auth;
    }

    @PostMapping("/register")
    public AdminDto register(@RequestBody RegisterRequest body) {
        String name = body.username() == null ? "" : body.username().trim().toLowerCase();
        String pw = body.password() == null ? "" : body.password();
        if (!name.matches("[a-z0-9_]{3,30}") || name.equals("admin")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Username 3-30 letters, numbers, _ mattum");
        }
        if (pw.length() < 6 || pw.length() > 72) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Password 6 to 72 characters irukkanum");
        }
        if (users.findByUsername(name).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Intha username already irukku");
        }
        AdminUser u = new AdminUser();
        u.setUsername(name);
        u.setPasswordHash(auth.hash(pw));
        u.setStatus("PENDING");
        users.save(u);
        return new AdminDto(name, "PENDING");
    }

    @PostMapping("/login")
    public Map<String, String> login(@RequestHeader(value = "X-Admin-User", required = false) String user,
                                     @RequestHeader(value = "X-Admin-Password", required = false) String pw) {
        AuthService.Caller c = auth.require(user, pw);
        return Map.of("username", c.username(), "role", c.main() ? "main" : "sub");
    }

    @GetMapping
    public List<AdminDto> list(@RequestHeader(value = "X-Admin-User", required = false) String user,
                               @RequestHeader(value = "X-Admin-Password", required = false) String pw) {
        auth.requireMain(user, pw);
        return users.findAll().stream().map(u -> new AdminDto(u.getUsername(), u.getStatus())).toList();
    }

    @PostMapping("/{username}/approve")
    public AdminDto approve(@RequestHeader(value = "X-Admin-User", required = false) String user,
                            @RequestHeader(value = "X-Admin-Password", required = false) String pw,
                            @PathVariable String username) {
        auth.requireMain(user, pw);
        AdminUser u = users.findByUsername(username.toLowerCase())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Intha admin illa"));
        u.setStatus("APPROVED");
        users.save(u);
        return new AdminDto(u.getUsername(), u.getStatus());
    }

    @DeleteMapping("/{username}")
    public void remove(@RequestHeader(value = "X-Admin-User", required = false) String user,
                       @RequestHeader(value = "X-Admin-Password", required = false) String pw,
                       @PathVariable String username) {
        auth.requireMain(user, pw);
        users.findByUsername(username.toLowerCase()).ifPresent(users::delete);
    }
}
