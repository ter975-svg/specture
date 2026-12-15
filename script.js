const SUPABASE_URL = "https://oxjjdpoeyldnyshdsvej.supabase.co";
const SUPABASE_KEY = "sb_publishable_N91bpQ632BYU0pzl5moSzA_BC1rUe89";

const API_ENDPOINT = `${SUPABASE_URL}/rest/v1/movies`;
const HEADERS = {
  apikey: SUPABASE_KEY,
  Authorization: `Bearer ${SUPABASE_KEY}`,
  "Content-Type": "application/json",
  Prefer: "return=representation"
};

const FALLBACK_VIDEO = "https://googleapis.com";

// Генератор чёрно-золотых обложек через Base64 SVG (без мигания и внешних запросов)
function makePoster(title) {
  const safeTitle = String(title || "SPECTURE")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  const words = safeTitle.split(" ");
  let lines = [];
  let current = "";
  for (const word of words) {
    if ((current + " " + word).trim().length > 14 && current) {
      lines.push(current);
      current = word;
    } else {
      current = (current + " " + word).trim();
    }
  }
  if (current) lines.push(current);
  lines = lines.slice(0, 4);

  const textSvg = lines
    .map((line, i) => `<tspan x="200" dy="${i === 0 ? 0 : 38}">${line}</tspan>`)
    .join("");

  const svg = `<svg xmlns="http://w3.org" width="400" height="600" viewBox="0 0 400 600">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#191b22"/>
        <stop offset="100%" stop-color="#08080a"/>
      </linearGradient>
    </defs>
    <rect width="400" height="600" fill="url(#g)"/>
    <rect x="18" y="18" width="364" height="564" rx="14" fill="none" stroke="#d4af37" stroke-opacity="0.35" stroke-width="2"/>
    <text x="200" y="70" fill="#d4af37" font-family="sans-serif" font-size="14" font-weight="bold" letter-spacing="4" text-anchor="middle">SPECTURE</text>
    <text x="200" y="280" fill="#f3f4f6" font-family="sans-serif" font-size="28" font-weight="bold" text-anchor="middle">${textSvg}</text>
  </svg>`;

  const base64 = btoa(unescape(encodeURIComponent(svg)));
  return `data:image/svg+xml;base64,${base64}`;
}

function getValidPoster(posterUrl, title) {
  if (!posterUrl || posterUrl === "auto" || posterUrl.includes("placehold.co") || posterUrl.length < 25) {
    return makePoster(title);
  }
  return posterUrl;
}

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
  dom.grid.innerHTML = `<div class="empty">Загрузка каталога из облака...</div>`;
  try {
    const res = await fetch(`${API_ENDPOINT}?select=*&order=id.desc`, {
      headers: HEADERS
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    movies = await res.json();
    updateHero();
    renderMovies();
  } catch (err) {
    dom.grid.innerHTML = `<div class="empty">Ошибка подключения к облаку (${err.message}).</div>`;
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
    img.src = getValidPoster(movie.poster, movie.title);
    img.alt = movie.title;
    img.onerror = () => {
      img.onerror = null;
      img.src = makePoster(movie.title);
    };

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

  // Если в БД записана обрезанная ссылка, подставляем рабочий тестовый ролик
  const videoUrl = movie.video && movie.video.length > 30 ? movie.video : FALLBACK_VIDEO;
  dom.videoSource.src = videoUrl;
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
  const posterInput = document.getElementById("newPoster").value.trim();

  const payload = {
    title,
    year: Number(document.getElementById("newYear").value),
    genre: document.getElementById("newGenre").value,
    rating: Number(document.getElementById("newRating").value),
    poster: posterInput || "auto",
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
