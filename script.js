const SUPABASE_URL = "https://oxjjdpoeyldnyshdsvej.supabase.co";
const SUPABASE_KEY = "sb_publishable_N91bpQ632BYU0pzl5moSzA_BC1rUe89";
const API_ENDPOINT = `${SUPABASE_URL}/rest/v1/movies`;
const HEADERS = {
  apikey: SUPABASE_KEY,
  Authorization: `Bearer ${SUPABASE_KEY}`,
  "Content-Type": "application/json",
  Prefer: "return=representation"
};

// Прямые ссылки на открытые HD-фильмы (Blender Open Movies) — работают без блокировок
const REAL_HD_FILMS = [
  "https://googleapis.com",
  "https://googleapis.com",
  "https://googleapis.com",
  "https://googleapis.com"
];

// Соответствие названий фильмов для подгрузки реальных обложек в высоком качестве из Wikipedia/Wikimedia
const WIKI_TITLES = {
  "Интерстеллар": "Interstellar (film)",
  "Начало": "Inception",
  "Тёмный рыцарь": "The Dark Knight",
  "Бегущий по лезвию 2049": "Blade Runner 2049",
  "Побег из Шоушенка": "The Shawshank Redemption",
  "Унесённые призраками": "Spirited Away",
  "Дюна": "Dune (2021 film)",
  "Джон Уик": "John Wick (film)",
  "Зелёная миля": "The Green Mile (film)",
  "Человек-паук: Через вселенные": "Spider-Man: Into the Spider-Verse"
};

let movies = [];
let featuredMovie = null;
const posterCache = new Map();

const dom = {
  grid: document.getElementById("moviesGrid"),
  count: document.getElementById("moviesCount"),
  search: document.getElementById("searchInput"),
  genre: document.getElementById("genreFilter"),
  heroBackdrop: document.getElementById("heroBackdrop"),
  heroMeta: document.getElementById("heroMeta"),
  heroTitle: document.getElementById("heroTitle"),
  heroDesc: document.getElementById("heroDesc"),
  heroBtn: document.getElementById("heroWatchBtn"),
  playerModal: document.getElementById("playerModal"),
  playerWrap: document.getElementById("playerWrap"),
  modalTitle: document.getElementById("modalTitle"),
  modalDesc: document.getElementById("modalDesc"),
  addModal: document.getElementById("addModal"),
  openAddBtn: document.getElementById("openAddModalBtn"),
  addForm: document.getElementById("addMovieForm")
};

// Запасной генератор обложки только на случай, если фильм совсем редкий и не найден в базе картинок
function makeFallbackPoster(title) {
  const canvas = document.createElement("canvas");
  canvas.width = 400;
  canvas.height = 600;
  const ctx = canvas.getContext("2d");
  const grad = ctx.createLinearGradient(0, 0, 400, 600);
  grad.addColorStop(0, "#1c1e26");
  grad.addColorStop(1, "#08080a");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 400, 600);
  ctx.strokeStyle = "rgba(212, 175, 55, 0.45)";
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 18, 364, 564);
  ctx.fillStyle = "#d4af37";
  ctx.font = "bold 15px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("S P E C T U R E", 200, 65);
  ctx.fillStyle = "#f3f4f6";
  ctx.font = "bold 26px sans-serif";
  ctx.fillText(String(title || "SPECTURE").slice(0, 22), 200, 300);
  return canvas.toDataURL("image/png");
}

// Автоматический поиск реального постера в высоком разрешении (800px)
async function resolveRealPoster(movie) {
  if (movie.poster && movie.poster.startsWith("http") && !movie.poster.includes("placehold.co")) {
    return movie.poster;
  }
  if (posterCache.has(movie.title)) {
    return posterCache.get(movie.title);
  }

  const queryTitle = WIKI_TITLES[movie.title] || movie.title;
  try {
    // Сначала пробуем английскую Википедию (там больше всего кинопостеров в высоком качестве)
    const url = `https://wikipedia.org{encodeURIComponent(queryTitle)}`;
    const res = await fetch(url);
    if (res.ok) {
      const data = await res.json();
      const imgUrl = (data.originalimage && data.originalimage.source) || (data.thumbnail && data.thumbnail.source);
      if (imgUrl) {
        posterCache.set(movie.title, imgUrl);
        return imgUrl;
      }
    }

    // Если не нашли на EN, пробуем русскую Википедию
    const ruUrl = `https://wikipedia.org{encodeURIComponent(movie.title)}`;
    const ruRes = await fetch(ruUrl);
    if (ruRes.ok) {
      const ruData = await ruRes.json();
      const ruImg = (ruData.originalimage && ruData.originalimage.source) || (ruData.thumbnail && ruData.thumbnail.source);
      if (ruImg) {
        posterCache.set(movie.title, ruImg);
        return ruImg;
      }
    }
  } catch {
    // Игнорируем сетевые ошибки и отдаём запасную обложку
  }

  const fallback = makeFallbackPoster(movie.title);
  posterCache.set(movie.title, fallback);
  return fallback;
}

