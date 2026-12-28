import { register, renderNavigation } from "./auth.js";
import { attachMagneticTilt, initScrollChoreography } from "./motion.js";
import { initTheme } from "./theme.js";
import {
  clearFieldErrors,
  hideBanner,
  setFlash,
  showBanner,
  showFieldErrors,
} from "./utils.js";

const form = document.querySelector("#register-form");
const submitBtn = document.querySelector("#submit-btn");
const banner = document.querySelector("#auth-banner");
const passwordInput = document.querySelector("#password");
const strengthMeter = document.querySelector("#strength-meter");
const strengthLabel = document.querySelector("#strength-label");

initTheme();
initScrollChoreography();
renderNavigation();
attachMagneticTilt(document.querySelector("[data-auth-showcase]"), { maxTilt: 3.5 });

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

// Live Password Strength Meter
const evaluatePassword = (val) => {
  if (!val) return 0;
  let score = 0;
  if (val.length >= 6) score += 1;
  if (val.length >= 10 || (/[A-Z]/.test(val) && /[0-9]/.test(val))) score += 1;
  if (/[^A-Za-z0-9]/.test(val) && val.length >= 8) score += 1;
  return Math.max(1, Math.min(3, score));
};

passwordInput.addEventListener("input", () => {
  const val = passwordInput.value;
  if (!val) {
    strengthMeter.classList.add("hidden");
    return;
  }
  strengthMeter.classList.remove("hidden");
  const level = evaluatePassword(val);

  const colorMap = {
    1: "bg-fp-danger",
    2: "bg-fp-amber",
    3: "bg-fp-emerald",
  };
  const labelMap = {
    1: "Kekuatan: Lemah (tambahkan panjang atau angka)",
    2: "Kekuatan: Cukup baik",
    3: "Kekuatan: Kuat",
  };

  strengthMeter.querySelectorAll("[data-strength-bar]").forEach((bar) => {
    const idx = Number(bar.dataset.strengthBar);
    bar.className = `h-1 rounded-full transition-colors ${
      idx <= level ? colorMap[level] : "bg-fp-surface-raised"
    }`;
  });
  strengthLabel.textContent = labelMap[level];
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearFieldErrors(form);
  hideBanner(banner);

  const name = form.name.value.trim();
  const email = form.email.value.trim();
  const password = form.password.value;

  submitBtn.disabled = true;
  submitBtn.textContent = "Mendaftarkan...";

  try {
    await register(name, email, password);
    setFlash(
      "success",
      "Registrasi berhasil! Silakan masuk dengan akun barumu."
    );
    window.location.href = "./login.html";
  } catch (error) {
    if (error.status === 422 && error.body?.errors) {
      showFieldErrors(form, error.body.errors);
    } else {
      showBanner(banner, "error", error.message || "Registrasi gagal.");
    }
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "Buat Akun";
  }
});
