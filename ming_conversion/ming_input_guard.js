/**
 * 《孤城残雪》 Four-Layer Browser Shortcut Shield & Keyboard Lock
 * 1) Fullscreen + Chromium Keyboard Lock API (neutralizes Ctrl+W/R/T/1..9, Tab, Esc in fullscreen)
 * 2) `beforeunload` guard during active gameplay (prevents instant accidental tab close/reload)
 * 3) Capture-phase `keydown` preventDefault (without stopPropagation so game controls always work)
 * 4) `contextmenu` suppression (right-click ADS & Heavy Cleave never trigger browser menu)
 */
window.installMingInputGuard = function (G) {
  if (window.__mingInputGuardInstalled) return;
  window.__mingInputGuardInstalled = true;

  const params = new URLSearchParams(window.location.search);
  const isAuto = params.has("demo") || params.has("rec") || params.has("bench");

  const LOCK_KEYS = [
    "KeyW", "KeyA", "KeyS", "KeyD",
    "KeyR", "KeyT", "KeyQ", "KeyE", "KeyF", "KeyG", "KeyV", "KeyC",
    "Tab", "Space", "Escape", "ControlLeft", "ControlRight",
    "Digit1", "Digit2", "Digit3", "Digit4", "Digit5", "Digit6", "Digit7"
  ];

  const BLOCKED_CODES = new Set([
    "Tab", "Space", "F1", "F3", "F5", "F6", "F7", "AltLeft", "AltRight", "Backspace"
  ]);

  let locked = false;
  let notifiedLock = false;

  function isPlaying() {
    return Boolean(G && G.game && G.game.state === "playing");
  }

  function isEditableTarget(el) {
    if (!el) return false;
    const tag = (el.tagName || "").toUpperCase();
    return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable;
  }

  async function lockKeyboard() {
    if (document.body.classList.contains("ming-mobile-mode")) {
      locked = false;
      return false;
    }
    if (!document.fullscreenElement) {
      locked = false;
      return false;
    }
    if (navigator.keyboard && typeof navigator.keyboard.lock === "function") {
      try {
        await navigator.keyboard.lock(LOCK_KEYS);
        locked = true;
        if (!notifiedLock && G && G.hud && G.hud.message) {
          notifiedLock = true;
          G.hud.message("已开启全屏防误触锁键（长按 Esc 退出全屏 · 建议 [C] 键下蹲 · [F9] 开关全屏）", 3.6);
        }
        return true;
      } catch {
        locked = false;
      }
    }
    return false;
  }

  async function enterFullscreenAndLock() {
    if (isAuto || document.body.classList.contains("ming-mobile-mode")) return false;
    const target = document.documentElement || document.getElementById("app");
    if (!target) return false;
    try {
      if (!document.fullscreenElement) {
        const req = target.requestFullscreen || target.webkitRequestFullscreen;
        if (req) await req.call(target);
      }
      return await lockKeyboard();
    } catch {
      return false;
    }
  }

  async function toggleFullscreenLock() {
    if (document.fullscreenElement) {
      try {
        if (navigator.keyboard && navigator.keyboard.unlock) navigator.keyboard.unlock();
        await document.exitFullscreen();
      } catch {}
    } else {
      await enterFullscreenAndLock();
    }
  }

  document.addEventListener("fullscreenchange", () => {
    if (document.fullscreenElement) {
      lockKeyboard();
    } else {
      locked = false;
      try {
        if (navigator.keyboard && navigator.keyboard.unlock) navigator.keyboard.unlock();
      } catch {}
    }
  });

  // Capture-phase keydown: block browser actions with preventDefault() ONLY (never stopPropagation)
  window.addEventListener("keydown", (e) => {
    if (isEditableTarget(e.target)) return;

    if (e.code === "F9" && !isAuto) {
      e.preventDefault();
      toggleFullscreenLock();
      return;
    }

    if (!isPlaying()) return;

    if ((e.ctrlKey || e.metaKey) && e.code !== "F12") {
      e.preventDefault();
      return;
    }
    if (e.altKey || BLOCKED_CODES.has(e.code)) {
      e.preventDefault();
    }
  }, { capture: true });

  // Prevent browser right-click context menu from interrupting aiming / saber cleave
  window.addEventListener("contextmenu", (e) => {
    if (isPlaying() || (e.target && e.target.tagName === "CANVAS")) {
      e.preventDefault();
    }
  }, { capture: true });

  if (!isAuto) {
    // Enter fullscreen + lock keys on initial battle deploy click (user gesture)
    document.addEventListener("click", (e) => {
      const btn = e.target && e.target.closest ? e.target.closest('[data-act="deploy"]') : null;
      if (btn) enterFullscreenAndLock();
    }, { capture: false });

    // Warn before closing/reloading tab mid-battle when outside fullscreen lock (desktop only)
    window.addEventListener("beforeunload", (e) => {
      if (isPlaying() && !document.body.classList.contains("ming-mobile-mode")) {
        e.preventDefault();
        e.returnValue = "";
      }
    });
  }

  window.__mingInputGuard = {
    enterFullscreenAndLock,
    toggleFullscreenLock,
    lockKeyboard,
    isLocked: () => locked,
    isAuto: () => isAuto,
  };
};
