
const categoryLabels = {
    "Theatre": ["Opening Hours", "Ticket Price", "Best Time to Visit"],
    "Hotel & Restaurant": ["Timings", "Price", "Best Time to Visit"],
    "Tourist Place": ["Opening Hours", "Entry Fee", "Best Time to Visit"],
    "College": ["Timings", "Admission", "Best Time to Visit"],
    "Shopping": ["Timings", "Entry", "Best Time to Visit"],
    "Hospital": ["Open", "Emergency", "Specialities"],
    "Service": ["Timings", "Phone", "Services"],
    "Restaurant": ["Timings", "Price", "Food Type"],

    "Cafe": ["Opening Hours", "Price", "Best Time to Visit"],
    "Education": ["Opening Hours", "Admission", "Courses"],
    "Petrol Pump": ["Opening Hours", "Fuel Types", "Facilities"],
    "Auto LPG Station": ["Opening Hours", "Fuel Type", "Facilities"],
    "Bank": ["Bank Timings", "Account Services", "Customer Care"],
    "Post Office": ["Opening Hours", "Postal Services", "Contact"],
    "Transport": ["Service Timings", "Ticket / Fare", "Facilities"],
    "Railway Station": ["Station Timings", "Train Services", "Facilities"],
    "Tours & Travels": ["Opening Hours", "Travel Packages", "Contact"],
    "Auto Stand": ["Availability", "Fare", "Service Type"],
    "Police Station": ["Availability", "Emergency Contact", "Services"],
    "Government Hospital": ["Opening Hours", "Emergency", "Medical Services"],
    "Government Office": ["Office Timings", "Contact", "Public Services"],
    "Government Service": ["Service Timings", "Contact", "Available Services"],
    "Multi Speciality Hospital": ["Opening Hours", "Emergency", "Specialities"],
    "ENT Hospital": ["Opening Hours", "Consultation", "Specialities"],
    "Supermarket": ["Opening Hours", "Products", "Facilities"],
    "Textiles": ["Opening Hours", "Collections", "Facilities"]
};

const places = {};

(function () {
    var STORE_KEY = "customPlaces";
    var PROD_API = "https://explore-pollachi.onrender.com";
    var API_URL = ["localhost", "127.0.0.1"].indexOf(location.hostname) !== -1
        ? "http://localhost:8080" : PROD_API;

    function sess(k) {
        try { return sessionStorage.getItem(k) || ""; } catch (e) { return ""; }
    }

    var isAdmin = !!(sess("apAdminRole") && sess("apAdminPw"));

    function readCache() {
        try {
            var v = JSON.parse(localStorage.getItem(STORE_KEY));
            return Array.isArray(v) ? v : [];
        } catch (e) { return []; }
    }

    // 1. Cache-la irundhu places fill (synchronous - mathha scripts-ku munnadi)
    readCache().forEach(function (r) {
        if (!r || !r.key || !r.data) return;
        if (r.status === "PENDING" && !isAdmin) return;
        places[r.key] = Object.assign({}, r.data, { page: r.data.page || r.page });
    });

    // 2. Background-la API-la irundhu refresh
    if (!API_URL || typeof fetch !== "function") return;

    var headers = {};
    if (sess("apAdminPw")) {
        headers["X-Admin-User"] = sess("apAdminUser");
        headers["X-Admin-Password"] = sess("apAdminPw");
    }

    fetch(API_URL + "/api/places", { headers: headers }).then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
    }).then(function (list) {
        if (!Array.isArray(list)) return;
        var fresh = JSON.stringify(list);
        if (fresh === JSON.stringify(readCache())) return;
        try { localStorage.setItem(STORE_KEY, fresh); } catch (e) { return; }

        // reload loop varaama: 5 sec-kulla thirumba reload pannaadhu
        var last = Number(sess("placesReloadAt")) || 0;
        if (Date.now() - last < 5000) return;
        try { sessionStorage.setItem("placesReloadAt", String(Date.now())); } catch (e) {}
        location.reload();
    }).catch(function (err) {
        console.warn("Places API connect aagala:", err.message);
    });
})();