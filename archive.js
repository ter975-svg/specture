async function handleArchiveSearch() {
  const input = $("archiveQuery");
  const resultsBox = $("archiveResults");
  if (!input || !resultsBox) return;

  const query = input.value.trim();
  if (!query) return;

  resultsBox.innerHTML = '<div class="archive-status">Поиск в базе фильмов...</div>';

  try {
    const cleanQuery = query.replace(/\s*\(.*?\)/g, "").trim();
    const enTitle = (typeof WIKI_MAP !== "undefined" && WIKI_MAP[query]) ? WIKI_MAP[query] : cleanQuery;
    const posterUrl = typeof searchImdbPoster === "function"
      ? (await searchImdbPoster(enTitle, null)) || (await searchItunesMovie(enTitle, null))
      : null;

    resultsBox.innerHTML = "";
    const item = document.createElement("div");
    item.className = "archive-item";

    const info = document.createElement("div");
    info.className = "archive-info";

    const nameEl = document.createElement("div");
    nameEl.className = "archive-name";
    nameEl.textContent = query;

    const metaEl = document.createElement("div");
    metaEl.className = "archive-meta";
    metaEl.textContent = posterUrl ? "Обложка найдена автоматически" : "Будет сгенерирована HD-обложка";

    info.append(nameEl, metaEl);

    const useBtn = document.createElement("button");
    useBtn.type = "button";
    useBtn.className = "btn-use-archive";
    useBtn.textContent = "Заполнить";
    useBtn.onclick = () => {
      if ($("newTitle")) $("newTitle").value = query;
      if ($("newPoster")) $("newPoster").value = posterUrl || "auto";
      if ($("newVideo") && !$("newVideo").value && Array.isArray(HD_FILMS) && HD_FILMS.length) {
        $("newVideo").value = HD_FILMS.at(0);
      }
      resultsBox.innerHTML = "";
    };

    item.append(info, useBtn);
    resultsBox.appendChild(item);
  } catch (e) {
    resultsBox.innerHTML = '<div class="archive-status">Не удалось выполнить поиск</div>';
  }
}

async function handleAddMovieSubmit(e) {
  e.preventDefault();
  const btn = e.target.querySelector("button[type='submit']");
  if (btn) btn.disabled = true;

  const ratingInput = $("newRating");
  const parsedRating = ratingInput ? parseFloat(ratingInput.value) : 8.5;

  const payload = {
    title: $("newTitle").value.trim(),
    year: Number($("newYear").value) || new Date().getFullYear(),
    genre: $("newGenre").value,
    rating: isFinite(parsedRating) ? parsedRating : 8.5,
    poster: $("newPoster").value.trim() || "auto",
    video: $("newVideo").value.trim(),
    desc: $("newDesc").value.trim() || "Фильм из коллекции SPECTURE."
  };

  try {
    const res = await fetchWithTimeout(API, { method: "POST", headers: HEADERS, body: JSON.stringify(payload) }, 3000);
    if (!res.ok) throw new Error("HTTP " + res.status);
    const createdList = await res.json();
    const createdItem = Array.isArray(createdList) ? createdList.at(0) : null;
    movies.unshift(createdItem || { id: Date.now(), ...payload });
  } catch (err) {
    movies.unshift({ id: Date.now(), ...payload });
  }

  saveLocalCache(movies);
  updateHero(movies.at(0));
  startHeroSlider();
  render();
  closeModals();
  if (btn) btn.disabled = false;
}