// Выбор случайного фильма для верхнего баннера при каждой загрузке страницы
async function updateRandomHero() {
  if (!movies.length) return;
  const randomIndex = Math.floor(Math.random() * movies.length);
  featuredMovie = movies[randomIndex];

  dom.heroMeta.textContent = `Рекомендуем • ${featuredMovie.year} • ${featuredMovie.genre} • ★ ${Number(featuredMovie.rating).toFixed(1)}`;
  dom.heroTitle.textContent = featuredMovie.title;
  dom.heroDesc.textContent = featuredMovie.desc;

  const posterUrl = await resolveRealPoster(featuredMovie);
  dom.heroBackdrop.style.backgroundImage = `url("${posterUrl}")`;
}

async function fetchMovies() {
  dom.grid.innerHTML = `<div class="empty">Загрузка каталога из облака...</div>`;
  try {
    const res = await fetch(`${API_ENDPOINT}?select=*&order=id.desc`, { headers: HEADERS });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    movies = await res.json();
    await updateRandomHero();
    renderMovies();
  } catch (err) {
    dom.grid.innerHTML = `<div class="empty">Ошибка загрузки базы (${err.message}).</div>`;
  }
}

function renderMovies() {
  const query = dom.search.value.toLowerCase().trim();
  const genre = dom.genre.value;

  const filtered = movies.filter((m) =>
    m.title.toLowerCase().includes(query) && (genre === "all" || m.genre === genre)
  );

  dom.count.textContent = `Фильмов в каталоге: ${filtered.length}`;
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
    rating.textContent = `★ ${Number(movie.rating).toFixed(1)}`;

    const delBtn = document.createElement("button");
    delBtn.className = "delete-btn";
    delBtn.dataset.deleteId = movie.id;
    delBtn.textContent = "×";

    const img = document.createElement("img");
    img.alt = movie.title;
    img.src = makeFallbackPoster(movie.title);

    // Асинхронно подгружаем реальный постер в HD
    resolveRealPoster(movie).then((realUrl) => {
      img.src = realUrl;
    });

    img.onerror = () => {
      img.onerror = null;
      img.src = makeFallbackPoster(movie.title);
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

// Преобразование обычных ссылок YouTube / VK в embed для встроенного плеера
function getEmbedUrl(url) {
  if (!url) return null;
  // YouTube
  const ytMatch = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  if (ytMatch) {
    return `https://youtube.com{ytMatch[1]}?autoplay=1`;
  }
  // VK Видео
  const vkMatch = url.match(/vk\.(?:com|ru)\/video(-?\d+)_(\d+)/);
  if (vkMatch) {
    return `https://vk.com{vkMatch[1]}&id=${vkMatch[2]}&hd=2&autoplay=1`;
  }
  return null;
}

function openPlayer(movie) {
  if (!movie) return;
  dom.modalTitle.textContent = `${movie.title} (${movie.year})`;
  dom.modalDesc.textContent = movie.desc;
  dom.playerWrap.innerHTML = "";

  const isBrokenLink = !movie.video || movie.video.length < 30;
  const rawUrl = isBrokenLink ? REAL_HD_FILMS[movie.id % REAL_HD_FILMS.length] : movie.video;
  const embedUrl = getEmbedUrl(rawUrl);

  if (embedUrl) {
    const iframe = document.createElement("iframe");
    iframe.src = embedUrl;
    iframe.allow = "autoplay; encrypted-media; fullscreen; picture-in-picture";
    iframe.allowFullscreen = true;
    dom.playerWrap.appendChild(iframe);
  } else {
    const video = document.createElement("video");
    video.controls = true;
    video.autoplay = true;
    video.src = rawUrl;
    dom.playerWrap.appendChild(video);
    video.play().catch(() => {});
  }

  dom.playerModal.classList.add("active");
}

function closeAllModals() {
  if (dom.playerModal.classList.contains("active")) {
    dom.playerWrap.innerHTML = "";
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
  submitBtn.textContent = "Сохранение...";