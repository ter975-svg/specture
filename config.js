const PROJECT_ID = "oxjjdpoeyldnyshdsvej";
const SUPABASE_URL = "https://" + PROJECT_ID + ".supabase.co";
const SUPABASE_KEY = "sb_publishable_N91bpQ632BYU0pzl5moSzA_BC1rUe89";
const LOCAL_KEY = "specture_movies_cache_v4";

const API = SUPABASE_URL + "/rest/v1/movies";
const HEADERS = {
  apikey: SUPABASE_KEY,
  "Content-Type": "application/json",
  Prefer: "return=representation"
};

const V_HOST = ["commondatastorage", "googleapis", "com"].join(".");
const V_BASE = "https://" + V_HOST + "/gtv-videos-bucket/sample";


const HD_FILMS = [
  V_BASE + "/TearsOfSteel.mp4",
  V_BASE + "/BigBuckBunny.mp4",
  V_BASE + "/Sintel.mp4",
  V_BASE + "/ForBiggerBlazes.mp4"
];

const FALLBACK_CATALOG = [
  { id: 1, title: "Интерстеллар", year: 2014, genre: "Фантастика", rating: 8.6, poster: "auto", video: HD_FILMS[0], desc: "Группа исследователей отправляется через червоточину в поисках новой планеты для человечества." },
  { id: 2, title: "Начало", year: 2010, genre: "Фантастика", rating: 8.7, poster: "auto", video: HD_FILMS[1], desc: "Специалист по краже секретов из подсознания получает задание внедрить идею в разум наследника корпорации." },
  { id: 3, title: "Тёмный рыцарь", year: 2008, genre: "Боевик", rating: 8.5, poster: "auto", video: HD_FILMS[3], desc: "Бэтмен сталкивается с Джокером — криминальным гением, погружающим Готэм в хаос." },
  { id: 4, title: "Бегущий по лезвию 2049", year: 2017, genre: "Фантастика", rating: 7.8, poster: "auto", video: HD_FILMS[0], desc: "Офицер полиции раскрывает давнюю тайну, способную разрушить остатки общества." },
  { id: 5, title: "Побег из Шоушенка", year: 1994, genre: "Драма", rating: 9.1, poster: "auto", video: HD_FILMS[2], desc: "История невиновного банкира, который находит надежду и свободу за стенами суровой тюрьмы." },
  { id: 6, title: "Унесённые призраками", year: 2001, genre: "Анимация", rating: 8.5, poster: "auto", video: HD_FILMS[1], desc: "Девочка Тихиро попадает в таинственный мир духов и должна спасти своих родителей." },
  { id: 7, title: "Дюна", year: 2021, genre: "Фантастика", rating: 7.7, poster: "auto", video: HD_FILMS[0], desc: "Наследник великого дома отправляется на самую опасную планету во Вселенной — Арракис." },
  { id: 8, title: "Джон Уик", year: 2014, genre: "Боевик", rating: 7.4, poster: "auto", video: HD_FILMS[3], desc: "Бывший наёмный убийца возвращается в криминальный мир ради мести." },
  { id: 9, title: "Зелёная миля", year: 1999, genre: "Драма", rating: 9.1, poster: "auto", video: HD_FILMS[2], desc: "Надзиратель тюрьмы сталкивается с заключённым, обладающим сверхъестественным даром исцеления." },
  { id: 10, title: "Человек-паук: Через вселенные", year: 2018, genre: "Анимация", rating: 8.4, poster: "auto", video: HD_FILMS[1], desc: "Подросток Майлз Моралес объединяется с героями из параллельных измерений." }
];

const WIKI_MAP = {
  "Интерстеллар": "Interstellar (film)",
  "Начало": "Inception",
  "Тёмный рыцарь": "The Dark Knight",
  "Бегущий по лезвию 2049": "Blade Runner 2049",
  "Побег из Шоушенка": "The Shawshank Redemption",
  "Унесённые призраками": "Spirited Away",
  "Дюна": "Dune (2021 film)",
  "Джон Уик": "John Wick (film)",
  "Зелёная миля": "The Green Mile (film)",
  "Человек-паук: Через вселенные": "Spider-Man: Into the Spider-Verse"
};

const posters = new Map();

function fallbackPoster(title) {
  const c = Object.assign(document.createElement("canvas"), { width: 400, height: 600 });
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#111216";
  ctx.fillRect(0, 0, 400, 600);
  ctx.strokeStyle = "#d4af37";
  ctx.strokeRect(18, 18, 364, 564);
  ctx.fillStyle = "#d4af37";
  ctx.font = "bold 15px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("S P E C T U R E", 200, 65);
  ctx.fillStyle = "#f3f4f6";
  ctx.font = "bold 24px sans-serif";
  ctx.fillText(String(title || "").slice(0, 22), 200, 300);
  return c.toDataURL("image/png");
}

async function getPoster(movie) {
  if (movie.poster && movie.poster.startsWith("http") && movie.poster.length > 28 && !movie.poster.includes("placehold.co")) {
    return movie.poster;
  }
  if (posters.has(movie.title)) return posters.get(movie.title);

  const enTitle = encodeURIComponent(WIKI_MAP[movie.title] || movie.title);
  const ruTitle = encodeURIComponent(movie.title);
  const queries = [
    ["https:", "", "en.wikipedia.org", "api", "rest_v1", "page", "summary", enTitle].join("/"),
    ["https:", "", "ru.wikipedia.org", "api", "rest_v1", "page", "summary", ruTitle].join("/")
  ];

  for (const url of queries) {
    try {
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        const src = (data.originalimage && data.originalimage.source) || (data.thumbnail && data.thumbnail.source);
        if (src) {
          posters.set(movie.title, src);
          return src;
        }
      }
    } catch (e) {}
  }

  const fb = fallbackPoster(movie.title);
  posters.set(movie.title, fb);
  return fb;
}
