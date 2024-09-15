// Initialize Netlify Identity
document.addEventListener("DOMContentLoaded", () => {
  if (window.netlifyIdentity) {
    // Bind to Netlify Identity events
    netlifyIdentity.on("init", (user) => {
      if (user) {
        console.log("User logged in:", user);
        if (window.location.pathname === "/index.html") {
          window.location.href = "/pages/home.html"; // Redirect to homepage if logged in
        }
      } else {
        console.log("No user is logged in (guest mode)");
      }
    });

    netlifyIdentity.on("login", (user) => {
      console.log("Logged in as:", user);
      if (window.location.pathname === "/index.html") {
        window.location.href = "/pages/home.html"; // Redirect to homepage after login
      }
    });

    netlifyIdentity.on("logout", () => {
      console.log("User logged out");
      if (window.location.pathname !== "/index.html") {
        window.location.href = "../index.html"; // Redirect to login page after logout
      }
    });

    netlifyIdentity.on("error", (err) => console.error("Error:", err));

    // Handle login/signup buttons
    document.getElementById("loginButton").addEventListener("click", () => {
      netlifyIdentity.open("login");
    });

    document.getElementById("signupButton").addEventListener("click", () => {
      netlifyIdentity.open("signup");
    });

    // Handle sign-out button
    document.getElementById("signout-link").addEventListener("click", () => {
      if (netlifyIdentity.currentUser()) {
        netlifyIdentity.logout(); // Log out if user is logged in
      } else {
        window.location.href = "../index.html"; // Redirect to login page if no user is logged in
      }
    });
  } else {
    console.error("Netlify Identity is not available.");
  }
});
