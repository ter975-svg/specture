const GENRE_BANNERS = {
  "Фантастика": {
    badge: "Раздел каталога • Фантастика",
    desc: "Далёкие галактики, путешествия сквозь время, киберпанк и технологии будущего.",
    image: "https://unsplash.com",
    colors: ["#06142e", "#0ea5e9", "#38bdf8"]
  },
  "Боевик": {
    badge: "Раздел каталога • Боевик",
    desc: "Динамичные погони, напряжённые схватки, спецоперации и бескомпромиссный экшен.",
    image: "https://unsplash.com",
    colors: ["#2b0d08", "#f97316", "#fb923c"]
  },
  "Драма": {
    badge: "Раздел каталога • Драма",
    desc: "Сильные человеческие истории, глубокие характеры, выбор и эмоции на пределе.",
    image: "https://unsplash.com",
    colors: ["#1f160c", "#d97706", "#f59e0b"]
  },
  "Анимация": {
    badge: "Раздел каталога • Анимация",
    desc: "Яркие волшебные миры, захватывающие приключения и визуальные шедевры для всей семьи.",
    image: "https://unsplash.com",
    colors: ["#06241d", "#10b981", "#34d399"]
  }
};

function applySiteTheme(genreName) {
  if (!document.body) return;
  if (genreName && genreName !== "all" && GENRE_BANNERS[genreName]) {
    document.body.setAttribute("data-theme", genreName);
  } else {
    document.body.removeAttribute("data-theme");
  }
}

function createGenreFallbackBanner(genreName) {
  const cfg = GENRE_BANNERS[genreName] || GENRE_BANNERS["Драма"];
  const c = Object.assign(document.createElement("canvas"), { width: 1600, height: 900 });
  const ctx = c.getContext("2d");

  const grad = ctx.createLinearGradient(0, 0, 1600, 900);
  grad.addColorStop(0, cfg.colors[0]);
  grad.addColorStop(0.55, cfg.colors[1]);
  grad.addColorStop(1, "#08080a");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1600, 900);

  const glow = ctx.createRadialGradient(1100, 420, 60, 1100, 420, 680);
  glow.addColorStop(0, cfg.colors[2] + "55");
  glow.addColorStop(1, "transparent");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 1600, 900);

  return c.toDataURL("image/jpeg", 0.9);
}

function renderGenreBanner(genreName) {
  applySiteTheme(genreName);
  const cfg = GENRE_BANNERS[genreName] || {
    badge: "Раздел каталога",
    desc: "Все фильмы выбранного жанра в коллекции SPECTURE.",
    image: "",
    colors: ["#111216", "#d4af37", "#f3f4f6"]
  };

  const heroSection = document.getElementById("heroSection") || document.querySelector(".hero");
  const content = document.querySelector(".hero-content");
  const backdrop = document.getElementById("heroBackdrop") || (heroSection && heroSection.querySelector(".hero-backdrop"));
  const metaEl = document.getElementById("heroMeta");
  const titleEl = document.getElementById("heroTitle");
  const descEl = document.getElementById("heroDesc");
  const watchBtn = document.getElementById("heroWatchBtn");
  const backBtn = document.getElementById("heroBackBtn");

  if (heroTimer) clearInterval(heroTimer);
  if (content) content.classList.add("fading");
  if (backdrop) backdrop.classList.add("fading");

  setTimeout(() => {
    if (heroSection) {
      heroSection.classList.remove("is-loading");
      heroSection.classList.add("is-genre-page");
    }

    const count = Array.isArray(movies) ? movies.filter((m) => m.genre === genreName).length : 0;
    if (metaEl) metaEl.textContent = cfg.badge + (count ? " • " + count + " фильмов" : "");
    if (titleEl) titleEl.textContent = genreName;
    if (descEl) descEl.textContent = cfg.desc;
    if (watchBtn) watchBtn.style.display = "none";
    if (backBtn) backBtn.style.display = "inline-flex";
    if (content) content.classList.remove("fading");

    if (backdrop) {
      const fallbackUrl = createGenreFallbackBanner(genreName);
      backdrop.style.backgroundImage = 'url("' + fallbackUrl + '")';
      backdrop.classList.remove("fading");

      if (cfg.image) {
        const probe = new Image();
        probe.referrerPolicy = "no-referrer";
        probe.onload = () => {
          if (currentGenrePage === genreName) {
            backdrop.style.backgroundImage = 'url("' + cfg.image + '")';
          }
        };
        probe.src = cfg.image;
      }
    }
  }, 240);
}

