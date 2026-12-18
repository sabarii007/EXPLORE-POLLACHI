package com.pollachi.api;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.util.Base64;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@RestController
@RequestMapping("/api/places")
public class PlaceController {

    private static final Pattern IMG_URL = Pattern.compile("/api/places/([A-Za-z0-9_]+)/img/(main|[0-9]{1,2})");

    private final PlaceRepository repo;
    private final ObjectMapper mapper;
    private final AuthService auth;

    // Image URL-oda munnadi varum backend address (https://...onrender.com). Idhunaala pazhaya frontend-um image-a kaattum.
    private final String publicUrl;

    public PlaceController(PlaceRepository repo, ObjectMapper mapper, AuthService auth,
                           @Value("${app.public-url:}") String publicUrl) {
        this.repo = repo;
        this.mapper = mapper;
        this.auth = auth;
        this.publicUrl = publicUrl == null ? "" : publicUrl.trim().replaceAll("/+$", "");
    }

    @GetMapping
    public List<PlaceDto> list(@RequestHeader(value = "X-Admin-User", required = false) String user,
                               @RequestHeader(value = "X-Admin-Password", required = false) String pw) {
        AuthService.Caller c = auth.tryAuth(user, pw);
        return repo.findAll().stream().filter(p -> visible(p, c)).map(this::toListDto).toList();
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
        p.setData(body.data() == null ? "{}" : restoreImages(body.data(), existing).toString());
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

    /** Image-a thaniya (cache aagura) URL-aa anuppum, so list JSON chinnadhaa irukkum, browser image-a cache pannikkum. */
    @GetMapping("/{key}/img/{slot}")
    public ResponseEntity<byte[]> image(@PathVariable String key, @PathVariable String slot) {
        if (!slot.matches("main|[0-9]{1,2}")) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
        Place p = repo.findByKey(key).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        if (!isPublished(p)) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        String src;
        try {
            JsonNode d = mapper.readTree(p.getData());
            src = "main".equals(slot)
                    ? d.path("image").asText("")
                    : d.path("subImages").path(Integer.parseInt(slot)).asText("");
        } catch (JsonProcessingException e) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
        int comma = src.indexOf(',');
        if (!src.startsWith("data:image/") || comma < 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        String mime = src.substring(5, comma).split(";")[0];
        if (!mime.matches("image/(jpeg|png|webp|gif)")) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        byte[] bytes;
        try {
            bytes = Base64.getDecoder().decode(src.substring(comma + 1));
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(mime))
                .cacheControl(CacheControl.maxAge(Duration.ofDays(365)).cachePublic().immutable())
                .body(bytes);
    }

    private String imgUrl(String key, String slot, String src) {
        return publicUrl + "/api/places/" + key + "/img/" + slot + "?v=" + Integer.toHexString(src.hashCode());
    }

    /** List-ku: published places-oda base64 images-a URL-aa maathum. Pending places (admin mattum) munnadi maadhiriye. */
    private PlaceDto toListDto(Place p) {
        PlaceDto dto = toDto(p);
        if (!isPublished(p) || dto.data() == null || !dto.data().isObject()) return dto;
        ObjectNode d = dto.data().deepCopy();
        String img = d.path("image").asText("");
        if (img.startsWith("data:")) d.put("image", imgUrl(p.getKey(), "main", img));
        JsonNode subs = d.path("subImages");
        if (subs.isArray()) {
            ArrayNode out = mapper.createArrayNode();
            for (int i = 0; i < subs.size(); i++) {
                String s = subs.get(i).asText("");
                out.add(s.startsWith("data:") ? imgUrl(p.getKey(), String.valueOf(i), s) : s);
            }
            d.set("subImages", out);
        }
        return new PlaceDto(dto.key(), dto.page(), d, dto.status(), dto.owner());
    }

    /** Edit pannumbodhu frontend image URL-a thirumba anuppum. Adhai DB-la irukkura original image-aa maathidum. */
    private JsonNode restoreImages(JsonNode incoming, Place existing) {
        if (existing == null || incoming == null || !incoming.isObject()) return incoming;
        JsonNode old;
        try {
            old = mapper.readTree(existing.getData());
        } catch (JsonProcessingException e) {
            return incoming;
        }
        String key = existing.getKey();
        ObjectNode in = incoming.deepCopy();
        Matcher m = IMG_URL.matcher(in.path("image").asText(""));
        if (m.find() && m.group(1).equals(key) && "main".equals(m.group(2))) {
            in.put("image", old.path("image").asText(""));
        }
        JsonNode subs = in.path("subImages");
        if (subs.isArray()) {
            ArrayNode out = mapper.createArrayNode();
            for (JsonNode n : subs) {
                String s = n.asText("");
                Matcher sm = IMG_URL.matcher(s);
                if (sm.find() && sm.group(1).equals(key) && !"main".equals(sm.group(2))) {
                    String orig = old.path("subImages").path(Integer.parseInt(sm.group(2))).asText("");
                    if (!orig.isEmpty()) out.add(orig);
                } else {
                    out.add(s);
                }
            }
            in.set("subImages", out);
        }
        return in;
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