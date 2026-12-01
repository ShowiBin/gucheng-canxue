import { WEAPON_DEFS } from '../combat/weaponSystem.js';
import { WEAPON_FINISHES } from '../models/materials.js';
import { EPILOGUE_SCROLL } from '../narrative/script.js';

/**
 * Ming Ink-Wash & Forged-Iron HUD Controller
 * Manages Rotating Tactical Radar, Objective Banner, Boss Bar,
 * Narrative Subtitles, 5-Slot Graphical Weapon Bar, and Modals.
 */

const WEAPON_SVGS = [
  // 1: 鲁密鸟铳
  `<svg viewBox="0 0 64 24" class="w-svg"><path d="M4 15 L18 13 L26 11 L60 11 L60 13.5 L28 14 L20 17 L6 20 Z" fill="currentColor"/><circle cx="24" cy="9" r="2" fill="#e69b45"/></svg>`,
  // 2: 三眼铳
  `<svg viewBox="0 0 64 24" class="w-svg"><rect x="6" y="12" width="22" height="4" rx="1" fill="currentColor"/><rect x="28" y="8" width="28" height="3" fill="currentColor"/><rect x="28" y="12" width="28" height="3" fill="currentColor"/><rect x="28" y="16" width="28" height="3" fill="currentColor"/></svg>`,
  // 3: 红夷抬枪
  `<svg viewBox="0 0 64 24" class="w-svg"><path d="M3 16 L18 13 L61 11 L61 14 L22 15 L10 20 Z" fill="currentColor"/><path d="M44 14 L40 21 M44 14 L48 21" stroke="currentColor" stroke-width="1.8"/><circle cx="21" cy="10" r="2" fill="#e69b45"/></svg>`,
  // 4: 神机诸葛连弩
  `<svg viewBox="0 0 64 24" class="w-svg"><path d="M10 14 L52 14 L52 17 L10 17 Z" fill="currentColor"/><rect x="20" y="8" width="20" height="6" fill="currentColor"/><path d="M44 4 Q54 14 44 22" stroke="currentColor" stroke-width="2.5" fill="none"/></svg>`,
  // 5: 绣春雁翎刀
  `<svg viewBox="0 0 64 24" class="w-svg"><path d="M8 14 L22 14 L22 11 L58 7 Q54 14 22 16 L8 16 Z" fill="currentColor"/><rect x="20" y="8" width="3" height="10" fill="#d4a654"/></svg>`,
  // 6: 震天雷
  `<svg viewBox="0 0 64 24" class="w-svg"><circle cx="32" cy="14" r="7" fill="currentColor"/><rect x="30" y="5" width="4" height="3" fill="#b48a4c"/><circle cx="37" cy="4" r="2" fill="#ff7a29"/></svg>`,
];

export class HudManager {
  constructor() {
    this.el = {
      menuScreen: document.getElementById('menu-screen'),
      hudLayer: document.getElementById('hud-layer'),
      pauseModal: document.getElementById('pause-modal'),
      relicModal: document.getElementById('relic-modal'),
      defeatModal: document.getElementById('defeat-modal'),
      endingModal: document.getElementById('ending-modal'),
      chapterBanner: document.getElementById('chapter-banner'),

      radarCanvas: document.getElementById('radar-canvas'),
      objText: document.getElementById('obj-text'),
      bossBox: document.getElementById('boss-box'),
      bossName: document.getElementById('boss-name'),
      bossHpFill: document.getElementById('boss-hp-fill'),
      bossShieldWrap: document.getElementById('boss-shield-wrap'),
      bossShieldFill: document.getElementById('boss-shield-fill'),

      hpFill: document.getElementById('hp-fill'),
      hpVal: document.getElementById('hp-val'),
      staminaFill: document.getElementById('stamina-fill'),
      ammoMain: document.getElementById('ammo-main'),
      ammoRes: document.getElementById('ammo-res'),
      weaponName: document.getElementById('weapon-name'),
      weaponSlots: document.getElementById('weapon-slots'),
      reloadBar: document.getElementById('reload-bar'),
      reloadFill: document.getElementById('reload-fill'),
      interactPrompt: document.getElementById('interact-prompt'),
      parryTag: document.getElementById('parry-tag'),
      shieldTag: document.getElementById('shield-tag'),
      crosshair: document.getElementById('crosshair'),
      hitMarker: document.getElementById('hit-marker'),
      damageVignette: document.getElementById('damage-vignette'),

      subtitleBox: document.getElementById('subtitle-box'),
      subSeal: document.getElementById('sub-seal'),
      subSpeaker: document.getElementById('sub-speaker'),
      subText: document.getElementById('sub-text'),

      relicTitle: document.getElementById('relic-title'),
      relicMeta: document.getElementById('relic-meta'),
      relicBody: document.getElementById('relic-body'),
      endingBody: document.getElementById('ending-body'),
      finishTag: document.getElementById('finish-toast'),
    };

    this.radarCtx = this.el.radarCanvas.getContext('2d');
    this.radarZoom = 1.0;
    this.subtitleQueue = [];
    this.subtitleTimer = 0;
    this._toastTimer = 0;

    this._buildWeaponSlots();
  }