function updateHero(specificMovie = null) {
  if (typeof currentGenrePage === "string" && currentGenrePage !== "all") {
    renderGenreBanner(currentGenrePage);
    return;
  }

  applySiteTheme("all");
  if (!Array.isArray(movies) || !movies.length) return;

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
    } while (featured && next.id === featured.id && guard < 12);
    featured = next;
  }

  const activeId = featured.id;
  const heroSection = document.getElementById("heroSection") || document.querySelector(".hero");
  const content = document.querySelector(".hero-content");
  const backdrop = document.getElementById("heroBackdrop") || (heroSection && heroSection.querySelector(".hero-backdrop"));
  const metaEl = document.getElementById("heroMeta");
  const titleEl = document.getElementById("heroTitle");
  const descEl = document.getElementById("heroDesc");
  const watchBtn = document.getElementById("heroWatchBtn");
  const backBtn = document.getElementById("heroBackBtn");

  const isCurrentlyLoading = heroSection && heroSection.classList.contains("is-loading");

  const applySlide = () => {
    if (!featured || featured.id !== activeId || currentGenrePage !== "all") return;
    if (heroSection) {
      heroSection.classList.remove("is-loading");
      heroSection.classList.remove("is-genre-page");
    }
    if (watchBtn) {
      watchBtn.style.display = "inline-flex";
      watchBtn.disabled = false;
    }
    if (backBtn) backBtn.style.display = "none";
    if (metaEl) metaEl.textContent = "Рекомендуем • " + (featured.year || "") + " • " + (featured.genre || "");
    if (titleEl) titleEl.textContent = featured.title || "Фильм дня";
    if (descEl) descEl.textContent = featured.desc || "";
    if (content) content.classList.remove("fading");

    if (backdrop) {
      const sessionKey = typeof getPosterCacheKey === "function" ? getPosterCacheKey(featured) : "";
      if (sessionKey && typeof posters !== "undefined" && posters.has(sessionKey)) {
        backdrop.style.backgroundImage = 'url("' + posters.get(sessionKey) + '")';
        backdrop.classList.remove("fading");
        return;
      }

      if (typeof fallbackPoster === "function") {
        backdrop.style.backgroundImage = 'url("' + fallbackPoster(featured) + '")';
        backdrop.classList.remove("fading");
      }

      if (typeof getPoster === "function") {
        getPoster(featured).then((url) => {
          if (currentGenrePage === "all" && featured && featured.id === activeId && url) {
            backdrop.style.backgroundImage = 'url("' + url + '")';
            backdrop.classList.remove("fading");
          }
        });
      }
    }
  };

  if (!isCurrentlyLoading) {
    if (content) content.classList.add("fading");
    if (backdrop) backdrop.classList.add("fading");
    setTimeout(applySlide, 320);
  } else {
    applySlide();
  }
}

function startHeroSlider() {
  if (heroTimer) clearInterval(heroTimer);
  if (typeof currentGenrePage === "string" && currentGenrePage !== "all") return;
  heroTimer = setInterval(() => {
    if (typeof currentGenrePage === "string" && currentGenrePage !== "all") return;
    const pModal = document.getElementById("playerModal");
    const aModal = document.getElementById("addModal");
    if ((pModal && pModal.classList.contains("active")) || (aModal && aModal.classList.contains("active"))) return;
    updateHero();
  }, 8500);
}
