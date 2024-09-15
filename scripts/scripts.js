// Initialize Netlify Identity
document.addEventListener("DOMContentLoaded", () => {
  if (window.netlifyIdentity) {
    // Bind to Netlify Identity events
    netlifyIdentity.on("init", (user) => {
      if (user) {
        console.log("User logged in:", user);
        // Redirect to homepage if user is already logged in and is on the index page
        if (window.location.pathname === "/index.html") {
          window.location.href = "/pages/home.html";
        }
      } else {
        console.log("No user is logged in (guest mode)");
      }
    });

    netlifyIdentity.on("login", (user) => {
      console.log("Logged in as:", user);
      // Redirect to homepage after login
      if (window.location.pathname === "/index.html") {
        window.location.href = "/pages/home.html";
      }
    });

    netlifyIdentity.on("logout", () => {
      console.log("User logged out");
      // Redirect to login page after logout
      if (window.location.pathname !== "/index.html") {
        window.location.href = "../index.html";
      }
    });

    netlifyIdentity.on("error", (err) => console.error("Error:", err));

    // Handle login/signup buttons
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
          netlifyIdentity.logout(); // Log out if user is logged in
        } else {
          window.location.href = "../index.html"; // Redirect to login page if no user is logged in
        }
      });
    }
  } else {
    console.error("Netlify Identity is not available.");
  }
});