  _buildWeaponSlots() {
    this.el.weaponSlots.innerHTML = '';
    WEAPON_DEFS.forEach((def, idx) => {
      const slot = document.createElement('div');
      slot.className = 'w-slot' + (idx === 0 ? ' active' : '');
      slot.dataset.idx = idx;
      slot.innerHTML = `
        <span class="w-key">${def.key}</span>
        ${WEAPON_SVGS[idx]}
        <span class="w-label">${def.shortName}</span>
        <span class="w-count" id="w-cnt-${idx}"></span>
      `;
      this.el.weaponSlots.appendChild(slot);
    });
  }

  showMenu(visible) {
    this.el.menuScreen.classList.toggle('hidden', !visible);
    this.el.hudLayer.classList.toggle('hidden', visible);
  }

  showPause(visible) {
    this.el.pauseModal.classList.toggle('hidden', !visible);
  }

  showDefeat(visible) {
    this.el.defeatModal.classList.toggle('hidden', !visible);
  }

  showEnding(visible) {
    if (visible) {
      this.el.endingBody.innerHTML = EPILOGUE_SCROLL.paragraphs.map((p) => `<p>${p}</p>`).join('');
    }
    this.el.endingModal.classList.toggle('hidden', !visible);
  }

  showRelic(relic) {
    if (!relic) {
      this.el.relicModal.classList.add('hidden');
      return;
    }
    this.el.relicTitle.textContent = relic.title;
    this.el.relicMeta.textContent = relic.meta;
    this.el.relicBody.textContent = relic.body;
    this.el.relicModal.classList.remove('hidden');
  }

  showChapterBanner(code, title, subtitle) {
    const b = this.el.chapterBanner;
    b.querySelector('.cb-code').textContent = code;
    b.querySelector('.cb-title').textContent = title;
    b.querySelector('.cb-sub').textContent = subtitle;
    b.classList.remove('hidden');
    b.classList.add('show');
    setTimeout(() => {
      b.classList.remove('show');
      setTimeout(() => b.classList.add('hidden'), 600);
    }, 3600);
  }

  pushSubtitle(line, duration = 4.6) {
    if (!line) return;
    this.subtitleQueue.push({ ...line, duration });
  }

  showToast(text) {
    this.el.finishTag.textContent = text;
    this.el.finishTag.classList.remove('hidden');
    this._toastTimer = 2.2;
  }

  toggleRadarZoom() {
    this.radarZoom = this.radarZoom > 1.2 ? 0.85 : this.radarZoom < 0.95 ? 1.0 : 1.45;
    this.showToast(`战术罗盘缩放：${Math.round(this.radarZoom * 100)}%`);
  }

