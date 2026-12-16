function createMovieCard(m) {
  const card = document.createElement("article");
  card.className = "card";
  card.dataset.id = m.id;

  const posterWrap = document.createElement("div");
  posterWrap.className = "poster-wrap";
  const img = document.createElement("img");
  img.loading = "lazy";
  img.referrerPolicy = "no-referrer";
  img.alt = m.title || "";
  posterWrap.appendChild(img);

  const body = document.createElement("div");
  body.className = "card-body";
  const titleEl = document.createElement("div");
  titleEl.className = "card-title";
  titleEl.textContent = m.title || "Без названия";
  const metaEl = document.createElement("div");
  metaEl.className = "card-meta";
  metaEl.textContent = [m.year, m.genre].filter(Boolean).join(" • ");
  body.append(titleEl, metaEl);
  card.append(posterWrap, body);

  const fbUrl = typeof fallbackPoster === "function" ? fallbackPoster(m) : "";
  const sessionKey = typeof getPosterCacheKey === "function" ? getPosterCacheKey(m) : "";

  if (m._loadedPosterUrl) {
    img.src = m._loadedPosterUrl;
  } else if (sessionKey && typeof posters !== "undefined" && posters.has(sessionKey)) {
    const cachedUrl = posters.get(sessionKey);
    img.src = cachedUrl;
    if (cachedUrl.startsWith("http")) m._loadedPosterUrl = cachedUrl;
  } else {
    img.src = fbUrl;
    if (typeof getPoster === "function") {
      const prevState = m._hasRealPoster;
      getPoster(m).then((url) => {
        if (!url) return;
        if (url.startsWith("http")) m._loadedPosterUrl = url;
        if (img.src !== url) img.src = url;
        if (m._hasRealPoster !== prevState) scheduleSmoothSort();
      });
    }
  }

  img.onerror = () => {
    img.onerror = null;
    m._hasRealPoster = false;
    m._loadedPosterUrl = null;
    if (fbUrl) img.src = fbUrl;
  };
  return card;
}

function attachEdgeScrollZones(wrap, row) {
  const leftZone = document.createElement("button");
  leftZone.type = "button";
  leftZone.className = "row-edge-zone left";
  leftZone.setAttribute("aria-label", "Прокрутить влево");
  leftZone.textContent = "‹";

  const rightZone = document.createElement("button");
  rightZone.type = "button";
  rightZone.className = "row-edge-zone right";
  rightZone.setAttribute("aria-label", "Прокрутить вправо");
  rightZone.textContent = "›";

  let hoverInterval = null;
  let clickLockTimer = null;
  let isClickScrolling = false;
  let preferredSide = "right";

  const updateEdges = () => {
    const maxScroll = Math.max(0, row.scrollWidth - row.clientWidth);
    if (maxScroll <= 4) {
      wrap.classList.remove("can-scroll-left", "can-scroll-right");
      leftZone.classList.remove("is-visible");
      rightZone.classList.remove("is-visible");
      return;
    }

    const canLeft = row.scrollLeft > 6;
    const canRight = row.scrollLeft < maxScroll - 6;

    // Тёмный фейд в покое отображается на каждом краю, где есть скрытые карточки
    wrap.classList.toggle("can-scroll-left", canLeft);
    wrap.classList.toggle("can-scroll-right", canRight);

    // Кнопка со свечением при наведении показывается строго с ОДНОЙ стороны и никогда не пропадает
    let showLeft = false;
    let showRight = false;

    if (canLeft && canRight) {
      showLeft = preferredSide === "left";
      showRight = preferredSide !== "left";
    } else if (canRight) {
      showRight = true;
      preferredSide = "right";
    } else if (canLeft) {
      showLeft = true;
      preferredSide = "left";
    }

    leftZone.classList.toggle("is-visible", showLeft);
    rightZone.classList.toggle("is-visible", showRight);
  };

  const startAutoScroll = (dir) => {
    clearInterval(hoverInterval);
    hoverInterval = setInterval(() => {
      if (isClickScrolling) return;
      row.scrollLeft += dir * 20;
      updateEdges();
    }, 16);
  };

  const stopAutoScroll = () => clearInterval(hoverInterval);

  const triggerFastStep = (dir) => {
    isClickScrolling = true;
    clearTimeout(clickLockTimer);
    row.scrollBy({ left: dir * 690, behavior: "smooth" });
    clickLockTimer = setTimeout(() => {
      isClickScrolling = false;
      updateEdges();
    }, 400);
  };

  // Определяем сторону в зависимости от того, в какой половине ленты находится курсор
  wrap.addEventListener("mousemove", (e) => {
    const rect = wrap.getBoundingClientRect();
    const isLeftHalf = e.clientX - rect.left < rect.width * 0.45;
    const nextSide = isLeftHalf ? "left" : "right";
    if (nextSide !== preferredSide) {
      preferredSide = nextSide;
      updateEdges();
    }
  });

  leftZone.addEventListener("mouseenter", () => startAutoScroll(-1));
  leftZone.addEventListener("mouseleave", stopAutoScroll);
  leftZone.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    triggerFastStep(-1);
  });

  rightZone.addEventListener("mouseenter", () => startAutoScroll(1));
  rightZone.addEventListener("mouseleave", stopAutoScroll);
  rightZone.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    triggerFastStep(1);
  });

  row.addEventListener("scroll", updateEdges, { passive: true });
  window.addEventListener("resize", updateEdges, { passive: true });

  wrap.append(leftZone, rightZone);
  requestAnimationFrame(updateEdges);
  setTimeout(updateEdges, 250);
}

