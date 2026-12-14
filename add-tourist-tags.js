#!/usr/bin/env node
/*
 * DB-la already irukkura 3 tourist places-ku card tags (🌊 Dam, 🌳 Nature ...) serkkum.
 * Old global-place-data.js venaam. Password mattum venum.
 *
 *   PowerShell:
 *     $env:ADMIN_PASSWORD="unga-password"
 *     node add-tourist-tags.js
 *
 * Node 18+ venum.
 */
const API = (process.env.API_URL || "https://explore-pollachi.onrender.com").replace(/\/+$/, "");
const PASSWORD = process.env.ADMIN_PASSWORD || "";

const TAGS = {
    aliyar: ["🌊 Dam", "🌳 Nature", "📷 View Point"],
    monkeyfalls: ["🌊 Waterfall", "🚶 Trekking", "🌳 Nature"],
    topslip: ["🐾 Wildlife", "🌳 Forest", "⛰️ Hills"]
};

if (!PASSWORD) {
    console.error("ADMIN_PASSWORD set pannala.");
    process.exit(1);
}
const headers = { "X-Admin-User": "admin", "X-Admin-Password": PASSWORD };

async function main() {
    console.log("Server: " + API + " (thoongi irundha 30-60 sec aagalaam...)");
    const login = await fetch(API + "/api/admins/login", { method: "POST", headers });
    if (!login.ok) throw new Error("Login fail: HTTP " + login.status);

    const res = await fetch(API + "/api/places", { headers });
    if (!res.ok) throw new Error("Places list edukka mudiyala: HTTP " + res.status);
    const list = await res.json();

    for (const key of Object.keys(TAGS)) {
        const rec = list.find((r) => r.key === key);
        if (!rec) { console.log("  ⚠ " + key + " DB-la illa (mudhalla seed-places.js run pannunga)"); continue; }
        const data = Object.assign({}, rec.data, { tags: TAGS[key] });
        const out = await fetch(API + "/api/places", {
            method: "POST",
            headers: Object.assign({ "Content-Type": "application/json" }, headers),
            body: JSON.stringify({ key: key, page: rec.page, data: data })
        });
        console.log((out.ok ? "  ✅ " : "  ❌ ") + key + (out.ok ? "" : " : HTTP " + out.status));
    }
}

main().catch((e) => { console.error("❌ " + e.message); process.exit(1); });
