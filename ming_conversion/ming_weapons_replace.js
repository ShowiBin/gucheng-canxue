/**
 * 《孤城残雪》 High-Craft 3D Late Ming First-Person Arsenal, Equippable Long Saber & Sculpted Hands
 * Built upon upstream/ppk-3a-fps.html's AAA hard-surface & anatomical hand engine:
 *   - Vv (16-ring sculpted hands with animated flexing trigger finger)
 *   - xr / qo / Rt / Cn / Fi / Fn (beveled 2D silhouette extrusions, multi-step lathes, 3D tubes, pins)
 *   - Bf (procedural micro-grain, scuff, machined-ring, and rainwater-droplet bump shader)
 *   - Poly Haven CC0 1K PBR textures (dark_wood walnut, rusty_metal_02 forged iron, brown_leather gloves)
 *
 * 8 Weapon Slots:
 *   0: 鲁密火绳鸟铳 (Ming-Ottoman Rumi Matchlock Musket + animated serpentine & flash-pan)
 *   1: 神机三眼霰弹铳 (Triple-Barrel Hand Cannon)
 *   2: 红夷抬枪 (Heavy Rampart Wall-Gun + folding steel bipod)
 *   3: 诸葛连弩 (Ming Repeating Crossbow)
 *   4 & 5: 震天雷 / 万人敌 (Ribbed Cast-Iron & Lacquered Rope-Bound Black-Powder Bombs)
 *   6: 神机雷火铳 (Ch4 Antique Bronze Dragon Fire-Lance)
 *   7 ([Q]): 绣春长刀 · 戚家苗刀 (Equippable Curved Ming Long Saber — 3-hit Left-Click combo & Heavy Overhead Cleave Right-Click!)
 */
