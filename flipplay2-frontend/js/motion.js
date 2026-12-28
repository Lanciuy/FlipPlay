/**
 * Lightweight GPU-only motion & micro-interaction helpers for FlipPlay2.
 * Zero external dependencies; respects prefers-reduced-motion & touch devices.
 */

export const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export const supportsHover = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(hover: hover) and (pointer: fine)").matches;

/**
 * Scroll progress hairline, sticky header elevation, and IntersectionObserver reveals.
 */
export const syncHeaderScrollState = () => {
  const header = document.querySelector("header");
  if (!header) return;
  const scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
  const isHeroMode = document.body.dataset.heroMode === "true";

  header.classList.toggle("fp-header-scrolled", scrollTop > 12);

  if (isHeroMode && scrollTop < 36) {
    header.classList.add("fp-nav-transparent");
    header.classList.remove("fp-nav-solid");
  } else {
    header.classList.remove("fp-nav-transparent");
    header.classList.add("fp-nav-solid");
  }
};

export const initScrollChoreography = () => {
  if (!document.querySelector(".fp-top-progress")) {
    const bar = document.createElement("div");
    bar.className = "fp-top-progress";
    bar.setAttribute("aria-hidden", "true");
    document.body.prepend(bar);
  }

  let ticking = false;

  const updateScroll = () => {
    ticking = false;
    const scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
    const maxScroll = Math.max(
      1,
      document.documentElement.scrollHeight - window.innerHeight
    );
    const ratio = Math.min(1, Math.max(0, scrollTop / maxScroll));
    document.documentElement.style.setProperty("--scroll-progress", ratio.toFixed(4));
    syncHeaderScrollState();
  };

  const onScroll = () => {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(updateScroll);
    }
  };

  if (!document.body.dataset.fpScrollBound) {
    document.body.dataset.fpScrollBound = "true";
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
  }
  updateScroll();

  const revealTargets = document.querySelectorAll("[data-reveal]");
  if (revealTargets.length === 0) return;

  if (prefersReducedMotion() || !("IntersectionObserver" in window)) {
    revealTargets.forEach((el) => el.classList.add("is-visible"));
    return;
  }

  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          io.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12, rootMargin: "0px 0px -30px 0px" }
  );

  revealTargets.forEach((el) => {
    el.classList.add("fp-reveal");
    io.observe(el);
  });
};

/**
 * Sliding pill indicator for tab/filter tracks.
 * Returns { update(instant?: boolean) }.
 */
export const attachSlidingIndicator = (
  trackEl,
  activeSelector,
  pillClass = "rounded-lg bg-fp-accent"
) => {
  if (!trackEl) return { update: () => {} };

  trackEl.classList.add("fp-sliding-track");
  let pill = trackEl.querySelector(".fp-sliding-pill");
  if (!pill) {
    pill = document.createElement("span");
    pill.setAttribute("aria-hidden", "true");
    pill.className = `fp-sliding-pill ${pillClass}`;
    trackEl.prepend(pill);
  }

  const update = (instant = false) => {
    const active = trackEl.querySelector(activeSelector);
    if (!active || active.offsetWidth === 0) {
      pill.style.opacity = "0";
      return;
    }

    const left = active.offsetLeft;
    const width = active.offsetWidth;
    const top = active.offsetTop;
    const height = active.offsetHeight;

    if (instant || prefersReducedMotion()) {
      const prevTransition = pill.style.transition;
      pill.style.transition = "none";
      pill.style.opacity = "1";
      pill.style.width = `${width}px`;
      pill.style.height = `${height}px`;
      pill.style.top = `${top}px`;
      pill.style.bottom = "auto";
      pill.style.transform = `translate3d(${left}px, 0, 0)`;
      void pill.offsetWidth;
      pill.style.transition = prevTransition;
    } else {
      pill.style.opacity = "1";
      pill.style.width = `${width}px`;
      pill.style.height = `${height}px`;
      pill.style.top = `${top}px`;
      pill.style.bottom = "auto";
      pill.style.transform = `translate3d(${left}px, 0, 0)`;
    }
  };

  if ("ResizeObserver" in window) {
    const ro = new ResizeObserver(() => update(true));
    ro.observe(trackEl);
  }

  window.requestAnimationFrame(() => update(true));
  return { update };
};

/**
 * Subtle magnetic 3D tilt for hero/modal poster cards (fine pointers only).
 */
