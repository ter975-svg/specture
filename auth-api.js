const AUTH_STORAGE_KEY = "specture_auth_session_v2";
let authMode = "login", currentUser = null, currentProfile = null, selectedAvatarColor = "#d4af37";

const getSavedAuth = () => { try { return JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY) || "null"); } catch { return null; } };
const getAuthHeaders = (token) => ({ apikey: SUPABASE_KEY, Authorization: "Bearer " + token, "Content-Type": "application/json", Prefer: "return=representation" });

function saveAuthSession(data) {
  currentUser = data?.user || null;
  try { data ? localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(data)) : localStorage.removeItem(AUTH_STORAGE_KEY); } catch {}
  if (typeof renderAuthNav === "function") renderAuthNav();
}

const getDisplayUsername = () => currentProfile?.username || currentUser?.user_metadata?.name || currentUser?.email?.split("@")[0] || "Профиль";
const getAvatarColor = () => currentProfile?.avatar_color || currentUser?.user_metadata?.avatar_color || "#d4af37";

function translateAuthError(msg) {
  const t = String(msg || "").toLowerCase();
  if (t.includes("already registered") || t.includes("already exists")) return "Этот email уже зарегистрирован";
  if (t.includes("invalid login")) return "Неверный email или пароль";
  if (t.includes("not confirmed")) return "Подтвердите email по ссылке из письма";
  if (t.includes("rate limit")) return "Слишком много попыток. Подождите минуту";
  if (t.includes("password")) return "Пароль должен содержать минимум 6 символов";
  if (t.includes("valid email")) return "Введите корректный email";
  return msg || "Ошибка авторизации. Проверьте данные";
}

async function fetchUserProfile() {
  const s = getSavedAuth();
  if (!s?.user || !s?.access_token) return;
  try {
    const res = await fetchWithTimeout(`${SUPABASE_URL}/rest/v1/profiles?id=eq.${s.user.id}&select=*`, { headers: getAuthHeaders(s.access_token) }, 3500);
    const list = res.ok ? await res.json() : [];
    if (list[0]) {
      currentProfile = list[0];
      selectedAvatarColor = currentProfile.avatar_color || "#d4af37";
      if (typeof renderAuthNav === "function") renderAuthNav();
    }
  } catch {}
}

async function upsertUserProfile(token, id, username, avatar_color) {
  try {
    await fetchWithTimeout(`${SUPABASE_URL}/rest/v1/profiles`, {
      method: "POST",
      headers: { ...getAuthHeaders(token), Prefer: "resolution=merge-duplicates,return=representation" },
      body: JSON.stringify({ id, username, avatar_color })
    }, 4000);
  } catch {}
}

async function refreshAuthTokenIfNeeded() {
  const s = getSavedAuth();
  if (!s?.refresh_token) return;
  if (Number(s.expires_at || 0) * 1000 > Date.now() + 60000) return fetchUserProfile();
  try {
    const res = await fetchWithTimeout(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
      method: "POST", headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: s.refresh_token })
    }, 4000);
    if (!res.ok) return saveAuthSession(null);
    const fresh = await res.json();
    if (fresh?.access_token) { saveAuthSession(fresh); await fetchUserProfile(); }
  } catch {}
}

async function handleLogout() {
  const s = getSavedAuth();
  if (s?.access_token) fetch(`${SUPABASE_URL}/auth/v1/logout`, { method: "POST", headers: getAuthHeaders(s.access_token) }).catch(() => {});
  currentProfile = null;
  saveAuthSession(null);
  closeModals();
}
