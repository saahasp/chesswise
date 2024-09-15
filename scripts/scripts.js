// Initialize Netlify Identity
if (window.netlifyIdentity) {
  window.netlifyIdentity.on("init", (user) => {
    if (!user) {
      console.log("No user is logged in");
    } else {
      console.log("User logged in: ", user);
    }
  });

  window.netlifyIdentity.on("login", (user) => {
    console.log("Logged in as: ", user);
    window.location.href = "/pages/home.html"; // Redirect to homepage after login
  });

  window.netlifyIdentity.on("logout", () => {
    console.log("User logged out");
    window.location.href = "/"; // Redirect to login page after logout
  });
}

// Handle login/signup buttons
document.getElementById("loginButton").onclick = function () {
  window.netlifyIdentity.open("login");
};

document.getElementById("signupButton").onclick = function () {
  window.netlifyIdentity.open("signup");
};

document
  .getElementById("signout-link")
  .addEventListener("click", function (event) {
    event.preventDefault(); // Prevent the default link behavior
    netlifyIdentity.logout();
  });

// Optionally handle the logout event to perform additional actions like redirection
netlifyIdentity.on("logout", function () {
  console.log("User logged out");
  // Redirect to the homepage after logout
  window.location.href = "../index.html";
});
