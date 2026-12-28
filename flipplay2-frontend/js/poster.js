import { escapeHTML, parseGenres, typeBadgeLabel } from "./utils.js";

/**
 * 6 palet poster editorial filmik (matte print, bebas neon/ungu AI).
 */
const POSTER_PALETTES = [
  { bg: "#1c1213", bg2: "#3b1d1b", ink: "#f4ede4", accent: "#e55b3c", rule: "rgba(244,237,228,0.22)" },
  { bg: "#111b17", bg2: "#1e352b", ink: "#f2efe6", accent: "#d8a94a", rule: "rgba(242,239,230,0.2)" },
  { bg: "#141820", bg2: "#252e3c", ink: "#f3f0e8", accent: "#e09f3e", rule: "rgba(243,240,232,0.2)" },
  { bg: "#211610", bg2: "#42281a", ink: "#f5ece0", accent: "#e27a44", rule: "rgba(245,236,224,0.22)" },
  { bg: "#191716", bg2: "#2e2a26", ink: "#f4efe6", accent: "#d4503a", rule: "rgba(244,239,230,0.2)" },
  { bg: "#101c1f", bg2: "#1c363b", ink: "#f1efe8", accent: "#e0a548", rule: "rgba(241,239,232,0.2)" },
];

const hashString = (str) => {
  let h = 2166136261;
  const s = String(str || "flipplay2");
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
};

export const getPosterPalette = (item) => {
  const hash = hashString(item?.title || item?.id || "flipplay2");
  return POSTER_PALETTES[hash % POSTER_PALETTES.length];
};

/**
 * Artwork SVG editorial berbeda untuk tiap tipe media (Anime / Manga / Drama / Light Novel).
 */
const renderTypeMotifSVG = (type, accent, rule, uid = "0") => {
  if (type === "anime") {
    return `<svg class="pointer-events-none absolute inset-0 h-full w-full opacity-55" viewBox="0 0 200 300" preserveAspectRatio="none" aria-hidden="true">
      <circle cx="144" cy="116" r="66" fill="none" stroke="${accent}" stroke-width="0.9" opacity="0.48"/>
      <circle cx="144" cy="116" r="44" fill="none" stroke="${rule}" stroke-width="0.7"/>
      <circle cx="144" cy="116" r="22" fill="${accent}" opacity="0.14"/>
      <line x1="144" y1="34" x2="144" y2="198" stroke="${rule}" stroke-width="0.5"/>
      <line x1="62" y1="116" x2="200" y2="116" stroke="${rule}" stroke-width="0.5"/>
    </svg>`;
  }

  if (type === "manga") {
    const patternId = `fp-halftone-${uid}`;
    return `<svg class="pointer-events-none absolute inset-0 h-full w-full opacity-55" viewBox="0 0 200 300" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <pattern id="${patternId}" x="0" y="0" width="8" height="8" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1" fill="${accent}" opacity="0.28"/>
        </pattern>
      </defs>
      <rect x="116" y="18" width="68" height="92" fill="url(#${patternId})" opacity="0.7"/>
      <path d="M0 198 L200 132" stroke="${accent}" stroke-width="1.2" opacity="0.4"/>
      <path d="M0 212 L200 146" stroke="${rule}" stroke-width="0.7"/>
      <rect x="16" y="42" width="168" height="216" fill="none" stroke="${rule}" stroke-width="0.6"/>
    </svg>`;
  }

  if (type === "film") {
    return `<svg class="pointer-events-none absolute inset-0 h-full w-full opacity-55" viewBox="0 0 200 300" preserveAspectRatio="none" aria-hidden="true">
      <rect x="22" y="18" width="156" height="264" fill="none" stroke="${rule}" stroke-width="0.7"/>
      <rect x="34" y="68" width="132" height="58" fill="${accent}" opacity="0.08" stroke="${accent}" stroke-width="0.8"/>
      <path d="M12 36h6v10h-6zM12 66h6v10h-6zM12 96h6v10h-6zM12 126h6v10h-6zM12 156h6v10h-6zM12 186h6v10h-6zM12 216h6v10h-6zM12 246h6v10h-6z" fill="${rule}" opacity="0.7"/>
      <path d="M182 36h6v10h-6zM182 66h6v10h-6zM182 96h6v10h-6zM182 126h6v10h-6zM182 156h6v10h-6zM182 186h6v10h-6zM182 216h6v10h-6zM182 246h6v10h-6z" fill="${rule}" opacity="0.7"/>
    </svg>`;
  }

  if (type === "drama") {
    return `<svg class="pointer-events-none absolute inset-0 h-full w-full opacity-55" viewBox="0 0 200 300" preserveAspectRatio="none" aria-hidden="true">
      <rect x="20" y="78" width="160" height="72" fill="none" stroke="${accent}" stroke-width="0.9" opacity="0.42"/>
      <rect x="26" y="84" width="148" height="60" fill="${accent}" opacity="0.06"/>
      <line x1="20" y1="228" x2="180" y2="228" stroke="${rule}" stroke-width="0.7"/>
      <path d="M24 234v6M44 234v6M64 234v6M84 234v6M104 234v6M124 234v6M144 234v6M164 234v6" stroke="${rule}" stroke-width="0.7"/>
    </svg>`;
  }

  // light_novel
  return `<svg class="pointer-events-none absolute inset-0 h-full w-full opacity-55" viewBox="0 0 200 300" preserveAspectRatio="none" aria-hidden="true">
    <rect x="30" y="48" width="140" height="196" fill="none" stroke="${rule}" stroke-width="0.7"/>
    <line x1="42" y1="48" x2="42" y2="244" stroke="${rule}" stroke-width="0.5"/>
    <path d="M138 48v42l-10-8-10 8V48" fill="${accent}" opacity="0.28"/>
    <line x1="56" y1="210" x2="154" y2="210" stroke="${accent}" stroke-width="0.7" opacity="0.4"/>
  </svg>`;
};