  update(dt, state) {
    const { player, weaponSys, level, enemies, activeBoss, interactPrompt } = state;

    // Subtitle queue
    if (this.subtitleTimer > 0) {
      this.subtitleTimer -= dt;
      if (this.subtitleTimer <= 0) {
        this.el.subtitleBox.classList.add('hidden');
      }
    }
    if (this.subtitleTimer <= 0 && this.subtitleQueue.length > 0) {
      const next = this.subtitleQueue.shift();
      this.el.subSeal.textContent = next.seal || '明';
      this.el.subSpeaker.textContent = next.speaker;
      this.el.subText.textContent = next.text;
      this.el.subtitleBox.classList.remove('hidden');
      this.subtitleTimer = next.duration;
    }

    if (this._toastTimer > 0) {
      this._toastTimer -= dt;
      if (this._toastTimer <= 0) this.el.finishTag.classList.add('hidden');
    }

    // Player Vitals
    const hpPct = Math.max(0, (player.hp / player.maxHp) * 100);
    this.el.hpFill.style.width = `${hpPct}%`;
    this.el.hpVal.textContent = player.godMode ? '不死护体' : `${Math.ceil(player.hp)}`;
    this.el.staminaFill.style.width = `${(player.stamina / player.maxStamina) * 100}%`;
    this.el.damageVignette.style.opacity = `${player.damageFlash * 0.72}`;
    this.el.shieldTag.classList.toggle('hidden', player.spawnShieldTimer <= 0);
    this.el.parryTag.classList.toggle('hidden', !player.parryActive);

    // Objective
    const curObj = level.objectives.find((o) => !o.done) || level.objectives[level.objectives.length - 1];
    this.el.objText.textContent = curObj ? curObj.text : '';

    // Boss Bar
    if (activeBoss && activeBoss.alive) {
      this.el.bossBox.classList.remove('hidden');
      this.el.bossName.textContent = activeBoss.name + (activeBoss.phase === 2 ? ' · 死战破釜' : '');
      this.el.bossHpFill.style.width = `${Math.max(0, (activeBoss.hp / activeBoss.maxHp) * 100)}%`;
      if (activeBoss.shieldMaxHp > 0 && activeBoss.shieldHp > 0) {
        this.el.bossShieldWrap.classList.remove('hidden');
        this.el.bossShieldFill.style.width = `${Math.max(0, (activeBoss.shieldHp / activeBoss.shieldMaxHp) * 100)}%`;
      } else {
        this.el.bossShieldWrap.classList.add('hidden');
      }
    } else {
      this.el.bossBox.classList.add('hidden');
    }

    // Weapon & Ammo HUD
    const activeDef = WEAPON_DEFS[weaponSys.activeSlot];
    const activeSt = weaponSys.states[weaponSys.activeSlot];
    this.el.weaponName.textContent = activeDef.name;
    if (activeDef.kind === 'melee') {
      this.el.ammoMain.textContent = '近刃';
      this.el.ammoRes.textContent = '右键格挡';
    } else if (activeDef.kind === 'grenade') {
      this.el.ammoMain.textContent = `${activeSt.mag}`;
      this.el.ammoRes.textContent = '左高抛 / 右低滚';
    } else {
      this.el.ammoMain.textContent = `${activeSt.mag}`;
      this.el.ammoRes.textContent = `/ ${activeSt.reserve}`;
    }

    // Reload progress bar
    if (weaponSys.reloading && activeDef.reloadTime > 0) {
      this.el.reloadBar.classList.remove('hidden');
      const pct = Math.min(100, (1 - weaponSys.reloadTimer / activeDef.reloadTime) * 100);
      this.el.reloadFill.style.width = `${pct}%`;
    } else {
      this.el.reloadBar.classList.add('hidden');
    }

    // 5-slot active states & counts
    const slots = this.el.weaponSlots.children;
    for (let i = 0; i < slots.length; i++) {
      slots[i].classList.toggle('active', i === weaponSys.activeSlot);
      const cntEl = document.getElementById(`w-cnt-${i}`);
      if (cntEl) {
        if (WEAPON_DEFS[i].kind === 'melee') cntEl.textContent = '∞';
        else if (WEAPON_DEFS[i].kind === 'grenade') cntEl.textContent = `${weaponSys.states[i].mag}`;
        else cntEl.textContent = `${weaponSys.states[i].mag}`;
      }
    }

    // Crosshair & Hit Marker
    this.el.crosshair.classList.toggle('ads', player.ads);
    if (weaponSys.hitMarkerTimer > 0) {
      this.el.hitMarker.classList.remove('hidden');
      this.el.hitMarker.classList.toggle('crit', weaponSys.hitMarkerCrit);
    } else {
      this.el.hitMarker.classList.add('hidden');
    }

    // Interact prompt
    if (interactPrompt) {
      this.el.interactPrompt.textContent = interactPrompt;
      this.el.interactPrompt.classList.remove('hidden');
    } else {
      this.el.interactPrompt.classList.add('hidden');
    }

    // Rotating Ink-Compass Tactical Radar
    this._drawRadar(player, level, enemies);
  }

