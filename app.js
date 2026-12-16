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
  if ($("addMovieForm")) $("addMovieForm").reset();
  if ($("archiveResults")) $("archiveResults").innerHTML = "";
  if ($("archiveQuery")) $("archiveQuery").value = "";
}

function handleGlobalKeydown(e) {
  if (e.key === "Escape") return closeModals();
  if (Array.of("INPUT", "TEXTAREA", "SELECT").includes(document.activeElement.tagName)) return;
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
  if (form) form.addEventListener("submit", handleAddMovieSubmit);

  const archiveBtn = $("archiveSearchBtn") || document.querySelector(".archive-search-row button");
  if (archiveBtn) archiveBtn.onclick = handleArchiveSearch;
  if ($("archiveQuery")) {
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

  if ($("openAddModalBtn")) $("openAddModalBtn").onclick = () => $("addModal").classList.add("active");
  if ($("heroWatchBtn")) $("heroWatchBtn").onclick = () => openPlayer(featured || movies.at(0));
  document.querySelectorAll("[data-close]").forEach((b) => (b.onclick = closeModals));
  Array.of($("playerModal"), $("addModal")).forEach((m) => {
    if (m) m.onclick = (e) => e.target === m && closeModals();
  });

  let timer;
  if ($("searchInput")) $("searchInput").oninput = () => { clearTimeout(timer); timer = setTimeout(render, 200); };
  if ($("genreFilter")) $("genreFilter").onchange = render;

  loadMovies();
});

document.addEventListener("keydown", handleGlobalKeydown);
