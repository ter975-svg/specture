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
  if (!movies || !movies.length) return;

  const pool = movies.filter((m) => m._hasRealPoster === true);
  const sourceList = pool.length ? pool : movies;

  if (specificMovie) {
    featured = specificMovie;
  } else if (sourceList.length === 1) {
    featured = sourceList[0];
  } else {
    let next;
    let guard = 0;
    do {
      next = sourceList[Math.floor(Math.random() * sourceList.length)];
      guard++;
    } while (featured && next.id === featured.id && guard < 10);
    featured = next;
  }

  const activeId = featured.id;
  const heroSection = $("heroSection") || document.querySelector(".hero");
  const content = document.querySelector(".hero-content");
  const backdrop = $("heroBackdrop") || (heroSection && heroSection.querySelector(".hero-backdrop"));
  const metaEl = $("heroMeta") || (heroSection && heroSection.querySelector(".hero-badge"));
  const titleEl = $("heroTitle") || (heroSection && heroSection.querySelector("h1"));
  const descEl = $("heroDesc") || (heroSection && heroSection.querySelector("p"));
  const watchBtn = $("heroWatchBtn");

  const applyHeroData = () => {
    if (!featured || featured.id !== activeId) return;
    if (heroSection) heroSection.classList.remove("is-loading");
    if (watchBtn) watchBtn.disabled = false;
    if (metaEl) metaEl.textContent = "Рекомендуем • " + (featured.year || "") + " • " + (featured.genre || "");
    if (titleEl) titleEl.textContent = featured.title || "Фильм дня";
    if (descEl) descEl.textContent = featured.desc || "";
    if (content) content.classList.remove("fading");

    if (backdrop) {
      const sessionKey = (featured.id || "") + "_" + (featured.title || "") + "_" + (featured.year || "");
      if (typeof posters !== "undefined" && posters.has(sessionKey)) {
        backdrop.style.backgroundImage = 'url("' + posters.get(sessionKey) + '")';
        return;
      }

      if (typeof fallbackPoster === "function") {
        backdrop.style.backgroundImage = 'url("' + fallbackPoster(featured) + '")';
      }

      if (typeof getPoster === "function") {
        getPoster(featured).then((url) => {
          if (featured && featured.id === activeId && url) {
            backdrop.style.backgroundImage = 'url("' + url + '")';
          }
        });
      }
    }
  };

  const isCurrentlyLoading = heroSection && heroSection.classList.contains("is-loading");
  if (content && !isCurrentlyLoading) {
    content.classList.add("fading");
    setTimeout(applyHeroData, 220);
  } else {
    applyHeroData();
  }
}

function startHeroSlider() {
  if (heroTimer) clearInterval(heroTimer);
  heroTimer = setInterval(() => {
    const pModal = $("playerModal");
    const aModal = $("addModal");
    if ((pModal && pModal.classList.contains("active")) || (aModal && aModal.classList.contains("active"))) return;
    updateHero();
  }, 9000);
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
