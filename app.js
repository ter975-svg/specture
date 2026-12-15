let movies = [];
let featured = null;
const $ = (id) => document.getElementById(id);

function getLocalCache() {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return Array.isArray(parsed) && parsed.length ? parsed : [...FALLBACK_CATALOG];
  } catch (e) {
    return [...FALLBACK_CATALOG];
  }
}

function saveLocalCache(list) {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(list));
  } catch (e) {}
}

async function updateHero() {
  if (!movies.length) return;
  featured = movies[Math.floor(Math.random() * movies.length)];
  $("heroMeta").textContent = "Рекомендуем • " + featured.year + " • " + featured.genre + " • ★ " + Number(featured.rating).toFixed(1);
  $("heroTitle").textContent = featured.title;
  $("heroDesc").textContent = featured.desc;
  const posterUrl = await getPoster(featured);
  $("heroBackdrop").style.backgroundImage = 'url("' + posterUrl + '")';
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
  $("moviesGrid").innerHTML = '<div class="empty">Загрузка каталога...</div>';
  try {
    const res = await fetchWithTimeout(API + "?select=*&order=id.desc", { headers: HEADERS }, 3000);
    if (!res.ok) throw new Error("HTTP " + res.status);
    const data = await res.json();
    movies = Array.isArray(data) && data.length ? data : getLocalCache();
    saveLocalCache(movies);
  } catch (err) {
    movies = getLocalCache();
  }
  await updateHero();
  render();
}

function render() {
  const q = $("searchInput").value.toLowerCase().trim();
  const g = $("genreFilter").value;
  const list = movies.filter((m) => m.title.toLowerCase().includes(q) && (g === "all" || m.genre === g));

  $("moviesCount").textContent = "Фильмов в каталоге: " + list.length;
  const grid = $("moviesGrid");
  grid.innerHTML = list.length ? "" : '<div class="empty">Фильмы не найдены</div>';

  const frag = document.createDocumentFragment();
  list.forEach((m) => {
    const card = document.createElement("article");
    card.className = "card";
    card.dataset.id = m.id;
    card.innerHTML =
      '<div class="poster-wrap">' +
        '<span class="rating">★ ' + Number(m.rating).toFixed(1) + '</span>' +
        '<img alt="" loading="lazy" />' +
      '</div>' +
      '<div class="card-body">' +
        '<div class="card-title"></div>' +
        '<div class="card-meta">' + m.year + ' • ' + m.genre + '</div>' +
      '</div>';
    card.querySelector(".card-title").textContent = m.title;

    const img = card.querySelector("img");
    img.alt = m.title;
    img.src = fallbackPoster(m.title);
    getPoster(m).then((url) => { img.src = url; });
    img.onerror = () => { img.onerror = null; img.src = fallbackPoster(m.title); };

    frag.appendChild(card);
  });
  grid.appendChild(frag);
}

function toEmbed(url) {
  if (!url) return null;
  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  if (yt) {
    const ytHost = ["www", "youtube", "com"].join(".");
    return "https://" + ytHost + "/embed/" + yt[1] + "?autoplay=1";
  }
  const vk = url.match(/vk\.(?:com|ru)\/video(-?\d+)_(\d+)/);
  if (vk) {
    const vkHost = ["vk", "com"].join(".");
    return "https://" + vkHost + "/video_ext.php?oid=" + vk[1] + "&id=" + vk[2] + "&hd=2&autoplay=1";
  }
  return null;
}

function openPlayer(movie) {
  if (!movie) return;
  $("modalTitle").textContent = movie.title + " (" + movie.year + ")";
  $("modalDesc").textContent = movie.desc;

  const isDirectVideo = /\.(mp4|webm|ogg)(\?.*)?$/i.test(movie.video || "");
  const embed = toEmbed(movie.video);
  const wrap = $("playerWrap");

  if (embed) {
    wrap.innerHTML = '<iframe src="' + embed + '" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen></iframe>';
  } else {
    const src = isDirectVideo ? movie.video : HD_FILMS[movie.id % HD_FILMS.length];
    if (typeof buildCustomPlayer === "function") {
      buildCustomPlayer(wrap, src);
    } else {
      wrap.innerHTML = '<video controls autoplay playsinline src="' + src + '"></video>';
    }
  }
  $("playerModal").classList.add("active");
}

function closeModals() {
  $("playerWrap").innerHTML = "";
  $("playerModal").classList.remove("active");
  $("addModal").classList.remove("active");
  $("addMovieForm").reset();
}

$("addMovieForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const btn = e.target.querySelector("button[type='submit']");
  btn.disabled = true;

  const payload = {
    title: $("newTitle").value.trim(),
    year: Number($("newYear").value),
    genre: $("newGenre").value,
    rating: Number($("newRating").value),
    poster: $("newPoster").value.trim() || "auto",
    video: $("newVideo").value.trim(),
    desc: $("newDesc").value.trim() || "Фильм из коллекции SPECTURE."
  };

  try {
    const res = await fetchWithTimeout(API, { method: "POST", headers: HEADERS, body: JSON.stringify(payload) }, 3000);
    if (!res.ok) throw new Error("HTTP " + res.status);
    const created = (await res.json())[0];
    movies.unshift(created);
  } catch (err) {
    movies.unshift({ id: Date.now(), ...payload });
  }

  saveLocalCache(movies);
  await updateHero();
  render();
  closeModals();
  btn.disabled = false;
});

$("moviesGrid").addEventListener("click", (e) => {
  const card = e.target.closest(".card");
  if (card) openPlayer(movies.find((m) => m.id === Number(card.dataset.id)));
});

$("openAddModalBtn").onclick = () => $("addModal").classList.add("active");
$("heroWatchBtn").onclick = () => openPlayer(featured || movies[0]);
document.querySelectorAll("[data-close]").forEach((b) => (b.onclick = closeModals));
[$("playerModal"), $("addModal")].forEach((m) => (m.onclick = (e) => e.target === m && closeModals()));

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") return closeModals();
  if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName)) return;

  const vid = document.getElementById("spVideo");
  if (!vid || !$("playerModal").classList.contains("active")) return;

  if (e.code === "Space") { e.preventDefault(); vid.paused ? vid.play() : vid.pause(); }
  if (e.code === "ArrowRight") vid.currentTime = Math.min(vid.duration || 0, vid.currentTime + 10);
  if (e.code === "ArrowLeft") vid.currentTime = Math.max(0, vid.currentTime - 10);
  if (e.code === "KeyM") document.getElementById("spMuteBtn")?.click();
  if (e.code === "KeyF") document.getElementById("spFullBtn")?.click();
});

let timer;
$("searchInput").oninput = () => { clearTimeout(timer); timer = setTimeout(render, 200); };
$("genreFilter").onchange = render;

loadMovies();
