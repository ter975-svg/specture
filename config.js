const $ = (id) => document.getElementById(id);

const PROJECT_ID = "oxjjdpoeyldnyshdsvej";
const SUPABASE_HOST = [PROJECT_ID, "supabase", "co"].join(".");
const SUPABASE_URL = "https://" + SUPABASE_HOST;
const SUPABASE_KEY = "sb_publishable_N91bpQ632BYU0pzl5moSzA_BC1rUe89";
const LOCAL_KEY = "specture_movies_cache_v14";

const API = SUPABASE_URL + "/rest/v1/movies";
const HEADERS = {
  apikey: SUPABASE_KEY,
  "Content-Type": "application/json",
  Prefer: "return=representation"
};


const CDN_VID = "https://" + ["cdn", "jsdelivr", "net"].join(".") + "/gh";
const HD_FILMS = [
  CDN_VID + "/bower-media-samples/big-buck-bunny-480p-30s@master/video.mp4",
  CDN_VID + "/bower-media-samples/big-buck-bunny-720p-30s@master/video.mp4",
  CDN_VID + "/mediaelement/mediaelement-files@master/big_buck_bunny.mp4",
  CDN_VID + "/mediaelement/mediaelement-files@master/echo-hereweare.mp4"
];


const FALLBACK_CATALOG = [
  { id: 1, title: "Интерстеллар", year: 2014, genre: "Фантастика", rating: 8.6, poster: "auto", video: HD_FILMS[0], desc: "Группа исследователей отправляется через червоточину в поисках новой планеты для человечества." },
  { id: 2, title: "Начало", year: 2010, genre: "Фантастика", rating: 8.7, poster: "auto", video: HD_FILMS[1], desc: "Специалист по краже секретов из подсознания получает задание внедрить идею в разум наследника корпорации." },
  { id: 3, title: "Тёмный рыцарь", year: 2008, genre: "Боевик", rating: 8.5, poster: "auto", video: HD_FILMS[2], desc: "Бэтмен сталкивается с Джокером — криминальным гением, погружающим Готэм в хаос." },
  { id: 4, title: "Бегущий по лезвию 2049", year: 2017, genre: "Фантастика", rating: 7.8, poster: "auto", video: HD_FILMS[0], desc: "Офицер полиции раскрывает давнюю тайну, способную разрушить остатки общества." },
  { id: 5, title: "Побег из Шоушенка", year: 1994, genre: "Драма", rating: 9.1, poster: "auto", video: HD_FILMS[3], desc: "История невиновного банкира, который находит надежду и свободу за стенами суровой тюрьмы." },
  { id: 6, title: "Унесённые призраками", year: 2001, genre: "Анимация", rating: 8.5, poster: "auto", video: HD_FILMS[1], desc: "Девочка Тихиро попадает в таинственный мир духов и должна спасти своих родителей." },
  { id: 7, title: "Дюна", year: 2021, genre: "Фантастика", rating: 7.7, poster: "auto", video: HD_FILMS[0], desc: "Наследник великого дома отправляется на самую опасную планету во Вселенной — Арракис." },
  { id: 8, title: "Джон Уик", year: 2014, genre: "Боевик", rating: 7.4, poster: "auto", video: HD_FILMS[2], desc: "Бывший наёмный убийца возвращается в криминальный мир ради мести." },
  { id: 9, title: "Зелёная миля", year: 1999, genre: "Драма", rating: 9.1, poster: "auto", video: HD_FILMS[3], desc: "Надзиратель тюрьмы сталкивается с заключённым, обладающим сверхъестественным даром исцеления." },
  { id: 10, title: "Человек-паук: Через вселенные", year: 2018, genre: "Анимация", rating: 8.4, poster: "auto", video: HD_FILMS[1], desc: "Подросток Майлз Моралес объединяется с героями из параллельных измерений." },
  { id: 11, title: "Оппенгеймер", year: 2023, genre: "Драма", rating: 8.4, poster: "auto", video: HD_FILMS[3], desc: "История жизни американского физика Роберта Оппенгеймера, стоявшего во главе первых разработок ядерного оружия." },
  { id: 12, title: "Рататуй", year: 2007, genre: "Анимация", rating: 8.1, poster: "auto", video: HD_FILMS[1], desc: "Крыс Реми обладает уникальным вкусом и мечтает стать шеф-поваром лучшего ресторана Парижа." },
  { id: 13, title: "Головоломка", year: 2015, genre: "Анимация", rating: 8.1, poster: "auto", video: HD_FILMS[1], desc: "Пять базовых эмоций помогают школьнице Райли справляться с переездом в новый город." }
];

const WIKI_MAP = {
  "Интерстеллар": "Interstellar",
  "Начало": "Inception",
  "Тёмный рыцарь": "The Dark Knight",
  "Бегущий по лезвию 2049": "Blade Runner 2049",
  "Побег из Шоушенка": "The Shawshank Redemption",
  "Унесённые призраками": "Spirited Away",
  "Дюна": "Dune",
  "Джон Уик": "John Wick",
  "Зелёная миля": "The Green Mile",
  "Человек-паук: Через вселенные": "Spider-Man: Into the Spider-Verse",
  "Оппенгеймер": "Oppenheimer",
  "Рататуй": "Ratatouille",
  "Головоломка": "Inside Out"
};

let movies = [];
let featured = null;
let heroTimer = null;

function getLocalCache() {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (e) {}
  return Array.isArray(FALLBACK_CATALOG) ? [...FALLBACK_CATALOG] : [];
}

function saveLocalCache(list) {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(list));
  } catch (e) {}
}