export const attachMagneticTilt = (el, { maxTilt = 5 } = {}) => {
  if (!el || prefersReducedMotion() || !supportsHover()) return;
  if (el.dataset.fpTiltBound === "true") return;
  el.dataset.fpTiltBound = "true";

  el.classList.add("fp-tilt-card");
  let glare = el.querySelector(".fp-tilt-glare");
  if (!glare) {
    glare = document.createElement("span");
    glare.className = "fp-tilt-glare";
    glare.setAttribute("aria-hidden", "true");
    el.appendChild(glare);
  }

  let rafId = null;
  let lastEvent = null;

  const applyTilt = () => {
    rafId = null;
    if (!lastEvent) return;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const px = Math.min(1, Math.max(0, (lastEvent.clientX - rect.left) / rect.width));
    const py = Math.min(1, Math.max(0, (lastEvent.clientY - rect.top) / rect.height));
    const rotY = (px - 0.5) * maxTilt * 2;
    const rotX = (0.5 - py) * maxTilt * 2;

    el.style.transform = `perspective(900px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) scale3d(1.015, 1.015, 1.015)`;
    glare.style.setProperty("--gx", `${(px * 100).toFixed(1)}%`);
    glare.style.setProperty("--gy", `${(py * 100).toFixed(1)}%`);
  };

  el.addEventListener("pointermove", (e) => {
    lastEvent = e;
    if (!rafId) rafId = window.requestAnimationFrame(applyTilt);
  });

  el.addEventListener("pointerleave", () => {
    lastEvent = null;
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
    el.style.transform = "";
  });
};

/**
 * Delegated pointer-tracked rim sheen across a container of cards.
 */
export const attachCardPointerGlow = (containerEl, cardSelector = "[data-open-detail]") => {
  if (!containerEl || prefersReducedMotion() || !supportsHover()) return;
  if (containerEl.dataset.fpGlowBound === "true") return;
  containerEl.dataset.fpGlowBound = "true";

  let rafId = null;
  let pending = null;

  containerEl.addEventListener(
    "pointermove",
    (e) => {
      const card = e.target.closest(cardSelector);
      if (!card || !containerEl.contains(card)) return;
      pending = { card, x: e.clientX, y: e.clientY };
      if (!rafId) {
        rafId = window.requestAnimationFrame(() => {
          rafId = null;
          if (!pending) return;
          const rect = pending.card.getBoundingClientRect();
          pending.card.style.setProperty("--mx", `${(pending.x - rect.left).toFixed(1)}px`);
          pending.card.style.setProperty("--my", `${(pending.y - rect.top).toFixed(1)}px`);
        });
      }
    },
    { passive: true }
  );
};

/**
 * Staggered crisp card entrance on filter/sort/page/view transitions.
 */
export const staggerReveal = (
  containerEl,
  selector,
  { stepMs = 30, maxDelayMs = 240 } = {}
) => {
  if (!containerEl || prefersReducedMotion()) return;
  const items = containerEl.querySelectorAll(selector);
  items.forEach((el, idx) => {
    el.classList.remove("fp-stagger-item");
    el.style.setProperty("--fp-delay", `${Math.min(idx * stepMs, maxDelayMs)}ms`);
    void el.offsetWidth;
    el.classList.add("fp-stagger-item");
  });
};

/**
 * Smooth cubic-out numeric count-up for KPI metrics.
 */
export const animateCountUp = (
  el,
  targetValue,
  { decimals = 0, duration = 520, suffix = "" } = {}
) => {
  if (!el) return;
  const end = Number(targetValue);
  if (!Number.isFinite(end)) return;

  if (prefersReducedMotion()) {
    el.textContent = `${end.toFixed(decimals)}${suffix}`;
    return;
  }

  const start = 0;
  const startTime = performance.now();

  const tick = (now) => {
    const t = Math.min(1, (now - startTime) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    const val = start + (end - start) * eased;
    el.textContent = `${val.toFixed(decimals)}${suffix}`;
    if (t < 1) {
      window.requestAnimationFrame(tick);
    } else {
      el.textContent = `${end.toFixed(decimals)}${suffix}`;
    }
  };

  window.requestAnimationFrame(tick);
};

/**
 * Spring pop micro-feedback (e.g. bookmark toggle or +1 progress).
 */
export const triggerPop = (el) => {
  if (!el || prefersReducedMotion()) return;
  el.classList.remove("fp-pop");
  void el.offsetWidth;
  el.classList.add("fp-pop");
};

/**
 * Smooth exit animation for modal/dialog overlays before removal or hiding.
 */
export const animateExitAndRemove = (overlayEl, panelEl, onDone, delayMs = 175) => {
  if (!overlayEl || prefersReducedMotion()) {
    onDone?.();
    return;
  }
  overlayEl.classList.remove("fp-backdrop-enter");
  overlayEl.classList.add("fp-backdrop-out");
  if (panelEl) {
    panelEl.classList.remove("fp-modal-enter");
    panelEl.classList.add("fp-modal-out");
  }
  window.setTimeout(() => {
    overlayEl.classList.remove("fp-backdrop-out");
    if (panelEl) panelEl.classList.remove("fp-modal-out");
    onDone?.();
  }, delayMs);
};
