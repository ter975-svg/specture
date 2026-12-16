const GENRE_LIST = Array.of("Фантастика", "Боевик", "Драма", "Анимация");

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

async function loadMovies() {
  try {
    movies = typeof getLocalCache === "function" ? getLocalCache() : (typeof FALLBACK_CATALOG !== "undefined" ? [...FALLBACK_CATALOG] : []);
    if (typeof updateHero === "function") updateHero();
    if (typeof startHeroSlider === "function") startHeroSlider();
    render();
  } catch (e) {
    console.error("Ошибка инициализации кэша:", e);
  }

  try {
    const res = await fetchWithTimeout(API + "?select=*&order=id.desc", { headers: HEADERS }, 3500);
    if (!res.ok) return;
    const data = await res.json();
    if (Array.isArray(data) && data.length) {
      movies = data;
      if (typeof saveLocalCache === "function") saveLocalCache(movies);
      if (typeof updateHero === "function") updateHero();
      if (typeof startHeroSlider === "function") startHeroSlider();
      render();
    }
  } catch (e) {
    console.warn("Supabase недоступен, работаем из локального кэша:", e);
  }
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

  img.src = typeof fallbackPoster === "function" ? fallbackPoster(m) : "";
  if (typeof getPoster === "function") {
    getPoster(m).then((url) => {
      if (url) img.src = url;
    });
  }
  img.onerror = () => {
    img.onerror = null;
    if (typeof fallbackPoster === "function") img.src = fallbackPoster(m);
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
    const filtered = movies.filter((m) => (m.title || "").toLowerCase().includes(q) && (g === "all" || m.genre === g));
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
    const genreMovies = movies.filter((m) => m.genre === genreName);
    if (!genreMovies.length) return;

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
