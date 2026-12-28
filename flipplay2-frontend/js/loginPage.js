import { login, renderNavigation } from "./auth.js";
import { attachMagneticTilt, initScrollChoreography } from "./motion.js";
import { initTheme } from "./theme.js";
import { showToast } from "./toast.js";
import {
  clearFieldErrors,
  consumeFlash,
  hideBanner,
  setFlash,
  showBanner,
  showFieldErrors,
} from "./utils.js";

const form = document.querySelector("#login-form");
const submitBtn = document.querySelector("#submit-btn");
const banner = document.querySelector("#auth-banner");

initTheme();
initScrollChoreography();
renderNavigation();
attachMagneticTilt(document.querySelector("[data-auth-showcase]"), { maxTilt: 3.5 });

const flash = consumeFlash();
if (flash) {
  showBanner(banner, flash.type, flash.message);
}

// Show / Hide Password Toggle
document.querySelectorAll("[data-toggle-password]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const input = document.getElementById(btn.dataset.togglePassword);
    if (!input) return;
    const isPassword = input.type === "password";
    input.type = isPassword ? "text" : "password";
    btn.setAttribute("aria-label", isPassword ? "Sembunyikan password" : "Tampilkan password");
    btn.classList.toggle("text-fp-accent", isPassword);
  });
});

// 1-Click Demo Autofill
document.querySelectorAll("[data-demo-email]").forEach((btn) => {
  btn.addEventListener("click", () => {
    form.email.value = btn.dataset.demoEmail || "";
    form.password.value = btn.dataset.demoPass || "";
    clearFieldErrors(form);
    showToast("info", `Kredensial ${btn.dataset.demoEmail} siap digunakan.`);
    submitBtn.focus();
  });
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearFieldErrors(form);
  hideBanner(banner);

  const email = form.email.value.trim();
  const password = form.password.value;

  submitBtn.disabled = true;
  submitBtn.textContent = "Memproses...";

  try {
    const result = await login(email, password);
    setFlash("success", `Selamat datang kembali, ${result.user.name}.`);
    if (result.user.role === "creator") {
      window.location.href = "./creator-studio.html";
    } else {
      window.location.href = "./index.html";
    }
  } catch (error) {
    if (error.status === 422 && error.body?.errors) {
      showFieldErrors(form, error.body.errors);
    } else {
      showBanner(banner, "error", error.message || "Email atau password salah.");
    }
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "Masuk";
  }
});
