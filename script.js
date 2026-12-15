const STORAGE_KEY = "specture_catalog_v2";

const V1 = "https://googleapis.com";
const V2 = "https://googleapis.com";
const V3 = "https://googleapis.com";
const V4 = "https://googleapis.com";

const makePoster = (title) =>
  `https://placehold.co{encodeURIComponent(title)}`;

const DEFAULT_MOVIES = [
  { id: 1, title: "Интерстеллар", year: 2014, genre: "Фантастика", rating: 8.6, poster: makePoster("Интерстеллар"), video: V1, desc: "Группа исследователей отправляется через червоточину в поисках новой планеты для человечества." },
  { id: 2, title: "Начало", year: 2010, genre: "Фантастика", rating: 8.7, poster: makePoster("Начало"), video: V2, desc: "Специалист по краже секретов из подсознания получает задание внедрить идею в разум наследника корпорации." },
  { id: 3, title: "Тёмный рыцарь", year: 2008, genre: "Боевик", rating: 8.5, poster: makePoster("Тёмный рыцарь"), video: V4, desc: "Бэтмен сталкивается с Джокером — криминальным гением, погружающим Готэм в хаос." },
  { id: 4, title: "Бегущий по лезвию 2049", year: 2017, genre: "Фантастика", rating: 7.8, poster: makePoster("Бегущий по лезвию"), video: V1, desc: "Офицер полиции раскрывает давнюю тайну, способную разрушить остатки общества." },
  { id: 5, title: "Побег из Шоушенка", year: 1994, genre: "Драма", rating: 9.1, poster: makePoster("Побег из Шоушенка"), video: V3, desc: "История невиновного банкира, который находит надежду и свободу за стенами суровой тюрьмы." },
  { id: 6, title: "Унесённые призраками", year: 2001, genre: "Анимация", rating: 8.5, poster: makePoster("Унесённые призраками"), video: V2, desc: "Девочка Тихиро попадает в таинственный мир духов и должна спасти своих родителей." },
  { id: 7, title: "Дюна", year: 2021, genre: "Фантастика", rating: 7.7, poster: makePoster("Дюна"), video: V1, desc: "Наследник великого дома отправляется на самую опасную планету во Вселенной — Арракис." },
  { id: 8, title: "Джон Уик", year: 2014, genre: "Боевик", rating: 7.4, poster: makePoster("Джон Уик"), video: V4, desc: "Бывший наёмный убийца возвращается в криминальный мир ради мести." },
  { id: 9, title: "Зелёная миля", year: 1999, genre: "Драма", rating: 9.1, poster: makePoster("Зелёная миля"), video: V3, desc: "Надзиратель тюрьмы сталкивается с заключённым, обладающим сверхъестественным даром исцеления." },
  { id: 10, title: "Человек-паук: Через вселенные", year: 2018, genre: "Анимация", rating: 8.4, poster: makePoster("Человек-паук"), video: V2, desc: "Подросток Майлз Моралес объединяется с героями из параллельных измерений." }
];

function loadMovies() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    const parsed = saved ? JSON.parse(saved) : null;
    return Array.isArray(parsed) && parsed.length ? parsed : [...DEFAULT_MOVIES];
  } catch {
    return [...DEFAULT_MOVIES];
  }
}

let movies = loadMovies();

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

function saveMovies() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(movies));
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

dom.addForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const title = document.getElementById("newTitle").value.trim();
  const year = Number(document.getElementById("newYear").value);
  const genre = document.getElementById("newGenre").value;
  const rating = Number(document.getElementById("newRating").value);
  const poster = document.getElementById("newPoster").value.trim() || makePoster(title);
  const video = document.getElementById("newVideo").value.trim();
  const desc = document.getElementById("newDesc").value.trim() || "Фильм из коллекции SPECTURE.";

  movies.unshift({ id: Date.now(), title, year, genre, rating, poster, video, desc });
  saveMovies();
  updateHero();
  renderMovies();
  closeAllModals();
});

dom.grid.addEventListener("click", (e) => {
  const deleteId = e.target.dataset.deleteId;
  if (deleteId) {
    e.stopPropagation();
    movies = movies.filter((m) => m.id !== Number(deleteId));
    saveMovies();
    updateHero();
    renderMovies();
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
dom.search.addEventListener("input", renderMovies);
dom.genre.addEventListener("change", renderMovies);

updateHero();
renderMovies();
