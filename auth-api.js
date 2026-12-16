const AUTH_STORAGE_KEY = "specture_auth_session_v2";
let authMode = "login";
let currentUser = null;
let currentProfile = null;
let selectedAvatarColor = "#d4af37";

function getSavedAuth() {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

function getAuthHeaders(token) {
  return {
    apikey: SUPABASE_KEY,
    Authorization: "Bearer " + token,
    "Content-Type": "application/json",
    Prefer: "return=representation"
  };
}

function saveAuthSession(sessionData) {
  currentUser = sessionData && sessionData.user ? sessionData.user : null;
  try {
    if (sessionData) {
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(sessionData));
    } else {
      localStorage.removeItem(AUTH_STORAGE_KEY);
    }
  } catch (e) {}
  if (typeof renderAuthNav === "function") renderAuthNav();
}

function getDisplayUsername() {
  if (currentProfile && currentProfile.username) return currentProfile.username;
  if (currentUser && currentUser.user_metadata && currentUser.user_metadata.name) return currentUser.user_metadata.name;
  if (currentUser && currentUser.email) return currentUser.email.split("@")[0];
  return "Профиль";
}

function getAvatarColor() {
  if (currentProfile && currentProfile.avatar_color) return currentProfile.avatar_color;
  if (currentUser && currentUser.user_metadata && currentUser.user_metadata.avatar_color) return currentUser.user_metadata.avatar_color;
  return "#d4af37";
}

function translateAuthError(msg) {
  const text = String(msg || "").toLowerCase();
  if (text.includes("already registered")) return "Этот email уже зарегистрирован";
  if (text.includes("invalid login credentials")) return "Неверный email или пароль";
  if (text.includes("email not confirmed")) return "Подтвердите email по ссылке из письма";
  if (text.includes("rate limit")) return "Слишком много попыток. Подождите минуту";
  if (text.includes("password")) return "Пароль должен содержать минимум 6 символов";
  return "Ошибка авторизации. Проверьте данные";
}

async function fetchUserProfile() {
  const saved = getSavedAuth();
  if (!saved || !saved.user || !saved.access_token) return;
  try {
    const url = SUPABASE_URL + "/rest/v1/profiles?id=eq." + saved.user.id + "&select=*";
    const res = await fetchWithTimeout(url, { headers: getAuthHeaders(saved.access_token) }, 3500);
    if (!res.ok) return;
    const list = await res.json();
    if (Array.isArray(list) && list.at(0)) {
      currentProfile = list.at(0);
      selectedAvatarColor = currentProfile.avatar_color || "#d4af37";
      if (typeof renderAuthNav === "function") renderAuthNav();
    }
  } catch (e) {}
}

async function refreshAuthTokenIfNeeded() {
  const saved = getSavedAuth();
  if (!saved || !saved.refresh_token) return;
  const expiresAt = Number(saved.expires_at || 0) * 1000;
  if (expiresAt && Date.now() < expiresAt - 60000) {
    await fetchUserProfile();
    return;
  }
  try {
    const res = await fetchWithTimeout(
      SUPABASE_URL + "/auth/v1/token?grant_type=refresh_token",
      {
        method: "POST",
        headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: saved.refresh_token })
      },
      4000
    );
    if (!res.ok) {
      saveAuthSession(null);
      return;
    }
    const fresh = await res.json();
    if (fresh && fresh.access_token) {
      saveAuthSession(fresh);
      await fetchUserProfile();
    }
  } catch (e) {}
}

async function handleLogout() {
  const saved = getSavedAuth();
  if (saved && saved.access_token) {
    fetch(SUPABASE_URL + "/auth/v1/logout", {
      method: "POST",
      headers: getAuthHeaders(saved.access_token)
    }).catch(() => {});
  }
  currentProfile = null;
  saveAuthSession(null);
  closeModals();
}
