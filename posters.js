const posters = new Map();

try {
  Object.keys(localStorage).forEach((key) => {
    if (key.startsWith("specture_posters")) {
      localStorage.removeItem(key);
    }
  });
} catch (e) {}

const GENRE_THEMES = {
  "Фантастика": { top: "#0f172a", bottom: "#08080a", accent: "#d4af37", glow: "rgba(56, 189, 248, 0.22)" },
  "Боевик": { top: "#1f120e", bottom: "#08080a", accent: "#d4af37", glow: "rgba(249, 115, 22, 0.22)" },
  "Драма": { top: "#1c1710", bottom: "#08080a", accent: "#d4af37", glow: "rgba(212, 175, 55, 0.26)" },
  "Анимация": { top: "#0d1f1a", bottom: "#08080a", accent: "#d4af37", glow: "rgba(52, 211, 153, 0.22)" }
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
  const lines = new Array();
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

async function getPoster(movie) {
  if (movie.poster && movie.poster.startsWith("http") && movie.poster.length > 28 && !movie.poster.includes("placehold.co")) {
    return movie.poster;
  }

  const sessionKey = movie.title + "_" + (movie.year || "");
  if (posters.has(sessionKey)) return posters.get(sessionKey);

  const knownEn = typeof WIKI_MAP !== "undefined" && WIKI_MAP[movie.title]
    ? WIKI_MAP[movie.title].replace(/\s*\(.*?\)/g, "").trim()
    : null;

  let foundUrl = knownEn ? await searchImdbPoster(knownEn, movie.year) : null;
  if (!foundUrl) foundUrl = await searchImdbPoster(movie.title, movie.year);
  if (!foundUrl && knownEn) foundUrl = await searchItunesMovie(knownEn, movie.year);
  if (!foundUrl) foundUrl = await searchItunesMovie(movie.title, movie.year);

  if (!foundUrl) {
    const wikiMeta = await findMovieMetadataOnWiki(movie);
    if (wikiMeta) {
      if (wikiMeta.enTitle) {
        foundUrl = await searchImdbPoster(wikiMeta.enTitle, movie.year);
        if (!foundUrl) foundUrl = await searchItunesMovie(wikiMeta.enTitle, movie.year);
      }
      if (!foundUrl && wikiMeta.wikiImage) {
        foundUrl = wikiMeta.wikiImage;
      }
    }
  }

  const result = foundUrl || fallbackPoster(movie);
  posters.set(sessionKey, result);
  return result;
}


