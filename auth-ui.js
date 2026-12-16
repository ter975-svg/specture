function renderAuthNav() {
  const nav = $("authNav");
  if (!nav) return;
  nav.innerHTML = "";

  if (!currentUser) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn btn-outline";
    btn.id = "openAuthModalBtn";
    btn.textContent = "Войти";
    btn.onclick = () => openAuthModal("login");
    nav.appendChild(btn);
    return;
  }

  const name = getDisplayUsername();
  const color = getAvatarColor();
  const pill = document.createElement("button");
  pill.type = "button";
  pill.className = "user-pill";
  pill.title = "Открыть личный кабинет";
  pill.onclick = openProfileModal;

  const avatar = document.createElement("span");
  avatar.className = "user-avatar-sm";
  avatar.style.backgroundColor = color;
  avatar.textContent = name.charAt(0);

  const label = document.createElement("span");
  label.textContent = name;
  pill.append(avatar, label);
  nav.appendChild(pill);
}

function setAuthMode(mode) {
  authMode = mode;
  document.querySelectorAll("[data-auth-mode]").forEach((tab) => {
    tab.classList.toggle("active", tab.dataset.authMode === mode);
  });

  const nameInput = $("authName");
  const passWrap = $("authPasswordWrap");
  const passInput = $("authPassword");
  const submitBtn = $("authSubmitBtn");
  const msgEl = $("authMessage");

  if (msgEl) {
    msgEl.textContent = "";
    msgEl.classList.remove("success");
  }
  if (nameInput) {
    nameInput.style.display = mode === "register" ? "block" : "none";
    nameInput.required = mode === "register";
  }
  if (passWrap && passInput) {
    const needPass = mode !== "reset";
    passWrap.style.display = needPass ? "flex" : "none";
    passInput.required = needPass;
  }
  if (submitBtn) {
    if (mode === "register") submitBtn.textContent = "Создать аккаунт";
    else if (mode === "reset") submitBtn.textContent = "Отправить ссылку для сброса";
    else submitBtn.textContent = "Войти в аккаунт";
  }
}

function openAuthModal(mode = "login") {
  setAuthMode(mode);
  if ($("authModal")) $("authModal").classList.add("active");
}

function openProfileModal() {
  if (!currentUser) return openAuthModal("login");
  const modal = $("profileModal");
  if (!modal) return;

  const name = getDisplayUsername();
  const color = getAvatarColor();
  selectedAvatarColor = color;

  if ($("profileAvatarPreview")) {
    $("profileAvatarPreview").textContent = name.charAt(0);
    $("profileAvatarPreview").style.backgroundColor = color;
  }
  if ($("profileEmailText")) $("profileEmailText").textContent = currentUser.email || "";
  if ($("profileJoinedText") && currentUser.created_at) {
    $("profileJoinedText").textContent = "В SPECTURE с " + new Date(currentUser.created_at).toLocaleDateString("ru-RU");
  }
  if ($("profileNameInput")) $("profileNameInput").value = name;
  if ($("profileNewPass")) $("profileNewPass").value = "";
  if ($("profileMessage")) {
    $("profileMessage").textContent = "";
    $("profileMessage").classList.remove("success");
  }
  document.querySelectorAll("#avatarColorPicker .color-dot").forEach((dot) => {
    dot.classList.toggle("active", dot.dataset.color === color);
  });
  modal.classList.add("active");
}

async function handleAuthSubmit(e) {
  e.preventDefault();
  const email = $("authEmail") ? $("authEmail").value.trim() : "";
  const password = $("authPassword") ? $("authPassword").value : "";
  const name = $("authName") ? $("authName").value.trim() : "";
  const msgEl = $("authMessage");
  const submitBtn = $("authSubmitBtn");
  if (!email) return;
  if (submitBtn) submitBtn.disabled = true;
  if (msgEl) {
    msgEl.textContent = "";
    msgEl.classList.remove("success");
  }

  try {
    if (authMode === "reset") {
      const res = await fetchWithTimeout(
        SUPABASE_URL + "/auth/v1/recover",
        {
          method: "POST",
          headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" },
          body: JSON.stringify({ email })
        },
        5000
      );
      if (!res.ok) throw new Error("Recover error");
      if (msgEl) {
        msgEl.classList.add("success");
        msgEl.textContent = "Письмо для сброса пароля отправлено на " + email;
      }
      return;
    }

    const endpoint = authMode === "register"
      ? SUPABASE_URL + "/auth/v1/signup"
      : SUPABASE_URL + "/auth/v1/token?grant_type=password";
    const payload = authMode === "register"
      ? { email, password, data: { name: name || email.split("@")[0], avatar_color: "#d4af37" } }
      : { email, password };

    const res = await fetchWithTimeout(
      endpoint,
      {
        method: "POST",
        headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      },
      5000
    );
    const data = await res.json();
    if (!res.ok) throw new Error(data.msg || data.error_description || data.message || "Auth error");

    if (data.access_token && data.user) {
      saveAuthSession(data);
      await fetchUserProfile();
      closeModals();
    } else if (authMode === "register" && msgEl) {
      msgEl.classList.add("success");
      msgEl.textContent = "Аккаунт создан! Проверьте почту или войдите.";
    }
  } catch (err) {
    if (msgEl) msgEl.textContent = translateAuthError(err.message);
  } finally {
    if (submitBtn) submitBtn.disabled = false;
  }
}

