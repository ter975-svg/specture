const GENRE_LIST = ["Фантастика", "Боевик", "Драма", "Анимация"];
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
    if (typeof m._randWeight !== "number") {
      m._randWeight = Math.random();
    }
  });
}

function hasConfirmedCover(m) {
  if (m._hasRealPoster === true) return true;
  if (m._hasRealPoster === false) return false;
  const sessionKey = (m.title || "") + "_" + (m.year || "");
  if (typeof verifiedPosterCache !== "undefined" && verifiedPosterCache[sessionKey]) {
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
    const g = $("genreFilter") ? $("genreFilter").value : "all";
    if (q === "" && g === "all") render();
  }, 600);
}

async function preloadAllPosters(list, maxWaitMs = 1200) {
  if (typeof getPoster !== "function" || !list.length) return;
  const allTasks = Promise.allSettled(list.map((m) => getPoster(m)));
  const timeout = new Promise((resolve) => setTimeout(resolve, maxWaitMs));
  await Promise.race([allTasks, timeout]);
}

async function loadMovies() {
  movies = getLocalCache();
  assignStableRandomWeights(movies);
  await preloadAllPosters(movies, 1200);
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
      await preloadAllPosters(movies, 1200);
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

  const sessionKey = (m.title || "") + "_" + (m.year || "");
  if (typeof posters !== "undefined" && posters.has(sessionKey)) {
    img.src = posters.get(sessionKey);
  } else {
    img.src = typeof fallbackPoster === "function" ? fallbackPoster(m) : "";
    if (typeof getPoster === "function") {
      const prevState = m._hasRealPoster;
      getPoster(m).then((url) => {
        if (url && img.src !== url) img.src = url;
        if (m._hasRealPoster !== prevState) scheduleSmoothSort();
      });
    }
  }

  img.onerror = () => {
    img.onerror = null;
    m._hasRealPoster = false;
    if (typeof fallbackPoster === "function") img.src = fallbackPoster(m);
    scheduleSmoothSort();
  };

  return card;
}

function render() {
  const q = $("searchInput") ? $("searchInput").value.toLowerCase().trim() : "";
  const g = $("genreFilter") ? $("genreFilter").value : "all";
  const container = getMainContainer();
  if (!container) return;

  container.innerHTML = "";
  container.className = "";

  if (q !== "" || g !== "all") {
    const filtered = sortMoviesStable(
      movies.filter((m) => (m.title || "").toLowerCase().includes(q) && (g === "all" || m.genre === g))
    );

    const header = document.createElement("div");
    header.className = "section-header";

    const secTitle = document.createElement("h2");
    secTitle.className = "section-title";
    secTitle.textContent = g === "all" ? "Результаты поиска" : g;

    const countEl = document.createElement("span");
    countEl.className = "movies-count";
    countEl.textContent = "Найдено: " + filtered.length;

    header.append(secTitle, countEl);
    container.appendChild(header);

    if (!filtered.length) {
      const emptyEl = document.createElement("div");
      emptyEl.className = "empty";
      emptyEl.textContent = "Фильмы не найдены";
      container.appendChild(emptyEl);
      return;
    }

    const grid = document.createElement("div");
    grid.className = "grid";
    filtered.forEach((m) => grid.appendChild(createMovieCard(m)));
    container.appendChild(grid);
    return;
  }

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
    allBtn.onclick = () => {
      if ($("genreFilter")) $("genreFilter").value = genreName;
      render();
      window.scrollTo({ top: container.offsetTop - 80, behavior: "smooth" });
    };

    head.append(title, allBtn);
    const row = document.createElement("div");
    row.className = "genre-row";
    genreMovies.forEach((m) => row.appendChild(createMovieCard(m)));

    section.append(head, row);
    container.appendChild(section);
  });
}
