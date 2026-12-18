package com.pollachi.api;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;


@Service
public class EmailOtpService {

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

    private final ObjectProvider<JavaMailSender> mailSender;
    private final String from;

    public EmailOtpService(ObjectProvider<JavaMailSender> mailSender,
                           @Value("${spring.mail.username:}") String from) {
        this.mailSender = mailSender;
        this.from = from == null ? "" : from.trim();
    }

    public void send(String email) {
        JavaMailSender sender = mailSender.getIfAvailable();
        if (sender == null || from.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Email service innum set aagala");
        }
        long now = System.currentTimeMillis();
        Deque<Long> q = sends.computeIfAbsent(email, k -> new ArrayDeque<>());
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
        SimpleMailMessage m = new SimpleMailMessage();
        m.setFrom(from);
        m.setTo(email);
        m.setSubject("Explore Pollachi - verification code");
        m.setText("Your Explore Pollachi verification code is " + code
                + "\n\nIt is valid for 10 minutes. If you did not request this, ignore this email.");
        try {
            sender.send(m);
        } catch (Exception ex) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Email anuppa mudiyala. Konjam neram kazhichu try pannunga");
        }
        codes.put(email, new Entry(code, now + VALID_MS, 0));
    }

    public void verifyAndConsume(String email, String given) {
        String g = given == null ? "" : given.trim();
        Entry e = codes.get(email);
        if (e == null || System.currentTimeMillis() > e.expires()) {
            codes.remove(email);
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "OTP illa illa expire aagiduchu. Pudhu OTP kelunga");
        }
        boolean ok = MessageDigest.isEqual(e.code().getBytes(StandardCharsets.UTF_8), g.getBytes(StandardCharsets.UTF_8));
        if (!ok) {
            int wrong = e.wrong() + 1;
            if (wrong >= MAX_WRONG) {
                codes.remove(email);
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Romba thappu OTP. Pudhu OTP kelunga");
            }
            codes.put(email, new Entry(e.code(), e.expires(), wrong));
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "OTP thappu");
        }
        codes.remove(email);
    }
}