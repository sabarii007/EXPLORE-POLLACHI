(function () {
    var firstCard = document.querySelector(".filter-card, .item");
    var dbGrid = document.querySelector("[data-db-grid]");
    if ((!firstCard && !dbGrid) || typeof places === "undefined") return;

    var STORE_KEY = "customPlaces";
    var PROD_API = "https://explore-pollachi.onrender.com";
    var API_URL = ["localhost", "127.0.0.1"].indexOf(location.hostname) !== -1 ? "http://localhost:8080" : PROD_API;
    var PW_KEY = "apAdminPw";
    var USER_KEY = "apAdminUser";
    var ROLE_KEY = "apAdminRole";
    var page = location.pathname.split("/").pop() || "index.html";
    // Card layout: "filter-card" (card-text/card-option/card-button) illa "item" (item-text/category/buttons)
    var cardType = firstCard
        ? (firstCard.classList.contains("item") ? "item" : "filter-card")
        : (dbGrid.getAttribute("data-card-type") || "item");
    var grid = firstCard ? firstCard.parentElement : dbGrid;
    var cardClass = firstCard ? firstCard.className : cardType;
    var textEl = firstCard && firstCard.querySelector(".card-text");
    var optEl = firstCard && firstCard.querySelector(".card-option");
    var btnEl = firstCard && firstCard.querySelector(".card-button");
    var textTag = textEl ? textEl.tagName.toLowerCase() : "section";
    var optTag = optEl ? optEl.tagName.toLowerCase() : "nav";
    var btnTag = btnEl ? btnEl.tagName.toLowerCase() : "nav";
    var ADMIN_HASH = "679999edf6a43a3e476e27198a93b743e0947664402a4ec61d9389e6e1eae7c0";
    var SESSION_KEY = "apAdminUntil";
    var SESSION_MS = 8 * 60 * 60 * 1000;
    var wantsAdmin = /[?&]admin\b/.test(location.search);

    function sess(k) {
        try { return sessionStorage.getItem(k) || ""; }
        catch (e) { return ""; }
    }

    // Render free server thoongi irundha ezhuppa light ping (login-ku munnadiye)
    function wakeServer() {
        if (!API_URL) return;
        try { fetch(API_URL + "/api/health", { mode: "no-cors", cache: "no-store" }).catch(function () { }); }
        catch (e) { }
    }
    wakeServer();

    function adminActive() {
        if (API_URL) return !!(sess(ROLE_KEY) && sess(PW_KEY));
        try { return Number(localStorage.getItem(SESSION_KEY)) > Date.now(); }
        catch (e) { return false; }
    }

    var isAdmin = adminActive();
    var role = API_URL ? sess(ROLE_KEY) : (isAdmin ? "main" : "");
    var me = sess(USER_KEY);

    function authHeaders() {
        var h = {};
        if (sess(PW_KEY)) {
            h["X-Admin-User"] = sess(USER_KEY);
            h["X-Admin-Password"] = sess(PW_KEY);
        }
        return h;
    }

    function clearSession() {
        try { localStorage.removeItem(SESSION_KEY); } catch (e) { }
        try { localStorage.removeItem(STORE_KEY); } catch (e) { }
        [PW_KEY, USER_KEY, ROLE_KEY].forEach(function (k) {
            try { sessionStorage.removeItem(k); } catch (e) { }
        });
    }

    function cleanUrl() {
        var u = new URL(location.href);
        u.searchParams.delete("admin");
        return u.toString();
    }

    function sha256Hex(text) {
        if (!(window.crypto && crypto.subtle)) return Promise.reject(new Error("nosubtle"));
        return crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)).then(function (buf) {
            return Array.prototype.map.call(new Uint8Array(buf), function (b) {
                return ("0" + b.toString(16)).slice(-2);
            }).join("");
        });
    }

    function serverLogin(user, pw) {
        return fetch(API_URL + "/api/admins/login", {
            method: "POST",
            headers: { "X-Admin-User": user, "X-Admin-Password": pw }
        }).then(function (res) {
            return res.json().catch(function () { return {}; }).then(function (j) {
                if (!res.ok) throw new Error(j.message || ("HTTP " + res.status));
                try {
                    sessionStorage.setItem(USER_KEY, j.username);
                    sessionStorage.setItem(ROLE_KEY, j.role);
                    sessionStorage.setItem(PW_KEY, pw);
                } catch (e) { }
            });
        });
    }

       function readError(res) {
        return res.json().catch(function () { return {}; }).then(function (j) {
            if (!res.ok) throw new Error(j.message || ("HTTP " + res.status));
            return j;
        });
    }

    function serverRegister(data) {
        return fetch(API_URL + "/api/admins/register", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(data)
        }).then(readError);
    }

    function serverSendOtp(email) {
        return fetch(API_URL + "/api/admins/send-otp", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: email })
        }).then(readError);
    }

    function serverSendResetOtp(phone, email) {
        return fetch(API_URL + "/api/admins/send-reset-otp", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ phone: phone, email: email })
        }).then(readError);
    }

    function serverReset(phone, email, newPassword, otp) {
        return fetch(API_URL + "/api/admins/reset-password", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ phone: phone, email: email, newPassword: newPassword, otp: otp })
        }).then(readError);
    }

    function pwField(name, label, auto) {
        return '<label>' + label +
            '<span class="ap-pw"><input type="password" name="' + name + '" autocomplete="' + auto + '" required>' +
            '<button type="button" class="ap-eye" aria-label="Show password" title="Show password">👁</button></span></label>';
    }

    function friendlyError(err) {
        return err instanceof TypeError ? "Unable to connect to the server. Please try again later." : err.message;
    }

    function showLogin() {
        wakeServer();
        var box = document.createElement("div");
        box.className = "ap-overlay ap-show";
        var userField = API_URL
            ? '<label>Phone number<input name="user" type="tel" inputmode="numeric" maxlength="10" pattern="[6-9][0-9]{9}" autocomplete="username" placeholder="9876543210" required></label>'
            : "";
        var extraHtml = API_URL
            ? '<p class="ap-switch ap-login-links"><a href="#" class="ap-to-forgot">Forgot password?</a><br><a href="#" class="ap-to-register">New sub admin? Sign up</a></p>' +
            '<form class="ap-register-form" hidden>' +
            '<label>Name<input name="name" autocomplete="name" maxlength="80" required></label>' +
            '<label>Location<span class="ap-pw"><input name="location" maxlength="255" placeholder="Area, city" required>' +
            '<button type="button" class="ap-gps" title="Use my location">📍 GPS</button></span></label>' +
            '<label>Phone number (username)<input name="phone" type="tel" inputmode="numeric" maxlength="10" pattern="[6-9][0-9]{9}" autocomplete="username" placeholder="9876543210" required></label>' +
            '<label>Email<span class="ap-pw"><input name="email" type="email" autocomplete="email" required>' +
            '<button type="button" class="ap-gps ap-send-otp">Send OTP</button></span></label>' +
            '<label>Email OTP<input name="otp" inputmode="numeric" maxlength="6" pattern="[0-9]{6}" autocomplete="one-time-code" placeholder="6 digit code" required></label>' +
            pwField("pw", "Password", "new-password") +
            pwField("pw2", "Password again", "new-password") +
            '<p class="ap-reg-msg ap-error" hidden></p>' +
            '<button type="submit" class="ap-submit">Sign up</button>' +
            '<p class="ap-switch"><a href="#" class="ap-to-login">Already have an account? Login</a></p>' +
            "</form>" +
            '<form class="ap-forgot-form" hidden>' +
            '<label>Phone number<input name="phone" type="tel" inputmode="numeric" maxlength="10" pattern="[6-9][0-9]{9}" autocomplete="username" required></label>' +
            '<label>Registered email<span class="ap-pw"><input name="email" type="email" autocomplete="email" required>' +
            '<button type="button" class="ap-gps ap-send-otp">Send OTP</button></span></label>' +
            '<label>Email OTP<input name="otp" inputmode="numeric" maxlength="6" pattern="[0-9]{6}" autocomplete="one-time-code" placeholder="6 digit code" required></label>' +
            pwField("pw", "New password", "new-password") +
            pwField("pw2", "New password again", "new-password") +
            '<p class="ap-forgot-msg ap-error" hidden></p>' +
            '<button type="submit" class="ap-submit">Reset password</button>' +
            '<p class="ap-switch"><a href="#" class="ap-to-login">Back to login</a></p>' +
            "</form>"
            : "";
        box.innerHTML =
            '<div class="ap-modal ap-login">' +
            '<div class="ap-head"><h3 class="ap-title">🔒 Admin Login</h3><button type="button" class="ap-x" aria-label="Close">✕</button></div>' +
            '<form class="ap-login-form">' + userField +
            pwField("pw", "Password", "current-password") +
            '<p class="ap-error" hidden></p>' +
            '<button type="submit" class="ap-submit">Login</button>' +
            "</form>" + extraHtml + "</div>";
        document.body.appendChild(box);

        var loginForm = box.querySelector(".ap-login-form");
        var error = loginForm.querySelector(".ap-error");
        var fails = 0;

        box.querySelector(".ap-x").addEventListener("click", function () { box.remove(); });
        (loginForm.elements.user || loginForm.elements.pw).focus();

        box.addEventListener("click", function (e) {
            var eye = e.target.closest(".ap-eye");
            if (!eye) return;
            var input = eye.parentNode.querySelector("input");
            var show = input.type === "password";
            input.type = show ? "text" : "password";
            eye.textContent = show ? "🙈" : "👁";
            eye.setAttribute("aria-label", show ? "Hide password" : "Show password");
            eye.title = show ? "Hide password" : "Show password";
        });

        loginForm.addEventListener("submit", function (e) {
            e.preventDefault();
            var btn = loginForm.querySelector(".ap-submit");
            var pw = loginForm.elements.pw.value;
            var user = loginForm.elements.user ? loginForm.elements.user.value.trim().toLowerCase() : "";
            error.hidden = true;
            error.classList.remove("ap-okmsg");
            btn.disabled = true;
            btn.textContent = "Logging in...";
            var waitTimer = setTimeout(function () {
                error.textContent = "⏳ Server ezhundhirikkudhu, 30-60 second aagalaam. Konjam wait pannunga...";
                error.classList.add("ap-okmsg");
                error.hidden = false;
            }, 4000);
            var attempt = API_URL
                ? serverLogin(user, pw)
                : sha256Hex(pw).then(function (hex) {
                    if (hex !== ADMIN_HASH) throw new Error("Password thappu.");
                    try { localStorage.setItem(SESSION_KEY, String(Date.now() + SESSION_MS)); } catch (err) { }
                });
            attempt.then(function () {
                clearTimeout(waitTimer);
                location.replace(cleanUrl());
            }).catch(function (err) {
                clearTimeout(waitTimer);
                error.classList.remove("ap-okmsg");
                btn.textContent = "Login";
                fails++;
                loginForm.reset();
                if (err.message === "nosubtle") {
                    error.textContent = "Login will not work in this browser. Please open it using HTTPS or localhost.";
                } else if (err instanceof TypeError) {
                    error.textContent = "Unable to connect to the server. Please check whether the backend server is running.";
                } else {
                    error.textContent = err.message;
                }
                error.hidden = false;
                if (fails >= 5) {
                    error.textContent = "Too many failed attempts. Please try again after 30 seconds.";
                    setTimeout(function () { btn.disabled = false; fails = 0; }, 30000);
                } else {
                    btn.disabled = false;
                }
            });
        });

        if (!API_URL) return;

        var regForm = box.querySelector(".ap-register-form");
        var forgotForm = box.querySelector(".ap-forgot-form");
        var regMsg = box.querySelector(".ap-reg-msg");
        var forgotMsg = box.querySelector(".ap-forgot-msg");
        var links = box.querySelector(".ap-login-links");
        var title = box.querySelector(".ap-title");
        var coords = { lat: null, lng: null };

        function view(name) {
            loginForm.hidden = name !== "login";
            links.hidden = name !== "login";
            regForm.hidden = name !== "register";
            forgotForm.hidden = name !== "forgot";
            title.textContent = name === "register" ? "📝 Sub Admin Sign up" : name === "forgot" ? "🔑 Reset password" : "🔒 Admin Login";
        }

        function showMsg(el, text, ok) {
            el.textContent = text;
            el.classList.toggle("ap-okmsg", !!ok);
            el.hidden = false;
        }

        box.querySelector(".ap-to-register").addEventListener("click", function (e) { e.preventDefault(); view("register"); });
        box.querySelector(".ap-to-forgot").addEventListener("click", function (e) { e.preventDefault(); view("forgot"); });
        Array.prototype.forEach.call(box.querySelectorAll(".ap-to-login"), function (a) {
            a.addEventListener("click", function (e) { e.preventDefault(); view("login"); });
        });

        var gpsBtn = regForm.querySelector(".ap-gps");
        // Best (romba accurate) position-a edukka 12 second varai wait pannum
        function getBestPosition(done, fail) {
            var best = null, lastErr = null, finished = false, watchId = null;
            function finish() {
                if (finished) return;
                finished = true;
                if (watchId !== null) navigator.geolocation.clearWatch(watchId);
                if (best) done(best); else fail(lastErr || { code: 2 });
            }
            watchId = navigator.geolocation.watchPosition(function (p) {
                if (!best || p.coords.accuracy < best.coords.accuracy) best = p;
                if (p.coords.accuracy <= 50) finish();
            }, function (err) {
                lastErr = err;
                if (err.code === 1) finish();
            }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
            setTimeout(finish, 12000);
        }

        function resetGps() {
            gpsBtn.hidden = false;
            gpsBtn.disabled = false;
            gpsBtn.textContent = "📍 GPS";
        }

        gpsBtn.addEventListener("click", function () {
            regMsg.hidden = true;
            regMsg.classList.remove("ap-okmsg");
            if (!navigator.geolocation) {
                showMsg(regMsg, "Intha browser-la GPS support illa. Location-a type pannunga.");
                return;
            }
            gpsBtn.disabled = true;
            gpsBtn.textContent = "Locating...";
            getBestPosition(function (pos) {
                coords.lat = pos.coords.latitude;
                coords.lng = pos.coords.longitude;
                var acc = Math.round(pos.coords.accuracy);
                var fallback = coords.lat.toFixed(5) + ", " + coords.lng.toFixed(5);
                fetch("https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&accept-language=en&lat=" + coords.lat + "&lon=" + coords.lng)
                    .then(function (r) { return r.json(); })
                    .then(function (j) {
                        var a = j.address || {};
                        var parts = [
                            a.road,
                            a.suburb || a.neighbourhood || a.city_district || a.village || a.hamlet,
                            a.city || a.town || a.municipality || a.county || a.state_district,
                            a.state,
                            a.postcode
                        ].filter(Boolean);
                        regForm.elements.location.value = parts.length ? parts.join(", ") : fallback;
                    })
                    .catch(function () { regForm.elements.location.value = fallback; })
                    .then(function () {
                        gpsBtn.hidden = true;   // location eduthaachu, GPS button maraiyum
                        if (acc > 1000) {
                            showMsg(regMsg, "Location accuracy kammi (about " + acc + " m). Phone-la GPS on pannitu try pannunga, illa location-a correct panni type pannunga.");
                        }
                    });
            }, function (err) {
                resetGps();
                showMsg(regMsg, err.code === 1 ? "Location permission kudukkala. Browser settings-la allow pannunga illa type pannunga." : "Location edukka mudiyala. Type pannunga.");
            });
        });

        regForm.elements.location.addEventListener("input", function () {
            coords.lat = null;
            coords.lng = null;
            resetGps();   // type panni maathina GPS button thirumba varum
        });

        var otpBtn = regForm.querySelector(".ap-send-otp");
        var otpTimer = null;
        function resetOtpBtn() {
            if (otpTimer) { clearInterval(otpTimer); otpTimer = null; }
            otpBtn.disabled = false;
            otpBtn.textContent = "Send OTP";
        }
        // email maathina thirumba Send OTP varum
        regForm.elements.email.addEventListener("input", resetOtpBtn);
        otpBtn.addEventListener("click", function () {
            var email = regForm.elements.email.value.trim().toLowerCase();
            regMsg.hidden = true;
            regMsg.classList.remove("ap-okmsg");
            if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
                showMsg(regMsg, "Mudhalla sariyaana email kudunga.");
                return;
            }
            otpBtn.disabled = true;
            otpBtn.textContent = "Sending...";
            serverSendOtp(email).then(function () {
                showMsg(regMsg, "OTP anuppiyachu. Email-a paarunga (Spam folder-um check pannunga).", true);
                var left = 60;
                otpBtn.textContent = "✅ Sent (" + left + ")";
                if (otpTimer) clearInterval(otpTimer);
                otpTimer = setInterval(function () {
                    left -= 1;
                    if (left <= 0) {
                        clearInterval(otpTimer);
                        otpTimer = null;
                        otpBtn.disabled = false;
                        otpBtn.textContent = "Resend";
                    } else {
                        otpBtn.textContent = "✅ Sent (" + left + ")";
                    }
                }, 1000);
            }).catch(function (err) {
                showMsg(regMsg, friendlyError(err));
                resetOtpBtn();
            });
        });

        regForm.addEventListener("submit", function (e) {
            e.preventDefault();
            var btn = regForm.querySelector(".ap-submit");
            var f = regForm.elements;
            regMsg.hidden = true;
            regMsg.classList.remove("ap-okmsg");
            if (f.pw.value !== f.pw2.value) {
                showMsg(regMsg, "Rendu password-um match aagala.");
                return;
            }
            btn.disabled = true;
            serverRegister({
                name: f.name.value.trim(),
                phone: f.phone.value.trim(),
                email: f.email.value.trim().toLowerCase(),
                password: f.pw.value,
                location: f.location.value.trim(),
                latitude: coords.lat,
                longitude: coords.lng,
                otp: f.otp.value.trim()
            }).then(function () {
                showMsg(regMsg, "✅ Request submitted successfully. You can log in once the main administrator grants you permission.", true);
                regForm.reset();
                resetGps();
                resetOtpBtn();
            }).catch(function (err) {
                showMsg(regMsg, friendlyError(err));
            }).then(function () {
                btn.disabled = false;
            });
        });

        var fOtpBtn = forgotForm.querySelector(".ap-send-otp");
        var fOtpTimer = null;
        function resetForgotOtpBtn() {
            if (fOtpTimer) { clearInterval(fOtpTimer); fOtpTimer = null; }
            fOtpBtn.disabled = false;
            fOtpBtn.textContent = "Send OTP";
        }
        forgotForm.elements.email.addEventListener("input", resetForgotOtpBtn);
        forgotForm.elements.phone.addEventListener("input", resetForgotOtpBtn);
        fOtpBtn.addEventListener("click", function () {
            var phone = forgotForm.elements.phone.value.trim();
            var email = forgotForm.elements.email.value.trim().toLowerCase();
            forgotMsg.hidden = true;
            forgotMsg.classList.remove("ap-okmsg");
            if (!/^[6-9][0-9]{9}$/.test(phone)) {
                showMsg(forgotMsg, "Mudhalla sariyaana 10 digit phone number kudunga.");
                return;
            }
            if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
                showMsg(forgotMsg, "Mudhalla sariyaana email kudunga.");
                return;
            }
            fOtpBtn.disabled = true;
            fOtpBtn.textContent = "Sending...";
            serverSendResetOtp(phone, email).then(function () {
                showMsg(forgotMsg, "Phone matrum email sariyaa irundha OTP anuppiyirukkom. Email-a paarunga (Spam folder-um check pannunga).", true);
                var left = 60;
                fOtpBtn.textContent = "✅ Sent (" + left + ")";
                if (fOtpTimer) clearInterval(fOtpTimer);
                fOtpTimer = setInterval(function () {
                    left -= 1;
                    if (left <= 0) {
                        clearInterval(fOtpTimer);
                        fOtpTimer = null;
                        fOtpBtn.disabled = false;
                        fOtpBtn.textContent = "Resend";
                    } else {
                        fOtpBtn.textContent = "✅ Sent (" + left + ")";
                    }
                }, 1000);
            }).catch(function (err) {
                showMsg(forgotMsg, friendlyError(err));
                resetForgotOtpBtn();
            });
        });

        forgotForm.addEventListener("submit", function (e) {
            e.preventDefault();
            var btn = forgotForm.querySelector(".ap-submit");
            var f = forgotForm.elements;
            forgotMsg.hidden = true;
            forgotMsg.classList.remove("ap-okmsg");
            if (f.pw.value !== f.pw2.value) {
                showMsg(forgotMsg, "Rendu password-um match aagala.");
                return;
            }
            btn.disabled = true;
            serverReset(f.phone.value.trim(), f.email.value.trim().toLowerCase(), f.pw.value, f.otp.value.trim()).then(function () {
                showMsg(forgotMsg, "✅ Password maathiyaachu. Ippo login pannalaam.", true);
                forgotForm.reset();
            }).catch(function (err) {
                showMsg(forgotMsg, friendlyError(err));
            }).then(function () {
                btn.disabled = false;
            });
        });
    }

    function escapeHtml(s) {
        return String(s)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    }

    function loadRaw() {
        try { return JSON.parse(localStorage.getItem(STORE_KEY)) || []; }
        catch (e) { return []; }
    }

    function loadSaved() {
        return loadRaw().filter(function (r) { return isAdmin || r.status !== "PENDING"; });
    }

    function saveAll(list) {
        try { localStorage.setItem(STORE_KEY, JSON.stringify(list)); return true; }
        catch (e) { return false; }
    }

    function call(method, path, body) {
        var headers = authHeaders();
        if (!headers["X-Admin-Password"]) return Promise.reject(new Error("Login pannunga"));
        if (body) headers["Content-Type"] = "application/json";
        return fetch(API_URL + path, {
            method: method,
            headers: headers,
            body: body ? JSON.stringify(body) : undefined
        }).then(function (res) {
            return res.json().catch(function () { return null; }).then(function (j) {
                if (res.status === 401) {
                    clearSession();
                    throw new Error("Your session has expired. Please log in again.");
                }
                if (!res.ok) throw new Error((j && j.message) || ("HTTP " + res.status));
                return j;
            });
        });
    }

    function api(method, path, body) {
        return call(method, "/api/places" + path, body);
    }

    function slimList(list) {
        return list.map(function (r) {
            var c = JSON.parse(JSON.stringify(r));
            if (c.data) {
                if (isData(c.data.image)) c.data.image = "";
                c.data.subImages = (c.data.subImages || []).filter(function (x) { return !isData(x); });
            }
            return c;
        });
    }

    function syncFromServer() {
        if (!API_URL) return;
        fetch(API_URL + "/api/places", { headers: authHeaders() }).then(function (res) {
            if (!res.ok) throw new Error("HTTP " + res.status);
            return res.json();
        }).then(function (list) {
            // Backend image-a "/api/places/.../img/..." nu relative URL-aa anuppum, adhai full URL-aa maathurom
            list.forEach(function (r) {
                if (!r.data) return;
                if (typeof r.data.image === "string" && r.data.image.indexOf("/api/") === 0) r.data.image = API_URL + r.data.image;
                if (Array.isArray(r.data.subImages)) {
                    r.data.subImages = r.data.subImages.map(function (x) {
                        return typeof x === "string" && x.indexOf("/api/") === 0 ? API_URL + x : x;
                    });
                }
            });
            var old = JSON.stringify(loadRaw());
            if (JSON.stringify(list) === old || JSON.stringify(slimList(list)) === old) return;
            try { localStorage.removeItem(STORE_KEY + "Backup"); } catch (e) { }
            if (saveAll(list) || saveAll(slimList(list))) location.reload();
        }).catch(function (err) {
            console.warn("Backend connect aagala:", err.message);
        });
    }

    function fmtReviews(r) {
        r = String(r || "").trim();
        if (!r) return "";
        return /review/i.test(r) ? r : r + " reviews";
    }

    function placeholderHtml(name) {
        return '<div class="ap-noimg">' + escapeHtml(name) + "</div>";
    }

    function cardHtml(key, d) {
        var tagList = (d.tags && d.tags.length) ? d.tags : (d.facilities || []).slice(0, 5);
        var tags = tagList.map(function (f) {
            return "<span>" + escapeHtml(f) + "</span>";
        }).join("");

        var img = d.image
            ? '<img class="ap-img" src="' + escapeHtml(d.image) + '" alt="' + escapeHtml(d.name) + '" loading="lazy">'
            : placeholderHtml(d.name);

        var rating = d.rating
            ? "<p>⭐ " + escapeHtml(d.rating) + (d.reviews ? " (" + escapeHtml(d.reviews) + ")" : "") + "</p>"
            : "";

        if (cardType === "item") {
            return '<div class="' + escapeHtml(cardClass) + '">' + img +
                '<nav class="item-text">' +
                "<h3>" + escapeHtml(d.name) + "</h3>" +
                (d.rating ? "<span>⭐ " + escapeHtml(d.rating) + (d.reviews ? " (" + escapeHtml(d.reviews) + ")" : "") + "</span>" : "") +
                "<span>📍 " + escapeHtml(d.location) + "</span>" +
                '<section class="category">' + tags + "</section>" +
                '<section class="buttons">' +
                '<a href="' + escapeHtml(d.map) + '" target="_blank" rel="noopener noreferrer" style="background: #e4f6e8; color: #087d43;">View on Map</a>' +
                '<a href="#" class="details-btn" data-place="' + escapeHtml(key) + '" style="background-color: #017926; color: white;">View Details →</a>' +
                "</section></nav></div>";
        }

        return '<section class="' + escapeHtml(cardClass) + '">' + img +
            "<" + textTag + ' class="card-text">' +
            "<h3>" + escapeHtml(d.name) + "</h3>" +
            rating +
            "<p>📍 " + escapeHtml(d.location) + "</p>" +
            "<" + optTag + ' class="card-option">' + tags + "</" + optTag + ">" +
            "<" + btnTag + ' class="card-button">' +
            '<a href="' + escapeHtml(d.map) + '" target="_blank" rel="noopener noreferrer" style="background: #e4f6e8; color: #087d43;">View on Map</a>' +
            '<a href="#" class="details-btn" data-place="' + escapeHtml(key) + '" style="background-color: #017926; color: white;">View Details →</a>' +
            "</" + btnTag + "></" + textTag + "></section>";
    }

    document.addEventListener("error", function (e) {
        var t = e.target;
        if (!t || t.tagName !== "IMG" || !t.classList.contains("ap-img")) return;
        t.insertAdjacentHTML("afterend", placeholderHtml(t.alt));
        t.remove();
    }, true);


    var fileKeys = [];

    syncFromServer();

    loadSaved().forEach(function (record) {
        if (!places[record.key]) places[record.key] = record.data;
    });

    Object.keys(places).forEach(function (key) {
        if (places[key].page === page) places[key].reviews = fmtReviews(places[key].reviews);
    });

    Object.keys(places).forEach(function (key) {
        var p = places[key];
        if (p.page !== page) return;
        if (document.querySelector('.details-btn[data-place="' + key + '"]')) return;
        grid.insertAdjacentHTML("beforeend", cardHtml(key, p));
    });

    if (grid.querySelector(".details-btn")) {
        grid.querySelectorAll(".db-loading").forEach(function (el) { el.remove(); });
    }

    grid.querySelectorAll(".ap-img").forEach(function (img) {
        if (img.complete && img.naturalWidth === 0) {
            img.insertAdjacentHTML("afterend", placeholderHtml(img.alt));
            img.remove();
        }
    });

    if (!isAdmin && wantsAdmin) {
        showLogin();
        return;
    }

    // Profile icon (header-la) - ella admin options-um idhula varum
    var menuBox = document.createElement("div");
    menuBox.className = "ap-menu";
    menuBox.style.cssText = "position:relative;display:flex;align-items:center;margin-right:20px;";
    var menuToggle = document.createElement("button");
    menuToggle.type = "button";
    menuToggle.className = "ap-menu-toggle";
    menuToggle.textContent = "\uD83D\uDC64";
    menuToggle.title = isAdmin ? "Profile" : "Admin login";
    menuToggle.setAttribute("aria-label", isAdmin ? "Profile menu" : "Admin login");
    var menuBadge = document.createElement("span");
    menuBadge.className = "ap-menu-badge";
    menuBadge.hidden = true;
    menuToggle.appendChild(menuBadge);
    var menuPanel = document.createElement("div");
    menuPanel.className = "ap-menu-panel";
    menuPanel.hidden = true;
    menuBox.appendChild(menuToggle);
    menuBox.appendChild(menuPanel);
    var searchSec = document.querySelector(".header .search");
    var hdr = document.querySelector(".header");
    var mobileMq = window.matchMedia("(max-width: 900px)");
    function placeMenu() {
        if (searchSec && hdr && !mobileMq.matches) {
            // desktop: search bar position maaraadhu, icon search-oda right-la
            menuBox.style.cssText = "position:absolute;left:calc(100% + 8px);top:50%;transform:translateY(-50%);display:flex;align-items:center;";
            searchSec.appendChild(menuBox);
        } else if (hdr) {
            // phone: .search hide aagum, so icon-a header-la direct-a vekkirom
            menuBox.style.cssText = "position:relative;display:flex;align-items:center;order:1;margin-left:auto;margin-right:0;";
            hdr.appendChild(menuBox);
        } else {
            menuBox.style.cssText = "position:fixed;top:12px;right:12px;z-index:9000;";
            document.body.appendChild(menuBox);
        }
    }
    placeMenu();
    if (mobileMq.addEventListener) mobileMq.addEventListener("change", placeMenu);
    else if (mobileMq.addListener) mobileMq.addListener(placeMenu);

    function setBadge() {
        var n = loadRaw().filter(function (r) { return r.status === "PENDING"; }).length + (menuBox._adminReq || 0);
        menuBadge.textContent = n;
        menuBadge.hidden = !(isAdmin && n > 0);
    }

    if (!isAdmin) {
        menuToggle.addEventListener("click", showLogin);
        return;
    }

    menuToggle.addEventListener("click", function (e) {
        e.stopPropagation();
        menuPanel.hidden = !menuPanel.hidden;
    });
    document.addEventListener("click", function (e) {
        if (!menuBox.contains(e.target)) menuPanel.hidden = true;
    });

    var who = document.createElement("div");
    who.style.cssText = "font-size:13px;font-weight:700;color:#042820;padding:2px 4px 6px;border-bottom:1px solid #ddd;";
    who.textContent = (role === "main" ? "Main Admin" : "Sub Admin") + (me ? " \u2022 " + me : "");
    menuPanel.appendChild(who);

    function canEdit(record) {
        if (role === "main") return true;
        return record.status === "PENDING" && record.owner === me;
    }

    loadSaved().forEach(function (record) {
        var key = record.key;
        var btn = document.querySelector('.details-btn[data-place="' + key + '"]');
        var card = btn ? btn.closest(".filter-card, .item") : null;
        if (!card) return;
        if (getComputedStyle(card).position === "static") card.style.position = "relative";

        var tools = document.createElement("div");
        tools.className = "ap-tools";
        var pending = record.status === "PENDING";

        if (pending) {
            var badge = document.createElement("span");
            badge.className = "ap-badge";
            badge.textContent = role === "main" && record.owner ? "⏳ Pending · " + record.owner : "⏳ Pending";
            tools.appendChild(badge);
        }

        if (role === "main" && pending) {
            var approve = document.createElement("button");
            approve.type = "button";
            approve.className = "ap-approve";
            approve.textContent = "✅ Publish";
            approve.addEventListener("click", function (e) {
                e.preventDefault();
                e.stopPropagation();
                if (!confirm('"' + places[key].name + '" Users can see it now. Shall we publish it?')) return;
                api("POST", "/" + encodeURIComponent(key) + "/publish").then(function () {
                    var list = loadRaw();
                    list.forEach(function (r) { if (r.key === key) r.status = "PUBLISHED"; });
                    saveAll(list);
                    location.reload();
                }).catch(function (err) {
                    alert("Publish aagala: " + err.message);
                });
            });
            tools.appendChild(approve);
        }

        if (role === "main" && !API_URL) {
            var pub = document.createElement("button");
            pub.type = "button";
            pub.className = "ap-pub";
            pub.textContent = "🚀 Publish";
            pub.addEventListener("click", function (e) {
                e.preventDefault();
                e.stopPropagation();
                var rec = loadSaved().filter(function (r) { return r.key === key; })[0];
                if (!rec) return;
                if (fileKeys.indexOf(key) !== -1 &&
                    !confirm("This file already exists on GitHub. Do you want to overwrite it with this local data?")) return;
                var prep = prepareForPublish(key, rec.data);
                var last = "";
                pub.disabled = true;
                pub.textContent = "Publishing...";
                runPublish(key, prep.fileData, prep.downloads, function (m) { last = m; }).then(function () {
                    pub.disabled = false;
                    pub.textContent = "🚀 Publish";
                    alert(last);
                });
            });
            tools.appendChild(pub);
        }

        if (canEdit(record)) {
            var edit = document.createElement("button");
            edit.type = "button";
            edit.className = "ap-edit";
            edit.textContent = "✏️ Update";
            edit.addEventListener("click", function (e) {
                e.preventDefault();
                e.stopPropagation();
                if (fileKeys.indexOf(key) !== -1) {
                    alert("This entry already exists in `global-place-data.js`. You need to edit the `" + key + "` entry directly in that file.");
                    return;
                }
                var rec = loadSaved().filter(function (r) { return r.key === key; })[0];
                if (rec) openModal(rec);
            });
            tools.appendChild(edit);
        }

        if (role === "main") {
            var del = document.createElement("button");
            del.type = "button";
            del.className = "ap-del";
            del.textContent = "🗑 Delete";
            del.addEventListener("click", function (e) {
                e.preventDefault();
                e.stopPropagation();
                var inFile = fileKeys.indexOf(key) !== -1;
                var msg = 'Delete "' + places[key].name + '"?' + (inFile
                    ? "\n\nThis entry also exists in `global-place-data.js`. You need to remove the `" + key + "` entry directly from that file."
                    : "");
                if (!confirm(msg)) return;
                var remote = API_URL ? api("DELETE", "/" + encodeURIComponent(key)) : Promise.resolve();
                remote.then(function () {
                    saveAll(loadRaw().filter(function (r) { return r.key !== key; }));
                    location.reload();
                }).catch(function (err) {
                    alert("Delete aagala: " + err.message);
                });
            });
            tools.appendChild(del);
        }

        if (tools.children.length) card.appendChild(tools);
    });

    var SITE_PAGES = [
        { file: "index.html", label: "🏠 Home (Featured)" },
        { file: "hotel.html", label: "🍽️ Hotels & Restaurants" },
        { file: "cafe.html", label: "☕ Cafes" },
        { file: "entertainment.html", label: "🎬 Theatres / Entertainment" },
        { file: "place.html", label: "🏞️ Tourist Places" },
        { file: "education.html", label: "🎓 Education" },
        { file: "shopping.html", label: "🛍️ Shopping" },
        { file: "hospital.html", label: "🏥 Hospitals" },
        { file: "banking.html", label: "🏦 Banking" },
        { file: "transport.html", label: "🚌 Transport" },
        { file: "government.html", label: "🏛️ Government" },
        { file: "repair.html", label: "🔧 Repair & Maintenance" },
        { file: "essential-services.html", label: "⛽ Essential Services" }
    ];

    function pageLabel(file) {
        var hit = SITE_PAGES.filter(function (p) { return p.file === file; })[0];
        return hit ? hit.label : file;
    }

    function categoriesFor(file) {
        var found = {};
        var map = typeof categoryPages !== "undefined" ? categoryPages : {};
        Object.keys(map).forEach(function (c) {
            if (file === "index.html" || map[c] === file) found[c] = true;
        });
        Object.keys(places).forEach(function (k) {
            var c = places[k].category;
            if (!c) return;
            if (file === "index.html" || map[c] === file || places[k].page === file) found[c] = true;
        });
        return Object.keys(found);
    }

    function makeKey(name) {
        var base = name.toLowerCase().replace(/[^a-z0-9]/g, "") || "place";
        var key = role === "sub" ? base + Math.random().toString(36).slice(2, 6) : base;
        var n = 2;
        while (places[key]) { key = base + n; n++; }
        return key;
    }

    function lines(text) {
        return text.split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
    }

    function dataCode(key, d) {
        var q = function (s) { return JSON.stringify(s); };
        return [
            "    " + key + ": {",
            "        name: " + q(d.name) + ",",
            "        category: " + q(d.category) + ",",
            "        page: " + q(d.page) + ",",
            "        image: " + q(d.image) + ",",
            "        subImages: [" + d.subImages.map(q).join(", ") + "],",
            "        rating: " + q(d.rating) + ",",
            "        reviews: " + q(d.reviews) + ",",
            "        location: " + q(d.location) + ",",
            "        description: " + q(d.description) + ",",
            "        opening: " + q(d.opening) + ",",
            "        entry: " + q(d.entry) + ",",
            "        bestTime: " + q(d.bestTime) + ",",
            "        facilities: [" + d.facilities.map(q).join(", ") + "],",
            "        phone: " + q(d.phone) + ",",
            "        map: " + q(d.map),
            "    },"
        ].join("\n");
    }

    function copyText(text, btn) {
        var done = function () { btn.textContent = "Copied ✓"; };
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(done);
            return;
        }
        var ta = document.createElement("textarea");
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
        done();
    }

    var GH = {
        owner: "sabarii007",
        repo: "EXPLORE-POLLACHI",
        branch: "main",
        dataPath: "global-place-data.js"
    };
    var TOKEN_KEY = "apGhToken";

    function ghToken() {
        try { return sessionStorage.getItem(TOKEN_KEY) || ""; }
        catch (e) { return ""; }
    }

    function askToken() {
        var t = prompt("Please paste your GitHub Personal Access Token (PAT) with **Contents: Read and write** permission.");
        if (!t) return "";
        t = t.trim();
        try { sessionStorage.setItem(TOKEN_KEY, t); } catch (e) { }
        return t;
    }

    function b64ToText(b64) {
        var bin = atob(b64.replace(/\s/g, ""));
        var bytes = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return new TextDecoder("utf-8").decode(bytes);
    }

    function textToB64(text) {
        var bytes = new TextEncoder().encode(text);
        var bin = "";
        for (var i = 0; i < bytes.length; i += 8192) {
            bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
        }
        return btoa(bin);
    }

    function gh(method, path, body) {
        var url = "https://api.github.com/repos/" + GH.owner + "/" + GH.repo + "/contents/" + path +
            (method === "GET" ? "?ref=" + GH.branch : "");
        var headers = {
            "Authorization": "Bearer " + ghToken(),
            "Accept": "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28"
        };
        if (body) headers["Content-Type"] = "application/json";
        return fetch(url, {
            method: method,
            headers: headers,
            body: body ? JSON.stringify(body) : undefined
        }).then(function (res) {
            if (res.status === 404 && method === "GET") return null;
            if (!res.ok) {
                return res.json().catch(function () { return {}; }).then(function (j) {
                    var err = new Error(j.message || ("HTTP " + res.status));
                    err.status = res.status;
                    throw err;
                });
            }
            return res.json();
        });
    }

    function upsertEntry(text, key, entryText) {
        if (!/^[A-Za-z0-9_]+$/.test(key)) throw new Error("Key Error: " + key);
        var eol = text.indexOf("\r\n") !== -1 ? "\r\n" : "\n";
        var entry = entryText.split("\n").join(eol);
        var start = text.indexOf("const places");
        if (start === -1) throw new Error("The const places declaration was not found.");
        var closeMatch = /\r?\n\};/.exec(text.slice(start));
        if (!closeMatch) throw new Error("Could not find the closing position of the places object.");
        var close = start + closeMatch.index;
        var body = text.slice(start, close);
        var re = new RegExp("(\\r?\\n)    " + key + ": \\{[\\s\\S]*?\\r?\\n    \\},?");
        if (re.test(body)) {
            body = body.replace(re, function (m, nl) { return nl + entry; });
            return text.slice(0, start) + body + text.slice(close);
        }
        var trimmed = body.replace(/\s+$/, "");
        if (trimmed.charAt(trimmed.length - 1) === "}") trimmed += ",";
        return text.slice(0, start) + trimmed + eol + eol + entry + eol + text.slice(close);
    }

    function publishToGitHub(key, fileData, downloads, status) {
        if (!ghToken() && !askToken()) return Promise.reject(new Error("GitHub token not provided. Please enter your Personal Access Token to continue."));
        var chain = Promise.resolve();
        downloads.forEach(function (item) {
            chain = chain.then(function () {
                status("Uploading " + item.name + "...");
                var path = IMAGE_FOLDER + item.name;
                return gh("GET", path).then(function (existing) {
                    var body = {
                        message: "Add image " + item.name,
                        content: item.url.split(",")[1],
                        branch: GH.branch
                    };
                    if (existing && existing.sha) body.sha = existing.sha;
                    return gh("PUT", path, body);
                });
            });
        });
        return chain.then(function () {
            status("Updating " + GH.dataPath + "...");
            return gh("GET", GH.dataPath);
        }).then(function (file) {
            if (!file) throw new Error(GH.dataPath + " repo-la illa.");
            var updated = upsertEntry(b64ToText(file.content), key, dataCode(key, fileData));
            return gh("PUT", GH.dataPath, {
                message: "Add/Update place: " + fileData.name,
                content: textToB64(updated),
                sha: file.sha,
                branch: GH.branch
            });
        });
    }

    function runPublish(key, fileData, downloads, status) {
        return publishToGitHub(key, fileData, downloads, status).then(function () {
            status("✅ Successfully pushed to GitHub! It may take 1–2 minutes for the changes to go live on GitHub Pages.");
            return true;
        }).catch(function (err) {
            if (err.status === 401) {
                try { sessionStorage.removeItem(TOKEN_KEY); } catch (e) { }
                status("❌ The token is invalid or has expired. Please generate a new GitHub Personal Access Token and try again.");
            } else if (err.status === 403 || err.status === 404) {
                status("❌ This token does not have permission to write to the repository. Please update the token permissions to **Contents: Read and write** and try again. (" + err.message + ")");
            } else if (err.status === 409 || err.status === 422) {
                status("❌ This file has been modified by someone else. Please refresh the page and try again. (" + err.message + ")");
            } else {
                status("❌ " + err.message);
            }
            return false;
        });
    }

    function prepareForPublish(key, d) {
        var downloads = [];
        var image = d.image;
        if (isData(d.image)) {
            downloads.push({ name: key + ".jpg", url: d.image });
            image = IMAGE_FOLDER + key + ".jpg";
        }
        var subs = [];
        var n = 0;
        (d.subImages || []).forEach(function (src) {
            if (isData(src)) {
                n++;
                downloads.push({ name: key + "-" + n + ".jpg", url: src });
                subs.push(IMAGE_FOLDER + key + "-" + n + ".jpg");
            } else {
                subs.push(src);
            }
        });
        return {
            fileData: Object.assign({}, d, { image: image, subImages: subs }),
            downloads: downloads
        };
    }

    var openBtn = document.createElement("button");
    openBtn.type = "button";
    openBtn.className = "ap-open";
    openBtn.textContent = "➕ Add Place";
    openBtn.addEventListener("click", function () { menuPanel.hidden = true; });
    menuPanel.appendChild(openBtn);

    var adminsBtn = null;

    function updateAdminCount(rows) {
        if (!adminsBtn) return;
        var n = rows.filter(function (r) { return r.status !== "APPROVED"; }).length;
        menuBox._adminReq = n;
        setBadge();
        adminsBtn.textContent = n ? "👥 Admins (" + n + ")" : "👥 Admins";
    }

    function openAdminsPanel() {
        var box = document.createElement("div");
        box.className = "ap-overlay ap-show";
        box.innerHTML =
            '<div class="ap-modal ap-login">' +
            '<div class="ap-head"><h3>Sub Admins</h3><button type="button" class="ap-x" aria-label="Close">✕</button></div>' +
            '<div class="ap-admin-list">Loading...</div></div>';
        document.body.appendChild(box);
        var list = box.querySelector(".ap-admin-list");
        box.querySelector(".ap-x").addEventListener("click", function () { box.remove(); });

        function act(method, path) {
            call(method, path).then(draw).catch(function (err) { alert(err.message); });
        }

        function draw() {
            call("GET", "/api/admins").then(function (rows) {
                updateAdminCount(rows);
                if (!rows.length) {
                    list.textContent = "No one has submitted a request yet.";
                    return;
                }
                list.innerHTML = "";
                rows.forEach(function (row) {
                    var line = document.createElement("div");
                    line.className = "ap-admin-row";
                    var name = document.createElement("div");
                    line.style.flexWrap = "wrap";
                    name.style.cssText = "display:block;flex:1 1 100%;min-width:0;text-align:left;line-height:1.5;";
                    var uname = document.createElement("a");
                    uname.href = "#";
                    uname.style.cssText = "display:inline-block;font-weight:700;color:#1a73e8;text-decoration:underline;cursor:pointer;";
                    uname.textContent = row.username + (row.status === "APPROVED" ? " ✅" : " ⏳ waiting");
                    var info = document.createElement("div");
                    info.hidden = true;
                    info.style.cssText = "display:block;margin-top:6px;padding:8px 10px;background:#f1f3f4;border-radius:6px;font-size:13px;line-height:1.7;word-break:break-word;";
                    info.innerHTML =
                        "<div style='display:block'><strong>Name:</strong> " + escapeHtml(row.name || "-") + "</div>" +
                        "<div style='display:block'><strong>Phone:</strong> " + escapeHtml(row.username) + "</div>" +
                        "<div style='display:block'><strong>Email:</strong> " + escapeHtml(row.email || "-") + "</div>" +
                        "<div style='display:block'><strong>Location:</strong> " + escapeHtml(row.location || "-") + "</div>";
                    uname.addEventListener("click", function (e) {
                        e.preventDefault();
                        info.hidden = !info.hidden;
                    });
                    name.appendChild(uname);
                    name.appendChild(info);
                    line.appendChild(name);
                    var buttons = document.createElement("div");
                    if (row.status !== "APPROVED") {
                        var ok = document.createElement("button");
                        ok.type = "button";
                        ok.className = "ap-approve";
                        ok.textContent = "Approve";
                        ok.addEventListener("click", function () {
                            act("POST", "/api/admins/" + encodeURIComponent(row.username) + "/approve");
                        });
                        buttons.appendChild(ok);
                    }
                    var rm = document.createElement("button");
                    rm.type = "button";
                    rm.className = "ap-del";
                    rm.textContent = row.status === "APPROVED" ? "Remove" : "Reject";
                    rm.addEventListener("click", function () {
                        if (!confirm(row.username + " -ah remove pannalaama?")) return;
                        act("DELETE", "/api/admins/" + encodeURIComponent(row.username));
                    });
                    buttons.appendChild(rm);
                    line.appendChild(buttons);
                    list.appendChild(line);
                });
            }).catch(function (err) {
                list.textContent = "Failed to load : " + err.message;
            });
        }

        draw();
    }

    if (API_URL && role === "main") {
        adminsBtn = document.createElement("button");
        adminsBtn.type = "button";
        adminsBtn.className = "ap-admins-btn";
        adminsBtn.textContent = "👥 Admins";
        adminsBtn.addEventListener("click", function () { menuPanel.hidden = true; openAdminsPanel(); });
        menuPanel.appendChild(adminsBtn);
        call("GET", "/api/admins").then(updateAdminCount).catch(function () { });
    }

    function openPendingPanel() {
        var box = document.createElement("div");
        box.className = "ap-overlay ap-show";
        box.innerHTML =
            '<div class="ap-modal ap-login">' +
            '<div class="ap-head"><h3>Pending Places</h3><button type="button" class="ap-x" aria-label="Close">✕</button></div>' +
            '<div class="ap-admin-list"></div></div>';
        document.body.appendChild(box);
        box.querySelector(".ap-x").addEventListener("click", function () { box.remove(); });
        var list = box.querySelector(".ap-admin-list");
        var rows = loadRaw().filter(function (r) { return r.status === "PENDING"; });
        if (!rows.length) {
            list.textContent = "Pending places illa.";
            return;
        }
        rows.forEach(function (r) {
            var line = document.createElement("div");
            line.className = "ap-admin-row";
            var a = document.createElement("a");
            a.href = r.data.page;
            a.textContent = r.data.name + " (" + (r.owner || "") + ") → " + pageLabel(r.data.page);
            line.appendChild(a);
            list.appendChild(line);
        });
    }

    {
        var pendBtn = document.createElement("button");
        pendBtn.type = "button";
        pendBtn.className = "ap-admins-btn";
        var pendCount = loadRaw().filter(function (r) { return r.status === "PENDING"; }).length;
        pendBtn.textContent = "⏳ Pending (" + pendCount + ")";
        pendBtn.addEventListener("click", function () { menuPanel.hidden = true; openPendingPanel(); });
        menuPanel.appendChild(pendBtn);
        setBadge();
    }

    var logoutBtn = document.createElement("button");
    logoutBtn.type = "button";
    logoutBtn.className = "ap-logout";
    logoutBtn.textContent = "🚪 Logout";
    logoutBtn.addEventListener("click", function () {
        try { localStorage.removeItem(SESSION_KEY); } catch (e) { }
        try { sessionStorage.removeItem(TOKEN_KEY); } catch (e) { }
        clearSession();
        location.replace(cleanUrl());
    });
    menuPanel.appendChild(logoutBtn);

    var overlay = document.createElement("div");
    overlay.className = "ap-overlay";
    overlay.innerHTML =
        '<div class="ap-modal">' +
        '<div class="ap-head"><h3>Add New Place</h3><button type="button" class="ap-x" aria-label="Close">✕</button></div>' +
        '<form class="ap-form">' +
        '<label>Place name *<input name="name" required></label>' +
        '<label>Select Page: *<select name="page" class="ap-page" required></select></label>' +
        '<label>Category *<input name="category" list="apCats" required placeholder="Transport"></label>' +
        '<datalist id="apCats"></datalist>' +
        '<label>Main image (Choose a file from your device)<input type="file" name="imageFile" accept="image/*"></label>' +
        '<img class="ap-preview" alt="" hidden>' +
        '<label>Or enter the main image path manually<input name="image" placeholder="transportimages/pollachi-bus-stand.webp"></label>' +
        '<label>Sub images (max 4, optional)<input type="file" name="subFiles" accept="image/*" multiple></label>' +
        '<label>Or enter sub image paths, one per line<textarea name="subImages" rows="3" placeholder="popupimages/bus1.jpg"></textarea></label>' +
        '<div class="ap-row"><label>Rating<input name="rating" placeholder="3.7"></label>' +
        '<label>Reviews<input name="reviews" placeholder="5,116 reviews"></label></div>' +
        '<label>Location *<input name="location" required placeholder="Palakkad Road, Pollachi, Tamil Nadu - 642001"></label>' +
        '<label>Description *<textarea name="description" rows="3" required></textarea></label>' +
        '<div class="ap-row"><label>Opening<input name="opening" placeholder="24 Hours"></label>' +
        '<label>Entry<input name="entry" placeholder="Free Entry"></label>' +
        '<label>Best time<input name="bestTime" placeholder="Morning - Evening"></label></div>' +
        '<label>Facilities (Separate each item with a comma)<input name="facilities" placeholder="Government Buses, Private Buses"></label>' +
        '<label>Phone<input name="phone" type="tel"></label>' +
        '<label>Google Maps link (Auto-generated if not provided)<input name="map"></label>' +
        '<button type="submit" class="ap-submit">Add Place</button>' +
        "</form>" +
        '<div class="ap-result" hidden></div>' +
        "</div>";
    document.body.appendChild(overlay);

    var form = overlay.querySelector(".ap-form");
    var result = overlay.querySelector(".ap-result");
    var datalist = overlay.querySelector("#apCats");
    var pageSelect = overlay.querySelector(".ap-page");
    var categoryInput = form.elements.category;
    var autoCategory = "";

    pageSelect.innerHTML = SITE_PAGES.map(function (p) {
        return '<option value="' + escapeHtml(p.file) + '">' + escapeHtml(p.label) + "</option>";
    }).join("");

    function refreshCategories() {
        var cats = categoriesFor(pageSelect.value);
        datalist.innerHTML = cats.map(function (c) {
            return '<option value="' + escapeHtml(c) + '"></option>';
        }).join("");
        if (pageSelect.value !== "index.html" && cats.length &&
            (!categoryInput.value || categoryInput.value === autoCategory)) {
            categoryInput.value = cats[0];
            autoCategory = cats[0];
        } else if (categoryInput.value === autoCategory) {
            categoryInput.value = "";
            autoCategory = "";
        }
    }

    pageSelect.addEventListener("change", refreshCategories);
    var oldCategory = "";
    categoryInput.addEventListener("focus", function () {
        oldCategory = this.value;
        this.value = "";
    });
    categoryInput.addEventListener("blur", function () {
        if (!this.value) this.value = oldCategory;
    });

    var editingKey = null;
    var modalTitle = overlay.querySelector(".ap-head h3");

    function openModal(record) {
        if (API_URL) fetch(API_URL, { mode: "no-cors" }).catch(function () { });
        editingKey = record ? record.key : null;
        modalTitle.textContent = record ? "Update Place" : "Add New Place";
        form.querySelector(".ap-submit").textContent = record ? "Update Place" : "Add Place";
        if (record) {
            fillForm(record);
        } else {
            form.reset();
            preview.hidden = true;
            pageSelect.value = SITE_PAGES.some(function (p) { return p.file === page; }) ? page : "index.html";
            autoCategory = "";
            categoryInput.value = "";
        }
        refreshCategories();
        form.hidden = false;
        result.hidden = true;
        overlay.classList.add("ap-show");
    }

    function closeModal() {
        overlay.classList.remove("ap-show");
    }

    openBtn.addEventListener("click", function () { openModal(null); });
    overlay.querySelector(".ap-x").addEventListener("click", closeModal);
    overlay.addEventListener("click", function (e) {
        if (e.target === overlay) closeModal();
    });
    document.addEventListener("keydown", function (e) {
        if (e.key === "Escape") closeModal();
    });

    var IMAGE_FOLDER = "popupimages/";
    var preview = form.querySelector(".ap-preview");

    form.elements.imageFile.addEventListener("change", function () {
        var file = this.files[0];
        if (!file) {
            preview.hidden = true;
            return;
        }
        preview.src = URL.createObjectURL(file);
        preview.hidden = false;
    });

    function isData(src) {
        return String(src || "").indexOf("data:") === 0;
    }
    function readResized(file, maxSide, quality) {
        var MAX_BYTES = 30 * 1024;
        return new Promise(function (resolve, reject) {
            var reader = new FileReader();
            reader.onerror = reject;
            reader.onload = function () {
                var img = new Image();
                img.onerror = reject;
                img.onload = function () {
                    var canvas = document.createElement("canvas");
                    var ctx = canvas.getContext("2d");
                    var longest = Math.max(img.width, img.height);
                    var side = Math.min(maxSide, longest);
                    var q = quality;
                    var out, bytes;
                    do {
                        var scale = side / longest;
                        canvas.width = Math.max(1, Math.round(img.width * scale));
                        canvas.height = Math.max(1, Math.round(img.height * scale));
                        ctx.fillStyle = "#fff";
                        ctx.fillRect(0, 0, canvas.width, canvas.height);
                        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                        out = canvas.toDataURL("image/jpeg", q);
                        bytes = Math.ceil((out.length - out.indexOf(",") - 1) * 3 / 4);
                        if (q > 0.5) {
                            q -= 0.1;
                        } else {
                            side = Math.round(side * 0.85);
                            q = quality;
                        }
                    } while (bytes > MAX_BYTES && side > 50);
                    resolve(out);
                };
                img.src = reader.result;
            };
            reader.readAsDataURL(file);
        });
    }

    function fillForm(record) {
        var d = record.data;
        var f = form.elements;
        form.reset();
        pageSelect.value = d.page || page;
        autoCategory = "";
        categoryInput.value = d.category || "";
        f.name.value = d.name || "";
        f.rating.value = d.rating || "";
        f.reviews.value = d.reviews || "";
        f.location.value = d.location || "";
        f.description.value = d.description || "";
        f.opening.value = d.opening === "Not Available" ? "" : (d.opening || "");
        f.entry.value = d.entry === "Not Available" ? "" : (d.entry || "");
        f.bestTime.value = d.bestTime === "Not Available" ? "" : (d.bestTime || "");
        f.facilities.value = (d.facilities || []).join(", ");
        f.phone.value = d.phone || "";
        f.map.value = d.map || "";
        f.image.value = isData(d.image) ? "" : (d.image || "");
        f.subImages.value = (d.subImages || []).filter(function (x) { return !isData(x); }).join("\n");
        if (d.image) {
            preview.src = d.image;
            preview.hidden = false;
        } else {
            preview.hidden = true;
        }
    }

    function showApiResult(d, status, edited) {
        var pending = status === "PENDING";
        var msg = "✅ Place successfully " + (edited ? "updated" : "added") + " on the " + escapeHtml(pageLabel(d.page)) + " page.";
        if (!pending) {
            msg += "Users can see it now.";
        } else if (role === "main") {
            msg += "It is currently pending. Users will be able to see it only after you click ✅ Publish on the card.";
        } else {
            msg += "Only you can see it for now. Users will be able to see it once the main administrator publishes it.";
        }
        result.innerHTML = '<p class="ap-ok">' + msg + '</p><button type="button" class="ap-done">Done</button>';
        result.querySelector(".ap-done").addEventListener("click", function () {
            if (d.page === page) location.reload();
            else location.href = d.page;
        });
        form.hidden = true;
        result.hidden = false;
    }

    function showResult(key, d, stored, fileData, downloads, edited) {
        var data = dataCode(key, fileData);

        result.innerHTML =
            "<p class=\"ap-ok\">" + (stored
                ? "✅ Place successfully " + (edited ? "updated" : "added") + " on the " + escapeHtml(pageLabel(d.page)) + " page. " + (API_URL ? "Successfully saved to the server." : "This change is visible only in this browser.")
                : "⚠️ Browser storage is full or blocked. Please paste the code provided below.") + "</p>" +
            '<button type="button" class="ap-publish">🚀 Publish to GitHub</button><p class="ap-gh-status"></p>' +
            "<p>No, do it manually: Paste only this entry inside `global-place-data.js`, within `const places = { ... }`. No HTML is required.</p>" +
            '<textarea readonly rows="10" class="ap-data-code"></textarea>' +
            '<button type="button" class="ap-copy" data-target=".ap-data-code">Copy data entry</button>' +
            (downloads.length
                ? "<h4>Images</h4><p class=\"ap-note\">Download these images and upload them to GitHub. <b>" + IMAGE_FOLDER + "</b> folder-la upload pannu. File peru maathaadha, data entry-la adhe peru dhaan irukku.</p><div class=\"ap-downloads\"></div>"
                : "<p class=\"ap-note\">Don't forget to upload the image files to the appropriate folder in GitHub.</p>") +
            '<button type="button" class="ap-done">Done</button>';

        result.querySelector(".ap-data-code").value = data;

        var pubBtn = result.querySelector(".ap-publish");
        var statusEl = result.querySelector(".ap-gh-status");
        pubBtn.addEventListener("click", function () {
            pubBtn.disabled = true;
            runPublish(key, fileData, downloads, function (m) { statusEl.textContent = m; }).then(function (ok) {
                pubBtn.disabled = ok;
            });
        });

        var box = result.querySelector(".ap-downloads");
        downloads.forEach(function (item) {
            var a = document.createElement("a");
            a.className = "ap-copy ap-dl";
            a.href = item.url;
            a.download = item.name;
            a.textContent = "⬇ " + item.name;
            box.appendChild(a);
        });

        result.querySelectorAll(".ap-copy[data-target]").forEach(function (btn) {
            btn.addEventListener("click", function () {
                copyText(result.querySelector(btn.dataset.target).value, btn);
            });
        });

        result.querySelector(".ap-done").addEventListener("click", function () {
            if (d.page === page) location.reload();
            else location.href = d.page;
        });

        form.hidden = true;
        result.hidden = false;
    }

    form.addEventListener("submit", function (e) {
        e.preventDefault();
        var f = form.elements;
        var name = f.name.value.trim();
        var wasEditing = !!editingKey;
        var key = editingKey || makeKey(name);
        var existing = wasEditing
            ? ((loadSaved().filter(function (r) { return r.key === editingKey; })[0] || {}).data || {})
            : {};
        var mainFile = f.imageFile.files[0];
        var subFiles = Array.prototype.slice.call(f.subFiles.files, 0, 4);
        var typedPath = f.image.value.trim();
        var typedSubs = lines(f.subImages.value);
        var submitBtn = form.querySelector(".ap-submit");
        submitBtn.disabled = true;
        var label = submitBtn.textContent;
        submitBtn.textContent = "Saving...";

        Promise.all([
            mainFile ? readResized(mainFile, 1000, 0.8) : Promise.resolve(""),
            Promise.all(subFiles.map(function (file) { return readResized(file, 800, 0.75); }))
        ]).then(function (res) {
            var mainData = res[0] || (isData(existing.image) && !typedPath ? existing.image : "");
            var subData = subFiles.length ? res[1] : (existing.subImages || []).filter(isData);

            var base = {
                name: name,
                category: f.category.value.trim(),
                page: f.page.value,
                rating: f.rating.value.trim(),
                reviews: fmtReviews(f.reviews.value),
                location: f.location.value.trim(),
                description: f.description.value.trim(),
                opening: f.opening.value.trim() || "Not Available",
                entry: f.entry.value.trim() || "Not Available",
                bestTime: f.bestTime.value.trim() || "Not Available",
                facilities: f.facilities.value.split(",").map(function (s) { return s.trim(); }).filter(Boolean),
                phone: f.phone.value.trim(),
                map: f.map.value.trim() ||
                    "https://www.google.com/maps/search/?api=1&query=" +
                    encodeURIComponent(name + " Pollachi").replace(/%20/g, "+")
            };

            var d = Object.assign({}, base, {
                image: mainData || typedPath,
                subImages: subData.concat(typedSubs)
            });

            var fileData = Object.assign({}, base, {
                image: mainData ? IMAGE_FOLDER + key + ".jpg" : typedPath,
                subImages: subData.map(function (x, i) {
                    return IMAGE_FOLDER + key + "-" + (i + 1) + ".jpg";
                }).concat(typedSubs)
            });

            var downloads = [];
            if (mainData) downloads.push({ name: key + ".jpg", url: mainData });
            subData.forEach(function (url, i) {
                downloads.push({ name: key + "-" + (i + 1) + ".jpg", url: url });
            });

            var rec = { key: key, page: d.page, data: d };
            var remote = API_URL ? api("POST", "", rec) : Promise.resolve(null);

            return remote.then(function (saved) {
                if (saved) {
                    rec.status = saved.status;
                    rec.owner = saved.owner;
                }
                var list = loadRaw();
                var at = -1;
                list.forEach(function (r, i) { if (r.key === key) at = i; });
                if (at >= 0) list[at] = rec; else list.push(rec);
                var stored = saveAll(list);

                if (API_URL) showApiResult(d, rec.status, wasEditing);
                else showResult(key, d, stored, fileData, downloads, wasEditing);
                editingKey = null;
                form.reset();
                preview.hidden = true;
            }).catch(function (err) {
                alert("Server-la save aagala: " + err.message);
            });
        }).catch(function () {
            alert("Image read aagala. Vera image try pannu.");
        }).then(function () {
            submitBtn.disabled = false;
            submitBtn.textContent = label;
        });
    });
})();