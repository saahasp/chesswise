// Apply the saved (or system) theme before first paint to avoid a flash.
// Loaded as a blocking external script so it works under a strict CSP.
(function () {
  try {
    var t = JSON.parse(localStorage.getItem("chesswise:theme") || "null");
    if (t !== "light" && t !== "dark") t = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    document.documentElement.dataset.theme = t;
  } catch (e) {
    document.documentElement.dataset.theme = "light";
  }
})();
