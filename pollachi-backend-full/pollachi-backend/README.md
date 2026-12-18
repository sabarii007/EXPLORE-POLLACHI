# Pollachi API (Spring Boot + MySQL)

## Run locally
1. Install Java 17 + Maven + MySQL.
2. `export DB_PASS=yourpassword ADMIN_USERNAME=9876543210 ADMIN_PASSWORD=somethingStrong`
3. `mvn spring-boot:run`
4. Open http://localhost:8080/api/places  -> `[]`

The `places` and `admin_users` tables are created automatically.
The app will NOT start unless ADMIN_USERNAME (10 digit phone) and ADMIN_PASSWORD (8+ chars) are set.

## Environment variables (production)
| Name | Meaning |
|------|---------|
| DB_URL | jdbc:mysql://HOST:3306/DBNAME |
| DB_USER / DB_PASS | MySQL login |
| ADMIN_USERNAME | main admin login, 10 digit phone number |
| ADMIN_PASSWORD | main admin password (min 8 characters) |
| ALLOWED_ORIGIN | https://sabarii007.github.io |
| BREVO_API_KEY / MAIL_FROM | email OTP (Brevo) |

## Auth
Send `X-Admin-User` and `X-Admin-Password` headers on protected calls.

## Endpoints
- GET    /api/places                 (public; admins also see their pending places)
- POST   /api/places                 (admin)       body: { key, page, data }
- POST   /api/places/{key}/publish   (main admin)
- DELETE /api/places/{key}           (main admin)
- POST   /api/admins/login | register | send-otp | send-reset-otp | reset-password
- GET    /api/admins                 (main admin)
- POST   /api/admins/{username}/approve, DELETE /api/admins/{username}  (main admin)