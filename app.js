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
}

document.addEventListener("DOMContentLoaded", () => {
  // Удаляем из DOM элементы добавления фильма и выбора жанров, если они есть в HTML
  $("openAddModalBtn")?.remove();
  $("addModal")?.remove();
  $("genreFilter")?.remove();

  if (typeof initAuth === "function") initAuth();
  if (typeof loadMovies === "function") loadMovies();

  $("searchInput")?.addEventListener("input", () => {
    if (typeof applyFilters === "function") {
      clearTimeout(window.searchTimer);
      window.searchTimer = setTimeout(applyFilters, 180);
    }
  });

  document.addEventListener("click", (e) => {
    const closeBtn = e.target.closest(".close-modal, .modal-close, .close-btn, [data-close-modal]");
    const isCross = e.target.tagName === "BUTTON" && ["×", "✕", "✖", "X"].includes(e.target.textContent.trim());
    if (closeBtn || isCross) {
      e.preventDefault();
      closeModals();
      return;
    }
    if (e.target.classList.contains("modal-overlay") || e.target.classList.contains("modal")) {
      closeModals();
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeModals();
  });
});