function renderSectionGrid(container, headingText, countText, items, emptyText) {
  const header = document.createElement("div");
  header.className = "section-header";
  const secTitle = document.createElement("h2");
  secTitle.className = "section-title";
  secTitle.textContent = headingText;
  const countEl = document.createElement("span");
  countEl.className = "movies-count";
  countEl.textContent = countText;
  header.append(secTitle, countEl);
  container.appendChild(header);

  if (!items.length) {
    const emptyEl = document.createElement("div");
    emptyEl.className = "empty";
    emptyEl.textContent = emptyText;
    container.appendChild(emptyEl);
    return;
  }
  const grid = document.createElement("div");
  grid.className = "grid";
  items.forEach((m) => grid.appendChild(createMovieCard(m)));
  container.appendChild(grid);
}

function render() {
  const q = $("searchInput") ? $("searchInput").value.toLowerCase().trim() : "";
  const container = getMainContainer();
  if (!container) return;
  container.innerHTML = "";
  container.className = "";

  if (q !== "") {
    const filtered = sortMoviesStable(movies.filter((m) => (m.title || "").toLowerCase().includes(q)));
    renderSectionGrid(container, "Результаты поиска по всему каталогу", "Найдено: " + filtered.length, filtered, "По вашему запросу фильмы не найдены");
    return;
  }

  if (currentGenrePage !== "all") {
    const genreMovies = sortMoviesStable(movies.filter((m) => m.genre === currentGenrePage));
    renderSectionGrid(container, "Все фильмы раздела «" + currentGenrePage + "»", "Всего: " + genreMovies.length, genreMovies, "В этом разделе пока нет фильмов");
    return;
  }

  const pinnedByGenre = getHomePinnedByGenre();
  GENRE_LIST.forEach((genreName) => {
    const genreMovies = pinnedByGenre[genreName] || [];
    const totalInGenre = movies.filter((m) => m.genre === genreName).length;
    if (!totalInGenre) return;

    const section = document.createElement("section");
    section.className = "genre-section";
    const head = document.createElement("div");
    head.className = "genre-header";
    const title = document.createElement("h2");
    title.className = "genre-title";
    title.textContent = genreName + " (" + totalInGenre + ")";
    const allBtn = document.createElement("button");
    allBtn.className = "genre-show-all";
    allBtn.textContent = "Смотреть все (" + totalInGenre + ") →";
    allBtn.onclick = () => openGenrePage(genreName);
    head.append(title, allBtn);

    const rowWrap = document.createElement("div");
    rowWrap.className = "genre-row-wrap";
    const row = document.createElement("div");
    row.className = "genre-row";
    genreMovies.forEach((m) => row.appendChild(createMovieCard(m)));
    rowWrap.appendChild(row);
    attachEdgeScrollZones(rowWrap, row);

    section.append(head, rowWrap);
    container.appendChild(section);
  });
}
