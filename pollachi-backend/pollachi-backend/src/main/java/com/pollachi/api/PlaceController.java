package com.pollachi.api;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.List;

@RestController
@RequestMapping("/api/places")
public class PlaceController {

    private final PlaceRepository repo;
    private final ObjectMapper mapper;
    private final String adminPassword;

    public PlaceController(PlaceRepository repo, ObjectMapper mapper,
                           @Value("${admin.password}") String adminPassword) {
        this.repo = repo;
        this.mapper = mapper;
        this.adminPassword = adminPassword;
    }

    /** Public - everyone can read. */
    @GetMapping
    public List<PlaceDto> list() {
        return repo.findAll().stream().map(this::toDto).toList();
    }

    /** Admin only - add a new place or update an existing one (same key). */
    @PostMapping
    public PlaceDto save(@RequestHeader(value = "X-Admin-Password", required = false) String pw,
                         @RequestBody PlaceDto body) {
        requireAdmin(pw);
        if (body.key() == null || !body.key().matches("[A-Za-z0-9_]+")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid key");
        }
        Place p = repo.findByKey(body.key()).orElseGet(Place::new);
        p.setKey(body.key());
        p.setPage(body.page());
        p.setData(body.data() == null ? "{}" : body.data().toString());
        return toDto(repo.save(p));
    }

    /** Admin only. */
    @DeleteMapping("/{key}")
    public void delete(@RequestHeader(value = "X-Admin-Password", required = false) String pw,
                       @PathVariable String key) {
        requireAdmin(pw);
        repo.findByKey(key).ifPresent(repo::delete);
    }

    private void requireAdmin(String pw) {
        boolean ok = pw != null && MessageDigest.isEqual(
                pw.getBytes(StandardCharsets.UTF_8),
                adminPassword.getBytes(StandardCharsets.UTF_8));
        if (!ok) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Wrong admin password");
    }

    private PlaceDto toDto(Place p) {
        try {
            return new PlaceDto(p.getKey(), p.getPage(), mapper.readTree(p.getData()));
        } catch (JsonProcessingException e) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Bad JSON in DB for " + p.getKey());
        }
    }
}
