import * as THREE from 'three';
import { createEngine } from './core/engine.js';
import { PhysicsWorld } from './core/physics.js';
import { PlayerController } from './core/player.js';
import { ViewmodelRig } from './models/weapons.js';
import { WEAPON_FINISHES } from './models/materials.js';
import { EffectsManager } from './vfx/effects.js';
import { SoundEngine } from './audio/soundEngine.js';
import { WeaponSystem } from './combat/weaponSystem.js';
import { DIFFICULTY_PRESETS, EnemyManager } from './combat/enemyAI.js';
import { CHAPTER_SCRIPTS } from './narrative/script.js';
import { CHAPTER_CONFIGS } from './world/chapters.js';
import { LevelBuilder, buildMenuDiorama } from './world/levelBuilder.js';
import { HudManager } from './ui/hud.js';

/**
 * 《孤城残雪》 — Main Application Entry & Chapter Orchestrator
 */

const canvasHost = document.getElementById('canvas-host');
const engine = createEngine(canvasHost);
const physics = new PhysicsWorld();
const player = new PlayerController(engine.camera, engine.renderer.domElement);
const viewmodel = new ViewmodelRig(engine.vmScene);
const effects = new EffectsManager(engine.scene, physics);
const sound = new SoundEngine();
const enemyMgr = new EnemyManager(engine.scene, physics, effects, sound, engine);
const weaponSys = new WeaponSystem(player, viewmodel, physics, effects, sound, engine);
const level = new LevelBuilder(engine.scene, physics, effects, enemyMgr, sound);
const hud = new HudManager();

const finishKeys = Object.keys(WEAPON_FINISHES);
let selectedFinishIdx = 0;
let selectedChapter = 1;
let gameState = 'menu'; // 'menu' | 'playing' | 'paused' | 'relic' | 'defeat' | 'ending'
let menuDiorama = buildMenuDiorama(engine.scene);
let menuOrbitAngle = 0;
let footstepTimer = 0;
let activeInteract = null;
let ch2BossSpawned = false;
let ch3BossSpawned = false;

// Wire Weapon -> Enemy Damage
weaponSys.onDamageEnemy = (enemy, dmg, hitZone, hitPoint, weaponId) => {
  enemyMgr.damageEnemy(enemy, dmg, hitZone, hitPoint, weaponId);
};

// Wire Boss Narrative Events
enemyMgr.onBossEvent = (evt) => {
  if (evt === 'ramShieldBroken') {
    hud.pushSubtitle(CHAPTER_SCRIPTS[2].events.ramShieldBroken, 5.0);
  } else if (evt === 'zhaoPhase2') {
    hud.pushSubtitle(CHAPTER_SCRIPTS[3].events.phase2, 5.2);
    sound.playObjectiveGong();
  } else if (evt === 'bossKilled') {
    sound.playObjectiveGong();
    if (level.chapterId === 2) {
      const o = level.objectives.find((x) => x.id === 'boss1');
      if (o) o.done = true;
      hud.pushSubtitle(CHAPTER_SCRIPTS[2].events.bossDefeated, 5.5);
      setTimeout(() => {
        if (gameState === 'playing' && level.chapterId === 2) {
          startChapter(3);
        }
      }, 4800);
    } else if (level.chapterId === 3) {
      const o = level.objectives.find((x) => x.id === 'boss2');
      if (o) o.done = true;
      hud.pushSubtitle(CHAPTER_SCRIPTS[3].events.zhaoDying, 6.2);
      setTimeout(() => {
        if (gameState === 'playing' && level.chapterId === 3) {
          gameState = 'ending';
          document.exitPointerLock?.();
          hud.showEnding(true);
        }
      }, 5500);
    }
  }
};

