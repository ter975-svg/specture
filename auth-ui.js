// Замените функцию renderAuthNav() и вызовы openProfileModal в auth-ui.js:
function renderAuthNav() {
  const nav = $("authNav");
  if (!nav) return;
  nav.innerHTML = "";
  if (!currentUser) {
    nav.innerHTML = `<button type="button" class="btn btn-outline" id="openAuthModalBtn" onclick="openAuthModal('login')">Войти</button>`;
    return;
  }
  const name = getDisplayUsername();
  const avatarUrl = currentUser?.user_metadata?.avatar_url || "";
  const avatarStyle = avatarUrl
    ? `background-image:url('${avatarUrl}');background-size:cover;background-position:center;`
    : `background-color:${getAvatarColor()};`;
  const avatarText = avatarUrl ? "" : name.charAt(0).toUpperCase();

  nav.innerHTML = `<button type="button" class="user-pill" title="Открыть личный кабинет" onclick="typeof openProfilePage === 'function' ? openProfilePage(false) : openProfileModal(false)">
    <span class="user-avatar-sm" style="${avatarStyle}">${avatarText}</span>
    <span>${name}</span>
  </button>`;
}

function setAuthMode(mode) {
  authMode = mode;
  document.querySelectorAll("[data-auth-mode]").forEach(t => t.classList.toggle("active", t.dataset.authMode === mode));
  if ($("authMessage")) { $("authMessage").textContent = ""; $("authMessage").classList.remove("success"); }
  if ($("authName")) { $("authName").style.display = mode === "register" ? "block" : "none"; $("authName").required = false; }
  if ($("authPasswordWrap") && $("authPassword")) {
    $("authPasswordWrap").style.display = mode !== "reset" ? "flex" : "none";
    $("authPassword").required = mode !== "reset";
  }
  if ($("authSubmitBtn")) {
    $("authSubmitBtn").textContent = mode === "register" ? "Создать аккаунт" : mode === "reset" ? "Отправить ссылку для сброса" : "Войти в аккаунт";
  }
}

function openAuthModal(mode = "login") { setAuthMode(mode); $("authModal")?.classList.add("active"); }

function openProfileModal(isNew = false) {
  if (!currentUser) return openAuthModal("login");
  const modal = $("profileModal");
  if (!modal) return;
  const name = getDisplayUsername(), color = getAvatarColor();
  selectedAvatarColor = color;

  if ($("profileAvatarPreview")) { $("profileAvatarPreview").textContent = name.charAt(0).toUpperCase(); $("profileAvatarPreview").style.backgroundColor = color; }
  if ($("profileEmailText")) $("profileEmailText").textContent = currentUser.email || "";
  if ($("profileJoinedText") && currentUser.created_at) $("profileJoinedText").textContent = "В SPECTURE с " + new Date(currentUser.created_at).toLocaleDateString("ru-RU");
  if ($("profileNameInput")) { $("profileNameInput").value = name; if (isNew) setTimeout(() => $("profileNameInput").focus(), 100); }
  if ($("profileNewPass")) $("profileNewPass").value = "";
  if ($("profileMessage")) {
    $("profileMessage").classList.toggle("success", isNew);
    $("profileMessage").textContent = isNew ? "Аккаунт создан! Задайте имя профиля и цвет аватара." : "";
  }
  document.querySelectorAll("#avatarColorPicker .color-dot").forEach(d => d.classList.toggle("active", d.dataset.color === color));
  modal.classList.add("active");
}

