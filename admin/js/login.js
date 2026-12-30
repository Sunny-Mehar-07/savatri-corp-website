(function () {
  "use strict";

  const form = document.getElementById("loginForm");
  const alertBox = document.getElementById("loginAlert");
  const btn = document.getElementById("loginBtn");

  function showError(msg) {
    alertBox.textContent = msg;
    alertBox.classList.add("show");
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    alertBox.classList.remove("show");
    const username = document.getElementById("username").value.trim();
    const password = document.getElementById("password").value;

    btn.disabled = true;
    btn.textContent = "Verifying...";

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.status === "authenticated") {
        window.location.href = "/admin/dashboard";
        return;
      }
      showError(data.error || "Invalid credentials. Please try again.");
    } catch (_err) {
      showError("Could not reach the server. Please verify the Flask backend is running.");
    } finally {
      btn.disabled = false;
      btn.textContent = "Secure Login";
    }
  });
})();
