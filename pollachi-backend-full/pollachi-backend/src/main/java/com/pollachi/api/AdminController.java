package com.pollachi.api;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayDeque;
import java.util.Deque;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Pattern;

@RestController
@RequestMapping("/api/admins")
public class AdminController {

    public record RegisterRequest(String name, String phone, String email, String password,
                                  String location, Double latitude, Double longitude, String otp) {}

    public record OtpRequest(String email) {}

    public record ResetRequest(String phone, String email, String newPassword, String otp) {}

    public record ResetOtpRequest(String phone, String email) {}

    public record AdminDto(String username, String status, String name, String email, String location) {}

    private static final Pattern PHONE = Pattern.compile("[6-9][0-9]{9}");
    private static final Pattern EMAIL = Pattern.compile("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$");
    private static final int RESET_MAX_TRIES = 5;
    private static final long RESET_WINDOW_MS = 15 * 60 * 1000L;

    private final Map<String, Deque<Long>> resetTries = new ConcurrentHashMap<>();

    private final AdminUserRepository users;
    private final AuthService auth;
    private final EmailOtpService otp;

    public AdminController(AdminUserRepository users, AuthService auth, EmailOtpService otp) {
        this.users = users;
        this.auth = auth;
        this.otp = otp;
    }

    private static String clean(String s) {
        return s == null ? "" : s.trim();
    }

    private static AdminDto toDto(AdminUser u) {
        return new AdminDto(u.getUsername(), u.getStatus(), u.getFullName(), u.getEmail(), u.getLocation());
    }

    private void checkPassword(String pw) {
        if (pw.length() < 6 || pw.length() > 72) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Password 6 to 72 characters irukkanum");
        }
    }

    @PostMapping("/send-otp")
    public Map<String, String> sendOtp(@RequestBody OtpRequest body) {
        String email = clean(body.email()).toLowerCase();
        if (!EMAIL.matcher(email).matches() || email.length() > 120) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Sariyaana email kudunga");
        }
        if (users.findByEmailIgnoreCase(email).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Intha email already use aagirukku");
        }
        otp.send("register", email);
        return Map.of("message", "OTP anuppiyachu");
    }

    @PostMapping("/register")
    public AdminDto register(@RequestBody RegisterRequest body) {
        String name = clean(body.name());
        String phone = clean(body.phone());
        String email = clean(body.email()).toLowerCase();
        String pw = body.password() == null ? "" : body.password();
        String location = clean(body.location());
        if (name.length() < 2 || name.length() > 80) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Name 2 to 80 characters irukkanum");
        }
        if (!PHONE.matcher(phone).matches()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Sariyaana 10 digit phone number kudunga");
        }
        if (!EMAIL.matcher(email).matches() || email.length() > 120) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Sariyaana email kudunga");
        }
        if (location.isEmpty() || location.length() > 255) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Location kudunga");
        }
        checkPassword(pw);
        if (auth.isMainUsername(phone) || users.findByUsername(phone).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Intha phone number already register aagirukku");
        }
        if (users.findByEmailIgnoreCase(email).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Intha email already use aagirukku");
        }
        otp.verifyAndConsume("register", email, body.otp());
        AdminUser u = new AdminUser();
        u.setUsername(phone);
        u.setPasswordHash(auth.hash(pw));
        u.setStatus("PENDING");
        u.setFullName(name);
        u.setEmail(email);
        u.setLocation(location);
        u.setLatitude(body.latitude());
        u.setLongitude(body.longitude());
        users.save(u);
        return toDto(u);
    }

    @PostMapping("/send-reset-otp")
    public Map<String, String> sendResetOtp(@RequestBody ResetOtpRequest body) {
        String phone = clean(body.phone());
        String email = clean(body.email()).toLowerCase();
        if (!PHONE.matcher(phone).matches() || !EMAIL.matcher(email).matches()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Sariyaana phone number matrum email kudunga");
        }
        throttleReset("otp:" + phone);
        AdminUser u = users.findByUsername(phone).orElse(null);
        // Details match aanaa mattum mail anuppum. Response rendu case-layum same (yaarum account irukka nu kandupidikka mudiyaadhu)
        if (u != null && u.getEmail() != null && u.getEmail().equalsIgnoreCase(email)) {
            otp.send("reset", email);
        }
        return Map.of("message", "Details sariyaa irundha OTP anuppiyirukkom");
    }

    @PostMapping("/reset-password")
    public Map<String, String> resetPassword(@RequestBody ResetRequest body) {
        String phone = clean(body.phone());
        String email = clean(body.email()).toLowerCase();
        String pw = body.newPassword() == null ? "" : body.newPassword();
        throttleReset(phone);
        checkPassword(pw);
        AdminUser u = users.findByUsername(phone).orElse(null);
        if (u == null || u.getEmail() == null || !u.getEmail().equalsIgnoreCase(email)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Phone number illa email match aagala");
        }
        otp.verifyAndConsume("reset", email, body.otp());
        u.setPasswordHash(auth.hash(pw));
        users.save(u);
        resetTries.remove(phone);
        return Map.of("message", "Password maathiyaachu");
    }

    private void throttleReset(String key) {
        long now = System.currentTimeMillis();
        Deque<Long> q = resetTries.computeIfAbsent(key, k -> new ArrayDeque<>());
        synchronized (q) {
            while (!q.isEmpty() && now - q.peekFirst() > RESET_WINDOW_MS) q.pollFirst();
            if (q.size() >= RESET_MAX_TRIES) {
                throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Romba attempts. 15 nimisham kazhichu try pannunga");
            }
            q.addLast(now);
        }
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
        return users.findAll().stream().map(AdminController::toDto).toList();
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
        return toDto(u);
    }

    @DeleteMapping("/{username}")
    public void remove(@RequestHeader(value = "X-Admin-User", required = false) String user,
                       @RequestHeader(value = "X-Admin-Password", required = false) String pw,
                       @PathVariable String username) {
        auth.requireMain(user, pw);
        users.findByUsername(username.toLowerCase()).ifPresent(users::delete);
    }
}