// Player Input Callbacks
player.setCallbacks({
  onWeaponKey: (idx) => {
    if (gameState !== 'playing') return;
    weaponSys.switchWeapon(idx);
  },
  onWeaponWheel: (dir) => {
    if (gameState !== 'playing') return;
    const next = (weaponSys.activeSlot + dir + 6) % 6;
    weaponSys.switchWeapon(next);
  },
  onReload: () => {
    if (gameState === 'playing') weaponSys.startReload();
  },
  onMelee: () => {
    if (gameState === 'playing') weaponSys.quickMelee(enemyMgr.enemies, { caches: level.caches });
  },
  onQuickGrenade: () => {
    if (gameState === 'playing') weaponSys.quickGrenade(enemyMgr.enemies, { caches: level.caches });
  },
  onInspect: () => {
    if (gameState === 'playing') viewmodel.triggerInspect();
  },
  onCycleFinish: () => {
    selectedFinishIdx = (selectedFinishIdx + 1) % finishKeys.length;
    const fid = finishKeys[selectedFinishIdx];
    viewmodel.setFinish(fid);
    hud.showToast(`兵器涂装：${WEAPON_FINISHES[fid].name}`);
    syncFinishUI(fid);
  },
  onToggleMinimap: () => {
    if (gameState === 'playing') hud.toggleRadarZoom();
  },
  onInteract: () => {
    if (gameState === 'relic') {
      hud.showRelic(null);
      gameState = 'playing';
      player.requestPointerLock();
      return;
    }
    if (gameState === 'playing' && activeInteract) {
      handleInteraction(activeInteract);
    }
  },
  onPause: () => {
    if (gameState === 'relic') {
      hud.showRelic(null);
      gameState = 'playing';
      return;
    }
    if (gameState === 'playing') {
      gameState = 'paused';
      hud.showPause(true);
    } else if (gameState === 'paused') {
      gameState = 'playing';
      hud.showPause(false);
      player.requestPointerLock();
    }
  },
});

function handleInteraction(item) {
  if (item.kind === 'relic') {
    item.done = true;
    gameState = 'relic';
    document.exitPointerLock?.();
    hud.showRelic(item.relic);
    sound.playUiClick();
  } else if (item.kind === 'supply') {
    if (item.cooldown > 0) return;
    item.cooldown = 16;
    weaponSys.refillAmmo(enemyMgr.difficulty.supplyScale);
    player.heal(45);
    sound.playReloadClick();
    hud.showToast('已补充军械火药，气血恢复');
  } else if (item.kind === 'beacon') {
    if (item.done || item.locked) return;
    item.done = true;
    item.mesh.userData.setLit(true);
    sound.playObjectiveGong();
    effects.spawnSparks(item.pos.clone().add(new THREE.Vector3(0, 1.2, 0)), 18, 0xff8833, 6);

    if (level.chapterId === 1) {
      const o = level.objectives.find((x) => x.id === 'beacon');
      if (o) o.done = true;
      level.extractUnlocked = true;
      hud.pushSubtitle(CHAPTER_SCRIPTS[1].events.beaconLit, 4.5);
      hud.pushSubtitle(CHAPTER_SCRIPTS[1].events.gateOpen, 4.5);
    } else if (level.chapterId === 2) {
      const litCount = level.interactables.filter((x) => x.kind === 'beacon' && x.done).length;
      const o = level.objectives.find((x) => x.id === 'beacons');
      if (o) o.text = `登上城墙，按 [E] 点亮两座警夜烽火 (${litCount}/2)`;
      if (litCount >= 2 && !ch2BossSpawned) {
        if (o) o.done = true;
        ch2BossSpawned = true;
        hud.pushSubtitle(CHAPTER_SCRIPTS[2].events.beaconsDone, 4.5);
        enemyMgr.spawnBoss('siegeRam', 0, 0, 18);
        enemyMgr.spawnEnemy('bandit', -9, 0, 16, { alerted: true });
        enemyMgr.spawnEnemy('musketeer', 9, 0, 16, { alerted: true });
        hud.pushSubtitle(CHAPTER_SCRIPTS[2].events.bossSpawn, 5.5);
      }
    }
  } else if (item.kind === 'cannon') {
    if (item.cooldown > 0) {
      hud.showToast(`重炮装填中 (${Math.ceil(item.cooldown)}s)`);
      return;
    }
    item.cooldown = 7.5;
    sound.playCannonBlast();
    const muzzleWorld = item.mesh.userData.muzzleLocal.clone().applyMatrix4(item.mesh.matrixWorld);
    effects.spawnSmoke(muzzleWorld, 10, 3.2, 1.3, 0xd8dde5);
    effects.spawnSparks(muzzleWorld, 20, 0xffaa33, 9);
    engine.spawnFlashLight(muzzleWorld, 0xff8822, 18, 28, 0.28);

    // Aim cannonball toward active Siege Ram or courtyard center
    const targetPos =
      enemyMgr.activeBoss && enemyMgr.activeBoss.alive
        ? enemyMgr.activeBoss.position.clone().add(new THREE.Vector3(0, 1.4, 0))
        : new THREE.Vector3(0, 1.2, 12);
    const dir = targetPos.sub(muzzleWorld).normalize();
    effects.spawnProjectile({
      origin: muzzleWorld,
      velocity: dir.multiplyScalar(42),
      damage: 260,
      isEnemy: false,
      kind: 'cannonball',
      radius: 0.4,
      onHit: (hit) => {
        weaponSys.detonateAt(hit.point, 7.5, 280, enemyMgr.enemies, { caches: level.caches });
        if (hit.type === 'enemy') {
          enemyMgr.damageEnemy(hit.enemy, 240, 'shield', hit.point, 'cannon');
        }
      },
    });
    hud.pushSubtitle(CHAPTER_SCRIPTS[2].events.cannonFired, 4.0);
  }
}

