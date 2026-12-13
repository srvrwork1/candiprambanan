(function () {
  "use strict";

  var form = document.getElementById("loginForm");
  var errorEl = document.getElementById("loginError");
  var submitBtn = document.getElementById("loginSubmit");
  if (!form) return;

  function showError(message) {
    if (!errorEl) return;
    errorEl.textContent = message;
    errorEl.hidden = false;
  }

  form.addEventListener("submit", async function (event) {
    event.preventDefault();
    errorEl.hidden = true;
    submitBtn.disabled = true;
    submitBtn.textContent = "Memproses…";

    var username = document.getElementById("loginUsername").value.trim();
    var password = document.getElementById("loginPassword").value;

    try {
      var res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ username: username, password: password })
      });
      var data = await res.json().catch(function () { return {}; });
      if (!res.ok) throw new Error(data.error || "Login gagal.");
      window.location.href = encodeURI("/sdnUUfcj^&76/mcvd&68KNc65");
    } catch (error) {
      showError(error.message || "Tidak dapat terhubung ke server.");
      submitBtn.disabled = false;
      submitBtn.textContent = "Masuk Dashboard";
    }
  });
})();