window.createMingLongSaberSlot = function (G, H) {
  const THREE = G.THREE;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const damp = (v, target, lambda, dt) => lerp(v, target, 1 - Math.exp(-lambda * dt));

  const root = new THREE.Group();
  root.name = "viewmodel-ming-long-saber";
  const vmLayer = (H && H.zc !== undefined) ? H.zc : 0;

  const gunGroup = new THREE.Group();
  root.add(gunGroup);

  const bladeSteel = new THREE.MeshStandardMaterial({ color: 0xc2ccd6, roughness: 0.24, metalness: 0.92, vertexColors: true });
  const bladeSpine = new THREE.MeshStandardMaterial({ color: 0x565e68, roughness: 0.42, metalness: 0.85, vertexColors: true });
  const brass = new THREE.MeshStandardMaterial({ color: 0xc89a42, roughness: 0.34, metalness: 0.86, vertexColors: true });
  const leather = new THREE.MeshStandardMaterial({ color: 0x3b281e, roughness: 0.8, metalness: 0.04, vertexColors: true });
  const crimson = new THREE.MeshStandardMaterial({ color: 0x7b1d16, roughness: 0.82, metalness: 0.05, vertexColors: true });

  if (window.MING_ASSETS) {
    const bindTex = (assets) => {
      assets.applyPBR(leather, "leather", 2, 2);
      assets.applyPBR(bladeSpine, "iron", 2, 2);
    };
    if (window.MING_ASSETS.ready) bindTex(window.MING_ASSETS);
    window.MING_ASSETS.onReady(bindTex);
  }

  const mk = (geo, mat) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = false;
    m.receiveShadow = false;
    m.frustumCulled = false;
    return m;
  };

  if (H && H.xr && H.Cn && H.Rt && H.Fn) {
    const C_W = [1, 1, 1];
    const C_HI = [1.0, 0.9, 0.65];

    // Sculpted gently-curved Ming Xiuchun / Qijia Long Saber blade along -Z (in xr frame: +X maps to -Z, +Y maps to +Y!)
    // Actually in Vv/xr: check orientation used in slot 0..3 -> xr maps [x, y] -> mesh x=thickness, y=y, z=-x! Wait: slot 0 had [-0.255..-0.145..0.44] = butt to fore-end along -Z!
    // Let's double check: in Three.js viewmodel, camera looks down -Z, barrel goes toward -Z when xr maps shape X->z? No: H.xr uses `extrude` along Z or rotates! Let's orient sword group rotation explicitly so tip always points forward (-Z) and up!
    const saberGeomGroup = new THREE.Group();
    // Curve upward slightly forward along -Z
    const bladeShape = [
      [0.02, -0.012], [0.42, -0.008], [0.76, 0.012], [0.95, 0.045],
      [0.99, 0.072], [0.90, 0.068], [0.68, 0.042], [0.35, 0.026], [0.02, 0.022]
    ];
    const razorGeo = H.xr(bladeShape, -0.0038, 0.0038, 0.0018, C_W, 0.85);
    const guardGeo = H.Cn([[0, 0], [0.042, 0], [0.045, 0.007], [0.042, 0.014], [0, 0.014]], 18, C_HI, 4, 0, 0);
    const collarGeo = H.Rt(0.014, 0.042, 0.036, 0.002, 0, 0.006, 0.032, C_HI, 6);
    // Two-handed cord-wrapped Ming long hilt extending toward player (-0.28..0)
    const hiltGeo = H.Cn([
      [0.014, -0.27], [0.0155, -0.2], [0.0165, -0.1], [0.016, 0.0]
    ], 12, C_W, 4, 0, 0);
    const pommelGeo = H.Cn([[0, -0.292], [0.022, -0.292], [0.024, -0.272], [0, -0.272]], 14, C_HI, 5, 0, 0);

    const bladeMesh = mk(razorGeo, bladeSteel);
    const collarMesh = mk(collarGeo, brass);
    const guardMesh = mk(guardGeo, brass);
    guardMesh.position.set(0, 0.006, -0.01);
    const hiltMesh = mk(hiltGeo, crimson);
    const pommelMesh = mk(pommelGeo, brass);
    saberGeomGroup.add(bladeMesh, collarMesh, guardMesh, hiltMesh, pommelMesh);

    // Cord wrap rings along hilt
    for (let i = 0; i < 8; i++) {
      const ring = mk(H.Cn([[0.017, -0.25 + i * 0.03], [0.0185, -0.244 + i * 0.03], [0.0185, -0.236 + i * 0.03], [0.017, -0.23 + i * 0.03]], 12, C_W, 2, 0, 0), leather);
      saberGeomGroup.add(ring);
    }
    //Crimson silk tassel hanging from pommel
    const tassel = mk(H.Fn([[0, 0, 0.28], [0.012, -0.04, 0.31], [0.016, -0.11, 0.34]], 0.007, 6), crimson);
    saberGeomGroup.add(tassel);

    gunGroup.add(saberGeomGroup);

    // Sculpted Ming hands gripping two-handed hilt
    if (H.Vv) {
      const eulerQ = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z));
      const localDir = (q, v, mir = false) => {
        const out = new THREE.Vector3(v[0], v[1], v[2]).normalize().applyQuaternion(q.clone().invert());
        if (mir) out.x *= -1;
        return [out.x, out.y, out.z];
      };
      const qR = eulerQ(-0.22, 0, 0).multiply(eulerQ(0, 0, -Math.PI / 2));
      const qL = eulerQ(0, 0, Math.PI / 2).multiply(eulerQ(0.06, 0, 0));
      const rH = H.Vv({
        mirror: false,
        fingers: [[1.35, 1.5, 0.8, 0], [1.35, 1.5, 0.8, 0], [1.35, 1.5, 0.8, -0.02], [1.35, 1.5, 0.8, -0.06]],
        thumb: [localDir(qR, [-0.8, 0.1, -0.5]), localDir(qR, [-0.5, 0, -0.85]), localDir(qR, [0, -0.15, -0.98])],
        forearm: localDir(qR, [0.25, -0.44, 0.86]),
        sleeve: 0.34,
      });
      const lH = H.Vv({
        mirror: true,
        fingers: [[1.3, 1.45, 0.78, 0.02], [1.32, 1.45, 0.78, 0], [1.32, 1.45, 0.78, -0.02], [1.35, 1.45, 0.78, -0.05]],
        thumb: [localDir(qL, [0, 0.25, -0.97], true), localDir(qL, [0.05, 0.1, -0.99], true), localDir(qL, [0, 0, -1], true)],
        forearm: localDir(qL, [-0.45, -0.35, 0.82], true),
        sleeve: 0.34,
      });
      const rGrp = new THREE.Group();
      rGrp.quaternion.copy(qR);
      rGrp.position.set(0, -0.015, 0.06);
      rGrp.add(mk(rH.fabric, leather));
      const lGrp = new THREE.Group();
      lGrp.quaternion.copy(qL);
      lGrp.position.set(-0.008, -0.018, 0.21);
      lGrp.add(mk(lH.fabric, leather));
      gunGroup.add(rGrp, lGrp);
    }
  }

  root.traverse((o) => o.layers.set(vmLayer));
  root.visible = false;
  if (G.camera) G.camera.add(root);

  // Web Audio crisp blade whoosh & steel flesh impact
  let audioCtx = null;
  function playSaberSound(kind) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === "suspended") audioCtx.resume();
      const now = audioCtx.currentTime;
      if (kind === "whoosh" || kind === "heavy_whoosh") {
        const dur = kind === "heavy_whoosh" ? 0.24 : 0.15;
        const buf = audioCtx.createBuffer(1, Math.floor(audioCtx.sampleRate * dur), audioCtx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.sin((i / d.length) * Math.PI);
        const src = audioCtx.createBufferSource();
        src.buffer = buf;
        const f = audioCtx.createBiquadFilter();
        f.type = "bandpass";
        f.frequency.setValueAtTime(kind === "heavy_whoosh" ? 520 : 880, now);
        f.frequency.exponentialRampToValueAtTime(kind === "heavy_whoosh" ? 190 : 320, now + dur);
        f.Q.value = 1.8;
        const g = audioCtx.createGain();
        g.gain.setValueAtTime(kind === "heavy_whoosh" ? 0.32 : 0.2, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + dur);
        src.connect(f); f.connect(g); g.connect(audioCtx.destination);
        src.start(now);
      } else if (kind === "cleave") {
        const osc = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(280, now);
        osc.frequency.exponentialRampToValueAtTime(65, now + 0.14);
        g.gain.setValueAtTime(0.32, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        osc.connect(g); g.connect(audioCtx.destination);
        osc.start(now); osc.stop(now + 0.17);
      }
    } catch {}
  }

  let slashT = -1;
  let slashDur = 0.34;
  let isHeavySlash = false;
  let didStrike = false;
  let comboIdx = 0;
  let cooldown = 0;
  let prevFire = false;
  let prevAds = false;
  let tAcc = 0;
  let sprintW = 0;
  let fireBuf = 0;

  // Poised diagonal Ming saber guard stance
  const guardPos = new THREE.Vector3(0.20, -0.19, -0.34);
  const guardRot = new THREE.Euler(0.46, 0.28, -0.10, "YXZ");

  function startSlash(heavy) {
    slashT = 0;
    isHeavySlash = !!heavy;
    slashDur = heavy ? 0.50 : 0.32;
    cooldown = heavy ? 0.60 : 0.35;
    didStrike = false;
    weap.state = "firing";
    if (!heavy) comboIdx = (comboIdx + 1) % 3;
    playSaberSound(heavy ? "heavy_whoosh" : "whoosh");
    if (G.player && G.player.addShake) G.player.addShake(heavy ? 0.22 : 0.09);
  }

  function resolveSaberCleave() {
    if (!G.player || !G.player.alive || !G.enemies || !G.enemies.list) return;
    const origin = (G.player.eye || G.camera.position).clone();
    const camDir = G.camera.getWorldDirection(new THREE.Vector3());
    const pMult = G.difficulty ? G.difficulty.playerDmgMult : 1;
    const maxRange = isHeavySlash ? 4.15 : 3.65;
    const minDot = isHeavySlash ? 0.32 : 0.28;
    const baseDmg = (isHeavySlash ? 220 : 125) * pMult;

    if (typeof window.__mingSpawnPlayerSlashArc === "function") {
      window.__mingSpawnPlayerSlashArc(origin, camDir, isHeavySlash, comboIdx);
    }

    let hitCount = 0;
    for (const e of G.enemies.list) {
      if (!e || !e.alive || !e.pos) continue;
      const sc = e.__mingScale || 1;
      const midY = e.pos.y + (e.__isCavalry ? 1.52 * sc : 1.15 * sc);
      const headY = e.pos.y + (e.__isCavalry ? 2.32 * sc : 1.66 * sc);

      const toMid = new THREE.Vector3(e.pos.x - origin.x, midY - origin.y, e.pos.z - origin.z);
      const dMid = toMid.length();
      const dHoriz = Math.hypot(e.pos.x - origin.x, e.pos.z - origin.z);
      if (dHoriz > maxRange && dMid > maxRange) continue;

      const dotMid = toMid.normalize().dot(camDir);
      if (dotMid < minDot && dHoriz > 1.35) continue;

      // Check if player aimed at head/weakpoint height -> crisp 2x headshot cleave!
      const toHead = new THREE.Vector3(e.pos.x - origin.x, headY - origin.y, e.pos.z - origin.z).normalize();
      const isCrit = isHeavySlash || toHead.dot(camDir) > 0.93;
      const dmg = Math.round(baseDmg * (isCrit ? 1.85 : 1.0));
      const hitPt = new THREE.Vector3(e.pos.x, isCrit ? headY : midY, e.pos.z);

      const killed = e.damage(dmg, hitPt, camDir, isCrit ? "weak" : "body", {
        shieldMult: isHeavySlash ? 2.2 : 1.4,
        pierce: isHeavySlash,
      }) === true;
      if (e.stun) e.stun(isHeavySlash ? 1.5 : 0.75);

      hitCount++;
      G.events.emit("impact", {
        point: hitPt,
        normal: camDir.clone().negate(),
        dist: dMid,
        surface: "enemy",
        enemy: e,
        part: isCrit ? "weak" : "body",
        dir: camDir,
        from: "player",
        killed,
      });
      G.events.emit("player:hitEnemy", {
        enemy: e,
        part: isCrit ? "weak" : "body",
        killed,
        weak: isCrit,
        damage: dmg,
        point: hitPt,
      });
    }

    if (hitCount > 0) {
      playSaberSound("cleave");
      if (G.player.addShake) G.player.addShake(isHeavySlash ? 0.35 : 0.18);
    }
  }

  const weap = {
    id: "long_saber",
    name: "绣春长刀 · 戚家苗刀",
    shortName: "绣春长刀",
    slotIndex: 7,
    isThrowable: false,
    isMelee: true,
    equipped: false,
    ammo: 1,
    magSize: 1,
    reserve: 1,
    reserveMax: 1,
    state: "idle",
    ads: 0,
    spread: 0,
    damage: 125,
    rpm: 165,
    semiAuto: false,
    moveScale: 1.14,
    adsFov: 62,
    root,
    info: { tris: 420, meshes: 8 },
    debug: {},
    setVisible(v) {
      root.visible = !!v;
      weap.equipped = !!v;
    },
    snap() {
      slashT = -1;
      weap.state = "idle";
      gunGroup.position.copy(guardPos);
      gunGroup.rotation.copy(guardRot);
    },
    muzzleWorld(out) {
      return out.set(0, 0, -0.8).applyMatrix4(gunGroup.matrixWorld);
    },
    reloadNow() { return false; },
    addAmmo() {},
    triggerMelee() {
      if (cooldown <= 0 && slashT < 0) startSlash(false);
    },
    reset() {
      slashT = -1;
      cooldown = 0;
      comboIdx = 0;
      weap.state = "idle";
      weap.snap();
    },
    update(dt) {
      const pl = G.player;
      const inp = G.input;
      if (!pl || !inp || !pl.alive) return;
      tAcc += dt;
      cooldown = Math.max(0, cooldown - dt);
      sprintW = damp(sprintW, pl.sprinting && slashT < 0 ? 1 : 0, 10, dt);

      const wantFire = !!inp.fire && root.visible;
      const wantHeavy = !!inp.ads && root.visible;
      const justFire = wantFire && !prevFire;
      const justHeavy = wantHeavy && !prevAds;
      prevFire = wantFire;
      prevAds = wantHeavy;

      if (justFire) fireBuf = 0.16;
      else fireBuf = Math.max(0, fireBuf - dt);

      if (slashT < 0 && cooldown <= 0) {
        if (justHeavy) {
          fireBuf = 0;
          startSlash(true);
        } else if (wantFire || fireBuf > 0) {
          fireBuf = 0;
          startSlash(false);
        }
      }

      if (slashT >= 0) {
        slashT += dt;
        const u = clamp(slashT / slashDur, 0, 1);
        if (!didStrike && u >= 0.34) {
          didStrike = true;
          resolveSaberCleave();
        }
        // Expressive arc swing poses across 3 combos & heavy overhead cleave
        if (isHeavySlash) {
          const swing = u < 0.28 ? -(u / 0.28) : Math.sin(((u - 0.28) / 0.72) * Math.PI);
          gunGroup.position.set(
            lerp(0.18, 0.04, Math.max(0, swing)),
            lerp(-0.19, u < 0.28 ? 0.14 : -0.34, Math.abs(swing)),
            lerp(-0.26, -0.44, Math.max(0, swing))
          );
          gunGroup.rotation.set(0.62 - swing * 1.65, 0.38 - swing * 0.25, 0.22 + swing * 0.35, "YXZ");
        } else {
          const swing = Math.sin(u * Math.PI);
          const dirSign = comboIdx === 1 ? -1 : 1;
          gunGroup.position.set(
            guardPos.x - swing * 0.34 * dirSign,
            guardPos.y - swing * 0.12 + Math.sin(u * Math.PI * 2) * 0.04,
            guardPos.z - swing * 0.20
          );
          gunGroup.rotation.set(
            guardRot.x - swing * 0.95,
            guardRot.y + swing * 1.45 * dirSign,
            guardRot.z + swing * 0.85 * dirSign,
            "YXZ"
          );
        }
        if (u >= 1) {
          slashT = -1;
          weap.state = "idle";
        }
      } else {
        const spd = pl.speed || 0;
        const swayX = Math.sin(tAcc * (spd > 1 ? 7.5 : 2.1)) * (spd > 1 ? 0.014 : 0.004);
        const swayY = Math.cos(tAcc * (spd > 1 ? 15 : 4.2)) * (spd > 1 ? 0.011 : 0.003);
        gunGroup.position.set(
          guardPos.x + swayX + sprintW * 0.05,
          guardPos.y + swayY - sprintW * 0.06,
          guardPos.z + sprintW * 0.04
        );
        gunGroup.rotation.set(
          guardRot.x - sprintW * 0.35,
          guardRot.y + sprintW * 0.45,
          guardRot.z,
          "YXZ"
        );
      }
    },
  };

  weap.snap();
  return weap;
};

