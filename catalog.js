const GENRE_LIST = ["Фантастика", "Боевик", "Драма", "Анимация"];
let currentGenrePage = "all";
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

function openHomePage(pushHistory = true) {
  currentGenrePage = "all";
  if ($("genreFilter")) $("genreFilter").value = "all";
  if ($("searchInput")) $("searchInput").value = "";

  if (pushHistory && window.location.hash) {
    history.pushState({ genre: "all" }, "", window.location.pathname + window.location.search);
  }

  if (typeof updateHero === "function") updateHero();
  if (typeof startHeroSlider === "function") startHeroSlider();
  render();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function openGenrePage(genreName, pushHistory = true) {
  if (!genreName || genreName === "all") {
    openHomePage(pushHistory);
    return;
  }

  currentGenrePage = genreName;
  if ($("genreFilter")) $("genreFilter").value = genreName;
  if ($("searchInput")) $("searchInput").value = "";

  if (pushHistory) {
    history.pushState({ genre: genreName }, "", "#genre=" + encodeURIComponent(genreName));
  }

  if (typeof renderGenreBanner === "function") renderGenreBanner(genreName);
  render();
  window.scrollTo({ top: 0, behavior: "smooth" });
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

function assignStableRandomWeights(list) {
  list.forEach((m) => {
    if (typeof m._randWeight !== "number") {
      m._randWeight = Math.random();
    }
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

function scheduleSmoothSort() {
  clearTimeout(smoothSortTimer);
  smoothSortTimer = setTimeout(() => {
    const q = $("searchInput") ? $("searchInput").value.trim() : "";
    if (q === "") render();
  }, 500);
}

async function preloadAllPosters(list, maxWaitMs = 1500) {
  if (typeof getPoster !== "function" || !list.length) return;
  const allTasks = Promise.allSettled(list.map((m) => getPoster(m)));
  const timeout = new Promise((resolve) => setTimeout(resolve, maxWaitMs));
  await Promise.race([allTasks, timeout]);
}

async function loadMovies() {
  syncRouteFromHash();
  movies = getLocalCache();
  assignStableRandomWeights(movies);
  await preloadAllPosters(movies, 1500);
  if (typeof updateHero === "function") updateHero();
  if (typeof startHeroSlider === "function") startHeroSlider();
  render();

  try {
    const res = await fetchWithTimeout(API + "?select=*&order=id.desc", { headers: HEADERS }, 4000);
    if (!res.ok) return;
    const data = await res.json();
    if (Array.isArray(data) && data.length) {
      const oldWeights = new Map(movies.map((m) => [m.id, m._randWeight]));
      data.forEach((m) => {
        m._randWeight = oldWeights.has(m.id) ? oldWeights.get(m.id) : Math.random();
      });
      movies = data;
      await preloadAllPosters(movies, 1500);
      saveLocalCache(movies);
      if (typeof updateHero === "function") updateHero();
      if (typeof startHeroSlider === "function") startHeroSlider();
      render();
    }
  } catch (e) {}
}

function createMovieCard(m) {
  const card = document.createElement("article");
  card.className = "card";
  card.dataset.id = m.id;

  const posterWrap = document.createElement("div");
  posterWrap.className = "poster-wrap";
  const img = document.createElement("img");
  img.loading = "lazy";
  img.referrerPolicy = "no-referrer";
  img.alt = m.title || "";
  posterWrap.appendChild(img);

  const body = document.createElement("div");
  body.className = "card-body";

  const titleEl = document.createElement("div");
  titleEl.className = "card-title";
  titleEl.textContent = m.title || "Без названия";

  const metaEl = document.createElement("div");
  metaEl.className = "card-meta";
  metaEl.textContent = [m.year, m.genre].filter(Boolean).join(" • ");

  body.append(titleEl, metaEl);
  card.append(posterWrap, body);

  const fbUrl = typeof fallbackPoster === "function" ? fallbackPoster(m) : "";
  const sessionKey = typeof getPosterCacheKey === "function" ? getPosterCacheKey(m) : "";

  if (m._loadedPosterUrl) {
    img.src = m._loadedPosterUrl;
  } else if (sessionKey && typeof posters !== "undefined" && posters.has(sessionKey)) {
    const cachedUrl = posters.get(sessionKey);
    img.src = cachedUrl;
    if (cachedUrl.startsWith("http")) m._loadedPosterUrl = cachedUrl;
  } else {
    img.src = fbUrl;
    if (typeof getPoster === "function") {
      const prevState = m._hasRealPoster;
      getPoster(m).then((url) => {
        if (!url) return;
        if (url.startsWith("http")) m._loadedPosterUrl = url;
        if (img.src !== url) img.src = url;
        if (m._hasRealPoster !== prevState) scheduleSmoothSort();
      });
    }
  }

  img.onerror = () => {
    img.onerror = null;
    m._hasRealPoster = false;
    m._loadedPosterUrl = null;
    if (fbUrl) img.src = fbUrl;
  };

  return card;
}

function render() {
  const q = $("searchInput") ? $("searchInput").value.toLowerCase().trim() : "";
  const container = getMainContainer();
  if (!container) return;

  container.innerHTML = "";
  container.className = "";

  // 1. Поиск отделён от раздела: при вводе запроса ищем по всему каталогу
  if (q !== "") {
    const filtered = sortMoviesStable(
      movies.filter((m) => (m.title || "").toLowerCase().includes(q))
    );

    const header = document.createElement("div");
    header.className = "section-header";

    const secTitle = document.createElement("h2");
    secTitle.className = "section-title";
    secTitle.textContent = "Результаты поиска по всему каталогу";

    const countEl = document.createElement("span");
    countEl.className = "movies-count";
    countEl.textContent = "Найдено: " + filtered.length;

    header.append(secTitle, countEl);
    container.appendChild(header);

    if (!filtered.length) {
      const emptyEl = document.createElement("div");
      emptyEl.className = "empty";
      emptyEl.textContent = "По вашему запросу фильмы не найдены";
      container.appendChild(emptyEl);
      return;
    }

    const grid = document.createElement("div");
    grid.className = "grid";
    filtered.forEach((m) => grid.appendChild(createMovieCard(m)));
    container.appendChild(grid);
    return;
  }

  // 2. Отдельная страница раздела (жанра)
  if (currentGenrePage !== "all") {
    const genreMovies = sortMoviesStable(
      movies.filter((m) => m.genre === currentGenrePage)
    );

    const header = document.createElement("div");
    header.className = "section-header";

    const secTitle = document.createElement("h2");
    secTitle.className = "section-title";
    secTitle.textContent = "Все фильмы раздела «" + currentGenrePage + "»";

    const countEl = document.createElement("span");
    countEl.className = "movies-count";
    countEl.textContent = "Всего: " + genreMovies.length;

    header.append(secTitle, countEl);
    container.appendChild(header);

    if (!genreMovies.length) {
      const emptyEl = document.createElement("div");
      emptyEl.className = "empty";
      emptyEl.textContent = "В этом разделе пока нет фильмов";
      container.appendChild(emptyEl);
      return;
    }

    const grid = document.createElement("div");
    grid.className = "grid";
    genreMovies.forEach((m) => grid.appendChild(createMovieCard(m)));
    container.appendChild(grid);
    return;
  }

  // 3. Главная страница: ряды по жанрам
  GENRE_LIST.forEach((genreName) => {
    const rawGenreMovies = movies.filter((m) => m.genre === genreName);
    if (!rawGenreMovies.length) return;

    const genreMovies = sortMoviesStable(rawGenreMovies);

    const section = document.createElement("section");
    section.className = "genre-section";

    const head = document.createElement("div");
    head.className = "genre-header";

    const title = document.createElement("h2");
    title.className = "genre-title";
    title.textContent = genreName + " (" + genreMovies.length + ")";

    const allBtn = document.createElement("button");
    allBtn.className = "genre-show-all";
    allBtn.textContent = "Смотреть все →";
    allBtn.onclick = () => openGenrePage(genreName);

    head.append(title, allBtn);
    const row = document.createElement("div");
    row.className = "genre-row";
    genreMovies.forEach((m) => row.appendChild(createMovieCard(m)));

    section.append(head, row);
    container.appendChild(section);
  });
}
