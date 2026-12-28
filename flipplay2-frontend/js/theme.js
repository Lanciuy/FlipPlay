const THEME_STORAGE_KEY = "flipplay2_theme";

const SUN_ICON = `
  <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="4"></circle>
    <path d="M12 2v2"></path>
    <path d="M12 20v2"></path>
    <path d="m4.93 4.93 1.41 1.41"></path>
    <path d="m17.66 17.66 1.41 1.41"></path>
    <path d="M2 12h2"></path>
    <path d="M20 12h2"></path>
    <path d="m6.34 17.66-1.41 1.41"></path>
    <path d="m19.07 4.93-1.41 1.41"></path>
  </svg>
`;

const MOON_ICON = `
  <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"></path>
  </svg>
`;

export const getTheme = () => {
  const saved = localStorage.getItem(THEME_STORAGE_KEY);
  return saved === "light" ? "light" : "dark";
};

const syncToggleButtons = (theme, root = document) => {
  root.querySelectorAll("[data-theme-toggle]").forEach((btn) => {
    const isLight = theme === "light";
    btn.setAttribute("aria-pressed", String(isLight));
    btn.setAttribute(
      "aria-label",
      isLight ? "Beralih ke mode gelap" : "Beralih ke mode terang"
    );
    btn.setAttribute(
      "title",
      isLight ? "Mode Gelap (Obsidian)" : "Mode Terang (Paper)"
    );

    const iconSlot = btn.querySelector("[data-theme-icon]");
    if (iconSlot) {
      iconSlot.innerHTML = isLight ? MOON_ICON : SUN_ICON;
    } else {
      btn.innerHTML = isLight ? MOON_ICON : SUN_ICON;
    }

    const labelSlot = btn.querySelector("[data-theme-label]");
    if (labelSlot) {
      labelSlot.textContent = isLight ? "Mode Gelap" : "Mode Terang";
    }
  });
};

export const applyTheme = (theme) => {
  const resolved = theme === "light" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", resolved);
  localStorage.setItem(THEME_STORAGE_KEY, resolved);
  syncToggleButtons(resolved);
  return resolved;
};

export const toggleTheme = () => {
  const next = getTheme() === "dark" ? "light" : "dark";
  return applyTheme(next);
};

export const bindThemeToggleButtons = (root = document) => {
  syncToggleButtons(getTheme(), root);
  root.querySelectorAll("[data-theme-toggle]").forEach((btn) => {
    if (btn.dataset.themeBound === "true") return;
    btn.dataset.themeBound = "true";
    btn.addEventListener("click", () => {
      toggleTheme();
    });
  });
};

export const initTheme = () => {
  const theme = getTheme();
  document.documentElement.setAttribute("data-theme", theme);
  bindThemeToggleButtons(document);
  return theme;
};
