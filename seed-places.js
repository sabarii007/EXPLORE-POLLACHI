#!/usr/bin/env node
/*
 * global-place-data.js-la irukkura ella places-aiyum backend API-ku (DB-ku) anuppum script.
 *
 * Run panra idam: unga website folder (global-place-data.js + *.html irukkura idam)
 *
 *   Dry run (server-ku onnum anuppaadhu, seed-places.json mattum ezhudhum):
 *     node seed-places.js --dry
 *
 *   Nijama anuppa:
 *     ADMIN_PASSWORD="unga-main-admin-password" node seed-places.js
 *
 *   Windows PowerShell:
 *     $env:ADMIN_PASSWORD="unga-password"; node seed-places.js
 *
 *   Options:
 *     --api=https://explore-pollachi.onrender.com   (default idhu thaan)
 *     --force      server-la already irukkura keys-aiyum overwrite pannum
 *
 * Node 18+ venum (fetch built-in).
 */
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const args = process.argv.slice(2);
const flag = (n) => args.includes("--" + n);
const opt = (n, d) => {
    const a = args.find((x) => x.startsWith("--" + n + "="));
    return a ? a.split("=").slice(1).join("=") : d;
};

const API = opt("api", "https://explore-pollachi.onrender.com").replace(/\/+$/, "");
const DRY = flag("dry");
const FORCE = flag("force");
const PASSWORD = process.env.ADMIN_PASSWORD || "";
const DIR = process.cwd();

// category -> page (explicit page / html scan-ku appuram fallback)
const CATEGORY_PAGE = {
    "Theater": "entertainment.html",
    "Theatre": "entertainment.html",
    "Hotel & Restaurant": "hotel.html",
    "Restaurant": "hotel.html",
    "Cafe": "cafe.html",
    "Tourist Place": "place.html",
    "College": "education.html",
    "Education": "education.html",
    "Shopping": "shopping.html",
    "Supermarket": "shopping.html",
    "Textiles": "shopping.html",
    "Hospital": "hospital.html",
    "Government Hospital": "hospital.html",
    "ENT Hospital": "hospital.html",
    "Multi Speciality Hospital": "hospital.html",
    "Bank": "banking.html",
    "Post Office": "banking.html",
    "Transport": "transport.html",
    "Railway Station": "transport.html",
    "Tours & Travels": "transport.html",
    "Auto Stand": "transport.html",
    "Government Office": "government.html",
    "Government Service": "government.html",
    "Repair & Maintenance": "repair.html",
    "Petrol Pump": "essential-services.html",
    "Auto LPG Station": "essential-services.html"
};

// ---------- 1. global-place-data.js padikkum ----------
function loadPlaces(file) {
    const ctx = {};
    vm.createContext(ctx);
    vm.runInContext(fs.readFileSync(file, "utf8") + "\n;this.__places = places;", ctx);
    return ctx.__places || {};
}
// Default: global-place-data.js. Adhu already DB version-aa maathitta (places kaali),
// global-place-data.old.js-ai try pannum. --file=xxx.js kuduthaalum aagum.
const candidates = opt("file", "") ? [opt("file", "")] : ["global-place-data.js", "global-place-data.old.js"];
let places = {};
let usedFile = "";
for (const c of candidates) {
    const f = path.join(DIR, c);
    if (!fs.existsSync(f)) continue;
    try { places = loadPlaces(f); } catch (e) { places = {}; }
    if (Object.keys(places).length) { usedFile = c; break; }
}
if (!usedFile) {
    console.error("Places data irukkura file kaanom. Old data file (global-place-data.old.js) website folder-la vainga, illa --file=<name> kudunga.");
    process.exit(1);
}
console.log("Data file: " + usedFile);

// ---------- 2. html files-la data-place scan ----------
const keyPages = {};
fs.readdirSync(DIR).filter((f) => f.endsWith(".html")).forEach((f) => {
    const html = fs.readFileSync(path.join(DIR, f), "utf8");
    const re = /data-place="([^"]+)"/g;
    let m;
    while ((m = re.exec(html))) (keyPages[m[1]] = keyPages[m[1]] || []).push(f);
});