function updateChapterProgression() {
  if (level.chapterId === 1) {
    const gAlive = enemyMgr.enemies.filter((e) => e.alive && e.zoneTag === 'granary').length;
    const bAlive = enemyMgr.enemies.filter((e) => e.alive && e.zoneTag === 'blacksmith').length;

    const oGran = level.objectives[0];
    if (!oGran.done) {
      oGran.text = `清剿【宁石义仓】流寇，保住余粮 (${3 - gAlive}/3)`;
      if (gAlive === 0) {
        oGran.done = true;
        sound.playObjectiveGong();
        hud.pushSubtitle(CHAPTER_SCRIPTS[1].events.granarySecured, 4.5);
      }
    }

    const oBlk = level.objectives[1];
    if (!oBlk.done) {
      oBlk.text = `驰援【周铁匠铺】，救下周阿伯与百姓 (${3 - bAlive}/3)`;
      if (bAlive === 0) {
        oBlk.done = true;
        sound.playObjectiveGong();
        hud.pushSubtitle(CHAPTER_SCRIPTS[1].events.blacksmithRescued, 5.0);
        const beaconIt = level.interactables.find((x) => x.id === 'c1_beacon');
        if (beaconIt) beaconIt.locked = false;
      }
    }

    if (level.extractUnlocked && level.extractPoint) {
      if (player.position.distanceTo(level.extractPoint) < 3.6) {
        level.objectives[3].done = true;
        sound.playObjectiveGong();
        startChapter(2);
      }
    }
  } else if (level.chapterId === 3) {
    const destroyed = level.caches.filter((c) => c.destroyed).length;
    const oCache = level.objectives[0];
    if (!oCache.done) {
      oCache.text = `摧毁校场三处敌军火药旗桩（枪击或震天雷）(${destroyed}/3)`;
      if (destroyed >= 3 && !ch3BossSpawned) {
        oCache.done = true;
        ch3BossSpawned = true;
        sound.playObjectiveGong();
        enemyMgr.spawnBoss('generalZhao', 0, 0, -14);
        hud.pushSubtitle(CHAPTER_SCRIPTS[3].events.cachesCleared, 5.2);
        hud.pushSubtitle(CHAPTER_SCRIPTS[3].events.duelReply, 5.2);
      }
    }
  }
}

function startChapter(chapterId) {
  if (menuDiorama) {
    engine.scene.remove(menuDiorama);
    menuDiorama = null;
  }

  selectedChapter = chapterId;
  ch2BossSpawned = false;
  ch3BossSpawned = false;

  const cfg = level.buildChapter(chapterId);
  engine.setChapterAtmosphere(cfg.atmosphere);
  player.reset(cfg.spawn.x, cfg.spawn.y, cfg.spawn.z, cfg.spawn.yaw);
  weaponSys.resetAmmo(enemyMgr.difficulty.supplyScale);
  viewmodel.setFinish(finishKeys[selectedFinishIdx]);

  hud.showMenu(false);
  hud.showPause(false);
  hud.showDefeat(false);
  hud.showEnding(false);
  hud.showRelic(null);

  const script = CHAPTER_SCRIPTS[chapterId];
  hud.showChapterBanner(script.code, script.title, script.subtitle);
  hud.subtitleQueue.length = 0;
  hud.subtitleTimer = 0;
  for (const line of script.introLines) {
    hud.pushSubtitle(line, 4.8);
  }

  gameState = 'playing';
  sound.ensureContext();
  sound.playObjectiveGong();
  player.requestPointerLock();
}

