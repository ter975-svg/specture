function normalizeTitle(str) {
  return String(str || "")
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/[^a-z0-9а-я\s]/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isTitleMatch(candidate, target) {
  const c = normalizeTitle(candidate);
  const t = normalizeTitle(target);
  if (!c || !t) return false;
  if (c === t || c.includes(t) || t.includes(c)) return true;

  const tWords = t.split(" ").filter((w) => w.length > 2);
  if (!tWords.length) return c === t;
  const matched = tWords.filter((w) => c.includes(w));
  return matched.length >= Math.ceil(tWords.length * 0.7);
}

function isYearClose(itemYear, targetYear) {
  const y1 = Number(itemYear);
  const y2 = Number(targetYear);
  if (!y1 || !y2) return false;
  return Array.of(0, 1).includes(Math.abs(y1 - y2));
}

async function searchImdbPoster(title, year) {
  if (!title) return null;
  const clean = normalizeTitle(title);
  if (!clean) return null;

  const firstChar = /^[a-z0-9]/.test(clean) ? clean.charAt(0) : "x";
  const host = Array.of("v3", "sg", "media-imdb", "com").join(".");
  const query = encodeURIComponent(title);
  const url = "https://" + host + "/suggestion/" + firstChar + "/" + query + ".json";

  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = await res.json();
    const rawList = data.d || new Array();

    const candidates = rawList.filter((item) => {
      const isFilm = item.qid === "movie" || item.qid === "tvMovie" || item.q === "feature";
      return isFilm && item.i && item.i.imageUrl && isTitleMatch(item.l, title);
    });
    if (!candidates.length) return null;

    const exact = year ? candidates.find((item) => isYearClose(item.y, year)) : candidates.at(0);
    if (exact && exact.i && exact.i.imageUrl) {
      return exact.i.imageUrl.replace(/\._V1_.*\./, "._V1_FMjpg_UX1000_.");
    }
  } catch (e) {}
  return null;
}

async function searchItunesMovie(title, year) {
  if (!title) return null;
  const host = Array.of("itunes", "apple", "com").join(".");
  const term = encodeURIComponent(title);
  const countries = Array.of("ru", "us", "gb");

  for (const country of countries) {
    const url = "https://" + host + "/search?term=" + term + "&media=movie&entity=movie&country=" + country + "&limit=10";
    try {
      const res = await fetch(url);
      if (!res.ok) continue;
      const data = await res.json();
      const rawResults = data.results || new Array();

      const results = rawResults.filter(
        (r) => r.kind === "feature-movie" && r.artworkUrl100 && isTitleMatch(r.trackName, title)
      );
      if (!results.length) continue;

      const match = year
        ? results.find((r) => r.releaseDate && isYearClose(r.releaseDate.slice(0, 4), year))
        : results.at(0);

      if (match && match.artworkUrl100) {
        return match.artworkUrl100.replace(/\/\d+x\d+bb\./, "/1200x1800bb.");
      }
    } catch (e) {}
  }
  return null;
}

async function findMovieMetadataOnWiki(movie) {
  const ruHost = Array.of("ru", "wikipedia", "org").join(".");
  const typeWord = movie.genre === "Анимация" ? "мультфильм" : "фильм";
  const query = encodeURIComponent('"' + movie.title + '" ' + typeWord + (movie.year ? " " + movie.year : ""));
  const apiUrl = "https://" + ruHost + "/w/api.php?action=query&generator=search&gsrsearch=" + query +
    "&gsrlimit=5&prop=pageimages|langlinks|description&piprop=original|thumbnail&pithumbsize=1200&lllang=en&format=json&origin=*";

  try {
    const res = await fetch(apiUrl);
    if (!res.ok) return null;
    const data = await res.json();
    const pages = data.query && data.query.pages ? Object.values(data.query.pages) : new Array();
    if (!pages.length) return null;

    pages.sort((a, b) => (a.index || 99) - (b.index || 99));
    const filmPattern = /(фильм|мультфильм|аниме|кинокартина|боевик|триллер|комедия|драма|фантастика)/i;
    const validPage = pages.find(
      (p) => filmPattern.test((p.description || "") + " " + (p.title || "")) && isTitleMatch(p.title.replace(/\s*\(.*?\)/g, ""), movie.title)
    );
    if (!validPage) return null;

    const enLink = validPage.langlinks && validPage.langlinks.at(0);
    const rawEnTitle = enLink ? (enLink["*"] || enLink.title || "") : "";
    const cleanEnTitle = rawEnTitle.replace(/\s*\([^)]*\)/g, "").trim();

    let validWikiImg = null;
    const imgObj = validPage.original || validPage.thumbnail;
    if (imgObj && imgObj.source) {
      const isPosterFile = /(poster|cover|постер|обложка|theatrical)/i.test(imgObj.source);
      const isPortrait = imgObj.width && imgObj.height && imgObj.height > imgObj.width * 1.15;
      if (isPosterFile && isPortrait) {
        validWikiImg = imgObj.source.replace(/\/\d+px-/, "/1200px-");
      }
    }

    return { enTitle: cleanEnTitle, wikiImage: validWikiImg };
  } catch (e) {}
  return null;
}