const renderTypographicPoster = (item, { size = "card", hidden = false } = {}) => {
  const palette = getPosterPalette(item);
  const uid = `${item?.id ?? hashString(item?.title)}-${size}`;
  const motif = renderTypeMotifSVG(item.type, palette.accent, palette.rule, uid);
  const primaryGenre = parseGenres(item.genre)[0] || "Editorial";
  const year = item.release_year ? String(item.release_year) : "—";
  const rating = Number(item.rating ?? 0).toFixed(1);
  const safeTitle = escapeHTML(item.title || "Untitled");
  const safeType = escapeHTML(typeBadgeLabel(item.type));
  const safeGenre = escapeHTML(primaryGenre.toUpperCase());

  if (size === "thumb") {
    return `
      <div
        class="${hidden ? "hidden" : "flex"} relative h-full w-full flex-col items-center justify-center p-1.5 text-center select-none"
        style="background: linear-gradient(155deg, ${palette.bg} 0%, ${palette.bg2} 100%); color: ${palette.ink};"
      >
        <span class="absolute inset-y-0 left-0 w-1" style="background-color: ${palette.accent}; opacity: 0.75;"></span>
        <span class="font-display line-clamp-2 pl-0.5 text-[9px] leading-tight font-semibold tracking-tight">${escapeHTML((item.title || "?").slice(0, 14))}</span>
      </div>
    `;
  }

  const isHero = size === "hero" || size === "modal";
  const titleSizeClass = isHero
    ? "text-2xl sm:text-3xl leading-[1.06]"
    : "text-lg sm:text-xl leading-[1.1]";
  const padClass = isHero ? "pl-7 pr-6 py-6" : "pl-5 pr-4 py-4";

  return `
    <div
      class="${hidden ? "hidden" : "flex"} fp-poster-grid relative h-full w-full flex-col justify-between overflow-hidden ${padClass} select-none"
      style="background: linear-gradient(155deg, ${palette.bg} 0%, ${palette.bg2} 100%); color: ${palette.ink};"
    >
      <!-- Left print spine accent -->
      <span class="pointer-events-none absolute inset-y-0 left-0 w-1.5" style="background-color: ${palette.accent}; opacity: 0.8;" aria-hidden="true"></span>

      <!-- Faint oversized year watermark -->
      ${
        item.release_year
          ? `<span class="pointer-events-none absolute -right-2 bottom-10 font-display text-[68px] leading-none font-bold tracking-tighter opacity-[0.06]" style="color: ${palette.ink};" aria-hidden="true">${escapeHTML(year.slice(-2))}</span>`
          : ""
      }

      ${motif}

      <div class="relative z-10 flex items-center justify-between gap-2 font-mono text-[10px] tracking-[0.14em]" style="color: ${palette.ink}; opacity: 0.8;">
        <span class="truncate">${safeType}</span>
        <span>${escapeHTML(year)}</span>
      </div>

      <div class="relative z-10 my-auto py-3">
        <span class="mb-2.5 block h-0.5 w-7 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:w-12" style="background-color: ${palette.accent};"></span>
        <p class="font-display line-clamp-4 font-semibold tracking-tight ${titleSizeClass}" style="color: ${palette.ink};">
          ${safeTitle}
        </p>
      </div>

      <div class="relative z-10 flex items-center justify-between gap-2 border-t pt-2.5 font-mono text-[10px] tracking-wider" style="border-color: ${palette.rule}; color: ${palette.ink}; opacity: 0.84;">
        <span class="truncate">${safeGenre}</span>
        <span class="shrink-0 font-semibold" style="color: ${palette.accent};">&#9733; ${rating}</span>
      </div>
    </div>
  `;
};

/**
 * Merender poster media dengan rasio sinematik 2:3 + gloss sweep halus saat hover.
 */
export const renderPosterHTML = (
  item,
  { size = "card", extraClass = "", eager = false } = {}
) => {
  const title = escapeHTML(item.title || "Media");
  const loadingAttr = eager ? "eager" : "lazy";
  const imgHover =
    size === "thumb"
      ? ""
      : "transition duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.045]";
  const sheen = size === "thumb" ? "" : `<span class="fp-poster-sheen" aria-hidden="true"></span>`;

  if (item.cover_url) {
    return `
      <div class="relative aspect-[2/3] w-full overflow-hidden bg-fp-surface-raised ${extraClass}">
        <img
          src="${escapeHTML(item.cover_url)}"
          alt="Cover ${title}"
          loading="${loadingAttr}"
          decoding="async"
          class="h-full w-full object-cover ${imgHover}"
          onerror="this.classList.add('hidden');this.nextElementSibling?.classList.remove('hidden');"
        />
        ${renderTypographicPoster(item, { size, hidden: true })}
        ${sheen}
      </div>
    `;
  }

  return `
    <div class="relative aspect-[2/3] w-full overflow-hidden bg-fp-surface-raised ${extraClass}">
      ${renderTypographicPoster(item, { size, hidden: false })}
      ${sheen}
    </div>
  `;
};