function returnToMenu() {
  level.clear();
  if (!menuDiorama) menuDiorama = buildMenuDiorama(engine.scene);
  engine.setChapterAtmosphere(CHAPTER_CONFIGS[1].atmosphere);
  gameState = 'menu';
  hud.showPause(false);
  hud.showDefeat(false);
  hud.showEnding(false);
  hud.showRelic(null);
  hud.showMenu(true);
  document.exitPointerLock?.();
}

// Menu & Settings DOM Bindings
function syncFinishUI(fid) {
  document.querySelectorAll('.finish-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.finish === fid);
  });
}

document.querySelectorAll('.chapter-card').forEach((card) => {
  card.addEventListener('click', () => {
    sound.ensureContext();
    sound.playUiClick();
    selectedChapter = Number(card.dataset.chapter);
    document.querySelectorAll('.chapter-card').forEach((c) => c.classList.toggle('active', c === card));
  });
});

document.querySelectorAll('.diff-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    sound.ensureContext();
    sound.playUiClick();
    const preset = DIFFICULTY_PRESETS[btn.dataset.diff];
    if (preset) {
      enemyMgr.setDifficulty(preset);
      document.querySelectorAll('.diff-btn').forEach((b) => b.classList.toggle('active', b === btn));
      document.getElementById('slider-edmg').value = preset.enemyDamage;
      document.getElementById('slider-ehp').value = preset.enemyHp;
      document.getElementById('slider-sup').value = preset.supplyScale;
    }
  });
});

document.querySelectorAll('.finish-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    sound.ensureContext();
    sound.playUiClick();
    const fid = btn.dataset.finish;
    selectedFinishIdx = Math.max(0, finishKeys.indexOf(fid));
    viewmodel.setFinish(fid);
    syncFinishUI(fid);
  });
});

document.getElementById('god-toggle').addEventListener('change', (e) => {
  player.godMode = e.target.checked;
});
document.getElementById('slider-edmg').addEventListener('input', (e) => {
  enemyMgr.setDifficulty({ enemyDamage: parseFloat(e.target.value) });
});
document.getElementById('slider-ehp').addEventListener('input', (e) => {
  enemyMgr.setDifficulty({ enemyHp: parseFloat(e.target.value) });
});
document.getElementById('slider-sup').addEventListener('input', (e) => {
  enemyMgr.setDifficulty({ supplyScale: parseFloat(e.target.value) });
});
document.getElementById('slider-sfx').addEventListener('input', (e) => {
  sound.setVolumes(parseFloat(e.target.value), sound.musicVolume, sound.muted);
});
document.getElementById('slider-music').addEventListener('input', (e) => {
  sound.setVolumes(sound.sfxVolume, parseFloat(e.target.value), sound.muted);
});

document.getElementById('btn-start').addEventListener('click', () => startChapter(selectedChapter));
document.getElementById('btn-resume').addEventListener('click', () => {
  gameState = 'playing';
  hud.showPause(false);
  player.requestPointerLock();
});
document.getElementById('btn-restart').addEventListener('click', () => startChapter(level.chapterId));
document.getElementById('btn-menu').addEventListener('click', returnToMenu);
document.getElementById('btn-retry').addEventListener('click', () => startChapter(level.chapterId));
document.getElementById('btn-defeat-menu').addEventListener('click', returnToMenu);
document.getElementById('btn-relic-close').addEventListener('click', () => {
  hud.showRelic(null);
  gameState = 'playing';
  player.requestPointerLock();
});
document.getElementById('btn-ending-menu').addEventListener('click', returnToMenu);

// Click on canvas during gameplay ensures pointer lock & audio resume
engine.renderer.domElement.addEventListener('click', () => {
  sound.ensureContext();
  if (gameState === 'playing' && !player.pointerLocked) {
    player.requestPointerLock();
  }
});

// Expose debug/automation handle & ?demo=1 Showcase Driver
let demoActive = false;
let demoElapsed = 0;
let demoStage = -1;

