const ICON_VOL_ON = '<svg viewBox="0 0 24 24"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/></svg>';
const ICON_VOL_OFF = '<svg viewBox="0 0 24 24"><path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z"/></svg>';

function formatTime(sec) {
  if (!isFinite(sec)) return "00:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
}

function isDirectVideoUrl(url) {
  if (!url || typeof url !== "string" || !url.startsWith("http")) return false;
  if (/(youtube\.com|youtu\.be|vk\.com|rutube\.ru|kinopoisk\.ru|archive\.org|mozilla\.net|blender\.org|w3\.org|w3schools\.com)/i.test(url)) {
    return false;
  }
  return /\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(url);
}

function attachLocalDemoStream(vid) {
  try {
    const canvas = Object.assign(document.createElement("canvas"), { width: 1280, height: 720 });
    const ctx = canvas.getContext("2d");
    let frame = 0;
    const draw = () => {
      if (!document.body.contains(vid)) return;
      frame++;
      const grad = ctx.createLinearGradient(0, 0, 1280, 720);
      grad.addColorStop(0, "#08080a");
      grad.addColorStop(0.5, "#1a160c");
      grad.addColorStop(1, "#08080a");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1280, 720);

      ctx.strokeStyle = "rgba(212, 175, 55, 0.35)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(640, 360, 110 + Math.sin(frame * 0.05) * 14, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = "#d4af37";
      ctx.font = "bold 36px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("S P E C T U R E   H D   S T R E A M", 640, 355);

      ctx.fillStyle = "#9ca3af";
      ctx.font = "20px sans-serif";
      ctx.fillText("Локальный тестовый поток • Укажите прямую .mp4 ссылку в базе", 640, 405);
      requestAnimationFrame(draw);
    };
    draw();
    if (typeof canvas.captureStream === "function") {
      vid.srcObject = canvas.captureStream(30);
      vid.play().catch(() => {});
    }
  } catch (e) {}
}

function buildCustomPlayer(container, src) {
  container.innerHTML =
    '<div class="sp-player" id="spPlayer">' +
      '<video id="spVideo" playsinline preload="metadata" crossorigin="anonymous"></video>' +
      '<button class="sp-big-play" id="spBigPlay" aria-label="Смотреть">▶</button>' +
      '<div class="sp-controls">' +
        '<div class="sp-timeline" id="spTimeline"><div class="sp-progress" id="spProgress"></div></div>' +
        '<div class="sp-bar">' +
          '<div class="sp-group">' +
            '<button class="sp-btn" id="spPlayBtn" title="Пауза / Пуск (Пробел)">▶</button>' +
            '<button class="sp-btn" id="spBackBtn" title="-10 сек">↺ 10</button>' +
            '<button class="sp-btn" id="spFwdBtn" title="+10 сек">10 ↻</button>' +
            '<button class="sp-btn sp-vol-icon" id="spMuteBtn" title="Звук (M)">' + ICON_VOL_ON + '</button>' +
            '<input type="range" class="sp-vol" id="spVol" min="0" max="1" step="0.05" value="1" />' +
            '<span class="sp-time" id="spTime">00:00 / 00:00</span>' +
          '</div>' +
          '<div class="sp-group">' +
            '<div class="sp-speed-wrap" title="Скорость воспроизведения">' +
              '<input type="range" class="sp-speed-slider" id="spSpeedSlider" min="0.5" max="2" step="0.25" value="1" />' +
              '<span class="sp-speed-val" id="spSpeedVal">1.0x</span>' +
            '</div>' +
            '<button class="sp-btn" id="spFullBtn" title="На весь экран (F)">⛶</button>' +
          '</div>' +
        '</div>' +
      '</div>' +
    '</div>';

  const box = document.getElementById("spPlayer");
  const vid = document.getElementById("spVideo");
  const playBtn = document.getElementById("spPlayBtn");
  const bigPlay = document.getElementById("spBigPlay");
  const timeline = document.getElementById("spTimeline");
  const progress = document.getElementById("spProgress");
  const timeEl = document.getElementById("spTime");
  const muteBtn = document.getElementById("spMuteBtn");
  const volSlider = document.getElementById("spVol");
  const speedSlider = document.getElementById("spSpeedSlider");
  const speedVal = document.getElementById("spSpeedVal");

  const fallbacks = Array.isArray(HD_FILMS) ? HD_FILMS.filter(isDirectVideoUrl) : [];
  const queue = [];
  if (isDirectVideoUrl(src)) queue.push(src);
  fallbacks.forEach((f) => {
    if (!queue.includes(f)) queue.push(f);
  });

  let attemptIndex = 0;

  function loadNextSource() {
    if (attemptIndex >= queue.length) {
      vid.onerror = null;
      vid.removeAttribute("src");
      attachLocalDemoStream(vid);
      return;
    }
    vid.src = queue[attemptIndex];
    attemptIndex++;
    vid.load();
    vid.play().catch(() => {});
  }

  vid.onerror = () => {
    loadNextSource();
  };

  loadNextSource();

  const togglePlay = () => (vid.paused ? vid.play().catch(() => {}) : vid.pause());

  vid.onplay = () => { box.classList.add("playing"); playBtn.textContent = "❚❚"; };
  vid.onpause = () => { box.classList.remove("playing"); playBtn.textContent = "▶"; };
  vid.ontimeupdate = () => {
    const pct = vid.duration ? (vid.currentTime / vid.duration) * 100 : 0;
    progress.style.width = pct + "%";
    timeEl.textContent = formatTime(vid.currentTime) + " / " + formatTime(vid.duration);
  };

  timeline.onclick = (e) => {
    const rect = timeline.getBoundingClientRect();
    const pos = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    if (vid.duration) vid.currentTime = pos * vid.duration;
  };

  volSlider.oninput = () => {
    vid.volume = Number(volSlider.value);
    vid.muted = vid.volume === 0;
    muteBtn.innerHTML = vid.muted ? ICON_VOL_OFF : ICON_VOL_ON;
  };

  muteBtn.onclick = () => {
    vid.muted = !vid.muted;
    if (!vid.muted && vid.volume === 0) {
      vid.volume = 0.5;
      volSlider.value = "0.5";
    }
    muteBtn.innerHTML = vid.muted ? ICON_VOL_OFF : ICON_VOL_ON;
  };

  speedSlider.oninput = () => {
    const rate = Number(speedSlider.value);
    vid.playbackRate = rate;
    speedVal.textContent = rate.toFixed(2).replace(/\.00$/, ".0") + "x";
  };

  document.getElementById("spBackBtn").onclick = () => { vid.currentTime = Math.max(0, vid.currentTime - 10); };
  document.getElementById("spFwdBtn").onclick = () => { vid.currentTime = Math.min(vid.duration || 0, vid.currentTime + 10); };
  document.getElementById("spFullBtn").onclick = () => {
    document.fullscreenElement ? document.exitFullscreen() : box.requestFullscreen().catch(() => {});
  };

  vid.onclick = togglePlay;
  playBtn.onclick = togglePlay;
  bigPlay.onclick = togglePlay;
}
