if (typeof window.$ === "undefined") {
  window.$ = (id) => document.getElementById(id);
}

function getMainContainer() {
  return (
    document.getElementById("moviesGrid") ||
    document.getElementById("catalogGrid") ||
    document.querySelector(".movies-grid, .catalog-grid, main")
  );
}

function closeModals() {
  document.querySelectorAll(".modal-overlay, .modal").forEach((m) => m.classList.remove("active"));
  if ($("authMessage")) {
    $("authMessage").textContent = "";
    $("authMessage").classList.remove("success");
  }
  if ($("authForm")) $("authForm").reset();
  if ($("videoFrame")) $("videoFrame").src = "";
  if ($("playerWrap")) $("playerWrap").innerHTML = "";
}

function openMoviePlayer(movie) {
  if (!movie) return;
  const modal = $("playerModal");
  if (!modal) return;

  if ($("playerTitle")) $("playerTitle").textContent = movie.title || "Без названия";
  if ($("playerMeta")) {
    $("playerMeta").textContent = [movie.year, movie.genre, movie.rating ? "★ " + movie.rating : ""]
      .filter(Boolean)
      .join(" • ");
  }
  if ($("playerDesc")) $("playerDesc").textContent = movie.desc || "";

  const playerContainer = $("playerWrap");
  if (playerContainer && typeof buildCustomPlayer === "function") {
    buildCustomPlayer(playerContainer, movie.video || "");
  }

  modal.classList.add("active");
}

function goHome(e) {
  if (e) e.preventDefault();
  document.querySelectorAll("[data-genre], .nav-link, .genre-tab").forEach((el) => {
    const g = el.dataset.genre || el.textContent.trim();
    el.classList.toggle("active", g === "all" || g === "Все жанры");
  });
  if (typeof openHomePage === "function") {
    openHomePage(true);
  } else {
    window.location.href = "index.html";
  }
}

document.addEventListener("DOMContentLoaded", () => {
  $("openAddModalBtn")?.remove();
  $("addModal")?.remove();
  $("genreFilter")?.remove();

  if (typeof initAuth === "function") initAuth();
  if (typeof loadMovies === "function") loadMovies();

  $("searchInput")?.addEventListener("input", () => {
    if (typeof render === "function") {
      clearTimeout(window.searchTimer);
      window.searchTimer = setTimeout(render, 180);
    }
  });

  // Кнопка «Смотреть сейчас» в баннере
  $("heroWatchBtn")?.addEventListener("click", () => {
    if (typeof featured !== "undefined" && featured) {
      openMoviePlayer(featured);
    }
  });

  // Кнопка «← На главную» в разделах
  $("heroBackBtn")?.addEventListener("click", goHome);

  // Логотип и основной заголовок сайта в шапке
  document.querySelectorAll(".logo, .brand, header h1, .header-logo, a.logo").forEach((el) => {
    el.style.cursor = "pointer";
    el.addEventListener("click", goHome);
  });

  document.addEventListener("click", (e) => {
    // 1. Закрытие модальных окон
    const closeBtn = e.target.closest(".close-modal, .modal-close, .close-btn, [data-close], [data-close-modal]");
    const isCross = e.target.tagName === "BUTTON" && ["×", "✕", "✖", "X"].includes(e.target.textContent.trim());
    if (closeBtn || isCross) {
      e.preventDefault();
      closeModals();
      return;
    }
    if (e.target.classList.contains("modal-overlay") || e.target.classList.contains("modal")) {
      closeModals();
      return;
    }

    // 2. Клик по кнопке «← На главную» или заголовку SPECTURE (на случай динамической перерисовки)
    if (e.target.closest("#heroBackBtn, .logo, .brand, header h1")) {
      goHome(e);
      return;
    }

    // 3. Переключение жанров в меню навигации (Все жанры / Фантастика / Боевик / Драма / Анимация)
    const navBtn = e.target.closest("[data-genre], .nav-link, .genre-tab, nav button, nav a");
    if (navBtn && !navBtn.closest(".modal")) {
      const genreAttr = navBtn.dataset.genre;
      const label = navBtn.textContent.trim();
      const targetGenre = genreAttr || (label === "Все жанры" ? "all" : label);

      if (targetGenre === "all" || (typeof GENRE_LIST !== "undefined" && GENRE_LIST.includes(targetGenre))) {
        e.preventDefault();
        document.querySelectorAll("[data-genre], .nav-link, .genre-tab, nav button, nav a").forEach((b) => {
          b.classList.remove("active");
        });
        navBtn.classList.add("active");

        if (targetGenre === "all") {
          goHome(e);
        } else if (typeof openGenrePage === "function") {
          openGenrePage(targetGenre, true);
        }
        return;
      }
    }

    // 4. Открытие плеера при клике на карточку
    const card = e.target.closest(".card");
    if (card) {
      const movieId = card.dataset.id;
      const movie = Array.isArray(movies) ? movies.find((m) => String(m.id) === String(movieId)) : null;
      if (movie) openMoviePlayer(movie);
    }
  });

  // Поддержка кнопок «Назад» и «Вперёд» в браузере
  window.addEventListener("popstate", () => {
    if (typeof syncRouteFromHash === "function") syncRouteFromHash();
    if (typeof updateHero === "function") updateHero();
    if (typeof startHeroSlider === "function") startHeroSlider();
    if (typeof render === "function") render();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeModals();
  });
});
