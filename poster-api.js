const VERIFIED_POSTERS_KEY = "specture_verified_posters_v8";

try {
  [
    "specture_posters",
    "specture_verified_posters_v1",
    "specture_verified_posters_v2",
    "specture_verified_posters_v3",
    "specture_verified_posters_v4",
    "specture_verified_posters_v5",
    "specture_verified_posters_v6",
    "specture_verified_posters_v7"
  ].forEach((oldKey) => localStorage.removeItem(oldKey));
} catch (e) {}

const verifiedPosterCache = (() => {
  try {
    return JSON.parse(localStorage.getItem(VERIFIED_POSTERS_KEY) || "{}");
  } catch (e) {
    return {};
  }
})();

function saveVerifiedPoster(key, url) {
  verifiedPosterCache[key] = url;
  try {
    localStorage.setItem(VERIFIED_POSTERS_KEY, JSON.stringify(verifiedPosterCache));
  } catch (e) {}
}

function normalizeTitle(str) {
  return String(str || "")
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/\([^)]*\)/g, " ")
    .replace(/[^a-z0-9а-я\s]/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isStrictTitleMatch(candidate, target) {
  const c = normalizeTitle(candidate);
  const t = normalizeTitle(target);
  if (!c || !t) return false;
  if (c === t) return true;

  const mainPart = normalizeTitle(String(candidate || "").split(":")[0]);
  if (mainPart === t) return true;

  const tWords = t.split(" ").filter(Boolean);
  const cWords = c.split(" ").filter(Boolean);
  if (tWords.length !== cWords.length) return false;
  return tWords.every((w, i) => w === cWords[i]);
}

function isStrictYearMatch(itemYear, targetYear) {
  const y1 = Number(itemYear);
  const y2 = Number(targetYear);
  if (!y1 || y1 < 1900) return false;
  if (!y2) return true;
  return Math.abs(y1 - y2) <= 1;
}

function verifyImageDimensions(url) {
  return new Promise((resolve) => {
    if (!url || !url.startsWith("http")) return resolve(null);
    if (/(dish|food|salad|recipe|physicist|portrait|wikipedia|wikimedia)/i.test(url)) {
      return resolve(null);
    }

    const probe = new Image();
    const timer = setTimeout(() => {
      probe.src = "";
      resolve(null);
    }, 3000);

    probe.onload = () => {
      clearTimeout(timer);
      const w = probe.naturalWidth || 0;
      const h = probe.naturalHeight || 0;
      const ratio = w ? h / w : 0;
      if (w >= 200 && h >= 300 && ratio >= 1.25 && ratio <= 1.8) {
        resolve(url);
      } else {
        resolve(null);
      }
    };
    probe.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    probe.src = url;
  });
}

function fetchImdbJsonp(cleanQuery, timeoutMs = 3500) {
  return new Promise((resolve) => {
    const slug = cleanQuery.replace(/\s+/g, "_");
    const cbName = "imdb$" + slug.replace(/[^a-z0-9_]/gi, "_");
    const firstChar = /^[a-z0-9]/.test(slug) ? slug.charAt(0) : "x";
    const host = ["sg", "media-imdb", "com"].join(".");
    const url = "https://" + host + "/suggests/" + firstChar + "/" + encodeURIComponent(slug) + ".json";

    const script = document.createElement("script");
    let done = false;

    const cleanup = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      try { delete window[cbName]; } catch (e) { window[cbName] = undefined; }
      if (script.parentNode) script.parentNode.removeChild(script);
    };

    const timer = setTimeout(() => {
      cleanup();
      resolve(null);
    }, timeoutMs);

    window[cbName] = (data) => {
      cleanup();
      resolve(data);
    };

    script.onerror = () => {
      cleanup();
      resolve(null);
    };

    script.src = url;
    document.head.appendChild(script);
  });
}

async function searchImdbPoster(title, year) {
  if (!title) return null;
  const clean = normalizeTitle(title);
  if (!clean) return null;

  const data = await fetchImdbJsonp(clean, 3500);
  if (!data || !Array.isArray(data.d)) return null;

  const candidates = data.d.filter((item) => {
    const isFilm = item.q === "feature" || item.q === "TV movie" || item.qid === "movie" || item.qid === "tvMovie";
    const imgUrl = Array.isArray(item.i) ? item.i[0] : (item.i && item.i.imageUrl);
    return isFilm && imgUrl && isStrictTitleMatch(item.l, title) && isStrictYearMatch(item.y, year);
  });
  if (!candidates.length) return null;

  const exactYear = year ? candidates.find((item) => Number(item.y) === Number(year)) : null;
  const chosen = exactYear || candidates[0];
  const rawImg = Array.isArray(chosen.i) ? chosen.i[0] : chosen.i.imageUrl;
  return rawImg.replace(/\._V1_.*\./, "._V1_FMjpg_UX1000_.");
}

// Совместимость для archive.js
async function searchItunesMovie(title, year) {
  return await searchImdbPoster(title, year);
}

// Полностью отключили заблокированную Википедию
async function findWikiEnTitle() {
  return null;
}