function startDemo() {
  demoActive = true;
  demoElapsed = 0;
  demoStage = 0;
  player.godMode = true;
  returnToMenu();
}

function updateDemoDriver(dt) {
  if (!demoActive) return;
  demoElapsed += dt;

  // Stage 0 (0..3.0s): Main Menu snowy Ming watchtower diorama
  if (demoElapsed < 3.0) return;

  // Stage 1 (3.0..15.5s): Chapter 1 snowy Ming street + 6-slot Ming arsenal showcase
  if (demoStage === 0) {
    demoStage = 1;
    startChapter(1);
    player.godMode = true;
    player.position.set(0, 0, 27);
    player.yaw = 0.06;
    player.pitch = -0.02;
  }
  if (demoElapsed >= 3.0 && demoElapsed < 15.5) {
    const t = demoElapsed - 3.0;
    // Walk slowly down snowy street & pan toward Ming houses & watchtower
    player.keys['KeyW'] = t < 5.5;
    player.yaw = Math.sin(t * 0.55) * 0.24;
    player.pitch = -0.02 + Math.sin(t * 0.4) * 0.04;

    if (t > 1.2 && demoStage === 1) {
      demoStage = 2;
      player.mouseButtons.leftClicked = true; // Fire 鲁密鸟铳
    } else if (t > 2.8 && demoStage === 2) {
      demoStage = 3;
      weaponSys.switchWeapon(1); // 三眼铳
    } else if (t > 3.6 && demoStage === 3) {
      demoStage = 4;
      player.mouseButtons.leftClicked = true;
    } else if (t > 5.0 && demoStage === 4) {
      demoStage = 5;
      weaponSys.switchWeapon(2); // 红夷抬枪
      player.ads = true;
    } else if (t > 6.2 && demoStage === 5) {
      demoStage = 6;
      player.mouseButtons.leftClicked = true;
      player.ads = false;
    } else if (t > 7.6 && demoStage === 6) {
      demoStage = 7;
      weaponSys.switchWeapon(3); // 诸葛连弩
    } else if (t > 8.4 && demoStage === 7) {
      demoStage = 8;
      player.mouseButtons.leftClicked = true;
    } else if (t > 9.4 && demoStage === 8) {
      demoStage = 9;
      weaponSys.switchWeapon(4); // 绣春雁翎刀
    } else if (t > 10.1 && demoStage === 9) {
      demoStage = 10;
      player.mouseButtons.leftClicked = true; // Saber swing
    } else if (t > 11.0 && demoStage === 10) {
      demoStage = 11;
      weaponSys.switchWeapon(5); // 震天雷
    } else if (t > 11.6 && demoStage === 11) {
      demoStage = 12;
      player.mouseButtons.leftClicked = true; // Throw grenade
    }
    return;
  }

  // Stage 2 (15.5..23.5s): Chapter 2 Ming Battlements, Heavy Cannon & Boss 1 Siege Ram
  if (demoElapsed >= 15.5 && demoElapsed < 23.5) {
    if (demoStage < 20) {
      demoStage = 20;
      player.keys['KeyW'] = false;
      startChapter(2);
      player.godMode = true;
      enemyMgr.spawnBoss('siegeRam', 0, 0, 12);
      // Place player atop east battlements overlooking courtyard & Boss 1
      player.position.set(7.5, 4.5, -14.8);
      player.yaw = Math.PI; // looking +Z toward Siege Ram in courtyard
      player.pitch = -0.2;
      weaponSys.switchWeapon(2);
    }
    const t2 = demoElapsed - 15.5;
    player.yaw = Math.PI + Math.sin(t2 * 0.7) * 0.18;
    if (t2 > 2.4 && demoStage === 20) {
      demoStage = 21;
      // Fire interactive Hongwu Heavy Cannon!
      const can = level.interactables.find((x) => x.kind === 'cannon');
      if (can) handleInteraction(can);
    }
    return;
  }

  // Stage 3 (23.5..31.5s): Chapter 3 Dawn 忠烈牌坊 & Boss 2 General Zhao
  if (demoElapsed >= 23.5) {
    if (demoStage < 30) {
      demoStage = 30;
      startChapter(3);
      player.godMode = true;
      enemyMgr.spawnBoss('generalZhao', 0, 0, -10);
      player.position.set(0, 0, 7.5);
      player.yaw = 0; // looking -Z toward 忠烈牌坊 & General Zhao
      player.pitch = 0.04;
      weaponSys.switchWeapon(4); // 绣春雁翎刀
      viewmodel.setFinish('imperial');
    }
    const t3 = demoElapsed - 23.5;
    player.yaw = Math.sin(t3 * 0.65) * 0.16;
    if (t3 > 2.2 && demoStage === 30) {
      demoStage = 31;
      player.mouseButtons.leftClicked = true;
    } else if (t3 > 4.2 && demoStage === 31) {
      demoStage = 32;
      weaponSys.switchWeapon(0);
      player.mouseButtons.leftClicked = true;
    }
  }
}

