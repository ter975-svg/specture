const posters = new Map();

const GENRE_THEMES = {
  "Фантастика": { top: "#0f172a", bottom: "#08080a", glow: "rgba(56, 189, 248, 0.22)" },
  "Боевик": { top: "#1f120e", bottom: "#08080a", glow: "rgba(249, 115, 22, 0.22)" },
  "Драма": { top: "#1c1710", bottom: "#08080a", glow: "rgba(212, 175, 55, 0.26)" },
  "Анимация": { top: "#0d1f1a", bottom: "#08080a", glow: "rgba(52, 211, 153, 0.22)" }
};

const EXTRA_EN_TITLES = {
  "Оппенгеймер": "Oppenheimer",
  "Рататуй": "Ratatouille",
  "Головоломка": "Inside Out",
  "Головоломка 2": "Inside Out 2",
  "Интерстеллар": "Interstellar",
  "Начало": "Inception",
  "Тёмный рыцарь": "The Dark Knight",
  "Темный рыцарь": "The Dark Knight",
  "Бегущий по лезвию 2049": "Blade Runner 2049",
  "Побег из Шоушенка": "The Shawshank Redemption",
  "Унесённые призраками": "Spirited Away",
  "Унесенные призраками": "Spirited Away",
  "Дюна": "Dune",
  "Дюна: Часть вторая": "Dune: Part Two",
  "Джон Уик": "John Wick",
  "Зелёная миля": "The Green Mile",
  "Зеленая миля": "The Green Mile",
  "Человек-паук: Через вселенные": "Spider-Man: Into the Spider-Verse",
  "Человек-паук: Паутина вселенных": "Spider-Man: Across the Spider-Verse",
  "Бойцовский клуб": "Fight Club",
  "Матрица": "The Matrix",
  "Форрест Гамп": "Forrest Gump",
  "Крёстный отец": "The Godfather",
  "Крестный отец": "The Godfather",
  "Криминальное чтиво": "Pulp Fiction",
  "Властелин колец: Братство Кольца": "The Lord of the Rings: The Fellowship of the Ring",
  "Гладиатор": "Gladiator",
  "Титаник": "Titanic",
  "Аватар": "Avatar",
  "Аватар: Путь воды": "Avatar: The Way of Water",
  "Джокер": "Joker",
  "Паразиты": "Parasite",
  "Довод": "Tenet",
  "Престиж": "The Prestige",
  "Отступники": "The Departed",
  "Волк с Уолл-стрит": "The Wolf of Wall Street",
  "Остров проклятых": "Shutter Island",
  "Мстители: Финал": "Avengers: Endgame",
  "Мстители: Война бесконечности": "Avengers: Infinity War",
  "ВАЛЛ-И": "WALL-E",
  "Тайна Коко": "Coco",
  "Зверополис": "Zootopia",
  "Холодное сердце": "Frozen",
  "Шрек": "Shrek",
  "Король Лев": "The Lion King",
  "Леон": "Leon: The Professional",
  "1+1": "The Intouchables",
  "Джентльмены": "The Gentlemen",
  "Большой куш": "Snatch",
  "Карты, деньги, два ствола": "Lock, Stock and Two Smoking Barrels",
  "Безумный Макс: Дорога ярости": "Mad Max: Fury Road",
  "Терминатор 2: Судный день": "Terminator 2: Judgment Day",
  "Чужой": "Alien",
  "Назад в будущее": "Back to the Future",
  "Звёздные войны": "Star Wars",
  "Гарри Поттер и философский камень": "Harry Potter and the Sorcerer's Stone",
  "Пираты Карибского моря: Проклятие Чёрной жемчужины": "Pirates of the Caribbean: The Curse of the Black Pearl"
};

function drawRoundedBox(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (typeof ctx.roundRect === "function") {
    ctx.roundRect(x, y, w, h, r);
  } else {
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
  }
  ctx.closePath();
}

