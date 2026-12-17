const posters = new Map();
const posterMemoryCache = new Map();
const savedToDbKeys = new Set();

function getPosterCacheKey(movie) {
  return getPosterRequestKey(movie?.title, movie?.year);
}

function escapeSvgText(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildPosterSvg(movie) {
  const title = escapeSvgText((movie?.title || "SPECTURE").slice(0, 26));
  const genre = escapeSvgText((movie?.genre || "Кино").slice(0, 22));
  const year = escapeSvgText(movie?.year ? String(movie.year) : "");
  const rating = movie?.rating ? `★ ${escapeSvgText(String(movie.rating))}` : "";

  const svg = `<svg xmlns="http://w3.org" width="400" height="600" viewBox="0 0 400 600">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#1b2236"/>
        <stop offset="55%" stop-color="#101420"/>
        <stop offset="100%" stop-color="#080a10"/>
      </linearGradient>
      <radialGradient id="glow" cx="75%" cy="20%" r="60%">
        <stop offset="0%" stop-color="rgba(212,175,55,0.22)"/>
        <stop offset="100%" stop-color="rgba(212,175,55,0)"/>
      </radialGradient>
    </defs>
    <rect width="400" height="600" fill="url(#bg)"/>
    <rect width="400" height="600" fill="url(#glow)"/>
    <rect x="20" y="20" width="360" height="560" rx="18" fill="none" stroke="rgba(212,175,55,0.35)" stroke-width="1.5"/>
    <text x="36" y="64" fill="#d4af37" font-family="system-ui, -apple-system, sans-serif" font-size="15" font-weight="700" letter-spacing="2">SPECTURE</text>
    <text x="364" y="64" text-anchor="end" fill="#facc15" font-family="system-ui, -apple-system, sans-serif" font-size="15" font-weight="600">${rating}</text>
    <text x="36" y="485" fill="#ffffff" font-family="system-ui, -apple-system, sans-serif" font-size="25" font-weight="700">${title}</text>
    <text x="36" y="518" fill="#9ca3af" font-family="system-ui, -apple-system, sans-serif" font-size="15">${genre}${year ? " • " + year : ""}</text>
  </svg>`;

  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

function fallbackPoster(movie) {
  return buildPosterSvg(movie);
}

/**
 * Сохраняет найденный постер в таблицу movies в Supabase,
 * чтобы при следующих заходах он брался из БД без расхода лимитов API.
 */
async function persistPosterToSupabase(movie, url) {
  if (!movie || !movie.title || !url || !url.startsWith("http")) return;
  if (typeof API === "undefined" || typeof HEADERS === "undefined") return;

  const dbKey = `${normalizeTitle(movie.title)}_${movie.year || ""}`;
  if (savedToDbKeys.has(dbKey) && movie.poster === url) return;

  movie.poster = url;
  savedToDbKeys.add(dbKey);

  try {
    // 1. Если у фильма есть реальный ID из базы (не временный timestamp) — обновляем по ID
    if (movie.id && Number(movie.id) < 1e12) {
      const res = await fetch(`${API}?id=eq.${encodeURIComponent(movie.id)}`, {
        method: "PATCH",
        headers: { ...HEADERS, Prefer: "return=representation" },
        body: JSON.stringify({ poster: url })
      });
      if (res.ok) {
        const updated = await res.json();
        if (Array.isArray(updated) && updated.length > 0) return;
      }
    }

    // 2. Пробуем обновить по точному названию фильма в таблице movies
    const patchByTitle = await fetch(
      `${API}?title=eq.${encodeURIComponent(movie.title)}`,
      {
        method: "PATCH",
        headers: { ...HEADERS, Prefer: "return=representation" },
        body: JSON.stringify({ poster: url })
      }
    );

    if (patchByTitle.ok) {
      const updatedRows = await patchByTitle.json();
      if (Array.isArray(updatedRows) && updatedRows.length > 0) {
        movie.id = updatedRows[0].id;
        return;
      }
    }

    // 3. Если фильма вообще нет в Supabase (например, из INITIAL_MOVIES) — добавляем его в БД
    const insertRes = await fetch(API, {
      method: "POST",
      headers: { ...HEADERS, Prefer: "return=representation" },
      body: JSON.stringify({
        title: movie.title,
        year: Number(movie.year) || 2024,
        genre: movie.genre || "Драма",
        rating: Number(movie.rating) || 8.0,
        description: movie.description || "",
        poster: url
      })
    });

    if (insertRes.ok) {
      const inserted = await insertRes.json();
      if (Array.isArray(inserted) && inserted[0]?.id) {
        movie.id = inserted[0].id;
      }
    }
  } catch (err) {
    savedToDbKeys.delete(dbKey);
    console.warn("Не удалось сохранить постер в Supabase:", err);
  }
}

async function getPoster(movie) {
  if (!movie) return buildPosterSvg({});

  const key = getPosterRequestKey(movie.title, movie.year);

  // 1. Сначала проверяем постер, который уже пришёл из базы данных Supabase (movie.poster)
  if (isLikelyPosterUrl(movie.poster)) {
    const dbImageValid = await verifyImageDimensions(movie.poster);
    if (dbImageValid) {
      movie._hasRealPoster = true;
      saveVerifiedPoster(key, dbImageValid);
      posterMemoryCache.set(key, dbImageValid);
      posters.set(key, dbImageValid);
      return dbImageValid;
    }
  }

  // 2. Проверяем кэш в памяти текущей вкладки
  if (posterMemoryCache.has(key)) {
    const cached = posterMemoryCache.get(key);
    movie._hasRealPoster = !cached.startsWith("data:");
    return cached;
  }

  // 3. Проверяем кэш в localStorage (если ранее уже находили и записали в БД)
  if (verifiedPosterCache[key]) {
    const cachedValid = await verifyImageDimensions(verifiedPosterCache[key]);
    if (cachedValid) {
      movie._hasRealPoster = true;
      posterMemoryCache.set(key, cachedValid);
      posters.set(key, cachedValid);
      // На всякий случай синхронизируем с Supabase, если в movie.poster было пусто
      if (movie.poster !== cachedValid) {
        persistPosterToSupabase(movie, cachedValid);
      }
      return cachedValid;
    }
  }

  // 4. Только если в БД и кэше пусто — обращаемся к API Кинопоиска
  let validUrl = null;
  if (movie.title && typeof fetchPosterFromApi === "function") {
    validUrl = await fetchPosterFromApi(movie.title, movie.year);
  }

  if (validUrl) {
    movie._hasRealPoster = true;
    saveVerifiedPoster(key, validUrl);
    posterMemoryCache.set(key, validUrl);
    posters.set(key, validUrl);

    // Сразу сохраняем найденный постер в базу данных Supabase
    await persistPosterToSupabase(movie, validUrl);
    return validUrl;
  }

  // 5. Если API недоступно или лимит исчерпан — отдаём SVG-заглушку без записи в БД
  movie._hasRealPoster = false;
  const fallbackSvg = buildPosterSvg(movie);
  posterMemoryCache.set(key, fallbackSvg);
  posters.set(key, fallbackSvg);
  return fallbackSvg;
}

function attachPoster(imgElement, movie) {
  if (!imgElement) return;

  const fallback = buildPosterSvg(movie);
  imgElement.src = fallback;
  imgElement.alt = movie?.title || "Постер фильма";

  const requestToken = `${Date.now()}_${Math.random()}`;
  imgElement.dataset.posterReq = requestToken;

  getPoster(movie).then((resolvedUrl) => {
    if (imgElement.dataset.posterReq === requestToken && resolvedUrl) {
      imgElement.src = resolvedUrl;
    }
  });
}