async function handleAuthSubmit(e) {
  e.preventDefault();
  const isReg = authMode === "register", email = $("authEmail")?.value.trim() || "", password = $("authPassword")?.value || "";
  const defaultName = $("authName")?.value.trim() || email.split("@")[0], msgEl = $("authMessage"), btn = $("authSubmitBtn");

  if (!email) return msgEl && (msgEl.textContent = "Введите email");
  if (authMode !== "reset" && password.length < 6) return msgEl && (msgEl.textContent = "Пароль должен содержать минимум 6 символов");

  if (btn) btn.disabled = true;
  if (msgEl) { msgEl.textContent = "Подождите..."; msgEl.classList.remove("success"); }

  try {
    const headers = { apikey: SUPABASE_KEY, "Content-Type": "application/json" };
    if (authMode === "reset") {
      const res = await fetchWithTimeout(`${SUPABASE_URL}/auth/v1/recover`, { method: "POST", headers, body: JSON.stringify({ email }) }, 6000);
      if (!res.ok) throw new Error("Recover error");
      if (msgEl) { msgEl.classList.add("success"); msgEl.textContent = "Письмо для сброса пароля отправлено на " + email; }
      return;
    }

    const url = `${SUPABASE_URL}/auth/v1/${isReg ? "signup" : "token?grant_type=password"}`;
    const body = isReg ? { email, password, data: { name: defaultName, avatar_color: "#d4af37" } } : { email, password };
    const res = await fetchWithTimeout(url, { method: "POST", headers, body: JSON.stringify(body) }, 6000);
    let data = await res.json();
    if (!res.ok) throw new Error(data.msg || data.error_description || data.message);

    if (!data.access_token && isReg) {
      const loginRes = await fetchWithTimeout(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, { method: "POST", headers, body: JSON.stringify({ email, password }) }, 6000).catch(() => null);
      if (loginRes?.ok) data = await loginRes.json();
    }

    if (data?.access_token && data?.user) {
      saveAuthSession(data);
      if (isReg) await upsertUserProfile(data.access_token, data.user.id, defaultName, "#d4af37");
      await fetchUserProfile();
      closeModals();
      if (isReg) {
  typeof openProfilePage === "function" ? openProfilePage(true) : openProfileModal(true);
}
    } else if (isReg && msgEl) {
      msgEl.classList.add("success");
      msgEl.textContent = "Аккаунт создан! Подтвердите email по ссылке из письма и войдите.";
    }
  } catch (err) {
    if (msgEl) msgEl.textContent = translateAuthError(err.message);
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function handleProfileSave(e) {
  e.preventDefault();
  const s = getSavedAuth(), newName = $("profileNameInput")?.value.trim(), newPass = $("profileNewPass")?.value || "";
  const msgEl = $("profileMessage"), btn = $("profileSaveBtn");
  if (!s?.access_token || !currentUser || !newName) return;

  if (btn) btn.disabled = true;
  if (msgEl) { msgEl.textContent = ""; msgEl.classList.remove("success"); }

  try {
    const update = { data: { name: newName, avatar_color: selectedAvatarColor }, ...(newPass.length >= 6 ? { password: newPass } : {}) };
    const res = await fetchWithTimeout(`${SUPABASE_URL}/auth/v1/user`, { method: "PUT", headers: getAuthHeaders(s.access_token), body: JSON.stringify(update) }, 6000);
    const updatedUser = await res.json();
    if (!res.ok) throw new Error(updatedUser.msg || updatedUser.message);

    saveAuthSession({ ...s, user: updatedUser });
    await upsertUserProfile(s.access_token, currentUser.id, newName, selectedAvatarColor);
    currentProfile = { ...(currentProfile || {}), username: newName, avatar_color: selectedAvatarColor };
    renderAuthNav();

    if ($("profileAvatarPreview")) { $("profileAvatarPreview").textContent = newName.charAt(0).toUpperCase(); $("profileAvatarPreview").style.backgroundColor = selectedAvatarColor; }
    if ($("profileNewPass")) $("profileNewPass").value = "";
    if (msgEl) { msgEl.classList.add("success"); msgEl.textContent = "Профиль успешно сохранён"; }
  } catch (err) {
    if (msgEl) msgEl.textContent = translateAuthError(err.message);
  } finally {
    if (btn) btn.disabled = false;
  }
}

function initAuth() {
  currentUser = getSavedAuth()?.user || null;
  renderAuthNav();
  refreshAuthTokenIfNeeded();

  document.querySelectorAll("[data-auth-mode]").forEach(t => (t.onclick = () => setAuthMode(t.dataset.authMode)));
  if ($("togglePassBtn") && $("authPassword")) $("togglePassBtn").onclick = () => ($("authPassword").type = $("authPassword").type === "password" ? "text" : "password");

  document.querySelectorAll("#avatarColorPicker .color-dot").forEach(dot => {
    dot.onclick = () => {
      selectedAvatarColor = dot.dataset.color;
      document.querySelectorAll("#avatarColorPicker .color-dot").forEach(d => d.classList.remove("active"));
      dot.classList.add("active");
      if ($("profileAvatarPreview")) $("profileAvatarPreview").style.backgroundColor = selectedAvatarColor;
    };
  });

  $("authForm")?.addEventListener("submit", handleAuthSubmit);
  $("profileForm")?.addEventListener("submit", handleProfileSave);
  if ($("profileLogoutBtn")) $("profileLogoutBtn").onclick = handleLogout;
}
