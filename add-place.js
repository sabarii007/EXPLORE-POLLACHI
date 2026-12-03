(function () {
    var firstCard = document.querySelector(".filter-card");
    if (!firstCard || typeof places === "undefined") return;

    var STORE_KEY = "customPlaces";
    var page = location.pathname.split("/").pop() || "index.html";
    var grid = firstCard.parentElement;
    var cardClass = firstCard.className;
    var textEl = firstCard.querySelector(".card-text");
    var optEl = firstCard.querySelector(".card-option");
    var btnEl = firstCard.querySelector(".card-button");
    var textTag = textEl ? textEl.tagName.toLowerCase() : "section";
    var optTag = optEl ? optEl.tagName.toLowerCase() : "nav";
    var btnTag = btnEl ? btnEl.tagName.toLowerCase() : "nav";
    var ADMIN_HASH = "679999edf6a43a3e476e27198a93b743e0947664402a4ec61d9389e6e1eae7c0";
    var SESSION_KEY = "apAdminUntil";
    var SESSION_MS = 8 * 60 * 60 * 1000;
    var wantsAdmin = /[?&]admin\b/.test(location.search);

    function adminActive() {
        try { return Number(localStorage.getItem(SESSION_KEY)) > Date.now(); }
        catch (e) { return false; }
    }

    var isAdmin = adminActive();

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

    function showLogin() {
        var box = document.createElement("div");
        box.className = "ap-overlay ap-show";
        box.innerHTML =
            '<div class="ap-modal ap-login">' +
            '<div class="ap-head"><h3>🔒 Admin Login</h3><button type="button" class="ap-x" aria-label="Close">✕</button></div>' +
            '<form class="ap-login-form">' +
            '<label>Password<input type="password" name="pw" autocomplete="current-password" required></label>' +
            '<p class="ap-error" hidden></p>' +
            '<button type="submit" class="ap-submit">Login</button>' +
            "</form></div>";
        document.body.appendChild(box);

        var loginForm = box.querySelector(".ap-login-form");
        var error = box.querySelector(".ap-error");
        var fails = 0;

        box.querySelector(".ap-x").addEventListener("click", function () { box.remove(); });
        loginForm.elements.pw.focus();

        loginForm.addEventListener("submit", function (e) {
            e.preventDefault();
            var btn = loginForm.querySelector(".ap-submit");
            error.hidden = true;
            btn.disabled = true;
            sha256Hex(loginForm.elements.pw.value).then(function (hex) {
                if (hex === ADMIN_HASH) {
                    try { localStorage.setItem(SESSION_KEY, String(Date.now() + SESSION_MS)); } catch (err) {}
                    location.replace(cleanUrl());
                    return;
                }
                fails++;
                error.textContent = "Password thappu.";
                error.hidden = false;
                loginForm.reset();
                if (fails >= 5) {
                    error.textContent = "Neraya thadava thappu. 30 seconds apram try pannu.";
                    setTimeout(function () { btn.disabled = false; fails = 0; }, 30000);
                } else {
                    btn.disabled = false;
                }
            }).catch(function () {
                error.textContent = "Intha browser-la login velai seiyaadhu. https illa localhost-la open pannu.";
                error.hidden = false;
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

    function loadSaved() {
        try { return JSON.parse(localStorage.getItem(STORE_KEY)) || []; }
        catch (e) { return []; }
    }

    function saveAll(list) {
        try { localStorage.setItem(STORE_KEY, JSON.stringify(list)); return true; }
        catch (e) { return false; }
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
        var tags = (d.facilities || []).slice(0, 5).map(function (f) {
            return "<span>" + escapeHtml(f) + "</span>";
        }).join("");

        var img = d.image
            ? '<img class="ap-img" src="' + escapeHtml(d.image) + '" alt="' + escapeHtml(d.name) + '" loading="lazy">'
            : placeholderHtml(d.name);

        var rating = d.rating
            ? "<p>⭐ " + escapeHtml(d.rating) + (d.reviews ? " (" + escapeHtml(d.reviews) + ")" : "") + "</p>"
            : "";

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

    var fileKeys = Object.keys(places);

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

    if (!isAdmin) return;

    loadSaved().forEach(function (record) {
        var key = record.key;
        var btn = document.querySelector('.details-btn[data-place="' + key + '"]');
        var card = btn ? btn.closest(".filter-card") : null;
        if (!card) return;
        if (getComputedStyle(card).position === "static") card.style.position = "relative";

        var del = document.createElement("button");
        del.type = "button";
        del.className = "ap-del";
        del.textContent = "🗑 Delete";
        del.addEventListener("click", function (e) {
            e.preventDefault();
            e.stopPropagation();
            var inFile = fileKeys.indexOf(key) !== -1;
            var msg = 'Delete "' + places[key].name + '"?' + (inFile
                ? "\n\nIthu global-place-data.js-layum irukku. Andha file-la irundhu '" + key + "' entry-ya neeye remove pannanum."
                : "");
            if (!confirm(msg)) return;
            saveAll(loadSaved().filter(function (r) { return r.key !== key; }));
            location.reload();
        });
        var edit = document.createElement("button");
        edit.type = "button";
        edit.className = "ap-edit";
        edit.textContent = "✏️ Update";
        edit.addEventListener("click", function (e) {
            e.preventDefault();
            e.stopPropagation();
            if (fileKeys.indexOf(key) !== -1) {
                alert("Ithu global-place-data.js-layum irukku. Andha file-la '" + key + "' entry-ya neeye edit pannanum.");
                return;
            }
            var rec = loadSaved().filter(function (r) { return r.key === key; })[0];
            if (rec) openModal(rec);
        });

        var tools = document.createElement("div");
        tools.className = "ap-tools";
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
                !confirm("Ithu already GitHub file-la irukku. Intha local data-vaala overwrite pannalaama?")) return;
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
        tools.appendChild(edit);
        tools.appendChild(del);
        card.appendChild(tools);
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
        var key = base;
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
        var t = prompt("GitHub token paste pannu (Contents: Read and write permission venum):");
        if (!t) return "";
        t = t.trim();
        try { sessionStorage.setItem(TOKEN_KEY, t); } catch (e) {}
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
        if (!/^[A-Za-z0-9_]+$/.test(key)) throw new Error("Key thappu: " + key);
        var eol = text.indexOf("\r\n") !== -1 ? "\r\n" : "\n";
        var entry = entryText.split("\n").join(eol);
        var start = text.indexOf("const places");
        if (start === -1) throw new Error("const places file-la kaanom.");
        var closeMatch = /\r?\n\};/.exec(text.slice(start));
        if (!closeMatch) throw new Error("places object mudiyura idam kaanom.");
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
        if (!ghToken() && !askToken()) return Promise.reject(new Error("Token kudukkala."));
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
            status("✅ GitHub-la push aayiduchu. GitHub Pages-la live aaga 1-2 minutes aagum.");
            return true;
        }).catch(function (err) {
            if (err.status === 401) {
                try { sessionStorage.removeItem(TOKEN_KEY); } catch (e) {}
                status("❌ Token thappu illa expire aagiduchu. Thirumba try pannu.");
            } else if (err.status === 403 || err.status === 404) {
                status("❌ Intha token-ku repo write permission illa. (" + err.message + ")");
            } else if (err.status === 409 || err.status === 422) {
                status("❌ File matthavanga maathirukkanga. Page refresh panni thirumba try pannu. (" + err.message + ")");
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
    document.body.appendChild(openBtn);

    var logoutBtn = document.createElement("button");
    logoutBtn.type = "button";
    logoutBtn.className = "ap-logout";
    logoutBtn.textContent = "🚪 Logout";
    logoutBtn.addEventListener("click", function () {
        try { localStorage.removeItem(SESSION_KEY); } catch (e) {}
        try { sessionStorage.removeItem(TOKEN_KEY); } catch (e) {}
        location.replace(cleanUrl());
    });
    document.body.appendChild(logoutBtn);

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

    var editingKey = null;
    var modalTitle = overlay.querySelector(".ap-head h3");

    function openModal(record) {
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

    function readResized(file, maxSide, quality) {
        return new Promise(function (resolve, reject) {
            var reader = new FileReader();
            reader.onerror = reject;
            reader.onload = function () {
                var img = new Image();
                img.onerror = reject;
                img.onload = function () {
                    var scale = Math.min(1, maxSide / Math.max(img.width, img.height));
                    var canvas = document.createElement("canvas");
                    canvas.width = Math.round(img.width * scale);
                    canvas.height = Math.round(img.height * scale);
                    var ctx = canvas.getContext("2d");
                    ctx.fillStyle = "#fff";
                    ctx.fillRect(0, 0, canvas.width, canvas.height);
                    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                    resolve(canvas.toDataURL("image/jpeg", quality));
                };
                img.src = reader.result;
            };
            reader.readAsDataURL(file);
        });
    }

    function showResult(key, d, stored, fileData, downloads, edited) {
        var data = dataCode(key, fileData);

        result.innerHTML =
            "<p class=\"ap-ok\">" + (stored
                ? "✅ Place " + (edited ? "update" : "add") + " aayiduchu (" + escapeHtml(pageLabel(d.page)) + " page-la). Intha browser-la mattum theriyum."
                : "⚠️ Browser storage full / blocked. Keela irukkura code-a paste pannanum.") + "</p>" +
            '<button type="button" class="ap-publish">🚀 Publish to GitHub</button><p class="ap-gh-status"></p>' +
            "<p>Illa manual-ah: intha oru entry-ya mattum global-place-data.js-la (const places = { ... } kulla) paste pannu. HTML thevai illa.</p>" +
            '<textarea readonly rows="10" class="ap-data-code"></textarea>' +
            '<button type="button" class="ap-copy" data-target=".ap-data-code">Copy data entry</button>' +
            (downloads.length
                ? "<h4>Images</h4><p class=\"ap-note\">Intha images-ah download panni GitHub-la <b>" + IMAGE_FOLDER + "</b> folder-la upload pannu. File peru maathaadha, data entry-la adhe peru dhaan irukku.</p><div class=\"ap-downloads\"></div>"
                : "<p class=\"ap-note\">Image file-ah GitHub-la andha folder-la upload panna marakkaadha.</p>") +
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

            var list = loadSaved();
            var rec = { key: key, page: d.page, data: d };
            var at = -1;
            list.forEach(function (r, i) { if (r.key === key) at = i; });
            if (at >= 0) list[at] = rec; else list.push(rec);
            var stored = saveAll(list);

            showResult(key, d, stored, fileData, downloads, wasEditing);
            editingKey = null;
            form.reset();
            preview.hidden = true;
        }).catch(function () {
            alert("Image read aagala. Vera image try pannu.");
        }).then(function () {
            submitBtn.disabled = false;
            submitBtn.textContent = label;
        });
    });
})();