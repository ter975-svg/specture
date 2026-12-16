const GENRE_LIST = ["Фантастика", "Боевик", "Драма", "Анимация"];
const GENRE_HOME_LIMIT = 9;
let currentGenrePage = "all";
let homePinnedByGenre = null;
let smoothSortTimer = null;

function getMainContainer() {
  return $("catalogContainer") || $("moviesGrid") || document.querySelector("main");
}

async function fetchWithTimeout(url, options, ms) {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(id);
  }
}

function assignStableRandomWeights(list) {
  list.forEach((m) => {
    if (typeof m._randWeight !== "number") m._randWeight = Math.random();
  });
}

function hasConfirmedCover(m) {
  if (m._hasRealPoster === true) return true;
  if (m._hasRealPoster === false) return false;
  const sessionKey = typeof getPosterCacheKey === "function" ? getPosterCacheKey(m) : "";
  if (sessionKey && typeof verifiedPosterCache !== "undefined" && verifiedPosterCache[sessionKey]) {
    m._hasRealPoster = true;
    return true;
  }
  return false;
}

function sortMoviesStable(list) {
  assignStableRandomWeights(list);
  return [...list].sort((a, b) => {
    const coverA = hasConfirmedCover(a) ? 1 : 0;
    const coverB = hasConfirmedCover(b) ? 1 : 0;
    if (coverA !== coverB) return coverB - coverA;
    return a._randWeight - b._randWeight;
  });
}

// Закрепляет до 9 фильмов для каждого жанра на главной странице
function getHomePinnedByGenre() {
  if (!Array.isArray(movies) || !movies.length) return {};
  const mapById = new Map(movies.map((m) => [m.id, m]));

  if (homePinnedByGenre && typeof homePinnedByGenre === "object") {
    const restored = {};
    let hasAny = false;
    GENRE_LIST.forEach((g) => {
      const ids = homePinnedByGenre[g] || [];
      const list = ids.map((id) => mapById.get(id)).filter(Boolean);
      restored[g] = sortMoviesStable(list);
      if (list.length) hasAny = true;
    });
    if (hasAny) return restored;
  }

  homePinnedByGenre = {};
  const result = {};
  GENRE_LIST.forEach((g) => {
    const genreAll = sortMoviesStable(movies.filter((m) => m.genre === g));
    const sliced = genreAll.slice(0, GENRE_HOME_LIMIT);
    homePinnedByGenre[g] = sliced.map((m) => m.id);
    result[g] = sliced;
  });
  return result;
}

function getAllHomePinnedIds() {
  const pinnedMap = getHomePinnedByGenre();
  const ids = new Set();
  Object.values(pinnedMap).forEach((arr) => arr.forEach((m) => ids.add(m.id)));
  return ids;
}

function unloadNonHomePosters() {
  if (typeof posters === "undefined" || typeof getPosterCacheKey !== "function") return;
  const keepIds = getAllHomePinnedIds();
  const keepKeys = new Set(movies.filter((m) => keepIds.has(m.id)).map((m) => getPosterCacheKey(m)));
  for (const key of posters.keys()) {
    if (!keepKeys.has(key)) posters.delete(key);
  }
  movies.forEach((m) => {
    if (!keepIds.has(m.id)) m._loadedPosterUrl = null;
  });
}

function syncRouteFromHash() {
  const hash = decodeURIComponent(window.location.hash || "");
  if (hash.startsWith("#genre=")) {
    const genre = hash.slice(7).trim();
    if (GENRE_LIST.includes(genre)) {
      currentGenrePage = genre;
      if ($("genreFilter")) $("genreFilter").value = genre;
      return;
    }
  }
  currentGenrePage = "all";
  if ($("genreFilter")) $("genreFilter").value = "all";
}

function scheduleSmoothSort() {
  clearTimeout(smoothSortTimer);
  smoothSortTimer = setTimeout(() => {
    const q = $("searchInput") ? $("searchInput").value.trim() : "";
    if (q === "") render();
  }, 500);
}

async function preloadAllPosters(list, maxWaitMs = 1300) {
  if (typeof getPoster !== "function" || !list.length) return;
  const allTasks = Promise.allSettled(list.map((m) => getPoster(m)));
  const timeout = new Promise((resolve) => setTimeout(resolve, maxWaitMs));
  await Promise.race([allTasks, timeout]);
}

function openHomePage(pushHistory = true) {
  currentGenrePage = "all";
  if ($("genreFilter")) $("genreFilter").value = "all";
  if ($("searchInput")) $("searchInput").value = "";
  unloadNonHomePosters();
  if (pushHistory && window.location.hash) {
    history.pushState({ genre: "all" }, "", window.location.pathname + window.location.search);
  }
  if (typeof updateHero === "function") updateHero();
  if (typeof startHeroSlider === "function") startHeroSlider();
  render();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function openGenrePage(genreName, pushHistory = true) {
  if (!genreName || genreName === "all") return openHomePage(pushHistory);
  currentGenrePage = genreName;
  if ($("genreFilter")) $("genreFilter").value = genreName;
  if ($("searchInput")) $("searchInput").value = "";
  if (pushHistory) {
    history.pushState({ genre: genreName }, "", "#genre=" + encodeURIComponent(genreName));
  }
  if (typeof renderGenreBanner === "function") renderGenreBanner(genreName);
  const keepIds = getAllHomePinnedIds();
  const unshown = movies.filter((m) => m.genre === genreName && !keepIds.has(m.id));
  if (unshown.length) await preloadAllPosters(unshown, 1200);
  render();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function loadMovies() {
  syncRouteFromHash();
  movies = getLocalCache();
  assignStableRandomWeights(movies);

  // Сначала СРАЗУ рисуем список, чтобы страница никогда не была пустой на GitHub Pages
  if (typeof updateHero === "function") updateHero();
  if (typeof startHeroSlider === "function") startHeroSlider();
  render();

  const initialPool = currentGenrePage === "all"
    ? Object.values(getHomePinnedByGenre()).flat()
    : movies.filter((m) => m.genre === currentGenrePage);

  preloadAllPosters(initialPool, 1300).then(() => {
    if (currentGenrePage === "all") {
      homePinnedByGenre = null;
      getHomePinnedByGenre();
    }
    if (typeof updateHero === "function") updateHero();
    render();
  });

  try {
    const res = await fetchWithTimeout(API + "?select=*&order=id.desc", { headers: HEADERS }, 5000);
    if (!res.ok) return;
    const data = await res.json();
    if (Array.isArray(data) && data.length > 0) {
      const oldWeights = new Map(movies.map((m) => [m.id, m._randWeight]));
      data.forEach((m) => {
        m._randWeight = oldWeights.has(m.id) ? oldWeights.get(m.id) : Math.random();
      });
      movies = data;
      saveLocalCache(movies);
      homePinnedByGenre = null;
      render();

      const activePool = currentGenrePage === "all"
        ? Object.values(getHomePinnedByGenre()).flat()
        : movies.filter((m) => m.genre === currentGenrePage);
      await preloadAllPosters(activePool, 1300);
      if (typeof updateHero === "function") updateHero();
      render();
    }
  } catch (e) {}
}
