package com.pollachi.api;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api/places")
public class PlaceController {

    private final PlaceRepository repo;
    private final ObjectMapper mapper;
    private final AuthService auth;

    public PlaceController(PlaceRepository repo, ObjectMapper mapper, AuthService auth) {
        this.repo = repo;
        this.mapper = mapper;
        this.auth = auth;
    }

    @GetMapping
    public List<PlaceDto> list(@RequestHeader(value = "X-Admin-User", required = false) String user,
                               @RequestHeader(value = "X-Admin-Password", required = false) String pw) {
        AuthService.Caller c = auth.tryAuth(user, pw);
        return repo.findAll().stream().filter(p -> visible(p, c)).map(this::toDto).toList();
    }

    @PostMapping
    public PlaceDto save(@RequestHeader(value = "X-Admin-User", required = false) String user,
                         @RequestHeader(value = "X-Admin-Password", required = false) String pw,
                         @RequestBody PlaceDto body) {
        AuthService.Caller c = auth.require(user, pw);
        if (body.key() == null || !body.key().matches("[A-Za-z0-9_]+")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid key");
        }
        Place existing = repo.findByKey(body.key()).orElse(null);
        Place p;
        if (existing == null) {
            p = new Place();
            p.setKey(body.key());
            p.setOwner(c.username());
            p.setStatus(c.main() ? "PUBLISHED" : "PENDING");
        } else {
            boolean own = c.username().equals(existing.getOwner()) && !isPublished(existing);
            if (!c.main() && !own) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Intha place-a neenga edit panna mudiyaadhu");
            }
            p = existing;
        }
        p.setPage(body.page());
        p.setData(body.data() == null ? "{}" : body.data().toString());
        return toDto(repo.save(p));
    }

    @PostMapping("/{key}/publish")
    public PlaceDto publish(@RequestHeader(value = "X-Admin-User", required = false) String user,
                            @RequestHeader(value = "X-Admin-Password", required = false) String pw,
                            @PathVariable String key) {
        auth.requireMain(user, pw);
        Place p = repo.findByKey(key)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Intha place illa"));
        p.setStatus("PUBLISHED");
        return toDto(repo.save(p));
    }

    @DeleteMapping("/{key}")
    public void delete(@RequestHeader(value = "X-Admin-User", required = false) String user,
                       @RequestHeader(value = "X-Admin-Password", required = false) String pw,
                       @PathVariable String key) {
        auth.requireMain(user, pw);
        repo.findByKey(key).ifPresent(repo::delete);
    }

    private boolean isPublished(Place p) {
        return p.getStatus() == null || "PUBLISHED".equals(p.getStatus());
    }

    private boolean visible(Place p, AuthService.Caller c) {
        if (isPublished(p)) return true;
        if (c == null) return false;
        return c.main() || c.username().equals(p.getOwner());
    }

    private PlaceDto toDto(Place p) {
        try {
            return new PlaceDto(p.getKey(), p.getPage(), mapper.readTree(p.getData()),
                    isPublished(p) ? "PUBLISHED" : p.getStatus(), p.getOwner());
        } catch (JsonProcessingException e) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Bad JSON in DB for " + p.getKey());
        }
    }
}
