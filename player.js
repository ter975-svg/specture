function formatTime(sec) {
  if (!isFinite(sec)) return "00:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
}

function buildCustomPlayer(container, src) {
  container.innerHTML =
    '<div class="sp-player" id="spPlayer">' +
      '<video id="spVideo" playsinline preload="metadata" src="' + src + '"></video>' +
      '<button class="sp-big-play" id="spBigPlay" aria-label="Смотреть">▶</button>' +
      '<div class="sp-controls">' +
        '<div class="sp-timeline" id="spTimeline"><div class="sp-progress" id="spProgress"></div></div>' +
        '<div class="sp-bar">' +
          '<div class="sp-group">' +
            '<button class="sp-btn" id="spPlayBtn" title="Пауза / Пуск (Пробел)">▶</button>' +
            '<button class="sp-btn" id="spBackBtn" title="-10 сек">↺ 10</button>' +
            '<button class="sp-btn" id="spFwdBtn" title="+10 сек">10 ↻</button>' +
            '<button class="sp-btn" id="spMuteBtn" title="Звук (M)">🔊</button>' +
            '<input type="range" class="sp-vol" id="spVol" min="0" max="1" step="0.05" value="1" />' +
            '<span class="sp-time" id="spTime">00:00 / 00:00</span>' +
          '</div>' +
          '<div class="sp-group">' +
            '<button class="sp-speed" id="spSpeedBtn" title="Скорость воспроизведения">1x</button>' +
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
  const speedBtn = document.getElementById("spSpeedBtn");

  const speeds = [1, 1.25, 1.5, 2, 0.5];
  let speedIdx = 0;

  const togglePlay = () => (vid.paused ? vid.play().catch(() => {}) : vid.pause());

  vid.onplay = () => {
    box.classList.add("playing");
    playBtn.textContent = "❚❚";
  };
  vid.onpause = () => {
    box.classList.remove("playing");
    playBtn.textContent = "▶";
  };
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
    muteBtn.textContent = vid.muted ? "🔇" : "🔊";
  };

  muteBtn.onclick = () => {
    vid.muted = !vid.muted;
    muteBtn.textContent = vid.muted ? "🔇" : "🔊";
  };

  speedBtn.onclick = () => {
    speedIdx = (speedIdx + 1) % speeds.length;
    vid.playbackRate = speeds[speedIdx];
    speedBtn.textContent = speeds[speedIdx] + "x";
  };

  document.getElementById("spBackBtn").onclick = () => { vid.currentTime = Math.max(0, vid.currentTime - 10); };
  document.getElementById("spFwdBtn").onclick = () => { vid.currentTime = Math.min(vid.duration || 0, vid.currentTime + 10); };
  document.getElementById("spFullBtn").onclick = () => {
    document.fullscreenElement ? document.exitFullscreen() : box.requestFullscreen().catch(() => {});
  };

  vid.onclick = togglePlay;
  playBtn.onclick = togglePlay;
  bigPlay.onclick = togglePlay;
  vid.play().catch(() => {});
}
