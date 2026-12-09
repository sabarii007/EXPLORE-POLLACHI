// Toggle button (hamburger menu) for the About page
document.addEventListener("DOMContentLoaded", function () {
    var menubtn = document.getElementById("menubtn");
    var navbar = document.getElementById("navbar");
    if (!menubtn || !navbar) return;

    menubtn.addEventListener("click", function () {
        navbar.classList.toggle("active");
        menubtn.textContent = navbar.classList.contains("active") ? "✕" : "☰";
    });

    navbar.querySelectorAll("a").forEach(function (link) {
        link.addEventListener("click", function () {
            navbar.classList.remove("active");
            menubtn.textContent = "☰";
        });
    });
});