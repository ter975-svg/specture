let movies = new Array();
let featured = null;
let heroTimer = null;
const $ = (id) => document.getElementById(id);

function getLocalCache() {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return Array.isArray(parsed) && parsed.length ? parsed : Array.from(FALLBACK_CATALOG);
  } catch (e) {
    return Array.from(FALLBACK_CATALOG);
  }
}

function saveLocalCache(list) {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(list));
  } catch (e) {}
}

function updateHero(specificMovie = null) {
  if (!movies.length) return;
  if (specificMovie) {
    featured = specificMovie;
  } else if (movies.length === 1) {
    featured = movies.at(0);
  } else {
    let next;
    do {
      next = movies.at(Math.floor(Math.random() * movies.length));
    } while (featured && next.id === featured.id);
    featured = next;
  }

  const activeId = featured.id;
  const content = document.querySelector(".hero-content");
  const backdrop = $("heroBackdrop");

  if (content) content.classList.add("fading");
  if (backdrop) {
    backdrop.style.opacity = "0";
    backdrop.style.transform = "scale(1.02)";
  }

  setTimeout(() => {
    if (!featured || featured.id !== activeId) return;
    if ($("heroMeta")) $("heroMeta").textContent = "Рекомендуем • " + (featured.year || "") + " • " + (featured.genre || "");
    if ($("heroTitle")) $("heroTitle").textContent = featured.title || "SPECTURE";
    if ($("heroDesc")) $("heroDesc").textContent = featured.desc || "";
    if (content) content.classList.remove("fading");

    if (typeof getPoster === "function" && backdrop) {
      getPoster(featured).then((url) => {
        if (featured && featured.id === activeId) {
          backdrop.style.backgroundImage = 'url("' + url + '")';
          backdrop.style.opacity = "0.85";
          backdrop.style.transform = "scale(1)";
        }
      });
    }
  }, 250);
}

function startHeroSlider() {
  if (heroTimer) clearInterval(heroTimer);
  heroTimer = setInterval(() => {
    const pModal = $("playerModal");
    const aModal = $("addModal");
    const isModalOpen = (pModal && pModal.classList.contains("active")) || (aModal && aModal.classList.contains("active"));
    if (!isModalOpen && movies.length > 1) updateHero();
  }, 7000);
}

function toEmbed(url) {
  if (!url) return null;
  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  if (yt) return "https://" + Array.of("www", "youtube", "com").join(".") + "/embed/" + yt.at(1) + "?autoplay=1";
  const vk = url.match(/vk\.(?:com|ru)\/video(-?\d+)_(\d+)/);
  if (vk) return "https://" + Array.of("vk", "com").join(".") + "/video_ext.php?oid=" + vk.at(1) + "&id=" + vk.at(2) + "&hd=2&autoplay=1";
  return null;
}

function openPlayer(movie) {
  if (!movie) return;
  if ($("modalTitle")) $("modalTitle").textContent = movie.title + " (" + movie.year + ")";
  if ($("modalDesc")) $("modalDesc").textContent = movie.desc || "";

  const isDirectVideo = /\.(mp4|webm|ogg)(\?.*)?$/i.test(movie.video || "");
  const embed = toEmbed(movie.video);
  const wrap = $("playerWrap");
  if (!wrap) return;

  if (embed) {
    wrap.innerHTML = '<iframe src="' + embed + '" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen></iframe>';
  } else {
    const src = isDirectVideo ? movie.video : HD_FILMS.at(movie.id % HD_FILMS.length);
    if (typeof buildCustomPlayer === "function") buildCustomPlayer(wrap, src);
    else wrap.innerHTML = '<video controls autoplay playsinline src="' + src + '"></video>';
  }
  if ($("playerModal")) $("playerModal").classList.add("active");
}
