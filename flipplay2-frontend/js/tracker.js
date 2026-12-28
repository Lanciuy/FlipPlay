export const WATCH_STATUSES = [
  { id: "watching", label: "Sedang Diikuti", short: "Diikuti" },
  { id: "completed", label: "Selesai", short: "Selesai" },
  { id: "plan", label: "Rencana", short: "Rencana" },
  { id: "on_hold", label: "Ditunda", short: "Ditunda" },
];

export const watchStatusLabel = (statusId) =>
  WATCH_STATUSES.find((s) => s.id === statusId)?.label || "Rencana";

export const watchStatusClasses = (statusId) => {
  if (statusId === "completed") {
    return "border-fp-emerald/40 bg-fp-emerald/10 text-fp-emerald";
  }
  if (statusId === "watching") {
    return "border-fp-accent/40 bg-fp-accent/10 text-fp-accent";
  }
  if (statusId === "on_hold") {
    return "border-fp-amber/40 bg-fp-amber/10 text-fp-amber";
  }
  return "border-fp-border-strong bg-fp-surface-raised text-fp-text-secondary";
};

const getStorageKey = () => {
  const email = (localStorage.getItem("userEmail") || "guest").trim().toLowerCase();
  return `flipplay2_tracker_${email}`;
};

const readStore = () => {
  try {
    const raw = localStorage.getItem(getStorageKey());
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
};

const writeStore = (store) => {
  try {
    localStorage.setItem(getStorageKey(), JSON.stringify(store));
  } catch {
    // Abaikan quota error
  }
};

export const getAllTrackerEntries = () => readStore();

export const getTrackerEntry = (mediaId) => {
  const store = readStore();
  const raw = store[String(mediaId)];
  if (!raw || typeof raw !== "object") return null;
  return {
    watchStatus: WATCH_STATUSES.some((s) => s.id === raw.watchStatus)
      ? raw.watchStatus
      : "plan",
    progress: Math.max(0, Number(raw.progress) || 0),
    personalRating:
      raw.personalRating !== null &&
      raw.personalRating !== undefined &&
      raw.personalRating !== ""
        ? Math.min(10, Math.max(1, Number(raw.personalRating)))
        : null,
    note: typeof raw.note === "string" ? raw.note : "",
    updatedAt: raw.updatedAt || null,
  };
};

export const upsertTrackerEntry = (mediaId, patch = {}) => {
  const store = readStore();
  const key = String(mediaId);
  const current = getTrackerEntry(mediaId) || {
    watchStatus: "plan",
    progress: 0,
    personalRating: null,
    note: "",
    updatedAt: null,
  };

  const next = {
    ...current,
    ...patch,
    updatedAt: new Date().toISOString(),
  };

  if (!WATCH_STATUSES.some((s) => s.id === next.watchStatus)) {
    next.watchStatus = "plan";
  }
  next.progress = Math.max(0, Math.floor(Number(next.progress) || 0));
  if (next.personalRating !== null && next.personalRating !== "") {
    const r = Number(next.personalRating);
    next.personalRating = Number.isFinite(r) ? Math.min(10, Math.max(1, r)) : null;
  } else {
    next.personalRating = null;
  }
  next.note = typeof next.note === "string" ? next.note.slice(0, 2000) : "";

  store[key] = next;
  writeStore(store);
  return next;
};

export const ensureTrackerEntry = (mediaId) => {
  const existing = getTrackerEntry(mediaId);
  if (existing) return existing;
  return upsertTrackerEntry(mediaId, { watchStatus: "plan", progress: 0 });
};

export const incrementProgress = (mediaId, maxCount, delta = 1) => {
  const current = getTrackerEntry(mediaId) || {
    watchStatus: "plan",
    progress: 0,
    personalRating: null,
    note: "",
    updatedAt: null,
  };

  const hasMax = Number(maxCount) > 0;
  let nextProgress = Math.max(0, current.progress + delta);
  if (hasMax) nextProgress = Math.min(Number(maxCount), nextProgress);

  let nextStatus = current.watchStatus;
  let justCompleted = false;

  if (hasMax && nextProgress >= Number(maxCount) && current.watchStatus !== "completed") {
    nextStatus = "completed";
    justCompleted = true;
  } else if (delta > 0 && nextProgress > 0 && current.watchStatus === "plan") {
    nextStatus = "watching";
  } else if (hasMax && nextProgress < Number(maxCount) && current.watchStatus === "completed" && delta < 0) {
    nextStatus = "watching";
  }

  const entry = upsertTrackerEntry(mediaId, {
    progress: nextProgress,
    watchStatus: nextStatus,
  });

  return { entry, justCompleted };
};

export const computeCollectionStats = (items = []) => {
  const byType = { anime: 0, manga: 0, drama: 0, light_novel: 0, film: 0 };
  let completedCount = 0;
  let watchingCount = 0;
  let planCount = 0;
  let onHoldCount = 0;
  let totalProgressUnits = 0;
  let ratingSum = 0;
  let personalSum = 0;
  let personalCount = 0;

  items.forEach((item) => {
    if (item.type in byType) byType[item.type] += 1;
    ratingSum += Number(item.rating ?? 0);

    const entry = getTrackerEntry(item.id);
    const status = entry?.watchStatus || "plan";
    if (status === "completed") completedCount += 1;
    else if (status === "watching") watchingCount += 1;
    else if (status === "on_hold") onHoldCount += 1;
    else planCount += 1;

    totalProgressUnits += Number(entry?.progress || 0);
    if (entry?.personalRating) {
      personalSum += Number(entry.personalRating);
      personalCount += 1;
    }
  });

  return {
    total: items.length,
    completedCount,
    watchingCount,
    planCount,
    onHoldCount,
    totalProgressUnits,
    avgRating: items.length > 0 ? ratingSum / items.length : 0,
    avgPersonalRating: personalCount > 0 ? personalSum / personalCount : null,
    byType,
  };
};

export const exportTrackerJSON = () => {
  const payload = {
    app: "FlipPlay2",
    version: 1,
    exportedAt: new Date().toISOString(),
    account: localStorage.getItem("userEmail") || "guest",
    entries: readStore(),
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `flipplay2-tracker-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 500);
};

export const importTrackerJSON = (rawText) => {
  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error("Format file JSON tidak valid.");
  }

  const incoming =
    parsed && typeof parsed === "object" && parsed.entries && typeof parsed.entries === "object"
      ? parsed.entries
      : parsed;

  if (!incoming || typeof incoming !== "object" || Array.isArray(incoming)) {
    throw new Error("Struktur backup tracker tidak dikenali.");
  }

  const current = readStore();
  let count = 0;

  Object.entries(incoming).forEach(([id, val]) => {
    if (!val || typeof val !== "object") return;
    current[String(id)] = {
      watchStatus: WATCH_STATUSES.some((s) => s.id === val.watchStatus)
        ? val.watchStatus
        : "plan",
      progress: Math.max(0, Math.floor(Number(val.progress) || 0)),
      personalRating:
        val.personalRating !== null && val.personalRating !== undefined && val.personalRating !== ""
          ? Math.min(10, Math.max(1, Number(val.personalRating)))
          : null,
      note: typeof val.note === "string" ? val.note.slice(0, 2000) : "",
      updatedAt: val.updatedAt || new Date().toISOString(),
    };
    count += 1;
  });

  if (count === 0) {
    throw new Error("Tidak ada data tracker yang dapat diimpor.");
  }

  writeStore(current);
  return { count };
};