  _drawRadar(player, level, enemies) {
    const ctx = this.radarCtx;
    const w = this.el.radarCanvas.width;
    const h = this.el.radarCanvas.height;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const r = cx - 6;
    const scale = 2.6 * this.radarZoom;

    ctx.clearRect(0, 0, w, h);

    // Circular ink background
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(14, 18, 24, 0.78)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(196, 158, 92, 0.55)';
    ctx.stroke();
    ctx.clip();

    // Subtle compass rings
    ctx.strokeStyle = 'rgba(196, 158, 92, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.5, 0, Math.PI * 2);
    ctx.stroke();

    // Transform into player-facing coordinates (up = forward)
    ctx.translate(cx, cy);
    ctx.rotate(player.yaw);

    // Static buildings/walls
    ctx.fillStyle = 'rgba(120, 134, 150, 0.34)';
    for (const st of level.radarStatic) {
      const dx = (st.x - player.position.x) * scale;
      const dz = (st.z - player.position.z) * scale;
      ctx.fillRect(dx - (st.w * scale) * 0.5, dz - (st.d * scale) * 0.5, st.w * scale, st.d * scale);
    }

    // Interactables (beacons, caches, supplies)
    for (const it of level.interactables) {
      if (it.done || it.locked) continue;
      const dx = (it.pos.x - player.position.x) * scale;
      const dz = (it.pos.z - player.position.z) * scale;
      ctx.fillStyle = it.kind === 'beacon' || it.kind === 'cannon' ? '#ffb347' : it.kind === 'relic' ? '#7fd4ff' : '#7fe694';
      ctx.beginPath();
      ctx.arc(dx, dz, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const c of level.caches) {
      if (c.destroyed) continue;
      const dx = (c.pos.x - player.position.x) * scale;
      const dz = (c.pos.z - player.position.z) * scale;
      ctx.fillStyle = '#ff8040';
      ctx.fillRect(dx - 3, dz - 3, 6, 6);
    }

    // Friendly NPCs
    ctx.fillStyle = '#6ec8ff';
    for (const npc of level.npcs) {
      const dx = (npc.pos.x - player.position.x) * scale;
      const dz = (npc.pos.z - player.position.z) * scale;
      ctx.beginPath();
      ctx.arc(dx, dz, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Enemies (with edge clamping for boss/distant targets)
    for (const e of enemies) {
      if (!e.alive) continue;
      let dx = (e.position.x - player.position.x) * scale;
      let dz = (e.position.z - player.position.z) * scale;
      const dist = Math.hypot(dx, dz);
      if (dist > r - 6) {
        const k = (r - 6) / dist;
        dx *= k;
        dz *= k;
      }
      ctx.fillStyle = e.isBoss ? '#ff3838' : e.type === 'musketeer' ? '#ff9933' : '#e05548';
      ctx.beginPath();
      ctx.arc(dx, dz, e.isBoss ? 5.2 : 3.1, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // Center player chevron
    ctx.fillStyle = '#f2e4c4';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 6);
    ctx.lineTo(cx - 4.5, cy + 4);
    ctx.lineTo(cx + 4.5, cy + 4);
    ctx.closePath();
    ctx.fill();
  }
}

export { WEAPON_FINISHES };
