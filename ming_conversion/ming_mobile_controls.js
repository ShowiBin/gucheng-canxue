/**
 * 《孤城残雪 · 崇祯十七年》 Automatic Mobile Touch Control Pad (手机版自适应触控盘)
 * - Auto-activates on mobile / tablet coarse-pointer viewports (or ?mobile=1 / ?touch=1).
 * - Leaves desktop keyboard/mouse controls and ?demo= video driver 100% untouched.
 * - Cleanly wraps G.input (down, pressed, update, endFrame, requestLock, setPrompt)
 *   and suppresses upstream's minimal .touch overlay to prevent double input or HUD collisions.
 */
window.installMingMobileControls = function (G) {
  if (window.__mingMobileInstalled || !G || !G.input) return;
  window.__mingMobileInstalled = true;

  const params = new URLSearchParams(window.location.search);
  const forceMobile = params.get("mobile") === "1" || params.get("touch") === "1";
  const forceDesktop = params.get("mobile") === "0" || params.get("touch") === "0";
  const isAutoDemo = params.has("demo") || params.has("rec") || params.has("bench");

  const MOBILE_UA_RE =
    /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile|HarmonyOS|MicroMessenger/i;

  function isCoarseTouchDevice() {
    const coarse = !!(window.matchMedia && window.matchMedia("(pointer: coarse)").matches);
    const hasPoints = (navigator.maxTouchPoints || 0) > 0;
    const minSide = Math.min(window.innerWidth || 0, window.innerHeight || 0);
    return coarse && hasPoints && minSide > 0 && minSide <= 1024;
  }

  function detectMobileDevice() {
    if (forceDesktop) return false;
    if (forceMobile) return true;
    if (isAutoDemo) return false;
    if (MOBILE_UA_RE.test(navigator.userAgent || "")) return true;
    return isCoarseTouchDevice();
  }

  let mobileActive = false;
  let orientDismissed = false;
  let promptVisible = false;
  let lastGunSlot = 0;

  // Virtual touch state merged cleanly into G.input
  const mDown = new Set();
  const mPressed = new Set();
  let mMoveX = 0;
  let mMoveY = 0;
  let mSprint = false;
  let mLookDX = 0;
  let mLookDY = 0;
  let mAdsToggle = false;
  let mCrouchToggle = false;

  function getWeapon() {
    return G.weapon || G.weapons || null;
  }

  function isModalOpen() {
    if (document.querySelector(".ming-modal.open")) return true;
    if (window.__mingStoryUI && window.__mingStoryUI.isStoryOpen && window.__mingStoryUI.isStoryOpen()) {
      return true;
    }
    return false;
  }

  function isGameplayActive() {
    return Boolean(
      mobileActive &&
      G &&
      G.game &&
      G.game.state === "playing" &&
      !isModalOpen()
    );
  }

  function clearHeldInputs() {
    mDown.clear();
    mMoveX = 0;
    mMoveY = 0;
    mSprint = false;
    mLookDX = 0;
    mLookDY = 0;
    resetStickVisual();
  }

  // Wrap G.input cleanly once
  const inp = G.input;
  const origDown = inp.down.bind(inp);
  const origPressed = inp.pressed.bind(inp);
  const origUpdate = inp.update.bind(inp);
  const origEndFrame = inp.endFrame.bind(inp);
  const origRequestLock = typeof inp.requestLock === "function" ? inp.requestLock.bind(inp) : null;
  const origSetPrompt = typeof inp.setPrompt === "function" ? inp.setPrompt.bind(inp) : null;

  inp.down = function (act) {
    if (origDown(act)) return true;
    if (!isGameplayActive()) return false;
    if (mDown.has(act)) return true;
    if (act === "ads" && mAdsToggle) return true;
    if (act === "crouch" && mCrouchToggle) return true;
    if (act === "sprint" && mSprint) return true;
    return false;
  };

  inp.pressed = function (act) {
    if (origPressed(act)) return true;
    return isGameplayActive() && mPressed.has(act);
  };

  inp.update = function (dt) {
    origUpdate(dt);
    if (!mobileActive) return;

    inp.touch = true;
    inp.mode = "touch";

    if (!isGameplayActive()) {
      mLookDX = 0;
      mLookDY = 0;
      return;
    }

    const w = getWeapon();
    if (w && (w.isMelee || w.isThrowable || w.reloading || w.state === "reloading")) {
      mAdsToggle = false;
    }

    if (Math.hypot(mMoveX, mMoveY) > 0.001) {
      let nx = (inp.move.x || 0) + mMoveX;
      let ny = (inp.move.y || 0) + mMoveY;
      const len = Math.hypot(nx, ny);
      if (len > 1) {
        nx /= len;
        ny /= len;
      }
      inp.move.x = nx;
      inp.move.y = ny;
    }

    if (mSprint) inp.sprint = true;
    if (mDown.has("fire")) inp.fire = true;
    if (mDown.has("ads") || mAdsToggle) inp.ads = true;
    if (mDown.has("crouch") || mCrouchToggle) inp.crouch = true;

    if (mLookDX !== 0 || mLookDY !== 0) {
      inp.look.dx = (inp.look.dx || 0) + mLookDX;
      inp.look.dy = (inp.look.dy || 0) + mLookDY;
      mLookDX = 0;
      mLookDY = 0;
    }
  };

  inp.endFrame = function () {
    origEndFrame();
    mPressed.clear();
  };

  inp.requestLock = function () {
    if (mobileActive) return;
    if (origRequestLock) origRequestLock();
  };

  inp.setPrompt = function (on) {
    if (origSetPrompt) origSetPrompt(on);
    promptVisible = !!on;
    if (btnInteract) btnInteract.classList.toggle("on", promptVisible);
  };

  // Build Mobile Touch Pad DOM
  const pad = document.createElement("div");
  pad.id = "ming-mobile-pad";
  pad.innerHTML = `
    <div id="mm-stick-zone" aria-label="移动摇杆区"></div>
    <div id="mm-look-zone" aria-label="视角滑动区"></div>

    <div id="mm-stick">
      <div class="mm-stick-ticks"><i></i><i></i><i></i><i></i></div>
      <span class="mm-sprint-tag">疾跑</span>
      <div id="mm-stick-nub"></div>
    </div>

    <button id="mm-btn-fire-l" class="mm-btn mm-btn-fire-sm" type="button"><span>开火</span></button>

    <div id="mm-top-utils">
      <button id="mm-btn-story" class="mm-util-pill" type="button">剧情</button>
      <button id="mm-btn-pause" class="mm-util-pill" type="button">暂停</button>
    </div>

    <div id="mm-right-cluster">
      <button id="mm-btn-fire" class="mm-btn mm-btn-fire" type="button"><span>开火</span></button>
      <button id="mm-btn-ads" class="mm-btn mm-btn-ads" type="button"><span>瞄准</span></button>
      <button id="mm-btn-saber" class="mm-btn mm-btn-saber" type="button"><span>长刀</span></button>
      <button id="mm-btn-jump" class="mm-btn mm-btn-jump" type="button"><span>跳</span></button>
      <button id="mm-btn-reload" class="mm-btn mm-btn-reload" type="button"><span>换弹</span></button>
      <button id="mm-btn-crouch" class="mm-btn mm-btn-crouch" type="button"><span>蹲</span></button>
      <button id="mm-btn-grenade" class="mm-btn mm-btn-grenade" type="button"><span>火雷</span></button>
    </div>

    <button id="mm-btn-interact" class="mm-context-pill" type="button">点火 / 交互</button>
    <button id="mm-btn-relic" class="mm-context-pill mm-relic-pill" type="button">阅残卷</button>

    <div id="mm-weap-strip" role="toolbar" aria-label="军械切换">
      <button class="mm-wchip" data-slot="0" data-act="slot1" type="button">鸟铳</button>
      <button class="mm-wchip" data-slot="1" data-act="slot2" type="button">三眼</button>
      <button class="mm-wchip" data-slot="2" data-act="slot3" type="button">抬枪</button>
      <button class="mm-wchip" data-slot="3" data-act="slot4" type="button">连弩</button>
      <button class="mm-wchip" data-slot="4" data-act="slot5" type="button">火雷</button>
      <button class="mm-wchip mm-wchip-arc" data-slot="6" data-act="slot7" type="button" style="display:none">雷火</button>
      <button class="mm-wchip" data-slot="7" data-act="slot8" type="button">长刀</button>
    </div>
  `;

  const orientTip = document.createElement("div");
  orientTip.id = "ming-orient-tip";
  orientTip.innerHTML = `
    <span>横屏持握操作视野更佳</span>
    <button id="ming-orient-dismiss" type="button">知道了</button>
  `;

  const mountRoot = document.getElementById("ui") || document.body;
  mountRoot.appendChild(pad);
  mountRoot.appendChild(orientTip);

  const stickZone = pad.querySelector("#mm-stick-zone");
  const lookZone = pad.querySelector("#mm-look-zone");
  const stickEl = pad.querySelector("#mm-stick");
  const stickNub = pad.querySelector("#mm-stick-nub");

  const btnFire = pad.querySelector("#mm-btn-fire");
  const btnFireL = pad.querySelector("#mm-btn-fire-l");
  const btnAds = pad.querySelector("#mm-btn-ads");
  const btnSaber = pad.querySelector("#mm-btn-saber");
  const btnJump = pad.querySelector("#mm-btn-jump");
  const btnReload = pad.querySelector("#mm-btn-reload");
  const btnCrouch = pad.querySelector("#mm-btn-crouch");
  const btnGrenade = pad.querySelector("#mm-btn-grenade");
  const btnInteract = pad.querySelector("#mm-btn-interact");
  const btnRelic = pad.querySelector("#mm-btn-relic");
  const btnStory = pad.querySelector("#mm-btn-story");
  const btnPause = pad.querySelector("#mm-btn-pause");
  const weapChips = Array.from(pad.querySelectorAll(".mm-wchip"));
  const arcChip = pad.querySelector(".mm-wchip-arc");
  const btnOrientDismiss = orientTip.querySelector("#ming-orient-dismiss");

  // Prevent browser context menu on mobile controls
  pad.addEventListener("contextmenu", (e) => {
    e.preventDefault();
    e.stopPropagation();
  });

  // Left Virtual Joystick Handling
  const STICK_MAX_R = 52;
  const STICK_DEADZONE = 0.12;
  let stickTouchId = null;
  let stickCenterX = 0;
  let stickCenterY = 0;

  function resetStickVisual() {
    stickTouchId = null;
    stickEl.classList.remove("active", "sprinting", "floating");
    stickEl.style.left = "";
    stickEl.style.bottom = "";
    stickEl.style.top = "";
    stickNub.style.transform = "translate3d(0px, 0px, 0)";
  }

  function updateStickFromTouch(clientX, clientY) {
    let dx = clientX - stickCenterX;
    let dy = clientY - stickCenterY;
    const dist = Math.hypot(dx, dy);
    if (dist > STICK_MAX_R) {
      dx = (dx / dist) * STICK_MAX_R;
      dy = (dy / dist) * STICK_MAX_R;
    }
    stickNub.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;

    const norm = Math.min(1, dist / STICK_MAX_R);
    if (norm < STICK_DEADZONE) {
      mMoveX = 0;
      mMoveY = 0;
      mSprint = false;
      stickEl.classList.remove("sprinting");
      return;
    }

    const scaled = (norm - STICK_DEADZONE) / (1 - STICK_DEADZONE);
    const ux = dist > 0 ? dx / dist : 0;
    const uy = dist > 0 ? dy / dist : 0;
    mMoveX = ux * scaled;
    mMoveY = -uy * scaled; // upward drag => positive forward move.y
    mSprint = mMoveY > 0.78 && norm > 0.82;
    stickEl.classList.toggle("sprinting", mSprint);
  }

  stickZone.addEventListener("touchstart", (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isGameplayActive() || stickTouchId !== null) return;
    const t = e.changedTouches[0];
    if (!t) return;
    stickTouchId = t.identifier;
    const margin = 72;
    const vw = window.innerWidth || 844;
    const vh = window.innerHeight || 390;
    stickCenterX = Math.max(margin, Math.min(vw * 0.44, t.clientX));
    stickCenterY = Math.max(vh * 0.25, Math.min(vh - margin, t.clientY));
    stickEl.classList.add("active", "floating");
    stickEl.style.left = `${(stickCenterX - 62).toFixed(0)}px`;
    stickEl.style.top = `${(stickCenterY - 62).toFixed(0)}px`;
    stickEl.style.bottom = "auto";
    updateStickFromTouch(t.clientX, t.clientY);
  }, { passive: false });

  stickZone.addEventListener("touchmove", (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (stickTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === stickTouchId) {
        updateStickFromTouch(t.clientX, t.clientY);
        break;
      }
    }
  }, { passive: false });

  function onStickEnd(e) {
    e.preventDefault();
    e.stopPropagation();
    if (stickTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === stickTouchId) {
        mMoveX = 0;
        mMoveY = 0;
        mSprint = false;
        resetStickVisual();
        break;
      }
    }
  }
  stickZone.addEventListener("touchend", onStickEnd, { passive: false });
  stickZone.addEventListener("touchcancel", onStickEnd, { passive: false });

  // Look Delta Accumulator (upstream G.input.look expects radians; d_ ~= 0.0052 rad/px)
  function addLookDelta(rawDX, rawDY) {
    const sens = 0.0056 * (inp.sensitivity || 1) * (mAdsToggle ? 0.52 : 1);
    const invY = inp.invertY ? -1 : 1;
    const clampDX = Math.max(-120, Math.min(120, rawDX));
    const clampDY = Math.max(-120, Math.min(120, rawDY));
    mLookDX += clampDX * sens;
    mLookDY += clampDY * sens * invY;
  }

  // Right Free-Look Zone
  let lookTouchId = null;
  let lookLastX = 0;
  let lookLastY = 0;

  lookZone.addEventListener("touchstart", (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isGameplayActive() || lookTouchId !== null) return;
    const t = e.changedTouches[0];
    if (!t) return;
    lookTouchId = t.identifier;
    lookLastX = t.clientX;
    lookLastY = t.clientY;
  }, { passive: false });

  lookZone.addEventListener("touchmove", (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (lookTouchId === null || !isGameplayActive()) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === lookTouchId) {
        addLookDelta(t.clientX - lookLastX, t.clientY - lookLastY);
        lookLastX = t.clientX;
        lookLastY = t.clientY;
        break;
      }
    }
  }, { passive: false });

  function onLookEnd(e) {
    e.preventDefault();
    e.stopPropagation();
    if (lookTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === lookTouchId) {
        lookTouchId = null;
        break;
      }
    }
  }
  lookZone.addEventListener("touchend", onLookEnd, { passive: false });
  lookZone.addEventListener("touchcancel", onLookEnd, { passive: false });

  // Track touch-vs-click timestamp so mouse fallback never double-fires after touch
  let lastTouchTs = 0;
  function bindTap(el, handler) {
    el.addEventListener("touchstart", (e) => {
      e.preventDefault();
      e.stopPropagation();
      lastTouchTs = performance.now();
      if (!isGameplayActive()) return;
      handler();
    }, { passive: false });

    el.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (performance.now() - lastTouchTs < 450) return;
      if (!isGameplayActive()) return;
      handler();
    });
  }

  function bindHold(el, act, allowDragAim = false) {
    let tid = null;
    let lx = 0;
    let ly = 0;

    el.addEventListener("touchstart", (e) => {
      e.preventDefault();
      e.stopPropagation();
      lastTouchTs = performance.now();
      if (!isGameplayActive()) return;
      const t = e.changedTouches[0];
      tid = t ? t.identifier : 0;
      lx = t ? t.clientX : 0;
      ly = t ? t.clientY : 0;
      mDown.add(act);
      mPressed.add(act);
      el.classList.add("pressed");
    }, { passive: false });

    if (allowDragAim) {
      el.addEventListener("touchmove", (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (tid === null || !isGameplayActive()) return;
        for (let i = 0; i < e.changedTouches.length; i++) {
          const t = e.changedTouches[i];
          if (t.identifier === tid) {
            addLookDelta(t.clientX - lx, t.clientY - ly);
            lx = t.clientX;
            ly = t.clientY;
            break;
          }
        }
      }, { passive: false });
    }

    function endHold(e) {
      e.preventDefault();
      e.stopPropagation();
      tid = null;
      mDown.delete(act);
      el.classList.remove("pressed");
    }
    el.addEventListener("touchend", endHold, { passive: false });
    el.addEventListener("touchcancel", endHold, { passive: false });

    // Mouse fallback for PC ?mobile=1 testing
    el.addEventListener("mousedown", (e) => {
      if (performance.now() - lastTouchTs < 450) return;
      e.preventDefault();
      e.stopPropagation();
      if (!isGameplayActive()) return;
      mDown.add(act);
      mPressed.add(act);
      el.classList.add("pressed");
    });
    window.addEventListener("mouseup", () => {
      if (mDown.has(act) && tid === null) {
        mDown.delete(act);
        el.classList.remove("pressed");
      }
    });
  }

  // Primary Fire / Slash (supports drag-to-aim) & Left Aux Fire
  bindHold(btnFire, "fire", true);
  bindHold(btnFireL, "fire", false);
  bindHold(btnJump, "jump", false);
  bindHold(btnInteract, "interact", false);

  // ADS (toggle for firearms) / Heavy Cleave (momentary press for Long Saber)
  let adsTouchId = null;
  btnAds.addEventListener("touchstart", (e) => {
    e.preventDefault();
    e.stopPropagation();
    lastTouchTs = performance.now();
    if (!isGameplayActive()) return;
    const w = getWeapon();
    if (w && w.isMelee) {
      adsTouchId = e.changedTouches[0] ? e.changedTouches[0].identifier : 0;
      mDown.add("ads");
      mPressed.add("ads");
      btnAds.classList.add("pressed");
    } else {
      mAdsToggle = !mAdsToggle;
      btnAds.classList.toggle("active", mAdsToggle);
    }
  }, { passive: false });

  function endAdsHold(e) {
    e.preventDefault();
    e.stopPropagation();
    if (adsTouchId !== null) {
      adsTouchId = null;
      mDown.delete("ads");
      btnAds.classList.remove("pressed");
    }
  }
  btnAds.addEventListener("touchend", endAdsHold, { passive: false });
  btnAds.addEventListener("touchcancel", endAdsHold, { passive: false });
  btnAds.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (performance.now() - lastTouchTs < 450 || !isGameplayActive()) return;
    const w = getWeapon();
    if (w && w.isMelee) {
      mPressed.add("ads");
    } else {
      mAdsToggle = !mAdsToggle;
      btnAds.classList.toggle("active", mAdsToggle);
    }
  });

  // Quick Saber Draw / Toggle (Slot 7 <-> last firearm slot)
  bindTap(btnSaber, () => {
    const w = getWeapon();
    const cur = w && typeof w.slot === "number" ? w.slot : 0;
    if (cur === 7) {
      mPressed.add("slot" + (lastGunSlot + 1));
    } else {
      if (cur < 4 || cur === 6) lastGunSlot = cur;
      mPressed.add("slot8");
    }
  });

  bindTap(btnReload, () => {
    mPressed.add("reload");
  });

  bindTap(btnCrouch, () => {
    mCrouchToggle = !mCrouchToggle;
    btnCrouch.classList.toggle("active", mCrouchToggle);
  });

  bindTap(btnGrenade, () => {
    mPressed.add("grenade");
  });

  // Bottom Weapon Strip (1-tap slot switching)
  for (const chip of weapChips) {
    bindTap(chip, () => {
      const slotIdx = Number(chip.getAttribute("data-slot"));
      const act = chip.getAttribute("data-act");
      if (slotIdx < 4 || slotIdx === 6) lastGunSlot = slotIdx;
      if (act) mPressed.add(act);
    });
  }

  // Relic inspect trigger
  bindTap(btnRelic, () => {
    try {
      window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyV", key: "v", bubbles: true }));
    } catch {}
  });

  // Top-right Story & Pause buttons
  bindTap(btnStory, () => {
    clearHeldInputs();
    if (window.__mingStoryUI && typeof window.__mingStoryUI.openStoryModal === "function") {
      window.__mingStoryUI.openStoryModal(false);
    }
  });

  bindTap(btnPause, () => {
    clearHeldInputs();
    mPressed.add("pause");
  });

  // Orientation dismiss
  btnOrientDismiss.addEventListener("touchstart", (e) => {
    e.preventDefault();
    e.stopPropagation();
    orientDismissed = true;
    orientTip.classList.remove("on");
  }, { passive: false });
  btnOrientDismiss.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    orientDismissed = true;
    orientTip.classList.remove("on");
  });

  function ensureMobileViewportMeta() {
    let vp = document.querySelector('meta[name="viewport"]');
    if (!vp) {
      vp = document.createElement("meta");
      vp.name = "viewport";
      document.head.appendChild(vp);
    }
    vp.setAttribute(
      "content",
      "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover"
    );
  }

  function activateMobileMode() {
    if (mobileActive) return;
    mobileActive = true;
    ensureMobileViewportMeta();
    document.documentElement.classList.add("is-touch");
    document.body.classList.add("ming-mobile-mode");
    inp.touch = true;
    inp.mode = "touch";
  }

  if (detectMobileDevice()) {
    activateMobileMode();
  } else if (!forceDesktop && !isAutoDemo) {
    // Fallback auto-activation if user touches a coarse-pointer tablet/hybrid device after load
    const onFirstTouch = () => {
      if (!mobileActive && (window.matchMedia("(pointer: coarse)").matches || (navigator.maxTouchPoints || 0) > 0)) {
        activateMobileMode();
      }
      window.removeEventListener("touchstart", onFirstTouch);
    };
    window.addEventListener("touchstart", onFirstTouch, { passive: true, once: true });
  }

  // Periodic UI & state sync
  setInterval(() => {
    const activePlay = isGameplayActive();
    if (!activePlay) {
      if (pad.classList.contains("on")) {
        pad.classList.remove("on");
        clearHeldInputs();
      }
    } else {
      pad.classList.add("on");
    }

    // Orientation hint only during mobile portrait gameplay or menu
    const isPortrait = (window.innerHeight || 0) > (window.innerWidth || 0) + 20;
    orientTip.classList.toggle("on", Boolean(mobileActive && isPortrait && !orientDismissed && activePlay));

    if (!activePlay) return;

    const w = getWeapon();
    const curSlot = w && typeof w.slot === "number" ? w.slot : 0;
    if (curSlot < 4 || curSlot === 6) lastGunSlot = curSlot;

    const isMelee = !!(w && w.isMelee);
    const isThrow = !!(w && w.isThrowable);

    const fireLabel = isMelee ? "挥斩" : (isThrow ? "投掷" : "开火");
    const fireSpan = btnFire.querySelector("span");
    const fireLSpan = btnFireL.querySelector("span");
    if (fireSpan && fireSpan.textContent !== fireLabel) fireSpan.textContent = fireLabel;
    if (fireLSpan && fireLSpan.textContent !== fireLabel) fireLSpan.textContent = fireLabel;

    const adsLabel = isMelee ? "重劈" : "瞄准";
    const adsSpan = btnAds.querySelector("span");
    if (adsSpan && adsSpan.textContent !== adsLabel) adsSpan.textContent = adsLabel;
    btnAds.classList.toggle("active", !isMelee && mAdsToggle);
    btnAds.classList.toggle("melee-mode", isMelee);

    btnSaber.classList.toggle("active", curSlot === 7);
    btnCrouch.classList.toggle("active", mCrouchToggle);
    btnInteract.classList.toggle("on", promptVisible);

    const arcReady = !!(w && w.arcUnlocked);
    if (arcChip) arcChip.style.display = arcReady ? "" : "none";

    for (const chip of weapChips) {
      const idx = Number(chip.getAttribute("data-slot"));
      chip.classList.toggle("on", idx === curSlot);
    }

    const relicPromptEl = document.getElementById("ming-relic-prompt");
    const relicNear = !!(relicPromptEl && relicPromptEl.style.display === "block");
    btnRelic.classList.toggle("on", relicNear);
  }, 100);

  window.__mingMobile = {
    isActive: () => mobileActive,
    enable: activateMobileMode,
    getState: () => ({
      active: mobileActive,
      padOn: pad.classList.contains("on"),
      mMoveX,
      mMoveY,
      mSprint,
      mAdsToggle,
      mCrouchToggle,
      promptVisible,
    }),
  };
};
