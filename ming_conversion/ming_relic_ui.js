/**
 * 《孤城残雪》 Explicit Story Briefing Scroll ([H]), Live HUD Story Tracker,
 * Historical Relic Reader ([V]) & Chapter 4 Memorial Epilogue
 */
window.installMingRelicUI = function (G) {
  if (!G || G.__mingRelicUIInstalled) return;
  G.__mingRelicUIInstalled = true;

  const params = new URLSearchParams(window.location.search);
  const isAuto = params.has("demo") || params.has("rec") || params.has("bench");

  const STORAGE_KEY = "ming_relics_found_v1";
  let foundIds = [];
  try {
    foundIds = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]") || [];
  } catch {}

  const hudBadge = document.createElement("div");
  hudBadge.id = "ming-relic-hud";
  document.body.appendChild(hudBadge);

  const storyHud = document.createElement("div");
  storyHud.id = "ming-story-hud";
  document.body.appendChild(storyHud);

  const beatBanner = document.createElement("div");
  beatBanner.id = "ming-beat-banner";
  document.body.appendChild(beatBanner);

  const promptEl = document.createElement("div");
  promptEl.id = "ming-relic-prompt";
  document.body.appendChild(promptEl);

  const modal = document.createElement("div");
  modal.id = "ming-relic-modal";
  modal.innerHTML = `
    <div class="ming-scroll-card">
      <div class="ming-scroll-head">
        <div>
          <h3 class="ming-scroll-title" id="mr-title"></h3>
          <div class="ming-scroll-meta" id="mr-meta"></div>
        </div>
        <span class="ming-seal-stamp" id="mr-seal">残卷</span>
      </div>
      <div class="ming-scroll-body" id="mr-body"></div>
      <div class="ming-scroll-actions">
        <button class="ming-scroll-btn" id="mr-close">收起残卷 [V]</button>
      </div>
    </div>`;
  document.body.appendChild(modal);

  const storyModal = document.createElement("div");
  storyModal.id = "ming-story-modal";
  storyModal.innerHTML = `
    <div class="ming-scroll-card" style="width:min(740px,94vw)">
      <div class="ming-scroll-head">
        <div>
          <h3 class="ming-scroll-title" id="ms-title"></h3>
          <div class="ming-scroll-meta" id="ms-meta"></div>
        </div>
        <span class="ming-seal-stamp" id="ms-seal">军情奏疏</span>
      </div>
      <div id="ms-content"></div>
      <div class="ming-scroll-actions">
        <button class="ming-scroll-btn" id="ms-cast-toggle" style="background:rgba(46,35,24,0.85)">人物关系谱</button>
        <button class="ming-scroll-btn" id="ms-close">提铳迎敌 [Enter / H]</button>
      </div>
    </div>`;
  document.body.appendChild(storyModal);

  const epModal = document.createElement("div");
  epModal.id = "ming-epilogue-modal";
  epModal.innerHTML = `
    <div class="ming-scroll-card">
      <div class="ming-scroll-head">
        <div>
          <h3 class="ming-scroll-title" id="me-title"></h3>
          <div class="ming-scroll-meta" id="me-meta"></div>
        </div>
        <span class="ming-seal-stamp">宁石卫志</span>
      </div>
      <div class="ming-scroll-body" id="me-body"></div>
      <div class="ming-scroll-actions">
        <button class="ming-scroll-btn" id="me-close">掩卷回首</button>
      </div>
    </div>`;
  document.body.appendChild(epModal);

  let activeRelic = null;
  let nearRelic = null;
  let storyOpen = false;
  let showCast = false;
  let beatTimer = 0;
  let curStage = "start";
  let lastShownChapter = 0;
  let wasPlaying = false;

  function isPlayingHUD() {
    const hud = document.querySelector(".hud");
    return !!(hud && hud.classList.contains("on"));
  }

  function currentChapter() {
    return (G.level && G.level.chapter) || 1;
  }

  function chapterData() {
    const ch = currentChapter();
    return (window.MING_NARRATIVE && window.MING_NARRATIVE.chapters && window.MING_NARRATIVE.chapters[ch]) || null;
  }

  function escHtml(s) {
    return String(s || "").replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
  }

  function showStoryBeat(text) {
    if (!text || isAuto) return;
    beatBanner.textContent = text;
    beatBanner.classList.add("on");
    beatTimer = 4.2;
  }

  function updateStoryHud() {
    const inPlay = isPlayingHUD();
    const data = chapterData();
    if (!inPlay || !data) {
      storyHud.style.display = "none";
      return;
    }
    storyHud.style.display = "block";
    const beatText = (data.beats && data.beats[curStage]) || data.storyBrief;
    const bossOn = !!(G.enemies && G.enemies.bossActive && G.enemies.bossActive());
    const shownText = (bossOn && data.beats && data.beats.boss) ? data.beats.boss : beatText;
    storyHud.innerHTML =
      `<div class="ms-tag"><span>${escHtml(data.actTag.split("·")[0].trim())} · ${escHtml(data.title)}</span><kbd>H 剧情</kbd></div>` +
      `<div class="ms-line">${escHtml(shownText)}</div>`;
  }

  function renderStoryModal() {
    const data = chapterData();
    if (!data) return;
    document.getElementById("ms-title").textContent = `${data.title}`;
    document.getElementById("ms-meta").textContent = `${data.actTag} · ${data.timePlace}`;
    document.getElementById("ms-seal").textContent = `第 ${currentChapter()} 折`;

    const contentEl = document.getElementById("ms-content");
    if (showCast) {
      const chars = (window.MING_NARRATIVE && window.MING_NARRATIVE.characters) || [];
      contentEl.innerHTML =
        `<div class="ming-story-sec"><h4>宁石卫群像与敌我脉络（已阅残卷 ${foundIds.length}/10）</h4>` +
        `<div class="ming-cast-grid">` +
        chars.map((c) => `<div class="ming-cast-item"><b>${escHtml(c.name)}</b><br><span style="color:#c9a96e">${escHtml(c.role)}</span><br>${escHtml(c.desc)}</div>`).join("") +
        `</div></div>`;
    } else {
      contentEl.innerHTML =
        `<div class="ming-story-sec"><h4>身份与处境</h4><p>${escHtml(data.whoWeAre)}</p></div>` +
        `<div class="ming-story-sec"><h4>本折剧情脉络</h4><p>${escHtml(data.storyBrief)}</p></div>` +
        `<div class="ming-story-sec"><h4>破局目标</h4><ul>${data.objectives.map((o) => `<li>${escHtml(o)}</li>`).join("")}</ul></div>` +
        `<div class="ming-story-sec" style="border-left-color:var(--ming-crimson)"><h4>敌军主将档案</h4><p>${escHtml(data.bossDossier)}</p></div>`;
    }
    document.getElementById("ms-cast-toggle").textContent = showCast ? "返回本折简报" : "人物关系谱";
  }

  function openStoryModal(forceCast = false) {
    showCast = !!forceCast;
    renderStoryModal();
    storyOpen = true;
    storyModal.classList.add("open");
    if (G.input && G.input.exitLock) G.input.exitLock();
  }

  function closeStoryModal() {
    storyOpen = false;
    storyModal.classList.remove("open");
    if (isPlayingHUD() && G.input && G.input.requestLock) {
      try { G.input.requestLock(); } catch {}
    }
  }

  function updateBadge() {
    const inPlay = isPlayingHUD();
    hudBadge.style.display = inPlay ? "block" : "none";
    const total = (window.MING_NARRATIVE?.relics || []).length || 10;
    hudBadge.innerHTML = `历史残卷 <b>${foundIds.length}/${total}</b> · [<b>V</b>]检视 · [<b>H</b>]剧情`;
  }

  function openRelic(relic) {
    activeRelic = relic;
    if (!foundIds.includes(relic.id)) {
      foundIds.push(relic.id);
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(foundIds)); } catch {}
    }
    document.getElementById("mr-title").textContent = relic.title;
    document.getElementById("mr-meta").textContent = relic.meta;
    document.getElementById("mr-seal").textContent = relic.seal || "残卷";
    document.getElementById("mr-body").textContent = relic.body;
    modal.classList.add("open");
    if (G.input && G.input.exitLock) G.input.exitLock();
    updateBadge();
  }

  function closeRelic() {
    activeRelic = null;
    modal.classList.remove("open");
    if (G.input && G.input.requestLock) G.input.requestLock();
  }

  document.getElementById("mr-close").addEventListener("click", closeRelic);
  document.getElementById("ms-close").addEventListener("click", closeStoryModal);
  document.getElementById("ms-cast-toggle").addEventListener("click", () => {
    showCast = !showCast;
    renderStoryModal();
  });
  document.getElementById("me-close").addEventListener("click", () => epModal.classList.remove("open"));

  window.addEventListener("keydown", (e) => {
    if (e.code === "KeyV") {
      if (activeRelic) {
        closeRelic();
      } else if (nearRelic && isPlayingHUD() && !storyOpen) {
        openRelic(nearRelic);
      }
    } else if (e.code === "KeyH" && isPlayingHUD() && !activeRelic) {
      e.preventDefault();
      e.stopPropagation();
      if (storyOpen) closeStoryModal();
      else openStoryModal(false);
    } else if (storyOpen && (e.code === "Space" || e.code === "Enter" || e.code === "Escape")) {
      e.preventDefault();
      e.stopPropagation();
      closeStoryModal();
    }
  }, { capture: true });

  // Live story progression beats synced to chapter objectives & boss encounters
  if (G.events && typeof G.events.on === "function") {
    G.events.on("objective:done", (ev) => {
      const doneCnt = ev && typeof ev.index === "number" ? ev.index + 1 : 0;
      const total = ev && ev.total ? ev.total : 3;
      if (doneCnt >= total) curStage = "allCut";
      else if (doneCnt === 2) curStage = "cut2";
      else if (doneCnt === 1) curStage = "cut1";
      const data = chapterData();
      if (data && data.beats && data.beats[curStage]) showStoryBeat(data.beats[curStage]);
      updateStoryHud();
    });

    G.events.on("boss:spawn", () => {
      curStage = "boss";
      const data = chapterData();
      if (data && data.beats && data.beats.boss) showStoryBeat(data.beats.boss);
      updateStoryHud();
    });

    G.events.on("boss:defeated", () => {
      curStage = "bossDown";
      const data = chapterData();
      if (data && data.beats && data.beats.bossDown) showStoryBeat(data.beats.bossDown);
      updateStoryHud();
      if (currentChapter() === 4 && window.MING_NARRATIVE?.epilogue) {
        setTimeout(() => {
          const ep = window.MING_NARRATIVE.epilogue;
          document.getElementById("me-title").textContent = ep.title;
          document.getElementById("me-meta").textContent = ep.meta;
          document.getElementById("me-body").textContent = ep.paragraphs.join("\n\n");
          epModal.classList.add("open");
        }, 4200);
      }
    });
  }

  window.__mingStoryUI = {
    openStoryModal,
    closeStoryModal,
    isStoryOpen: () => storyOpen,
    getStage: () => curStage,
  };

  setInterval(() => {
    const ch = currentChapter();
    const inPlay = isPlayingHUD() && G.game && G.game.state === "playing";
    if (inPlay && (!wasPlaying || ch !== lastShownChapter)) {
      curStage = "start";
      lastShownChapter = ch;
      if (!isAuto) {
        openStoryModal(false);
      }
    }
    wasPlaying = inPlay;

    if (beatTimer > 0) {
      beatTimer -= 0.16;
      if (beatTimer <= 0) beatBanner.classList.remove("on");
    }

    updateBadge();
    updateStoryHud();

    nearRelic = null;
    const pl = G.player;
    const list = window.__MING_RELIC_MESHES || [];
    if (pl && pl.pos && inPlay && !activeRelic && !storyOpen) {
      let best = 3.2;
      for (const item of list) {
        const d = Math.hypot(pl.pos.x - item.relic.x, pl.pos.z - item.relic.z);
        if (d < best) {
          best = d;
          nearRelic = item.relic;
        }
      }
    }
    if (nearRelic) {
      promptEl.textContent = `[V] 检视历史残卷：${nearRelic.title}`;
      promptEl.style.display = "block";
    } else {
      promptEl.style.display = "none";
    }
  }, 160);
};