window.__GAME__ = {
  startChapter,
  returnToMenu,
  startDemo,
  getDemoTime: () => demoElapsed,
  getState: () => ({
    gameState,
    chapterId: level.chapterId,
    playerPos: player.position.toArray(),
    hp: player.hp,
    activeWeapon: weaponSys.activeSlot,
    enemiesAlive: enemyMgr.enemies.filter((e) => e.alive).length,
    boss: enemyMgr.activeBoss ? { name: enemyMgr.activeBoss.name, hp: enemyMgr.activeBoss.hp } : null,
  }),
  switchWeapon: (i) => weaponSys.switchWeapon(i),
  spawnBossPreview: (kind) => enemyMgr.spawnBoss(kind, 0, 0, 12),
};

if (new URLSearchParams(window.location.search).get('demo') === '1') {
  setTimeout(() => startDemo(), 200);
}

// Initial atmosphere for Main Menu Diorama
engine.setChapterAtmosphere(CHAPTER_CONFIGS[1].atmosphere);
engine.vmScene.visible = false;

let lastTime = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  updateDemoDriver(dt);

  if (gameState === 'menu') {
    engine.vmScene.visible = false;
    menuOrbitAngle += dt * 0.14;
    engine.camera.position.set(Math.sin(menuOrbitAngle) * 16, 5.2, Math.cos(menuOrbitAngle) * 14 + 4);
    engine.camera.lookAt(0, 3.2, -9);
    effects.update(dt, engine.camera.position, [], player);
    engine.update(dt);
    engine.render();
    return;
  }

  engine.vmScene.visible = gameState === 'playing';

  if (gameState === 'playing') {
    player.update(dt, physics);
    weaponSys.update(dt, enemyMgr.enemies, { caches: level.caches });
    enemyMgr.update(dt, player);
    effects.update(dt, player.position, enemyMgr.enemies, player, (dmg) => {
      const res = player.takeDamage(dmg);
      if (res === 'parried') {
        sound.playParrySuccess();
      } else if (res) {
        sound.playArmorClang();
      }
    });

    // Update interactive cooldowns & find nearest prompt
    activeInteract = null;
    let bestDist = 99;
    const pEye = player.getEyePosition();
    for (const it of level.interactables) {
      if (it.cooldown > 0) it.cooldown = Math.max(0, it.cooldown - dt);
      if (it.done || it.locked) continue;
      const d = it.pos.distanceTo(player.position);
      if (d <= it.radius && d < bestDist) {
        bestDist = d;
        activeInteract = it;
      }
    }

    // Sway flags in wind
    for (const b of level.banners) {
      b.rotation.y = Math.sin(now * 0.0025 + b.position.x) * 0.14;
    }

    // Footstep snow crunch
    const horiz = Math.hypot(player.velocity.x, player.velocity.z);
    if (player.onGround && horiz > 1.2) {
      footstepTimer -= dt;
      if (footstepTimer <= 0) {
        sound.playFootstep();
        footstepTimer = horiz > 6 ? 0.32 : 0.46;
      }
    }

    updateChapterProgression();

    if (!player.alive) {
      gameState = 'defeat';
      document.exitPointerLock?.();
      hud.showDefeat(true);
    }

    hud.update(dt, {
      player,
      weaponSys,
      level,
      enemies: enemyMgr.enemies,
      activeBoss: enemyMgr.activeBoss,
      interactPrompt: activeInteract ? (activeInteract.cooldown > 0 ? '装填冷却中...' : activeInteract.prompt) : null,
    });
  }

  sound.updateMusic(dt);
  engine.update(dt);
  engine.render();
}

requestAnimationFrame(loop);
