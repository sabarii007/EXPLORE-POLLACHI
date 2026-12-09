# Pollachi API (Spring Boot + MySQL)

## Run locally
1. Install Java 17 + Maven + MySQL.
2. `export DB_PASS=yourpassword ADMIN_PASSWORD=somethingStrong`
3. `mvn spring-boot:run`
4. Open http://localhost:8080/api/places  -> `[]`

The `places` table is created automatically.

## Environment variables (production)
| Name | Meaning |
|------|---------|
| DB_URL | jdbc:mysql://HOST:3306/DBNAME |
| DB_USER / DB_PASS | MySQL login |
| ADMIN_PASSWORD | password sent in X-Admin-Password header |
| ALLOWED_ORIGIN | https://sabarii007.github.io |

## Endpoints
- GET    /api/places           (public)
- POST   /api/places           (admin header)  body: { key, page, data }
- DELETE /api/places/{key}     (admin header)