function fallbackPoster(movieOrTitle) {
  const isObj = movieOrTitle && typeof movieOrTitle === "object";
  const title = isObj ? (movieOrTitle.title || "Фильм") : String(movieOrTitle || "Фильм");
  const genre = isObj && movieOrTitle.genre ? movieOrTitle.genre : "Драма";
  const year = isObj && movieOrTitle.year ? String(movieOrTitle.year) : "";
  const theme = GENRE_THEMES[genre] || GENRE_THEMES["Драма"];

  const c = Object.assign(document.createElement("canvas"), { width: 800, height: 1200 });
  const ctx = c.getContext("2d");

  const bgGrad = ctx.createLinearGradient(0, 0, 800, 1200);
  bgGrad.addColorStop(0, theme.top);
  bgGrad.addColorStop(1, theme.bottom);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 800, 1200);

  const radGrad = ctx.createRadialGradient(400, 540, 50, 400, 540, 480);
  radGrad.addColorStop(0, theme.glow);
  radGrad.addColorStop(1, "transparent");
  ctx.fillStyle = radGrad;
  ctx.fillRect(0, 0, 800, 1200);

  drawRoundedBox(ctx, 32, 32, 736, 1136, 68);
  ctx.strokeStyle = "#d4af37";
  ctx.globalAlpha = 0.65;
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.globalAlpha = 1;

  ctx.fillStyle = "#d4af37";
  ctx.font = "bold 28px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("S P E C T U R E", 400, 122);

  ctx.fillStyle = "#f3f4f6";
  ctx.font = "bold 64px sans-serif";
  const words = title.split(" ");
  const lines = [];
  let line = "";
  for (const w of words) {
    const test = (line + " " + w).trim();
    if (ctx.measureText(test).width > 640 && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);

  const visibleLines = lines.slice(0, 4);
  const startY = 590 - ((visibleLines.length - 1) * 40);
  visibleLines.forEach((l, idx) => ctx.fillText(l, 400, startY + idx * 80));

  const badgeText = (genre + (year ? " • " + year : "")).toUpperCase();
  ctx.font = "bold 26px sans-serif";
  const badgeW = Math.min(600, ctx.measureText(badgeText).width + 76);
  drawRoundedBox(ctx, 400 - badgeW / 2, 1020, badgeW, 62, 31);
  ctx.fillStyle = "rgba(212, 175, 55, 0.1)";
  ctx.fill();
  ctx.strokeStyle = "#d4af37";
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.globalAlpha = 1;

  ctx.fillStyle = "#d4af37";
  ctx.fillText(badgeText, 400, 1060);
  return c.toDataURL("image/png");
}

function persistPosterToSupabase(movie, url) {
  if (!movie || !movie.id || movie.id > 1e12 || !url || !url.startsWith("http")) return;
  if (movie.poster === url) return;
  movie.poster = url;
  fetch(API + "?id=eq." + movie.id, {
    method: "PATCH",
    headers: HEADERS,
    body: JSON.stringify({ poster: url })
  }).catch(() => {});
}

function getKnownEnglishTitle(title) {
  const cleanKey = String(title || "").trim();
  if (EXTRA_EN_TITLES[cleanKey]) return EXTRA_EN_TITLES[cleanKey];
  if (typeof WIKI_MAP !== "undefined" && WIKI_MAP[cleanKey]) {
    return WIKI_MAP[cleanKey].replace(/\s*\(.*?\)/g, "").trim();
  }
  return null;
}

async function getPoster(movie) {
  const sessionKey = (movie.title || "") + "_" + (movie.year || "");
  if (posters.has(sessionKey)) return posters.get(sessionKey);

  // 1. Проверяем прямую ссылку из базы, только если это НЕ старый мусор из Википедии
  const isTrustedDirect = movie.poster &&
    movie.poster.startsWith("http") &&
    movie.poster.length > 28 &&
    !movie.poster.includes("placehold.co") &&
    !movie.poster.includes("wikimedia.org") &&
    !movie.poster.includes("wikipedia.org");

  if (isTrustedDirect) {
    const validDirect = await verifyImageDimensions(movie.poster);
    if (validDirect) {
      movie._hasRealPoster = true;
      posters.set(sessionKey, validDirect);
      return validDirect;
    }
  }

  // 2. Мгновенный проверенный кэш
  if (verifiedPosterCache[sessionKey]) {
    movie._hasRealPoster = true;
    posters.set(sessionKey, verifiedPosterCache[sessionKey]);
    return verifiedPosterCache[sessionKey];
  }

  // 3. Параллельный поиск по официальным базам (IMDb + iTunes)
  const knownEn = getKnownEnglishTitle(movie.title);
  const queries = [];
  if (knownEn) {
    queries.push(searchImdbPoster(knownEn, movie.year));
    queries.push(searchItunesMovie(knownEn, movie.year));
  }
  queries.push(searchImdbPoster(movie.title, movie.year));
  queries.push(searchItunesMovie(movie.title, movie.year));

  let foundUrl = null;
  try {
    foundUrl = await Promise.any(
      queries.map((p) => p.then((u) => verifyImageDimensions(u)).then((valid) => (valid ? valid : Promise.reject())))
    );
  } catch (e) {}

  // 4. Резервный перевод названия через Википедию -> строгий поиск постера в IMDb/iTunes
  if (!foundUrl && !knownEn) {
    const wikiEn = await findWikiEnTitle(movie);
    if (wikiEn) {
      try {
        foundUrl = await Promise.any([
          searchImdbPoster(wikiEn, movie.year).then((u) => verifyImageDimensions(u)).then((v) => (v ? v : Promise.reject())),
          searchItunesMovie(wikiEn, movie.year).then((u) => verifyImageDimensions(u)).then((v) => (v ? v : Promise.reject()))
        ]);
      } catch (e) {}
    }
  }

  if (foundUrl) {
    movie._hasRealPoster = true;
    saveVerifiedPoster(sessionKey, foundUrl);
    persistPosterToSupabase(movie, foundUrl);
    posters.set(sessionKey, foundUrl);
    return foundUrl;
  }

  movie._hasRealPoster = false;
  const fb = fallbackPoster(movie);
  posters.set(sessionKey, fb);
  return fb;
}
