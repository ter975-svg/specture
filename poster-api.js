const VERIFIED_POSTERS_STORAGE_KEY = "specture_verified_posters_v1";
const verifiedPosterCache = loadVerifiedPostersFromStorage();
const pendingPosterRequests = new Map();
let kpApiQuotaExceeded = false;

function loadVerifiedPostersFromStorage() {
  try {
    const raw = localStorage.getItem(VERIFIED_POSTERS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function saveVerifiedPoster(key, url) {
  if (!key || !url) return;
  verifiedPosterCache[key] = url;
  try {
    localStorage.setItem(VERIFIED_POSTERS_STORAGE_KEY, JSON.stringify(verifiedPosterCache));
  } catch {}
}

function getPosterRequestKey(title, year) {
  const cleanTitle = typeof normalizeTitle === "function"
    ? normalizeTitle(title)
    : String(title || "").toLowerCase().trim().replace(/\s+/g, " ");
  return `${cleanTitle}_${year || ""}`;
}

function isLikelyPosterUrl(url) {
  if (!url || typeof url !== "string") return false;
  const trimmed = url.trim();
  if (trimmed.startsWith("data:image/")) return true;
  if (!/^https?:\/\//i.test(trimmed)) return false;

  const blocked = [
    "kinopoisk-ru.clstorage.net",
    "example.com",
    "placeholder",
    "no-poster",
    "undefined",
    "null"
  ];
  const lower = trimmed.toLowerCase();
  return !blocked.some((part) => lower.includes(part));
}

function verifyImageDimensions(url, timeoutMs = 4500) {
  return new Promise((resolve) => {
    if (!isLikelyPosterUrl(url)) {
      resolve(null);
      return;
    }

    const img = new Image();
    let settled = false;

    const finish = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      img.onload = null;
      img.onerror = null;
      resolve(result);
    };

    const timer = setTimeout(() => finish(null), timeoutMs);

    img.onload = () => {
      const valid = img.naturalWidth >= 100 && img.naturalHeight >= 140;
      finish(valid ? url : null);
    };

    img.onerror = () => finish(null);
    img.src = url;
  });
}

function getKpRequestHeaders() {
  if (typeof getKpHeaders === "function") {
    return getKpHeaders();
  }
  const headers = { Accept: "application/json" };
  if (typeof KP_API_KEY !== "undefined" && KP_API_KEY) {
    headers["X-API-KEY"] = KP_API_KEY;
  }
  return headers;
}

async function safeJsonFetch(url, options, timeoutMs = 4000) {
  if (typeof fetchWithTimeout === "function") {
    return fetchWithTimeout(url, options, timeoutMs);
  }
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(id);
  }
}

async function fetchPosterFromApi(title, year) {
  if (!title || kpApiQuotaExceeded) return null;

  const key = getPosterRequestKey(title, year);
  if (verifiedPosterCache[key]) return verifiedPosterCache[key];
  if (pendingPosterRequests.has(key)) return pendingPosterRequests.get(key);

  const reqPromise = (async () => {
    const query = encodeURIComponent(`${title} ${year || ""}`.trim());
    const endpoints = [
      `https://kinopoiskapiunofficial.tech{query}&page=1`,
      `https://kinopoisk.dev{query}`
    ];

    for (const endpoint of endpoints) {
      if (kpApiQuotaExceeded) break;

      try {
        const res = await safeJsonFetch(endpoint, { headers: getKpRequestHeaders() }, 4000);
        if (!res) continue;

        if (res.status === 402 || res.status === 429) {
          kpApiQuotaExceeded = true;
          console.warn("Лимит запросов API Кинопоиска исчерпан. Используются постеры из базы данных.");
          break;
        }

        if (!res.ok) continue;

        const data = await res.json();
        const items = data.films || data.docs || [];

        for (const item of items) {
          const candidates = [
            item.posterUrlPreview,
            item.posterUrl,
            item.poster && item.poster.previewUrl,
            item.poster && item.poster.url
          ].filter(Boolean);

          for (const candidate of candidates) {
            const verifiedUrl = await verifyImageDimensions(candidate);
            if (verifiedUrl) {
              saveVerifiedPoster(key, verifiedUrl);
              return verifiedUrl;
            }
          }
        }
      } catch {}
    }

    return null;
  })();

  pendingPosterRequests.set(key, reqPromise);
  try {
    return await reqPromise;
  } finally {
    pendingPosterRequests.delete(key);
  }
}
