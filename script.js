// Вставьте сюда API URL и Publishable/anon ключ из проекта spctr
const SUPABASE_URL = "https://oxjjdpoeyldnyshdsvej.supabase.co";
const SUPABASE_KEY = "sb_publishable_N91bpQ632BYU0pzl5moSzA_BC1rUe89";

const API_ENDPOINT = `${SUPABASE_URL.replace(/\/$/, "")}/rest/v1/movies`;
const HEADERS = {
  apikey: SUPABASE_KEY,
  Authorization: `Bearer ${SUPABASE_KEY}`,
  "Content-Type": "application/json",
  Prefer: "return=representation"
};

const makePoster = (title) =>
  `https://placehold.co{encodeURIComponent(title)}`;

let movies = [];

const dom = {
  grid: document.getElementById("moviesGrid"),
  count: document.getElementById("moviesCount"),
  search: document.getElementById("searchInput"),
  genre: document.getElementById("genreFilter"),
  heroTitle: document.getElementById("heroTitle"),
  heroDesc: document.getElementById("heroDesc"),
  heroBtn: document.getElementById("heroWatchBtn"),
  playerModal: document.getElementById("playerModal"),
  video: document.getElementById("videoPlayer"),
  videoSource: document.getElementById("videoSource"),
  modalTitle: document.getElementById("modalTitle"),
  modalDesc: document.getElementById("modalDesc"),
  addModal: document.getElementById("addModal"),
  openAddBtn: document.getElementById("openAddModalBtn"),
  addForm: document.getElementById("addMovieForm")
};

async function fetchMovies() {
  dom.grid.innerHTML = `<div class="empty">Загрузка каталога из облака spctr...</div>`;
  try {
    const res = await fetch(`${API_ENDPOINT}?select=*&order=id.desc`, {
      headers: HEADERS
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    movies = await res.json();
    updateHero();
    renderMovies();
  } catch (err) {
    dom.grid.innerHTML = `<div class="empty">Ошибка подключения к Supabase (${err.message}). Проверьте SUPABASE_URL и SUPABASE_KEY в script.js.</div>`;
  }
}

function updateHero() {
  if (!movies.length) return;
  dom.heroTitle.textContent = movies[0].title;
  dom.heroDesc.textContent = movies[0].desc;
}

function renderMovies() {
  const query = dom.search.value.toLowerCase().trim();
  const genre = dom.genre.value;

  const filtered = movies.filter((m) =>
    m.title.toLowerCase().includes(query) && (genre === "all" || m.genre === genre)
  );

  dom.count.textContent = `Найдено: ${filtered.length}`;
  dom.grid.innerHTML = "";

  if (!filtered.length) {
    const empty = document.createElement("div");
    empty.className = "empty";
    empty.textContent = "Фильмы не найдены";
    dom.grid.appendChild(empty);
    return;
  }

  const fragment = document.createDocumentFragment();
  filtered.forEach((movie) => {
    const card = document.createElement("article");
    card.className = "card";
    card.dataset.id = movie.id;

    const posterWrap = document.createElement("div");
    posterWrap.className = "poster-wrap";

    const rating = document.createElement("span");
    rating.className = "rating";
    rating.textContent = Number(movie.rating).toFixed(1);

    const delBtn = document.createElement("button");
    delBtn.className = "delete-btn";
    delBtn.dataset.deleteId = movie.id;
    delBtn.textContent = "×";

    const img = document.createElement("img");
    img.src = movie.poster;
    img.alt = movie.title;
    img.loading = "lazy";
    img.onerror = () => { img.src = makePoster(movie.title); };

    posterWrap.append(rating, delBtn, img);

    const body = document.createElement("div");
    body.className = "card-body";

    const title = document.createElement("div");
    title.className = "card-title";
    title.textContent = movie.title;

    const meta = document.createElement("div");
    meta.className = "card-meta";
    meta.textContent = `${movie.year} • ${movie.genre}`;

    body.append(title, meta);
    card.append(posterWrap, body);
    fragment.appendChild(card);
  });

  dom.grid.appendChild(fragment);
}

function openPlayer(movie) {
  if (!movie) return;
  dom.modalTitle.textContent = `${movie.title} (${movie.year})`;
  dom.modalDesc.textContent = movie.desc;
  dom.videoSource.src = movie.video;
  dom.video.load();
  dom.playerModal.classList.add("active");
  dom.video.play().catch(() => {});
}

function closeAllModals() {
  if (dom.playerModal.classList.contains("active")) {
    dom.video.pause();
    dom.videoSource.removeAttribute("src");
    dom.video.load();
    dom.playerModal.classList.remove("active");
  }
  if (dom.addModal.classList.contains("active")) {
    dom.addModal.classList.remove("active");
    dom.addForm.reset();
  }
}

dom.addForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const submitBtn = dom.addForm.querySelector("button[type='submit']");
  submitBtn.disabled = true;
  submitBtn.textContent = "Сохранение в облако...";

  const title = document.getElementById("newTitle").value.trim();
  const payload = {
    title,
    year: Number(document.getElementById("newYear").value),
    genre: document.getElementById("newGenre").value,
    rating: Number(document.getElementById("newRating").value),
    poster: document.getElementById("newPoster").value.trim() || makePoster(title),
    video: document.getElementById("newVideo").value.trim(),
    desc: document.getElementById("newDesc").value.trim() || "Фильм из коллекции SPECTURE."
  };

  try {
    const res = await fetch(API_ENDPOINT, {
      method: "POST",
      headers: HEADERS,
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const [created] = await res.json();
    movies.unshift(created);
    updateHero();
    renderMovies();
    closeAllModals();
  } catch (err) {
    alert(`Не удалось сохранить фильм: ${err.message}`);
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "Сохранить фильм";
  }
});

dom.grid.addEventListener("click", async (e) => {
  const deleteId = e.target.dataset.deleteId;
  if (deleteId) {
    e.stopPropagation();
    const id = Number(deleteId);
    const res = await fetch(`${API_ENDPOINT}?id=eq.${id}`, {
      method: "DELETE",
      headers: HEADERS
    });
    if (res.ok) {
      movies = movies.filter((m) => m.id !== id);
      updateHero();
      renderMovies();
    }
    return;
  }

  const card = e.target.closest(".card");
  if (card) openPlayer(movies.find((m) => m.id === Number(card.dataset.id)));
});

dom.openAddBtn.addEventListener("click", () => dom.addModal.classList.add("active"));
dom.heroBtn.addEventListener("click", () => openPlayer(movies[0]));
document.querySelectorAll("[data-close]").forEach((btn) => btn.addEventListener("click", closeAllModals));
[dom.playerModal, dom.addModal].forEach((m) => m.addEventListener("click", (e) => { if (e.target === m) closeAllModals(); }));
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeAllModals(); });

let searchTimer;
dom.search.addEventListener("input", () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(renderMovies, 200);
});
dom.genre.addEventListener("change", renderMovies);

fetchMovies();
