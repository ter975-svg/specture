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
  movies = getLocalCache();
  updateHero();
  startHeroSlider();
  render();

  try {
    const res = await fetchWithTimeout(API + "?select=*&order=id.desc", { headers: HEADERS }, 4000);
    if (!res.ok) return;
    const data = await res.json();
    if (Array.isArray(data) && data.length) {
      movies = data;
      saveLocalCache(movies);
      updateHero();
      startHeroSlider();
      render();
    }
  } catch (e) {}
}

function createMovieCard(m) {
  const card = document.createElement("article");
  card.className = "card";
  card.dataset.id = m.id;
  card.innerHTML =
    '<div class="poster-wrap"><img alt="" loading="lazy" /></div>' +
    '<div class="card-body"><div class="card-title"></div><div class="card-meta">' + (m.year || "") + ' • ' + (m.genre || "") + '</div></div>';
  card.querySelector(".card-title").textContent = m.title;

  const img = card.querySelector("img");
  img.alt = m.title;
    img.src = typeof fallbackPoster === "function" ? fallbackPoster(m) : "";
  if (typeof getPoster === "function") getPoster(m).then((url) => { img.src = url; });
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
    header.innerHTML = '<h2 class="section-title">' + (g === "all" ? "Результаты поиска" : g) + '</h2><span class="movies-count">Найдено: ' + filtered.length + '</span>';
    container.appendChild(header);

    if (!filtered.length) {
      container.innerHTML += '<div class="empty">Фильмы не найдены</div>';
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

function closeModals() {
  if ($("playerWrap")) $("playerWrap").innerHTML = "";
  if ($("playerModal")) $("playerModal").classList.remove("active");
  if ($("addModal")) $("addModal").classList.remove("active");
  if ($("addMovieForm")) $("addMovieForm").reset();
  if ($("archiveResults")) $("archiveResults").innerHTML = "";
  if ($("archiveQuery")) $("archiveQuery").value = "";
}

document.addEventListener("DOMContentLoaded", () => {
  const form = $("addMovieForm");
  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = e.target.querySelector("button[type='submit']");
      if (btn) btn.disabled = true;

      const payload = {
        title: $("newTitle").value.trim(),
        year: Number($("newYear").value),
        genre: $("newGenre").value,
        rating: 8.5,
        poster: $("newPoster").value.trim() || "auto",
        video: $("newVideo").value.trim(),
        desc: $("newDesc").value.trim() || "Фильм из коллекции SPECTURE."
      };

      try {
        const res = await fetchWithTimeout(API, { method: "POST", headers: HEADERS, body: JSON.stringify(payload) }, 3000);
        if (!res.ok) throw new Error("HTTP " + res.status);
        const createdList = await res.json();
        movies.unshift(createdList.at(0));
      } catch (err) {
        movies.unshift({ id: Date.now(), ...payload });
      }

      saveLocalCache(movies);
      updateHero(movies.at(0));
      startHeroSlider();
      render();
      closeModals();
      if (btn) btn.disabled = false;
    });
  }

  const container = getMainContainer();
  if (container) {
    container.addEventListener("click", (e) => {
      const card = e.target.closest(".card");
      if (card) openPlayer(movies.find((m) => m.id === Number(card.dataset.id)));
    });
  }

  if ($("openAddModalBtn")) $("openAddModalBtn").onclick = () => $("addModal").classList.add("active");
  if ($("heroWatchBtn")) $("heroWatchBtn").onclick = () => openPlayer(featured || movies.at(0));
  document.querySelectorAll("[data-close]").forEach((b) => (b.onclick = closeModals));
  Array.of($("playerModal"), $("addModal")).forEach((m) => {
    if (m) m.onclick = (e) => e.target === m && closeModals();
  });

  let timer;
  if ($("searchInput")) $("searchInput").oninput = () => { clearTimeout(timer); timer = setTimeout(render, 200); };
  if ($("genreFilter")) $("genreFilter").onchange = render;

  loadMovies();
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") return closeModals();
  if (Array.of("INPUT", "TEXTAREA", "SELECT").includes(document.activeElement.tagName)) return;
  const vid = document.getElementById("spVideo");
  if (!vid || !$("playerModal") || !$("playerModal").classList.contains("active")) return;
  if (e.code === "Space") { e.preventDefault(); vid.paused ? vid.play() : vid.pause(); }
  if (e.code === "ArrowRight") vid.currentTime = Math.min(vid.duration || 0, vid.currentTime + 10);
  if (e.code === "ArrowLeft") vid.currentTime = Math.max(0, vid.currentTime - 10);
  if (e.code === "KeyM") document.getElementById("spMuteBtn")?.click();
  if (e.code === "KeyF") document.getElementById("spFullBtn")?.click();
});
