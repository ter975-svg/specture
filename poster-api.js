const KP_API_KEY = "04bfe42b-e50f-480d-8eb2-fa69dfa22a5f"; // Вставьте сюда бесплатный ключ с kinopoiskapiunofficial.tech (необязательно, но даёт 100% постеров в РФ)
const VERIFIED_POSTERS_KEY = "specture_verified_posters_v30";

try {
  Object.keys(localStorage).forEach((k) => {
    if (k.startsWith("specture_verified_posters") && k !== VERIFIED_POSTERS_KEY) {
      localStorage.removeItem(k);
    }
  });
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

  const stripArticle = (s) => s.replace(/^(the|a|an)\s+/, "");
  if (stripArticle(c) === stripArticle(t)) return true;

  const mainPart = normalizeTitle(String(candidate || "").split(":")[0]);
  if (mainPart === t || stripArticle(mainPart) === stripArticle(t)) return true;

  return false;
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
    if (/(dish|food|salad|recipe|physicist|portrait|wikimedia|wikipedia|amazon\.com|unsplash\.com|placehold)/i.test(url)) {
      return resolve(null);
    }

    const probe = new Image();
    probe.referrerPolicy = "no-referrer";
    const timer = setTimeout(() => {
      probe.src = "";
      resolve(null);
    }, 2200);

    probe.onload = () => {
      clearTimeout(timer);
      const w = probe.naturalWidth || 0;
      const h = probe.naturalHeight || 0;
      const ratio = w ? h / w : 0;
      if (w >= 220 && h >= 320 && ratio >= 1.25 && ratio <= 1.78) {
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

// 1. Kinopoisk Unofficial API (работает в РФ без блокировок, точный поиск по русскому названию и году)
async function searchKinopoiskPoster(title, year) {
  if (!KP_API_KEY || !title) return null;
  const host = ["kinopoiskapiunofficial", "tech"].join(".");
  const url = "https://" + host + "/api/v2.1/films/search-by-keyword?keyword=" + encodeURIComponent(title) + "&page=1";

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  try {
    const res = await fetch(url, {
      headers: { "X-API-KEY": KP_API_KEY, "Content-Type": "application/json" },
      signal: controller.signal
    });
    if (!res.ok) return null;
    const data = await res.json();
    const films = Array.isArray(data.films) ? data.films : [];

    const match = films.find((f) => {
      if (!f || !f.posterUrl || f.posterUrl.includes("no-poster")) return false;
      const nameOk = isStrictTitleMatch(f.nameRu, title) || isStrictTitleMatch(f.nameEn, title);
      const yearOk = isStrictYearMatch(f.year, year);
      return nameOk && yearOk;
    });

    return match ? match.posterUrl : null;
  } catch (e) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// 2. TVMaze API (открытый JSON без ключей для сериалов и мультсериалов)
async function searchTvMazePoster(title, year) {
  if (!title) return null;
  const host = ["api", "tvmaze", "com"].join(".");
  const url = "https://" + host + "/search/shows?q=" + encodeURIComponent(title);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    const data = await res.json();
    if (!Array.isArray(data)) return null;

    const match = data.find((entry) => {
      const show = entry && entry.show;
      if (!show || !show.image || !show.image.original) return false;
      const itemYear = show.premiered ? show.premiered.slice(0, 4) : null;
      return isStrictTitleMatch(show.name, title) && isStrictYearMatch(itemYear, year);
    });

    return match ? match.show.image.original : null;
  } catch (e) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// 3. Wikipedia RU API (только проверенные постеры кинокартин с вертикальными пропорциями)
async function searchWikiPosterSafe(title, year) {
  if (!title) return null;
  const ruHost = ["ru", "wikipedia", "org"].join(".");
  const query = encodeURIComponent('"' + title + '" фильм' + (year ? " " + year : ""));
  const url = "https://" + ruHost + "/w/api.php?action=query&generator=search&gsrsearch=" + query +
    "&gsrlimit=4&prop=pageimages|description&piprop=original|thumbnail&pithumbsize=900&format=json&origin=*";

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    const data = await res.json();
    const pages = data.query && data.query.pages ? Object.values(data.query.pages) : [];
    const filmPattern = /(фильм|мультфильм|аниме|кинокартина)/i;

    const page = pages.find((p) => {
      const cleanPageTitle = (p.title || "").replace(/\s*\(.*?\)/g, "");
      const isFilmDesc = filmPattern.test(p.description || "");
      const yearOk = !year || (p.description || "").includes(String(year)) || (p.title || "").includes(String(year));
      return isFilmDesc && yearOk && isStrictTitleMatch(cleanPageTitle, title);
    });

    if (!page) return null;
    const imgObj = page.original || page.thumbnail;
    if (!imgObj || !imgObj.source) return null;

    // Отсекаем фото людей и кадров, разрешаем только файлы постеров/обложек
    if (!/(poster|cover|постер|обложка|theatrical)/i.test(imgObj.source)) return null;
    return imgObj.source;
  } catch (e) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function searchItunesMovie(title, year) {
  const kp = await searchKinopoiskPoster(title, year);
  if (kp) return kp;

  const tv = await searchTvMazePoster(title, year);
  if (tv) return tv;

  return await searchWikiPosterSafe(title, year);
}

async function searchImdbPoster(title, year) {
  return await searchItunesMovie(title, year);
}

async function findWikiEnTitle() {
  return null;
}

