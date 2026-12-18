package com.pollachi.api;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Duration;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Email OTP: 6 digit code, 10 minutes valid, 5 wrong tries max, in-memory (server restart aana pazhaya code poidum).
 * Email Brevo-oda HTTPS API vazhiya anuppum (Render free plan SMTP port-a block pannum, adhaan SMTP use pannala).
 */
@Service
public class EmailOtpService {

    private static final Logger log = LoggerFactory.getLogger(EmailOtpService.class);

    private static final long VALID_MS = 10 * 60 * 1000L;
    private static final long RESEND_GAP_MS = 60 * 1000L;
    private static final long HOUR_MS = 60 * 60 * 1000L;
    private static final int MAX_PER_HOUR = 5;
    private static final int MAX_WRONG = 5;
    private static final int MAX_PER_DAY_TOTAL = 200;

    private record Entry(String code, long expires, int wrong) {}

    private final Map<String, Entry> codes = new ConcurrentHashMap<>();
    private final Map<String, Deque<Long>> sends = new ConcurrentHashMap<>();
    private final Deque<Long> daily = new ArrayDeque<>();
    private final SecureRandom random = new SecureRandom();
    private final ObjectMapper json = new ObjectMapper();
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();

    private final String apiKey;
    private final String fromEmail;
    private final String fromName;

    public EmailOtpService(@Value("${brevo.api-key:}") String apiKey,
                           @Value("${mail.from:}") String fromEmail,
                           @Value("${mail.from-name:Explore Pollachi}") String fromName) {
        this.apiKey = apiKey == null ? "" : apiKey.trim();
        this.fromEmail = fromEmail == null ? "" : fromEmail.trim();
        this.fromName = fromName;
    }

    public void send(String purpose, String email) {
        String id = purpose + ":" + email;
        if (apiKey.isEmpty() || fromEmail.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Email service innum set aagala");
        }
        long now = System.currentTimeMillis();
        Deque<Long> q = sends.computeIfAbsent(id, k -> new ArrayDeque<>());
        synchronized (q) {
            while (!q.isEmpty() && now - q.peekFirst() > HOUR_MS) q.pollFirst();
            if (!q.isEmpty() && now - q.peekLast() < RESEND_GAP_MS) {
                throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "1 nimisham kazhichu thirumba OTP kekkunga");
            }
            if (q.size() >= MAX_PER_HOUR) {
                throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Romba OTP requests. 1 maninera kazhichu try pannunga");
            }
            synchronized (daily) {
                while (!daily.isEmpty() && now - daily.peekFirst() > 24 * HOUR_MS) daily.pollFirst();
                if (daily.size() >= MAX_PER_DAY_TOTAL) {
                    throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Inniku OTP limit mudinjiduchu. Naalaikku try pannunga");
                }
                daily.addLast(now);
            }
            q.addLast(now);
        }
        String code = String.format("%06d", random.nextInt(1_000_000));
        try {
            String body = json.writeValueAsString(Map.of(
                    "sender", Map.of("name", fromName, "email", fromEmail),
                    "to", List.of(Map.of("email", email)),
                    "subject", "reset".equals(purpose) ? "Explore Pollachi - password reset code" : "Explore Pollachi - verification code",
                    "textContent", "Your Explore Pollachi verification code is " + code
                            + "\n\nIt is valid for 10 minutes. If you did not request this, ignore this email."
            ));
            HttpRequest req = HttpRequest.newBuilder(URI.create("https://api.brevo.com/v3/smtp/email"))
                    .timeout(Duration.ofSeconds(15))
                    .header("api-key", apiKey)
                    .header("accept", "application/json")
                    .header("content-type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(body, StandardCharsets.UTF_8))
                    .build();
            HttpResponse<String> res = http.send(req, HttpResponse.BodyHandlers.ofString());
            if (res.statusCode() / 100 != 2) {
                // Render logs-la reason theriyum (api key / sender verify aagala nu)
                log.error("Brevo email failed: HTTP {} {}", res.statusCode(), res.body());
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Email anuppa mudiyala. Konjam neram kazhichu try pannunga");
            }
        } catch (ResponseStatusException e) {
            throw e;
        } catch (Exception ex) {
            log.error("Brevo email error", ex);
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Email anuppa mudiyala. Konjam neram kazhichu try pannunga");
        }
        codes.put(id, new Entry(code, now + VALID_MS, 0));
    }

    /** Sariyaa irundha code-a use panni delete pannidum (oru dhadavai mattum). */
    public void verifyAndConsume(String purpose, String email, String given) {
        String id = purpose + ":" + email;
        String g = given == null ? "" : given.trim();
        Entry e = codes.get(id);
        if (e == null || System.currentTimeMillis() > e.expires()) {
            codes.remove(id);
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "OTP illa illa expire aagiduchu. Pudhu OTP kelunga");
        }
        boolean ok = MessageDigest.isEqual(e.code().getBytes(StandardCharsets.UTF_8), g.getBytes(StandardCharsets.UTF_8));
        if (!ok) {
            int wrong = e.wrong() + 1;
            if (wrong >= MAX_WRONG) {
                codes.remove(id);
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Romba thappu OTP. Pudhu OTP kelunga");
            }
            codes.put(id, new Entry(e.code(), e.expires(), wrong));
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "OTP thappu");
        }
        codes.remove(id);
    }
}