async function handleProfileSave(e) {
  e.preventDefault();
  const saved = getSavedAuth();
  if (!saved || !saved.access_token || !currentUser) return;

  const newName = $("profileNameInput") ? $("profileNameInput").value.trim() : "";
  const newPass = $("profileNewPass") ? $("profileNewPass").value : "";
  const msgEl = $("profileMessage");
  const saveBtn = $("profileSaveBtn");
  if (!newName) return;
  if (saveBtn) saveBtn.disabled = true;
  if (msgEl) {
    msgEl.textContent = "";
    msgEl.classList.remove("success");
  }

  try {
    const userUpdate = { data: { name: newName, avatar_color: selectedAvatarColor } };
    if (newPass && newPass.length >= 6) userUpdate.password = newPass;

    const userRes = await fetchWithTimeout(
      SUPABASE_URL + "/auth/v1/user",
      {
        method: "PUT",
        headers: getAuthHeaders(saved.access_token),
        body: JSON.stringify(userUpdate)
      },
      5000
    );
    const updatedUser = await userRes.json();
    if (!userRes.ok) throw new Error(updatedUser.msg || updatedUser.message || "Update error");

    saved.user = updatedUser;
    saveAuthSession(saved);

    await fetchWithTimeout(
      SUPABASE_URL + "/rest/v1/profiles?id=eq." + currentUser.id,
      {
        method: "PATCH",
        headers: getAuthHeaders(saved.access_token),
        body: JSON.stringify({ username: newName, avatar_color: selectedAvatarColor })
      },
      4000
    );

    currentProfile = { ...(currentProfile || {}), username: newName, avatar_color: selectedAvatarColor };
    renderAuthNav();
    if ($("profileAvatarPreview")) {
      $("profileAvatarPreview").textContent = newName.charAt(0);
      $("profileAvatarPreview").style.backgroundColor = selectedAvatarColor;
    }
    if ($("profileNewPass")) $("profileNewPass").value = "";
    if (msgEl) {
      msgEl.classList.add("success");
      msgEl.textContent = "Профиль успешно сохранён";
    }
  } catch (err) {
    if (msgEl) msgEl.textContent = translateAuthError(err.message);
  } finally {
    if (saveBtn) saveBtn.disabled = false;
  }
}

function initAuth() {
  const saved = getSavedAuth();
  currentUser = saved && saved.user ? saved.user : null;
  renderAuthNav();
  refreshAuthTokenIfNeeded();

  document.querySelectorAll("[data-auth-mode]").forEach((tab) => {
    tab.onclick = () => setAuthMode(tab.dataset.authMode);
  });

  const togglePass = $("togglePassBtn");
  if (togglePass && $("authPassword")) {
    togglePass.onclick = () => {
      const inp = $("authPassword");
      inp.type = inp.type === "password" ? "text" : "password";
    };
  }

  document.querySelectorAll("#avatarColorPicker .color-dot").forEach((dot) => {
    dot.onclick = () => {
      selectedAvatarColor = dot.dataset.color;
      document.querySelectorAll("#avatarColorPicker .color-dot").forEach((d) => d.classList.remove("active"));
      dot.classList.add("active");
      if ($("profileAvatarPreview")) $("profileAvatarPreview").style.backgroundColor = selectedAvatarColor;
    };
  });

  if ($("authForm")) $("authForm").addEventListener("submit", handleAuthSubmit);
  if ($("profileForm")) $("profileForm").addEventListener("submit", handleProfileSave);
  if ($("profileLogoutBtn")) $("profileLogoutBtn").onclick = handleLogout;
}
