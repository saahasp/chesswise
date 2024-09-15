// Initialize Netlify Identity
if (window.netlifyIdentity) {
  // Ensure that we only set up event listeners once
  window.netlifyIdentity.on("init", (user) => {
    if (!user) {
      console.log("No user is logged in (guest mode)");
    } else {
      console.log("User logged in: ", user);
      // Redirect if already logged in
      if (window.location.pathname === "/pages/home.html") {
        // User is already on the home page, no need to redirect
      } else {
        window.location.href = "/pages/home.html"; // Redirect to homepage after login
      }
    }
  });

  window.netlifyIdentity.on("login", (user) => {
    console.log("Logged in as: ", user);
    // Only redirect if not already on the home page
    if (window.location.pathname !== "/pages/home.html") {
      window.location.href = "/pages/home.html"; // Redirect to homepage after login
    }
  });

  window.netlifyIdentity.on("logout", () => {
    console.log("User logged out");
    // Only redirect if not already on the index page
    if (window.location.pathname !== "/index.html") {
      window.location.href = "../index.html"; // Redirect to login page after logout
    }
  });
}

// Handle login/signup buttons
document.getElementById("loginButton").onclick = function () {
  window.netlifyIdentity.open("login");
};

document.getElementById("signupButton").onclick = function () {
  window.netlifyIdentity.open("signup");
};

// Handle sign-out button for both guests and logged-in users
document.getElementById("signout-link").addEventListener("click", function () {
  if (window.netlifyIdentity && window.netlifyIdentity.currentUser()) {
    // If user is logged in, log them out
    window.netlifyIdentity.logout();
  } else {
    // If no user is logged in (guest mode), simply redirect to index.html
    window.location.href = "../index.html";
  }
});
