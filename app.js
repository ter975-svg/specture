function openPlayer(movie) {
  if (!movie) return;
  const modal = $("playerModal");
  const wrap = $("playerWrap");
  if (!modal || !wrap) return;

  const titleEl = $("playerTitle") || $("modalTitle") || modal.querySelector("h2, h3, .modal-title, .player-title");
  const metaEl = $("playerMeta") || $("modalMeta") || modal.querySelector(".player-meta, .modal-meta");
  const descEl = $("playerDesc") || $("modalDesc") || modal.querySelector(".player-desc, .modal-desc, p");

  if (titleEl) titleEl.textContent = movie.title || "Без названия";
  if (metaEl) metaEl.textContent = [movie.year, movie.genre, movie.rating ? "★ " + movie.rating : ""].filter(Boolean).join(" • ");
  if (descEl) descEl.textContent = movie.desc || "";

  const videoUrl = movie.video && movie.video.startsWith("http") ? movie.video : HD_FILMS[0];
  if (typeof buildCustomPlayer === "function") {
    buildCustomPlayer(wrap, videoUrl);
  }
  modal.classList.add("active");
}

function closeModals() {
  const vid = document.getElementById("spVideo");
  if (vid) {
    vid.pause();
    vid.removeAttribute("src");
    vid.load();
  }
  if ($("playerWrap")) $("playerWrap").innerHTML = "";
  if ($("playerModal")) $("playerModal").classList.remove("active");
  if ($("addModal")) $("addModal").classList.remove("active");
  if ($("authModal")) $("authModal").classList.remove("active");
  if ($("addMovieForm")) $("addMovieForm").reset();
  if ($("authForm")) $("authForm").reset();
  if ($("authMessage")) $("authMessage").textContent = "";
  if ($("archiveResults")) $("archiveResults").innerHTML = "";
  if ($("archiveQuery")) $("archiveQuery").value = "";
}

function handleGlobalKeydown(e) {
  if (e.key === "Escape") return closeModals();
  if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName)) return;
  const vid = document.getElementById("spVideo");
  if (!vid || !$("playerModal") || !$("playerModal").classList.contains("active")) return;
  if (e.code === "Space") { e.preventDefault(); vid.paused ? vid.play() : vid.pause(); }
  if (e.code === "ArrowRight") vid.currentTime = Math.min(vid.duration || 0, vid.currentTime + 10);
  if (e.code === "ArrowLeft") vid.currentTime = Math.max(0, vid.currentTime - 10);
  if (e.code === "KeyM") document.getElementById("spMuteBtn")?.click();
  if (e.code === "KeyF") document.getElementById("spFullBtn")?.click();
}

document.addEventListener("DOMContentLoaded", () => {
  const form = $("addMovieForm");
  if (form && typeof handleAddMovieSubmit === "function") {
    form.addEventListener("submit", handleAddMovieSubmit);
  }

  const archiveBtn = $("archiveSearchBtn") || document.querySelector(".archive-search-row button");
  if (archiveBtn && typeof handleArchiveSearch === "function") {
    archiveBtn.onclick = handleArchiveSearch;
  }
  if ($("archiveQuery") && typeof handleArchiveSearch === "function") {
    $("archiveQuery").addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); handleArchiveSearch(); }
    });
  }

  const container = getMainContainer();
  if (container) {
    container.addEventListener("click", (e) => {
      const card = e.target.closest(".card");
      if (card) openPlayer(movies.find((m) => m.id === Number(card.dataset.id)));
    });
  }

  const logoBtn = $("logoHomeBtn") || document.querySelector(".logo");
  if (logoBtn) {
    logoBtn.addEventListener("click", (e) => {
      e.preventDefault();
      if (typeof openHomePage === "function") openHomePage(true);
    });
  }

  if ($("heroBackBtn")) {
    $("heroBackBtn").onclick = () => {
      if (typeof openHomePage === "function") openHomePage(true);
    };
  }

  if ($("openAddModalBtn")) $("openAddModalBtn").onclick = () => $("addModal").classList.add("active");
  if ($("heroWatchBtn")) $("heroWatchBtn").onclick = () => openPlayer(featured || movies[0]);
  document.querySelectorAll("[data-close]").forEach((b) => (b.onclick = closeModals));
  [$("playerModal"), $("addModal"), $("authModal")].forEach((m) => {
    if (m) m.onclick = (e) => e.target === m && closeModals();
  });

  let timer;
  if ($("searchInput")) {
    $("searchInput").oninput = () => {
      clearTimeout(timer);
      timer = setTimeout(render, 180);
    };
  }

  if ($("genreFilter")) {
    $("genreFilter").onchange = (e) => {
      const val = e.target.value;
      if (typeof openGenrePage === "function") openGenrePage(val, true);
    };
  }

  window.addEventListener("popstate", () => {
    if (typeof syncRouteFromHash === "function") syncRouteFromHash();
    if (typeof updateHero === "function") updateHero();
    if (typeof startHeroSlider === "function") startHeroSlider();
    render();
  });

  if (typeof initAuth === "function") initAuth();
  loadMovies();
});

document.addEventListener("keydown", handleGlobalKeydown);
