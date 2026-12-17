(() => {
  const $id = (id) => document.getElementById(id);
  let isProfileOpen = false;
  let state = {
    color: "#d4af37",
    banner: "linear-gradient(135deg, #2b2310 0%, #0d0d11 100%)",
    avatarUrl: ""
  };

  function getCatalogElements() {
    return Array.from(document.body.children).filter(
      (el) =>
        el.tagName !== "HEADER" &&
        el.tagName !== "SCRIPT" &&
        el.id !== "profileSectionView" &&
        !el.classList.contains("modal-overlay") &&
        !el.classList.contains("modal")
    );
  }

  window.openProfilePage = function (openSettings = false) {
    const saved = typeof getSavedAuth === "function" ? getSavedAuth() : null;
    if (!saved?.user) return;

    currentUser = saved.user;
    const meta = currentUser.user_metadata || {};
    const displayName = meta.name || currentUser.email?.split("@")[0] || "Зритель";

    if ($id("inpEmail")) $id("inpEmail").value = currentUser.email || "";
    if ($id("cardEmailVal")) $id("cardEmailVal").textContent = currentUser.email || "—";
    if ($id("cardJoinedVal") && currentUser.created_at) {
      $id("cardJoinedVal").textContent = new Date(currentUser.created_at).toLocaleDateString("ru-RU");
    }
    if ($id("inpNickname")) $id("inpNickname").value = displayName;
    if ($id("inpBio")) $id("inpBio").value = meta.bio || "";
    if ($id("inpFavGenre") && meta.fav_genre) $id("inpFavGenre").value = meta.fav_genre;

    state.color = meta.avatar_color || "#d4af37";
    state.banner = meta.banner || state.banner;
    state.avatarUrl = meta.avatar_url || "";

    if (!isProfileOpen) {
      getCatalogElements().forEach((el) => {
        el.dataset.prevDisplay = el.style.display || "";
        el.style.display = "none";
      });
      isProfileOpen = true;
    }

    const view = $id("profileSectionView");
    if (view) view.style.display = "block";

    toggleSettings(openSettings);
    renderPreview();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  window.closeProfilePage = function () {
    if (!isProfileOpen) return;
    const view = $id("profileSectionView");
    if (view) view.style.display = "none";
    getCatalogElements().forEach((el) => {
      el.style.display = el.dataset.prevDisplay || "";
    });
    isProfileOpen = false;
  };

  function renderPreview() {
    const name = ($id("inpNickname")?.value || "").trim() || "Зритель";
    const bio = ($id("inpBio")?.value || "").trim() || "Участник кинотеатра SPECTURE";
    const genre = $id("inpFavGenre")?.value || "Научная фантастика";

    if ($id("heroUserName")) $id("heroUserName").textContent = name;
    if ($id("heroUserBio")) $id("heroUserBio").textContent = bio;
    if ($id("heroUserBadge")) $id("heroUserBadge").textContent = "Любимый жанр: " + genre;
    if ($id("cardStatusVal")) $id("cardStatusVal").textContent = bio;
    if ($id("cardGenreVal")) $id("cardGenreVal").textContent = genre;
    if ($id("profileHeroBanner")) $id("profileHeroBanner").style.background = state.banner;

    const av = $id("heroAvatar");
    if (av) {
      if (state.avatarUrl) {
        av.textContent = "";
        av.style.backgroundImage = `url('${state.avatarUrl}')`;
        if ($id("removePhotoBtn")) $id("removePhotoBtn").style.display = "inline-flex";
      } else {
        av.style.backgroundImage = "";
        av.style.backgroundColor = state.color;
        av.textContent = name.charAt(0).toUpperCase();
        if ($id("removePhotoBtn")) $id("removePhotoBtn").style.display = "none";
      }
    }

    document.querySelectorAll("#avatarColors .p-dot").forEach((b) =>
      b.classList.toggle("active", b.dataset.color === state.color)
    );
    document.querySelectorAll("#bannerPresets .p-banner-dot").forEach((b) =>
      b.classList.toggle("active", b.dataset.banner === state.banner)
    );
  }

  function showStatus(text, isError = false) {
    const el = $id("profileStatusMsg");
    if (!el) return;
    el.textContent = text;
    el.style.color = isError ? "#f87171" : "#34d399";
  }

  function toggleSettings(forceOpen = null) {
    const drawer = $id("settingsDrawer");
    const btn = $id("toggleSettingsBtn");
    if (!drawer || !btn) return;
    const isOpen = forceOpen !== null ? forceOpen : !drawer.classList.contains("open");
    drawer.classList.toggle("open", isOpen);
    btn.classList.toggle("active", isOpen);
    btn.textContent = isOpen ? "✕ Закрыть настройки" : "⚙ Настройки";
  }

  function initPhotoUpload() {
    $id("avatarFileInput")?.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement("canvas");
          canvas.width = 220;
          canvas.height = 220;
          const m = Math.min(img.width, img.height);
          canvas.getContext("2d").drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, 220, 220);
          state.avatarUrl = canvas.toDataURL("image/jpeg", 0.82);
          renderPreview();
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });

    if ($id("removePhotoBtn")) {
      $id("removePhotoBtn").onclick = () => {
        state.avatarUrl = "";
        if ($id("avatarFileInput")) $id("avatarFileInput").value = "";
        renderPreview();
      };
    }
  }

  async function saveProfileData(e) {
    if (e) e.preventDefault();
    const saved = typeof getSavedAuth === "function" ? getSavedAuth() : null;
    if (!saved?.access_token || !saved?.user) return;

    const name = ($id("inpNickname")?.value || "").trim();
    const newPass = $id("inpNewPassword")?.value || "";
    const btn = $id("saveProfileBtn");

    if (!name) return showStatus("Введите отображаемое имя", true);
    if (newPass && newPass.length < 6) return showStatus("Новый пароль должен быть не короче 6 символов", true);

    if (btn) btn.disabled = true;
    showStatus("Сохранение...", false);

    try {
      const payload = {
        data: {
          name,
          avatar_color: state.color,
          avatar_url: state.avatarUrl,
          banner: state.banner,
          bio: ($id("inpBio")?.value || "").trim(),
          fav_genre: $id("inpFavGenre")?.value || "Научная фантастика"
        },
        ...(newPass.length >= 6 ? { password: newPass } : {})
      };

      // Замените блок вызова safeAuthFetch в profile.js (строки 154–167) на этот:
const fetcher = typeof fetchWithTimeout === "function" ? fetchWithTimeout : fetch;
const res = await fetcher(
  SUPABASE_URL + "/auth/v1/user",
  {
    method: "PUT",
    headers: getAuthHeaders(saved.access_token),
    body: JSON.stringify(payload)
  },
  6000
);

const updated = await res.json();
if (!res.ok) throw new Error(updated.msg || updated.message || "Ошибка сохранения");

saveAuthSession({ ...saved, user: updated });
if (typeof currentProfile !== "undefined") {
  currentProfile = { ...(currentProfile || {}), username: name, avatar_color: state.color };
}
if (typeof upsertUserProfile === "function") {
  await upsertUserProfile(saved.access_token, saved.user.id, name, state.color);
}


      if ($id("inpNewPassword")) $id("inpNewPassword").value = "";
      renderPreview();
      if (typeof renderAuthNav === "function") renderAuthNav();
      toggleSettings(false);
      showStatus("Настройки профиля сохранены!", false);
    } catch (err) {
      showStatus(typeof translateAuthError === "function" ? translateAuthError(err.message) : err.message, true);
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    // Удаляем старое модальное окно профиля из DOM, если оно осталось в index.html
    $id("profileModal")?.remove();

    $id("toggleSettingsBtn")?.addEventListener("click", () => toggleSettings());
    $id("backToCinemaBtn")?.addEventListener("click", window.closeProfilePage);

    document.querySelector(".logo")?.addEventListener("click", (e) => {
      if (isProfileOpen) {
        e.preventDefault();
        window.closeProfilePage();
      }
    });

    // При вводе в поиск автоматически возвращаем в каталог
    $id("searchInput")?.addEventListener("input", () => {
      if (isProfileOpen) window.closeProfilePage();
    });

    document.querySelectorAll("#avatarColors .p-dot").forEach((b) => {
      b.onclick = () => { state.color = b.dataset.color; renderPreview(); };
    });
    document.querySelectorAll("#bannerPresets .p-banner-dot").forEach((b) => {
      b.onclick = () => { state.banner = b.dataset.banner; renderPreview(); };
    });

    $id("inpNickname")?.addEventListener("input", renderPreview);
    $id("inpBio")?.addEventListener("input", renderPreview);
    $id("inpFavGenre")?.addEventListener("change", renderPreview);

    initPhotoUpload();

    $id("saveProfileBtn")?.addEventListener("click", saveProfileData);
    $id("pageLogoutBtn")?.addEventListener("click", async () => {
      if (typeof handleLogout === "function") await handleLogout();
      window.closeProfilePage();
    });
  });
})();
