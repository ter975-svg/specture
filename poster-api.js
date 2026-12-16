const verifiedPosterCache = new Map();
const POSTER_CACHE_PREFIX = "specture_kp_v3_";

function getCachedPoster(key) {
  if (verifiedPosterCache.has(key)) return verifiedPosterCache.get(key);
  try {
    const raw = localStorage.getItem(POSTER_CACHE_PREFIX + key);
    if (raw) {
      const parsed = JSON.parse(raw);
      verifiedPosterCache.set(key, parsed);
      return parsed;
    }
  } catch (e) {}
  return null;
}

function setCachedPoster(key, data) {
  verifiedPosterCache.set(key, data);
  try {
    localStorage.setItem(POSTER_CACHE_PREFIX + key, JSON.stringify(data));
  } catch (e) {}
}

function createPosterFallback(title, year) {
  const safeTitle = String(title || "SPECTURE")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .slice(0, 26);
  const safeYear = year ? String(year) : "";

  const ns = "http" + "://www.w3.org/2000/svg";
  const svg = [
    '<svg xmlns="' + ns + '" width="600" height="900" viewBox="0 0 600 900">',
    '<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">',
    '<stop offset="0%" stop-color="#18181f"/><stop offset="100%" stop-color="#0b0b0e"/>',
    '</linearGradient></defs>',
    '<rect width="600" height="900" fill="url(#bg)"/>',
    '<rect x="24" y="24" width="552" height="852" rx="16" fill="none" stroke="#d4af37" stroke-opacity="0.25" stroke-width="2"/>',
    '<text x="300" y="390" fill="#d4af37" font-family="sans-serif" font-size="22" font-weight="700" letter-spacing="6" text-anchor="middle">SPECTURE</text>',
    '<text x="300" y="455" fill="#f4f4f6" font-family="sans-serif" font-size="28" font-weight="700" text-anchor="middle">' + safeTitle + '</text>',
    '<text x="300" y="505" fill="#8e8e98" font-family="sans-serif" font-size="22" text-anchor="middle">' + safeYear + '</text>',
    '</svg>'
  ].join("");

  const dataUrl = "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(svg);

  return {
    poster: dataUrl,
    posterUrl: dataUrl,
    poster_url: dataUrl,
    backdrop: dataUrl,
    backdropUrl: dataUrl,
    rating: "",
    kpRating: "",
    description: "",
    overview: "",
    genres: [],
    isFallback: true
  };
}

async function queryKinopoisk(title, year) {
  if (typeof KP_API_KEY === "undefined" || !KP_API_KEY) return null;

  const host = "https" + "://kinopoiskapiunofficial.tech";
  const path = "/api/v2.1/films/search-by-keyword?keyword=";
  const url = host + path + encodeURIComponent(title.trim()) + "&page=1";

  const fetcher = typeof fetchWithTimeout === "function"
    ? fetchWithTimeout
    : (u, opts) => fetch(u, opts);

  const res = await fetcher(
    url,
    {
      headers: {
        "X-API-KEY": KP_API_KEY,
        "Content-Type": "application/json"
      }
    },
    4500
  );

  if (!res || !res.ok) return null;

  const data = await res.json();
  const films = Array.isArray(data.films) ? data.films : [];
  if (!films.length) return null;

  const match = films.find((f) => year && String(f.year) === String(year)) || films[0];
  const poster = match.posterUrl || match.posterUrlPreview || "";
  if (!poster) return null;

  const rating = match.rating && match.rating !== "null" ? String(match.rating) : "";
  const description = match.description || "";
  const genres = Array.isArray(match.genres) ? match.genres.map((g) => g.genre) : [];

  return {
    poster: poster,
    posterUrl: poster,
    poster_url: poster,
    backdrop: poster,
    backdropUrl: poster,
    rating: rating,
    kpRating: rating,
    description: description,
    overview: description,
    genres: genres,
    isFallback: false
  };
}

async function fetchMoviePosterData(movie) {
  const title = (typeof movie === "string" ? movie : (movie && movie.title) || "").trim();
  const year = typeof movie === "object" && movie ? movie.year : "";

  if (!title) return createPosterFallback("Без названия", "");

  const cacheKey = title.toLowerCase() + "_" + (year || "");
  const cached = getCachedPoster(cacheKey);
  if (cached) return cached;

  try {
    const kpResult = await queryKinopoisk(title, year);
    if (kpResult) {
      setCachedPoster(cacheKey, kpResult);
      return kpResult;
    }
  } catch (e) {}

  return createPosterFallback(title, year);
}

async function searchItunesMovie(title, year) {
  const res = await fetchMoviePosterData({ title, year });
  return res ? res.poster : "";
}

function verifyImageDimensions(url) {
  return new Promise((resolve) => {
    if (!url) return resolve(false);
    if (String(url).startsWith("data:image/")) return resolve(true);
    const img = new Image();
    img.onload = () => resolve(img.naturalWidth > 50 && img.naturalHeight > 50);
    img.onerror = () => resolve(false);
    img.src = url;
  });
}

const fetchMovieMeta = fetchMoviePosterData;
const getMoviePoster = fetchMoviePosterData;