window.installMingWeapons = function (G) {
  if (!G || G.__mingWeaponsInstalled) return;
  G.__mingWeaponsInstalled = true;
  const THREE = G.THREE;
  const H = window.__PPK_HELPERS;

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  let mats = null;
  function getMats() {
    if (mats) return mats;
    const gm = (name, col) => {
      try {
        if (G.mats && G.mats.get) return G.mats.get(name, { triplanar: true, vertexColors: true, scale: 4 });
      } catch {}
      return new THREE.MeshStandardMaterial({ color: col, roughness: 0.5, vertexColors: true });
    };
    const wrapBf = (m, kind) => {
      try { if (H && H.Bf) return H.Bf(m, kind); } catch {}
      return m;
    };

    const walnut = wrapBf(new THREE.MeshStandardMaterial({
      color: 0x6a432b, roughness: 0.62, metalness: 0.04, vertexColors: true
    }), 2);
    const iron = wrapBf(new THREE.MeshStandardMaterial({
      color: 0x454a52, roughness: 0.42, metalness: 0.82, vertexColors: true
    }), 1);
    const steel = wrapBf(new THREE.MeshStandardMaterial({
      color: 0x676f78, roughness: 0.34, metalness: 0.88, vertexColors: true
    }), 1);
    const brass = wrapBf(new THREE.MeshStandardMaterial({
      color: 0xb68a3e, roughness: 0.42, metalness: 0.82, vertexColors: true
    }), 0);
    const lacquer = wrapBf(new THREE.MeshStandardMaterial({
      color: 0x731d16, roughness: 0.44, metalness: 0.08, vertexColors: true
    }), 0);
    const rope = new THREE.MeshStandardMaterial({ color: 0x8a7048, roughness: 0.9, metalness: 0.02, vertexColors: true });
    const leather = wrapBf(new THREE.MeshStandardMaterial({
      color: 0x3b281e, roughness: 0.78, metalness: 0.04, vertexColors: true
    }), 2);
    const boreDark = new THREE.MeshStandardMaterial({ color: 0x050506, roughness: 0.95, metalness: 0.1, vertexColors: true });
    const ember = new THREE.MeshStandardMaterial({
      color: 0xff6e1a, emissive: 0xff4500, emissiveIntensity: 3.4, roughness: 0.35
    });

    // Apply downloaded Poly Haven 1K PBR textures when loaded
    const applyAssets = (assets) => {
      if (!assets) return;
      assets.applyPBR(walnut, "wood", 2.5, 2.5);
      assets.applyPBR(iron, "iron", 2.5, 2.5);
      assets.applyPBR(leather, "leather", 2.0, 2.0);
    };
    if (window.MING_ASSETS) {
      if (window.MING_ASSETS.ready) applyAssets(window.MING_ASSETS);
      window.MING_ASSETS.onReady(applyAssets);
    }

    mats = { walnut, iron, steel, brass, lacquer, rope, leather, boreDark, ember };
    return mats;
  }

  function mkViewMesh(geo, mat) {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = false;
    m.receiveShadow = true;
    m.frustumCulled = false;
    return m;
  }

  function ensureVC(geo, rgb = [1, 1, 1]) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) {
      const cnt = g.attributes.position.count;
      g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(cnt * 2), 2));
    }
    if (!g.attributes.color) {
      const cnt = g.attributes.position.count;
      const col = new Float32Array(cnt * 3);
      for (let i = 0; i < cnt; i++) {
        col[i * 3] = rgb[0];
        col[i * 3 + 1] = rgb[1];
        col[i * 3 + 2] = rgb[2];
      }
      g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    }
    for (const k of Object.keys(g.attributes)) {
      if (k !== "position" && k !== "normal" && k !== "uv" && k !== "color") {
        g.deleteAttribute(k);
      }
    }
    return g;
  }

  function mergePartList(arr) {
    if (!arr || !arr.length) return null;
    const prepped = arr.map((g) => ensureVC(g));
    if (H && H.Ii) return H.Ii(prepped);
    return prepped[0];
  }

  // Sculpted 16-ring anatomical hands via upstream Vv engine + Ming leather gloves & iron vambrace cuffs
  let sharedRHand = null, sharedLHand = null;
  const eulerQ = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z));
  const localDir = (q, v, mir = false) => {
    const out = new THREE.Vector3(v[0], v[1], v[2]).normalize().applyQuaternion(q.clone().invert());
    if (mir) out.x *= -1;
    return [out.x, out.y, out.z];
  };
  const qRightBase = eulerQ(-0.24, 0, 0).multiply(eulerQ(0, 0, -Math.PI / 2));
  const qLeftBase = eulerQ(0, 0, Math.PI / 2).multiply(eulerQ(0.06, 0, 0));

  function ensureHandsGeo() {
    if (sharedRHand || !H || !H.Vv) return;
    sharedRHand = H.Vv({
      mirror: false,
      fingers: [null, [0.62, 1.72, 0.8, 0], [0.68, 1.7, 0.8, -0.03], [0.74, 1.66, 0.8, -0.09]],
      indexPoses: [[0.1, 0.16, 0.1, 0.05], [0.46, 1.15, 0.5, 0]],
      thumb: [
        localDir(qRightBase, [-0.85, 0.05, -0.5]),
        localDir(qRightBase, [-0.6, -0.05, -0.8]),
        localDir(qRightBase, [-0.05, -0.2, -0.97]),
      ],
      forearm: localDir(qRightBase, [0.27, -0.44, 0.86]),
      sleeve: 0.34,
    });
    sharedLHand = H.Vv({
      mirror: true,
      fingers: [[1.27, 1.42, 0.75, 0.02], [1.3, 1.45, 0.75, 0], [1.3, 1.45, 0.75, -0.02], [1.33, 1.45, 0.75, -0.05]],
      thumb: [
        localDir(qLeftBase, [0, 0.25, -0.97], true),
        localDir(qLeftBase, [0.05, 0.1, -0.99], true),
        localDir(qLeftBase, [0, 0, -1], true),
      ],
      forearm: localDir(qLeftBase, [-0.5, -0.35, 0.79], true),
      sleeve: 0.34,
    });
  }

  function attachMingSculptedHands(parent, gripArr, foreArr, leftEuler = null) {
    ensureHandsGeo();
    const m = getMats();
    if (!sharedRHand || !sharedLHand) {
      // Lightweight fallback if helpers missing
      const g = new THREE.Group();
      const lh = mkViewMesh(new THREE.BoxGeometry(0.06, 0.045, 0.08), m.leather);
      lh.position.set(foreArr[0], foreArr[1], foreArr[2]);
      const rh = mkViewMesh(new THREE.BoxGeometry(0.06, 0.045, 0.08), m.leather);
      rh.position.set(gripArr[0], gripArr[1], gripArr[2]);
      g.add(lh, rh);
      parent.add(g);
      return { setFinger() {}, lGroup: lh, rGroup: rh };
    }

    const rGroup = new THREE.Group();
    rGroup.quaternion.copy(qRightBase);
    rGroup.position.fromArray(gripArr).sub(new THREE.Vector3(0.006, -0.031, -0.085).applyQuaternion(qRightBase));
    rGroup.add(mkViewMesh(sharedRHand.fabric, m.leather));

    const idxGeo = sharedRHand.index[0].clone();
    const idxMesh = mkViewMesh(idxGeo, m.leather);
    rGroup.add(idxMesh);

    const a0 = sharedRHand.index[0].attributes;
    const a1 = sharedRHand.index[1].attributes;
    let lastSq = -1;
    function setFinger(t) {
      t = clamp(t, 0, 1);
      if (Math.abs(t - lastSq) < 0.005) return;
      lastSq = t;
      const pos = idxGeo.attributes.position;
      const nrm = idxGeo.attributes.normal;
      for (let k = 0; k < a0.position.array.length; k++) {
        pos.array[k] = a0.position.array[k] + (a1.position.array[k] - a0.position.array[k]) * t;
        nrm.array[k] = a0.normal.array[k] + (a1.normal.array[k] - a0.normal.array[k]) * t;
      }
      pos.needsUpdate = true;
      nrm.needsUpdate = true;
    }

    const lQuat = leftEuler ? eulerQ(leftEuler[0], leftEuler[1], leftEuler[2]) : qLeftBase;
    const palmAnchor = new THREE.Vector3(0, -0.015, -0.055);
    const lGroup = new THREE.Group();
    lGroup.quaternion.copy(lQuat);
    lGroup.position.fromArray(foreArr).sub(palmAnchor.clone().applyQuaternion(lQuat));
    lGroup.add(mkViewMesh(sharedLHand.fabric, m.leather));

    // Ming iron & crimson lacquered vambrace cuffs hugging forearm wrists (H.Cn + H.Fi)
    if (H && H.Cn && H.Fi) {
      const cuffGeo = H.Cn([[0.036, -0.14], [0.041, -0.138], [0.042, -0.05], [0.037, -0.048]], 14, [0.85, 0.85, 0.9], 6);
      const bandGeo = H.Cn([[0.042, -0.12], [0.044, -0.118], [0.044, -0.106], [0.042, -0.104]], 14, [1.2, 1.0, 0.5], 4);
      for (const grp of [lGroup, rGroup]) {
        const cuff = new THREE.Group();
        cuff.rotation.set(Math.PI * 0.5, 0, 0);
        cuff.position.set(0, -0.02, 0.14);
        cuff.add(mkViewMesh(cuffGeo, m.iron), mkViewMesh(bandGeo, m.brass));
        grp.add(cuff);
      }
    }

    parent.add(rGroup, lGroup);
    return { setFinger, lGroup, rGroup };
  }

  // Fallback helper proxies when H missing (only used if offline outside full bundle)
  const C_W = [1, 1, 1];
  const C_HI = [0.95, 0.82, 0.56];
  const C_DK = [0.42, 0.4, 0.38];

  function buildSlotModel(slotIdx) {
    const m = getMats();
    const g = new THREE.Group();
    const { Rt, Cn, xr, qo, Fi, Fn } = H || {};
    const buckets = { walnut: [], iron: [], steel: [], brass: [], lacquer: [], rope: [], bore: [] };
    let serpentine = null;
    let lever = null;
    let ember = null;

    if (!H || !Rt || !Cn || !xr || !qo || !Fn || !Fi) {
      return { root: g, setFinger() {}, onFire() {}, ember: null };
    }

    const pushPts = (arr, pts, r, segs = 10, vc = C_W) => {
      arr.push(ensureVC(Fn(pts, r, segs, false, 0.45), vc));
    };

    if (slotIdx === 0) {
      // === SLOT 0: 鲁密连珠火绳铳 (Ming-Ottoman Rumi Matchlock Musket) ===
      // 1) Sculpted beveled walnut stock silhouette (`xr`) from butt (-0.25) -> grip (-0.09) -> fore-end (+0.44)
      buckets.walnut.push(xr([
        [-0.255, -0.115], [-0.145, -0.088], [-0.078, -0.056], [-0.025, -0.036],
        [0.44, -0.012], [0.452, 0.008], [0.06, 0.014], [-0.015, 0.012],
        [-0.075, -0.012], [-0.155, -0.038], [-0.255, -0.044]
      ], -0.0185, 0.0185, 0.0042, C_W, 0.65));

      // Brass buttplate & curved trigger guard loop
      buckets.brass.push(Rt(0.038, 0.075, 0.012, 0.002, 0, -0.079, -0.256, C_HI, 6));
      pushPts(buckets.brass, [
        [0, -0.052, 0.095], [0, -0.082, 0.072], [0, -0.084, 0.032], [0, -0.048, 0.018]
      ], 0.0038, 8, C_HI);
      // Curved iron trigger blade
      buckets.steel.push(Rt(0.004, 0.028, 0.009, 0.001, 0, -0.062, -0.052, C_W, 8, [0.35, 0, 0]));

      // 2) Multi-step tapered octagonal/turned barrel with flared tulip muzzle + dark bore!
      buckets.iron.push(Cn([
        [0.0175, -0.01], [0.0175, 0.08], [0.0155, 0.09], [0.0135, 0.44],
        [0.015, 0.525], [0.0195, 0.565], [0.021, 0.582], [0.0145, 0.584], [0.0085, 0.578], [0.0085, 0.54]
      ], 16, C_W, 8, 0, 0.018));
      buckets.bore.push(Cn([[0, 0.538], [0.0084, 0.538], [0.0084, 0.582], [0, 0.582]], 12, C_DK, 0, 0, 0.018));

      // 3) 4 Engraved brass barrel bands + steel retaining pins + under-barrel iron ramrod
      for (const bz of [0.11, 0.22, 0.34, 0.435]) {
        buckets.brass.push(Cn([
          [0.015, bz], [0.0195, bz + 0.003], [0.0195, bz + 0.016], [0.015, bz + 0.019]
        ], 14, C_HI, 7, 0, 0.004));
        buckets.steel.push(Fi(0.0024, 0.039, 0, -0.004, bz + 0.009, C_W, 8));
      }
      buckets.steel.push(Cn([[0, 0.08], [0.0045, 0.08], [0.0045, 0.545], [0.006, 0.55], [0, 0.55]], 10, C_W, 6, 0, -0.014));

      // 4) Brass lockplate, side rivets, priming flash-pan & iron V-notch rear + blade front sight
      buckets.brass.push(Rt(0.0055, 0.028, 0.095, 0.0014, 0.019, 0.004, 0.025, C_HI, 7));
      for (const rz of [-0.012, 0.022, 0.062]) buckets.steel.push(Fi(0.0028, 0.006, 0.021, 0.004, rz, C_HI, 8));
      buckets.brass.push(Rt(0.015, 0.009, 0.022, 0.0015, 0.023, 0.015, 0.036, C_HI, 6)); // flash pan
      // Sights aligned to y=0.042 sightline
      buckets.brass.push(qo([[-0.009, 0.03], [0.009, 0.03], [0.007, 0.044], [0.003, 0.044], [0.002, 0.037], [-0.002, 0.037], [-0.003, 0.044], [-0.007, 0.044]], -0.015, 0.004, 0.0005, C_HI, 6));
      buckets.brass.push(Rt(0.0035, 0.013, 0.016, 0.0006, 0, 0.039, 0.558, C_HI, 6));

      // 5) Animated S-curved serpentine match-holder & coiled slow-match rope
      serpentine = new THREE.Group();
      serpentine.position.set(0.025, 0.008, -0.012);
      const serpArm = ensureVC(Fn([
        [0, -0.012, 0.01], [0.004, 0.016, 0.005], [0.005, 0.038, -0.018]
      ], 0.0038, 8), C_W);
      const ropeCoil = ensureVC(Fn([
        [0.006, 0.038, -0.02], [0.016, 0.03, 0.005], [0.018, 0.006, 0.03], [0.008, -0.025, 0.06]
      ], 0.0042, 8), C_W);
      serpentine.add(mkViewMesh(serpArm, m.iron), mkViewMesh(ropeCoil, m.rope));
      ember = mkViewMesh(new THREE.SphereGeometry(0.0055, 8, 8), m.ember);
      ember.position.set(0.006, 0.041, -0.022);
      serpentine.add(ember);
      g.add(serpentine);

      const hands = attachMingSculptedHands(g, [0, -0.072, 0.095], [-0.014, -0.034, -0.26]);
      var setFingerFn = hands.setFinger;
    } else if (slotIdx === 1) {
      // === SLOT 1: 神机三眼霰弹铳 (Triple-Barrel Hand Cannon) ===
      buckets.walnut.push(Cn([
        [0.022, -0.22], [0.025, -0.14], [0.019, -0.03], [0.024, 0.09], [0, 0.09]
      ], 14, C_W, 0.5, 0, -0.012));
      buckets.brass.push(Cn([[0, -0.232], [0.024, -0.232], [0.024, -0.214], [0, -0.214]], 14, C_HI, 6, 0, -0.012));
      // Braided leather/rope haft grip
      for (let i = 0; i < 6; i++) {
        buckets.rope.push(Cn([[0.0215, -0.12 + i * 0.022], [0.0245, -0.115 + i * 0.022], [0.0245, -0.104 + i * 0.022], [0.0215, -0.10 + i * 0.022]], 12, C_W, 0.4, 0, -0.012));
      }
      // Hexagonal reinforced breech block
      buckets.brass.push(qo([
        [-0.024, -0.012], [0.024, -0.012], [0.032, 0.016], [0.018, 0.044], [-0.018, 0.044], [-0.032, 0.016]
      ], 0.085, 0.175, 0.002, C_HI, 8));

      // 3 Individual lathed barrels + recessed dark bores!
      for (const [bx, by] of [[0, 0.03], [-0.019, 0.002], [0.019, 0.002]]) {
        buckets.iron.push(Cn([
          [0.0135, 0.165], [0.0125, 0.44], [0.0165, 0.485], [0.017, 0.495], [0.011, 0.495], [0.008, 0.488], [0.008, 0.44]
        ], 14, C_W, 8, bx, by));
        buckets.bore.push(Cn([[0, 0.435], [0.0079, 0.435], [0.0079, 0.494], [0, 0.494]], 10, C_DK, 0, bx, by));
      }
      // 3 Riveted iron/brass barrel clamping hoops
      for (let hi = 0; hi < 3; hi++) {
        const hz = [0.22, 0.34, 0.455][hi];
        const target = hi === 1 ? buckets.brass : buckets.steel;
        target.push(Cn([[0.033, hz], [0.037, hz + 0.003], [0.037, hz + 0.022], [0.033, hz + 0.025]], 16, C_HI, 7, 0, 0.011));
        buckets.brass.push(Fi(0.003, 0.076, 0, 0.011, hz + 0.012, C_HI, 8));
      }
      ember = mkViewMesh(new THREE.SphereGeometry(0.006, 8, 8), m.ember);
      ember.position.set(0.024, 0.034, -0.15);
      g.add(ember);
      pushPts(buckets.rope, [[0.024, 0.033, -0.15], [0.034, 0.018, -0.12], [0.03, -0.015, -0.06]], 0.0038, 8);

      const hands = attachMingSculptedHands(g, [0, -0.06, 0.14], [-0.014, -0.032, -0.22]);
      var setFingerFn = hands.setFinger;
    } else if (slotIdx === 2) {
      // === SLOT 2: 红夷抬枪 (Heavy Ming Rampart Wall-Gun with Folding Bipod) ===
      buckets.walnut.push(xr([
        [-0.26, -0.115], [-0.14, -0.088], [-0.06, -0.05], [0.02, -0.035],
        [0.48, -0.012], [0.495, 0.01], [0.06, 0.016], [-0.06, 0.005],
        [-0.15, -0.032], [-0.26, -0.042]
      ], -0.021, 0.021, 0.0045, C_W, 0.6));
      buckets.brass.push(Rt(0.044, 0.076, 0.014, 0.002, 0, -0.078, -0.26, C_HI, 6));
      buckets.iron.push(Cn([
        [0.021, -0.01], [0.021, 0.11], [0.0175, 0.125], [0.0155, 0.56],
        [0.021, 0.60], [0.023, 0.62], [0.0155, 0.622], [0.0095, 0.614], [0.0095, 0.56]
      ], 16, C_W, 8, 0, 0.02));
      buckets.bore.push(Cn([[0, 0.558], [0.0094, 0.558], [0.0094, 0.62], [0, 0.62]], 12, C_DK, 0, 0, 0.02));
      for (const bz of [0.14, 0.28, 0.42, 0.52]) {
        buckets.brass.push(Cn([[0.018, bz], [0.023, bz + 0.003], [0.023, bz + 0.018], [0.018, bz + 0.021]], 14, C_HI, 7, 0, 0.004));
      }
      // Folding iron bipod Y-yoke & twin legs tucked slightly angled forward
      buckets.steel.push(Rt(0.036, 0.024, 0.028, 0.002, 0, -0.02, 0.45, C_W, 7));
      for (const s of [-1, 1]) {
        buckets.steel.push(Fi(0.0045, 0.014, s * 0.02, -0.024, 0.45, C_HI, 8));
        pushPts(buckets.steel, [[s * 0.02, -0.024, -0.45], [s * 0.068, -0.14, -0.53]], 0.0055, 8);
      }
      // Lockplate & rear peep / hooded front sight
      buckets.brass.push(Rt(0.006, 0.032, 0.1, 0.0015, 0.021, 0.006, 0.03, C_HI, 7));
      buckets.brass.push(qo([[-0.008, 0.035], [0.008, 0.035], [0.008, 0.052], [-0.008, 0.052]], 0.0, 0.012, 0.0008, C_HI, 6));
      buckets.brass.push(Cn([[0.012, 0.585], [0.015, 0.585], [0.015, 0.605], [0.012, 0.605]], 14, C_HI, 6, 0, 0.044));

      serpentine = new THREE.Group();
      serpentine.position.set(0.027, 0.012, -0.015);
      serpentine.add(
        mkViewMesh(ensureVC(Fn([[0, -0.012, 0.01], [0.004, 0.02, 0.004], [0.006, 0.042, -0.02]], 0.004, 8)), m.iron),
        mkViewMesh(ensureVC(Fn([[0.006, 0.042, -0.022], [0.016, 0.024, 0.012], [0.012, -0.015, 0.05]], 0.0042, 8)), m.rope)
      );
      ember = mkViewMesh(new THREE.SphereGeometry(0.006, 8, 8), m.ember);
      ember.position.set(0.006, 0.044, -0.024);
      serpentine.add(ember);
      g.add(serpentine);

      const hands = attachMingSculptedHands(g, [0, -0.072, 0.095], [-0.014, -0.038, -0.28]);
      var setFingerFn = hands.setFinger;
    } else if (slotIdx === 3) {
      // === SLOT 3: 诸葛连弩 (Ming Repeating Crossbow) ===
      buckets.walnut.push(xr([
        [-0.2, -0.075], [-0.05, -0.048], [0.36, -0.018], [0.37, 0.004], [-0.06, 0.004], [-0.2, -0.032]
      ], -0.022, 0.022, 0.0035, C_W, 0.6));
      // Lacquered top repeating bolt hopper with brass corner trims + visible stacked crossbow bolts!
      buckets.lacquer.push(Rt(0.046, 0.052, 0.25, 0.003, 0, 0.034, 0.09, C_W, 0.5));
      buckets.brass.push(Rt(0.05, 0.012, 0.024, 0.001, 0, 0.034, -0.02, C_HI, 6));
      buckets.brass.push(Rt(0.05, 0.012, 0.024, 0.001, 0, 0.034, 0.2, C_HI, 6));
      for (let bi = 0; bi < 4; bi++) {
        buckets.walnut.push(Cn([[0, 0.04], [0.0032, 0.04], [0.0032, 0.26], [0, 0.26]], 6, C_W, 0.2, (bi - 1.5) * 0.006, 0.063));
        buckets.steel.push(Cn([[0, 0.26], [0.0045, 0.26], [0, 0.295]], 4, C_HI, 4, (bi - 1.5) * 0.006, 0.063));
      }
      // Swept laminated recurve bow prod + taut bowstring
      pushPts(buckets.walnut, [
        [-0.24, -0.008, -0.21], [-0.14, 0.004, -0.305], [0, 0.006, -0.335], [0.14, 0.004, -0.305], [0.24, -0.008, -0.21]
      ], 0.011, 10);
      buckets.brass.push(Rt(0.022, 0.028, 0.036, 0.002, -0.242, -0.008, 0.21, C_HI, 6));
      buckets.brass.push(Rt(0.022, 0.028, 0.036, 0.002, 0.242, -0.008, 0.21, C_HI, 6));
      pushPts(buckets.rope, [[-0.238, -0.008, -0.205], [0, 0.008, -0.04], [0.238, -0.008, -0.205]], 0.0026, 6);

      // Articulated side cocking lever
      lever = new THREE.Group();
      lever.position.set(0.028, -0.01, -0.04);
      lever.add(
        mkViewMesh(ensureVC(xr([[-0.015, -0.015], [0.015, -0.015], [0.03, 0.08], [0.01, 0.095]], -0.005, 0.005, 0.0015, C_W, 0.5)), m.walnut),
        mkViewMesh(ensureVC(Fi(0.005, 0.014, 0, 0, 0, C_HI, 8)), m.brass)
      );
      g.add(lever);

      const hands = attachMingSculptedHands(g, [0, -0.065, 0.095], [-0.015, -0.036, -0.21]);
      var setFingerFn = hands.setFinger;
    } else if (slotIdx === 4 || slotIdx === 5) {
      // === SLOT 4 & 5: 震天雷 / 万人敌 (Lathed Ribbed Iron & Lacquered Black-Powder Bombs) ===
      const bodyBucket = slotIdx === 5 ? buckets.lacquer : buckets.iron;
      bodyBucket.push(Cn([
        [0, -0.062], [0.028, -0.058], [0.052, -0.035], [0.062, 0],
        [0.052, 0.035], [0.028, 0.058], [0.016, 0.065], [0, 0.065]
      ], 20, C_W, 7, 0, -0.03));
      // Equatorial brass seam & rope net harness
      buckets.brass.push(Cn([[0.061, -0.005], [0.065, -0.004], [0.065, 0.004], [0.061, 0.005]], 20, C_HI, 6, 0, -0.03));
      for (let ri = 0; ri < 4; ri++) {
        const ang = (ri * Math.PI) / 4;
        const pts = [];
        for (let k = 0; k <= 12; k++) {
          const th = (k / 12) * Math.PI - Math.PI * 0.5;
          pts.push([Math.cos(th) * Math.cos(ang) * 0.064, Math.sin(th) * 0.064 - 0.03, Math.cos(th) * Math.sin(ang) * 0.064]);
        }
        pushPts(buckets.rope, pts, 0.0045, 6);
      }
      // Fuse collar & sizzling coiled fuse
      buckets.brass.push(Cn([[0, 0.058], [0.014, 0.058], [0.012, 0.078], [0, 0.078]], 12, C_HI, 6, 0, -0.03));
      pushPts(buckets.rope, [[0, 0.048, -0.02], [0.018, 0.072, -0.04], [0.025, 0.095, -0.03]], 0.0042, 8);
      ember = mkViewMesh(new THREE.SphereGeometry(0.0075, 8, 8), m.ember);
      ember.position.set(0.025, 0.095, -0.03);
      g.add(ember);

      const hands = attachMingSculptedHands(g, [0, -0.075, 0.11], [-0.018, -0.045, -0.14]);
      var setFingerFn = hands.setFinger;
    } else {
      // === SLOT 6: 神机雷火铳 (Ch4 Antique Bronze Dragon Fire-Lance) ===
      buckets.walnut.push(xr([
        [-0.22, -0.095], [-0.08, -0.055], [0.42, -0.014], [0.435, 0.008], [-0.08, 0.006], [-0.22, -0.042]
      ], -0.019, 0.019, 0.004, C_W, 0.6));
      // Ornate patinated bronze dragon-head barrel with layered cooling flutes
      buckets.brass.push(Cn([
        [0.022, -0.01], [0.022, 0.14], [0.018, 0.155], [0.018, 0.50],
        [0.026, 0.53], [0.028, 0.565], [0.018, 0.568], [0.012, 0.558], [0.012, 0.50]
      ], 16, C_HI, 8, 0, 0.018));
      buckets.bore.push(Cn([[0, 0.498], [0.0118, 0.498], [0.0118, 0.565], [0, 0.565]], 12, C_DK, 0, 0, 0.018));
      for (let i = 0; i < 4; i++) {
        buckets.lacquer.push(Cn([[0.020, 0.18 + i * 0.075], [0.023, 0.184 + i * 0.075], [0.023, 0.21 + i * 0.075], [0.020, 0.214 + i * 0.075]], 14, C_W, 4, 0, 0.018));
      }
      ember = mkViewMesh(new THREE.SphereGeometry(0.01, 10, 10), m.ember);
      ember.position.set(0, 0.042, -0.53);
      g.add(ember);

      const hands = attachMingSculptedHands(g, [0, -0.072, 0.095], [-0.014, -0.036, -0.26]);
      var setFingerFn = hands.setFinger;
    }

    // Merge per material slot for single-draw-call crispness + vertex-color AO!
    const pairs = [
      [buckets.walnut, m.walnut],
      [buckets.iron, m.iron],
      [buckets.steel, m.steel],
      [buckets.brass, m.brass],
      [buckets.lacquer, m.lacquer],
      [buckets.rope, m.rope],
      [buckets.bore, m.boreDark],
    ];
    for (const [list, mat] of pairs) {
      const merged = mergePartList(list);
      if (merged) g.add(mkViewMesh(merged, mat));
    }

    let serpKick = 0;
    return {
      root: g,
      ember,
      setFinger: setFingerFn || (() => {}),
      onFire() { serpKick = 1.0; },
      update(dt, firing) {
        if (setFingerFn) setFingerFn(firing ? 1 : 0);
        serpKick = Math.max(0, serpKick - dt * 6.5);
        if (serpentine) serpentine.rotation.x = Math.sin(serpKick * Math.PI) * -0.45;
        if (lever) lever.rotation.x = Math.sin(serpKick * Math.PI) * 0.35;
      },
    };
  }

  function convertWeapons() {
    if (!G.weapon || !G.weapon.slots) return;
    G.weapon.slots.forEach((slot, idx) => {
      if (!slot || !slot.root || slot.__mingWeaponConverted || slot.isMelee || idx === 7) return;
      slot.__mingWeaponConverted = true;

      let vmLayer = (H && H.zc !== undefined) ? H.zc : 0;
      slot.root.traverse((o) => {
        if (o.isMesh && o.name !== "muzzleFlash") {
          for (let l = 0; l < 10; l++) {
            if ((o.layers.mask & (1 << l)) !== 0) vmLayer = l;
          }
          o.visible = false;
        }
      });

      const built = buildSlotModel(idx);
      built.root.traverse((o) => o.layers.set(vmLayer));
      slot.root.add(built.root);
      slot.__mingCtrl = built;
    });
  }

  G.events.on("weapon:fire", (ev) => {
    try {
      const curSlot = G.weapon && G.weapon.current;
      if (curSlot && curSlot.__mingCtrl) {
        curSlot.__mingCtrl.onFire();
      }
      if (G.fx && G.fx.smoke && ev && ev.muzzle) {
        const isBlackPowder = !curSlot || [0, 1, 2, 6].includes(curSlot.slotIndex);
        G.fx.smoke(ev.muzzle, {
          size: isBlackPowder ? 0.62 : 0.24,
          life: isBlackPowder ? 1.4 : 0.6,
          color: isBlackPowder ? 0xd2d8e0 : 0xc0c6ce,
        });
      }
    } catch {}
  });

  let lastT = performance.now();
  function tick(now) {
    requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    if (G.weapon && G.weapon.slots && G.weapon.slots[0] && !G.weapon.slots[0].__mingWeaponConverted) {
      convertWeapons();
    }

    const firing = !!(G.input && G.input.fire);
    const cur = G.weapon && G.weapon.current;
    if (cur && cur.__mingCtrl) {
      cur.__mingCtrl.update(dt, firing);
      if (cur.__mingCtrl.ember) {
        cur.__mingCtrl.ember.scale.setScalar(0.85 + Math.sin(now * 0.025) * 0.28);
      }
    }
  }
  requestAnimationFrame(tick);
};