// Card-la irukkura tag chips (🌊 Dam, 🌳 Nature ...) HTML-la irundhu edukkum
const keyTags = {};
function clean(t) {
    return t.replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
}
fs.readdirSync(DIR).filter((f) => f.endsWith(".html")).forEach((f) => {
    const html = fs.readFileSync(path.join(DIR, f), "utf8");
    const re = /data-place="([^"]+)"/g;
    let m;
    while ((m = re.exec(html))) {
        const before = html.slice(0, m.index);
        const start = Math.max(before.lastIndexOf('class="filter-card"'), before.lastIndexOf('class="item"'));
        if (start === -1) continue;
        const seg = before.slice(start);
        const box = /<(?:section|nav)[^>]*class="(?:category|card-option)"[^>]*>([\s\S]*?)<\/(?:section|nav)>/.exec(seg);
        if (!box) continue;
        const tags = [];
        const sp = /<span[^>]*>([\s\S]*?)<\/span>/g;
        let t;
        while ((t = sp.exec(box[1]))) { const c = clean(t[1]); if (c) tags.push(c); }
        if (tags.length) (keyTags[m[1]] = keyTags[m[1]] || {})[f] = tags;
    }
});

function pageFor(key, p) {
    if (p.page) return p.page;
    const pages = keyPages[key] || [];
    const specific = pages.filter((f) => f !== "index.html" && f !== "service.html");
    if (specific.length) return specific[0];
    if (CATEGORY_PAGE[p.category]) return CATEGORY_PAGE[p.category];
    if (pages.length) return pages[0];
    return "";
}

// ---------- 3. records ready pannum ----------
const records = [];
const problems = [];
Object.keys(places).forEach((key) => {
    const p = places[key];
    if (!/^[A-Za-z0-9_]+$/.test(key)) { problems.push(key + ": key-la thappu characters"); return; }
    const page = pageFor(key, p);
    if (!page) { problems.push(key + ": entha page-nu theriyala (category: " + p.category + ")"); return; }
    const extra = { page };
    const byFile = keyTags[key] || {};
    const tags = byFile[page] || byFile[Object.keys(byFile).filter((x) => x !== "index.html")[0]] || byFile["index.html"];
    if (!p.tags && tags) extra.tags = tags;
    records.push({ key, page, data: Object.assign({}, p, extra) });
});

fs.writeFileSync(path.join(DIR, "seed-places.json"), JSON.stringify(records, null, 2));
console.log("Places in file: " + Object.keys(places).length + " | ready: " + records.length);
records.forEach((r) => console.log("  " + r.key.padEnd(24) + " -> " + r.page));
problems.forEach((x) => console.warn("  ⚠ " + x));

if (DRY) {
    console.log("\nDry run mudinjidhu. seed-places.json ezhudhiyachu. Server-ku onnum anuppala.");
    process.exit(0);
}

// ---------- 4. server-ku anuppum ----------
if (!PASSWORD) {
    console.error("\nADMIN_PASSWORD set pannala. Example: ADMIN_PASSWORD=xxxx node seed-places.js");
    process.exit(1);
}
const headers = { "X-Admin-User": "admin", "X-Admin-Password": PASSWORD };

async function jsonOrNull(res) { try { return await res.json(); } catch (e) { return null; } }

async function main() {
    console.log("\nServer: " + API + " (Render free plan thoongi irundha 30-60 sec aagalaam...)");
    const login = await fetch(API + "/api/admins/login", { method: "POST", headers });
    const lj = await jsonOrNull(login);
    if (!login.ok) throw new Error("Login fail: " + ((lj && lj.message) || login.status));
    if (!lj || lj.role !== "main") throw new Error("Main admin login aagala (role: " + (lj && lj.role) + ")");

    const listRes = await fetch(API + "/api/places", { headers });
    if (!listRes.ok) throw new Error("Places list edukka mudiyala: HTTP " + listRes.status);
    const onServer = new Set((await listRes.json()).map((x) => x.key));
    console.log("Server-la already irukkura places: " + onServer.size);

    let added = 0, skipped = 0, failed = 0;
    for (const r of records) {
        if (onServer.has(r.key) && !FORCE) { skipped++; continue; }
        const res = await fetch(API + "/api/places", {
            method: "POST",
            headers: Object.assign({ "Content-Type": "application/json" }, headers),
            body: JSON.stringify(r)
        });
        if (res.ok) { added++; console.log("  ✅ " + r.key); }
        else {
            failed++;
            const j = await jsonOrNull(res);
            console.log("  ❌ " + r.key + " : " + ((j && j.message) || res.status));
        }
    }
    console.log("\nMudinjidhu. Added/updated: " + added + " | Skipped (already irukku): " + skipped + " | Failed: " + failed);
    if (failed) process.exitCode = 1;
}

main().catch((e) => { console.error("\n❌ " + e.message); process.exit(1); });