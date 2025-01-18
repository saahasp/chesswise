//Google Adsense
(function () {
  var adScript = document.createElement("script");
  adScript.async = true;
  adScript.src =
    "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-6151785310823663";
  adScript.crossOrigin = "anonymous";
  document.head.appendChild(adScript);
  // Ensure the script is only loaded once
  window.googleAdsenseLoaded = true;
})();

// Check if the script has already been loaded
if (!window.googleAdsenseLoaded) {
  document.write('<script src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-6151785310823663"><\/script>');
}

// Netlify Identity
document.addEventListener("DOMContentLoaded", () => {
  if (window.netlifyIdentity) {
    netlifyIdentity.on("init", (user) => {
      if (user) {
        console.log("User logged in:", user);
        if (window.location.pathname === "/index.html") {
          window.location.href = "/pages/home.html";
        }
      } else {
        console.log("No user is logged in (guest mode)");
      }
    });
    netlifyIdentity.on("login", (user) => {
      console.log("Logged in as:", user);
      if (window.location.pathname === "/index.html") {
        window.location.href = "/pages/home.html";
      }
    });
    netlifyIdentity.on("logout", () => {
      console.log("User logged out");
      if (window.location.pathname !== "/index.html") {
        window.location.href = "../index.html";
      }
    });
    netlifyIdentity.on("error", (err) => console.error("Error:", err));
    const loginButton = document.getElementById("loginButton");
    const signupButton = document.getElementById("signupButton");
    const signoutButton = document.getElementById("signout-link");
    if (loginButton) {
      loginButton.addEventListener("click", () => {
        netlifyIdentity.open("login");
      });
    }
    if (signupButton) {
      signupButton.addEventListener("click", () => {
        netlifyIdentity.open("signup");
      });
    }
    if (signoutButton) {
      signoutButton.addEventListener("click", () => {
        if (netlifyIdentity.currentUser()) {
          netlifyIdentity.logout();
        } else {
          window.location.href = "../index.html";
        }
      });
    }
  } else {
    console.error("Netlify Identity is not available.");
  }
});