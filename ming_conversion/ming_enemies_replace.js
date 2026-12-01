/**
 * 《孤城残雪》 Authentic Late Ming Cavalry, Warriors, Accurate Hitboxes & Visceral Kill Effects
 * - Cavalry Warhorses (`buildMingWarhorse`):
 *     * `hound` -> 流寇弯刀轻骑 (Dark Bay Warhorse + Aggressive Melee Saber Charger)
 *     * `gull`  -> 游骑长枪突骑 (Dappled Frontier Warhorse + Fast Flanking Red-Tassel Lance Charger)
 *     * `boss`  -> 镇关重甲铁骑将 (Iron-Barded Destrier + Great Saber + 4 Back War-Pennants)
 * - Accurate Humanoid & Cavalry Raycast Hitboxes (`G.enemies.raycast` replacement):
 *     * Matches visual 1.7m infantry & 2.5m cavalry silhouettes cleanly (`"weak"` headshot crits + horse/rider body)
 *     * Fixes upstream bug where `gull` had a 0.2m ankle hitbox and `hound` had a 0.5m dog hitbox!
 * - Visceral Combat Feedback:
 *     * Crosshair hitmarker X, 3D-projected floating damage/crit popups, kill toast, Web Audio impacts,
 *       directional knockback, knocked-off helmet debris, & cavalry horse-rear + rider-spill death!
 */
window.installMingEnemies = function (G) {
  if (!G || G.__mingEnemiesInstalled) return;
  G.__mingEnemiesInstalled = true;
  const THREE = G.THREE;

  // === Performance Batching Utility: Merges static parts per material into 1 Mesh ===
  function mergeBoneParts(group) {
    if (!group) return group;
    group.updateMatrixWorld(true);
    const invG = new THREE.Matrix4().copy(group.matrixWorld).invert();
    const m4 = new THREE.Matrix4();
    const buckets = new Map();
    const toRemove = [];
    group.traverse((obj) => {
      if (!obj.isMesh || !obj.geometry || !obj.material || obj.userData.__noMerge) return;
      const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
      if (!mat) return;
      m4.multiplyMatrices(invG, obj.matrixWorld);
      const g = obj.geometry.index ? obj.geometry.toNonIndexed() : obj.geometry.clone();
      g.applyMatrix4(m4);
      if (!g.attributes.normal) g.computeVertexNormals();
      const cnt = g.attributes.position ? g.attributes.position.count : 0;
      if (!cnt) return;
      if (!g.attributes.uv) g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(cnt * 2), 2));
      let b = buckets.get(mat.uuid);
      if (!b) {
        b = { mat, geos: [], total: 0 };
        buckets.set(mat.uuid, b);
      }
      b.geos.push(g);
      b.total += cnt;
      toRemove.push(obj);
    });
    for (const obj of toRemove) {
      if (obj.parent) obj.parent.remove(obj);
    }
    for (const b of buckets.values()) {
      const pos = new Float32Array(b.total * 3);
      const nrm = new Float32Array(b.total * 3);
      const uv = new Float32Array(b.total * 2);
      let off = 0;
      for (const g of b.geos) {
        const c = g.attributes.position.count;
        pos.set(g.attributes.position.array, off * 3);
        nrm.set(g.attributes.normal.array, off * 3);
        uv.set(g.attributes.uv.array, off * 2);
        off += c;
        g.dispose();
      }
      const mg = new THREE.BufferGeometry();
      mg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      mg.setAttribute("normal", new THREE.BufferAttribute(nrm, 3));
      mg.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
      mg.computeBoundingSphere();
      const m = new THREE.Mesh(mg, b.mat);
      m.castShadow = false;
      m.receiveShadow = true;
      group.add(m);
    }
    return group;
  }

  let mats = null;
  let texApplied = false;
  function getMats() {
    if (mats) return mats;
    mats = {
      iron: new THREE.MeshStandardMaterial({ color: 0x3b414a, roughness: 0.48, metalness: 0.74 }),
      brass: new THREE.MeshStandardMaterial({ color: 0xa47c38, roughness: 0.44, metalness: 0.8 }),
      wood: new THREE.MeshStandardMaterial({ color: 0x4b2f1d, roughness: 0.78, metalness: 0.04 }),
      bamboo: new THREE.MeshStandardMaterial({ color: 0x765e3a, roughness: 0.88, metalness: 0.02, side: THREE.DoubleSide }),
      leather: new THREE.MeshStandardMaterial({ color: 0x2c1f17, roughness: 0.82, metalness: 0.04 }),
      clothRebel: new THREE.MeshStandardMaterial({ color: 0x463a30, roughness: 0.92, metalness: 0.04, side: THREE.DoubleSide }),
      clothCoat: new THREE.MeshStandardMaterial({ color: 0x352e28, roughness: 0.9, metalness: 0.04, side: THREE.DoubleSide }),
      clothCiv: new THREE.MeshStandardMaterial({ color: 0x4f473e, roughness: 0.92, metalness: 0.02, side: THREE.DoubleSide }),
      clothYouth: new THREE.MeshStandardMaterial({ color: 0x57483d, roughness: 0.9, metalness: 0.02, side: THREE.DoubleSide }),
      clothCrimson: new THREE.MeshStandardMaterial({ color: 0x5c1a14, roughness: 0.86, metalness: 0.06, side: THREE.DoubleSide }),
      clothMingArmor: new THREE.MeshStandardMaterial({ color: 0x49201c, roughness: 0.76, metalness: 0.24, side: THREE.DoubleSide }),
      bodyOfficer: new THREE.MeshStandardMaterial({ color: 0x4b1d19, roughness: 0.72, metalness: 0.25 }),
      bodyHeavy: new THREE.MeshStandardMaterial({ color: 0x3a3f48, roughness: 0.62, metalness: 0.42 }),
      bodyRebel: new THREE.MeshStandardMaterial({ color: 0x45392e, roughness: 0.9, metalness: 0.08 }),
      horseBay: new THREE.MeshStandardMaterial({ color: 0x5b3320, roughness: 0.72, metalness: 0.05 }),
      horseDapple: new THREE.MeshStandardMaterial({ color: 0x766c62, roughness: 0.76, metalness: 0.04 }),
      horseBlack: new THREE.MeshStandardMaterial({ color: 0x262120, roughness: 0.70, metalness: 0.08 }),
      maneDark: new THREE.MeshStandardMaterial({ color: 0x151210, roughness: 0.92, metalness: 0.02 }),
      skin: new THREE.MeshStandardMaterial({ color: 0xb98c6b, roughness: 0.78, metalness: 0.02 }),
      eyeDark: new THREE.MeshStandardMaterial({ color: 0x181412, roughness: 0.6 }),
      hairDark: new THREE.MeshStandardMaterial({ color: 0x1c1816, roughness: 0.85, metalness: 0.05 }),
      beardWhite: new THREE.MeshStandardMaterial({ color: 0xc8c4be, roughness: 0.88, metalness: 0.02 }),
      ember: new THREE.MeshStandardMaterial({ color: 0xff6b1a, emissive: 0xff4500, emissiveIntensity: 3.0, roughness: 0.38 }),
      kegBand: new THREE.MeshStandardMaterial({ color: 0x7c1d15, emissive: 0x3f0d06, emissiveIntensity: 0.35, roughness: 0.68 }),
    };

    const applyTex = (assets) => {
      if (!assets || texApplied) return;
      texApplied = true;
      assets.applyPBR(mats.iron, "iron", 2, 2);
      assets.applyPBR(mats.wood, "wood", 2, 2);
      assets.applyPBR(mats.leather, "leather", 2, 2);
      assets.applyPBR(mats.clothRebel, "cloth", 2, 2);
      assets.applyPBR(mats.clothCoat, "cloth", 2, 2);
      assets.applyPBR(mats.clothCiv, "cloth", 2, 2);
      assets.applyPBR(mats.clothCrimson, "cloth", 2, 2);
      assets.applyPBR(mats.bodyOfficer, "iron", 2, 2);
      assets.applyPBR(mats.bodyHeavy, "iron", 2, 2);
      assets.applyPBR(mats.bodyRebel, "cloth", 2, 2);
      // Keep warhorses with organic matte horsehair PBR rather than repeating woven/plaid cloth UVs
    };

    const makeFaceMat = (variant) => {
      const c = document.createElement("canvas");
      c.width = 256;
      c.height = 256;
      const ctx = c.getContext("2d");
      const bg = ctx.createRadialGradient(128, 124, 14, 128, 124, 120);
      bg.addColorStop(0, variant === "child" ? "#dfb293" : variant === "elder" ? "#cca080" : "#b88a68");
      bg.addColorStop(1, variant === "child" ? "#bd8e70" : "#8e6347");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 256, 256);

      const cx = 128;
      ctx.fillStyle = variant === "child" ? "rgba(195,95,82,0.22)" : "rgba(120,70,48,0.22)";
      ctx.beginPath(); ctx.ellipse(cx - 28, 142, 16, 10, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(cx + 28, 142, 16, 10, 0, 0, Math.PI * 2); ctx.fill();

      ctx.strokeStyle = variant === "elder" ? "#b6b0a6" : "#221a15";
      ctx.lineWidth = variant === "child" ? 3.5 : 5;
      ctx.lineCap = "round";
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx + s * 10, 106);
        ctx.quadraticCurveTo(cx + s * 22, 99, cx + s * 36, 108);
        ctx.stroke();
      }
      for (const s of [-1, 1]) {
        const ex = cx + s * 22, ey = 120;
        ctx.fillStyle = "rgba(75,46,32,0.28)";
        ctx.beginPath(); ctx.ellipse(ex, ey, 12, 7.5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#e8dfd5";
        ctx.beginPath(); ctx.ellipse(ex, ey, 8.5, 4.8, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#1c1512";
        ctx.beginPath(); ctx.arc(ex, ey, 4.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.arc(ex - 1.5, ey - 1.5, 1.3, 0, Math.PI * 2); ctx.fill();
      }
      ctx.strokeStyle = "rgba(85,52,36,0.45)";
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx, 114); ctx.lineTo(cx - 3, 142); ctx.lineTo(cx + 4, 144); ctx.stroke();
      ctx.strokeStyle = variant === "child" ? "#9d574c" : "#6c3f34";
      ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(cx - 12, 162); ctx.quadraticCurveTo(cx, 165, cx + 12, 162); ctx.stroke();
      if (variant === "elder") {
        ctx.strokeStyle = "rgba(90,56,38,0.4)";
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(cx - 18, 94); ctx.lineTo(cx + 18, 94); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx - 16, 145); ctx.lineTo(cx - 24, 168); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx + 16, 145); ctx.lineTo(cx + 24, 168); ctx.stroke();
      } else if (variant === "warrior") {
        ctx.fillStyle = "rgba(32,24,20,0.38)";
        ctx.beginPath(); ctx.ellipse(cx, 174, 24, 16, 0, 0, Math.PI); ctx.fill();
      }

      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.72, metalness: 0.02 });
    };
    mats.faceWarrior = makeFaceMat("warrior");
    mats.faceElder = makeFaceMat("elder");
    mats.faceChild = makeFaceMat("child");

    if (window.MING_ASSETS) {
      if (window.MING_ASSETS.ready) applyTex(window.MING_ASSETS);
      window.MING_ASSETS.onReady(applyTex);
    }
    return mats;
  }

  let armorGeos = null;
  function getArmorGeos() {
    if (armorGeos) return armorGeos;

    const helmProf = [
      [0.148, -0.02], [0.142, 0.0], [0.132, 0.032], [0.124, 0.088],
      [0.09, 0.146], [0.036, 0.186], [0.016, 0.21], [0, 0.22]
    ].map((p) => new THREE.Vector2(p[0], p[1]));
    const helmGeo = new THREE.LatheGeometry(helmProf, 18);

    const hatProf = [
      [0.25, -0.03], [0.242, 0.0], [0.17, 0.05], [0.078, 0.102], [0.016, 0.135], [0, 0.144]
    ].map((p) => new THREE.Vector2(p[0], p[1]));
    const hatGeo = new THREE.LatheGeometry(hatProf, 20);

    const cloakGeo = new THREE.CylinderGeometry(0.165, 0.30, 0.98, 18, 10, true, Math.PI * 0.7, Math.PI * 0.6);
    const pos = cloakGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const tDown = THREE.MathUtils.clamp((0.49 - y) / 0.98, 0, 1);
      const ang = Math.atan2(x, z);
      const pleat = Math.sin(ang * 16) * 0.02 * tDown;
      const drapeZ = -0.022 * tDown * tDown;
      const scaleR = 1 + pleat;
      pos.setXYZ(i, x * scaleR, y, z * scaleR + drapeZ);
    }
    cloakGeo.computeVertexNormals();

    const gownProf = [
      [0.28, 0.0], [0.26, 0.18], [0.22, 0.45], [0.185, 0.72], [0.195, 0.96],
      [0.205, 1.18], [0.18, 1.33], [0.105, 1.38], [0, 1.38]
    ].map((p) => new THREE.Vector2(p[0], p[1]));
    const gownGeo = new THREE.LatheGeometry(gownProf, 22);
    const gp = gownGeo.attributes.position;
    for (let i = 0; i < gp.count; i++) {
      const x = gp.getX(i), y = gp.getY(i), z = gp.getZ(i);
      const a = Math.atan2(x, z);
      const fold = 1 + Math.sin(a * 14) * 0.035 * Math.max(0, 1 - y / 1.2);
      gp.setXYZ(i, x * fold, y, z * fold);
    }
    gownGeo.computeVertexNormals();

    const slashGeo = new THREE.RingGeometry(0.62, 0.80, 20, 1, -0.5, Math.PI * 0.82);
    const saberSlashGeo = new THREE.RingGeometry(0.96, 1.09, 30, 1, -0.5, Math.PI * 0.88);
    armorGeos = { helmGeo, hatGeo, cloakGeo, gownGeo, slashGeo, saberSlashGeo };
    return armorGeos;
  }

  // === Articulated Late Ming Warhorse Builder (merged per body/neck/legs into ~7 draw calls) ===
  function buildMingWarhorse(variant = "bay") {
    const m = getMats();
    const coatMat = variant === "armored" ? m.horseBlack : variant === "dapple" ? m.horseDapple : m.horseBay;
    const isArmored = variant === "armored";

    const horseRoot = new THREE.Group();
    const bodyGrp = new THREE.Group();
    horseRoot.add(bodyGrp);

    // Sculpted barrel torso + chest + hindquarter
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 1.32, 14), coatMat);
    torso.rotation.x = Math.PI * 0.5;
    torso.position.set(0, 1.05, 0.0);
    const chest = new THREE.Mesh(new THREE.SphereGeometry(0.35, 14, 12), coatMat);
    chest.scale.set(0.92, 1.04, 1.1);
    chest.position.set(0, 1.08, 0.54);
    const croup = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 12), coatMat);
    croup.scale.set(0.95, 1.02, 1.15);
    croup.position.set(0, 1.07, -0.56);
    bodyGrp.add(torso, chest, croup);

    // Ming Saddle Blanket (鞍鞯) + High-Cantle Wooden Saddle (高桥马鞍) + Stirrups
    const blanket = new THREE.Mesh(new THREE.CylinderGeometry(0.355, 0.365, 0.68, 14, 1, true, Math.PI * 0.65, Math.PI * 0.7), isArmored ? m.clothCrimson : m.clothCoat);
    blanket.rotation.z = Math.PI * 0.5;
    blanket.rotation.y = Math.PI * 0.5;
    blanket.position.set(0, 1.08, 0.02);
    const saddleSeat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.52), m.leather);
    saddleSeat.position.set(0, 1.35, -0.02);
    const pommelFront = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.18, 0.07), m.wood);
    pommelFront.position.set(0, 1.43, 0.22);
    const cantleBack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.21, 0.07), m.wood);
    cantleBack.position.set(0, 1.44, -0.26);
    bodyGrp.add(blanket, saddleSeat, pommelFront, cantleBack);

    if (isArmored) {
      // Ming Iron Horse Barding (马身铠 & 胸甲 & 铜饰钉)
      const chestBarding = new THREE.Mesh(new THREE.SphereGeometry(0.375, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), m.iron);
      chestBarding.rotation.x = Math.PI * 0.5;
      chestBarding.position.set(0, 1.07, 0.58);
      const flankSkirtL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.42, 1.15), m.iron);
      flankSkirtL.position.set(0.35, 0.92, 0);
      const flankSkirtR = flankSkirtL.clone();
      flankSkirtR.position.x = -0.35;
      const chestBoss = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 12), m.brass);
      chestBoss.rotation.x = Math.PI * 0.5;
      chestBoss.position.set(0, 1.06, 0.94);
      bodyGrp.add(chestBarding, flankSkirtL, flankSkirtR, chestBoss);
    }
    mergeBoneParts(bodyGrp);

    // Saddle mount for rider (positioned dynamically atop moving bodyGrp!)
    const riderMount = new THREE.Group();
    riderMount.userData.__noMerge = true;
    riderMount.position.set(0, 0.92, -0.04);
    riderMount.rotation.x = 0.06;
    bodyGrp.add(riderMount);

    // Articulated Neck & Horse Head + Bridle + Mane
    const neckPivot = new THREE.Group();
    neckPivot.position.set(0, 1.24, 0.66);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.23, 0.68, 12), coatMat);
    neck.rotation.x = 0.48;
    neck.position.set(0, 0.26, 0.14);
    const mane = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.62, 0.14), m.maneDark);
    mane.rotation.x = 0.48;
    mane.position.set(0, 0.31, 0.04);
    const skull = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 0.48, 12), coatMat);
    skull.rotation.x = 1.98;
    skull.position.set(0, 0.48, 0.44);
    const snout = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), coatMat);
    snout.position.set(0, 0.39, 0.66);
    const bridle = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.015, 6, 14), m.leather);
    bridle.position.set(0, 0.43, 0.58);
    neckPivot.add(neck, mane, skull, snout, bridle);
    for (const sx of [-0.075, 0.075]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.12, 6), coatMat);
      ear.position.set(sx, 0.62, 0.26);
      ear.rotation.x = 0.25;
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), m.eyeDark);
      eye.position.set(sx * 1.45, 0.52, 0.44);
      neckPivot.add(ear, eye);
    }
    if (isArmored) {
      const chamfron = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.42), m.iron);
      chamfron.rotation.x = 0.42;
      chamfron.position.set(0, 0.54, 0.48);
      neckPivot.add(chamfron);
    }
    mergeBoneParts(neckPivot);
    bodyGrp.add(neckPivot);

    // Swishing Tail
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 1.18, -0.92);
    const tailMesh = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.78, 8), m.maneDark);
    tailMesh.rotation.x = Math.PI + 0.25;
    tailMesh.position.set(0, -0.34, -0.09);
    tailPivot.add(tailMesh);
    mergeBoneParts(tailPivot);
    bodyGrp.add(tailPivot);

    // 4 Articulated Legs reaching ground y = 0 cleanly
    const makeHorseLeg = (lx, lz) => {
      const lg = new THREE.Group();
      lg.position.set(lx, 0.88, lz);
      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.068, 0.46, 10), coatMat);
      upper.position.set(0, -0.22, 0);
      const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.048, 0.42, 8), coatMat);
      lower.position.set(0, -0.62, 0);
      const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.068, 0.09, 8), m.maneDark);
      hoof.position.set(0, -0.84, 0.01);
      lg.add(upper, lower, hoof);
      mergeBoneParts(lg);
      bodyGrp.add(lg);
      return lg;
    };
    const flLeg = makeHorseLeg(-0.22, 0.62);
    const frLeg = makeHorseLeg(0.22, 0.62);
    const blLeg = makeHorseLeg(-0.22, -0.64);
    const brLeg = makeHorseLeg(0.22, -0.64);

    return { horseRoot, bodyGrp, riderMount, neckPivot, tailPivot, flLeg, frLeg, blLeg, brLeg };
  }

  function buildSculptedMingHead(role) {
    const m = getMats();
    const ag = getArmorGeos();
    const g = new THREE.Group();

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.105, 0.16, 12), m.clothCoat);
    neck.position.set(0, -0.02, 0);
    const coif = new THREE.Mesh(
      new THREE.SphereGeometry(0.145, 14, 12),
      (role === "hound" || role === "spider" || role === "gull") ? m.clothCoat : m.clothCrimson
    );
    coif.scale.set(0.96, 1.06, 0.96);
    coif.position.set(0, 0.075, -0.012);

    const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.122, 16, 14), m.faceWarrior);
    cranium.rotation.y = -Math.PI * 0.5;
    cranium.scale.set(0.92, 1.04, 0.92);
    cranium.position.set(0, 0.072, 0.044);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.017, 0.044, 6), m.skin);
    nose.rotation.x = Math.PI * 0.42;
    nose.position.set(0, 0.064, 0.155);
    g.add(neck, coif, cranium, nose);

    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.026, 8, 16), m.clothCoat);
    scarf.rotation.x = Math.PI * 0.5;
    scarf.position.set(0, -0.012, 0.02);
    g.add(scarf);

    if (role === "gull") {
      const hat = new THREE.Mesh(ag.hatGeo, m.bamboo);
      hat.position.set(0, 0.155, 0.014);
      hat.rotation.x = 0.06;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.01, 6, 20), m.wood);
      rim.rotation.x = Math.PI * 0.5 + 0.06;
      rim.position.set(0, 0.13, 0.015);
      g.add(hat, rim);
    } else if (role === "sniper" || role === "shield" || role === "boss" || role === "lu") {
      const bowl = new THREE.Mesh(ag.helmGeo, m.iron);
      bowl.scale.setScalar(1.06);
      bowl.position.set(0, 0.115, 0.005);
      const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.024, 0.075, 10), m.brass);
      finial.position.set(0, 0.345, 0.005);
      const plume = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.14, 10), m.clothCrimson);
      plume.position.set(0, 0.415, -0.018);
      plume.rotation.x = -0.35;
      const peak = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.025, 0.08), m.brass);
      peak.position.set(0, 0.135, 0.135);
      peak.rotation.x = 0.28;
      const neckGuard = new THREE.Mesh(
        new THREE.CylinderGeometry(0.155, 0.185, 0.19, 14, 1, true, Math.PI * 0.22, Math.PI * 1.56),
        role === "shield" ? m.iron : m.clothCrimson
      );
      neckGuard.position.set(0, 0.03, -0.004);
      g.add(bowl, finial, plume, peak, neckGuard);

      if (role === "boss") {
        for (const sx of [-1, 1]) {
          const wing = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.11, 0.08), m.brass);
          wing.position.set(sx * 0.155, 0.13, 0.02);
          const feather = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.56, 6), m.brass);
          feather.position.set(sx * 0.18, 0.46, -0.14);
          feather.rotation.z = -sx * 0.48;
          feather.rotation.x = -0.45;
          g.add(wing, feather);
        }
      }
    } else {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.148, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), m.clothCoat);
      cap.position.set(0, 0.1, -0.002);
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.142, 0.026, 8, 18), role === "spider" ? m.brass : m.clothCrimson);
      band.rotation.x = Math.PI * 0.5 + 0.08;
      band.position.set(0, 0.142, 0.004);
      const knot = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 8), m.clothCrimson);
      knot.position.set(0, 0.132, -0.134);
      const beard = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.08, 6), m.hairDark);
      beard.rotation.x = Math.PI;
      beard.position.set(0, -0.02, 0.125);
      g.add(cap, band, knot, beard);
    }
    return mergeBoneParts(g);
  }

  function buildMatchlockProp() {
    const m = getMats();
    const g = new THREE.Group();
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.06, 0.72), m.wood);
    stock.position.set(0, 0, 0.25);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.022, 0.92, 10), m.iron);
    barrel.rotation.x = Math.PI * 0.5;
    barrel.position.set(0, 0.035, 0.44);
    for (const bz of [0.22, 0.42, 0.62]) {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.024, 10), m.brass);
      band.rotation.x = Math.PI * 0.5;
      band.position.set(0, 0.02, bz);
      g.add(band);
    }
    const ember = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), m.ember);
    ember.userData.__noMerge = true;
    ember.position.set(0.025, 0.05, 0.18);
    g.add(stock, barrel, ember);
    return { mesh: mergeBoneParts(g), ember };
  }

  function buildMingCrossbowProp() {
    const m = getMats();
    const g = new THREE.Group();
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.055, 0.42), m.wood);
    stock.position.set(0, 0, 0.12);
    const prod = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.014, 8, 16, Math.PI * 0.9), m.wood);
    prod.rotation.x = Math.PI * 0.5;
    prod.rotation.z = -Math.PI * 0.45;
    prod.position.set(0, 0.015, 0.24);
    const hopper = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.05, 0.22), m.clothCrimson);
    hopper.position.set(0, 0.05, 0.08);
    g.add(stock, prod, hopper);
    return mergeBoneParts(g);
  }

  function buildMingCavalryLanceProp() {
    const m = getMats();
    const g = new THREE.Group();
    // 2.65m tapered dark walnut lance shaft + forged iron leaf spearhead + crimson tassel
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.024, 2.32, 8), m.wood);
    shaft.rotation.x = Math.PI * 0.5;
    shaft.position.set(0, 0, 0.65);
    const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.09, 8), m.brass);
    ferrule.rotation.x = Math.PI * 0.5;
    ferrule.position.set(0, 0, 1.79);
    const spearhead = new THREE.Mesh(new THREE.ConeGeometry(0.046, 0.34, 6), m.iron);
    spearhead.rotation.x = Math.PI * 0.5;
    spearhead.scale.set(0.45, 1.0, 1.0);
    spearhead.position.set(0, 0, 1.98);
    const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.068, 0.17, 10), m.clothCrimson);
    tassel.rotation.x = Math.PI * 0.5;
    tassel.position.set(0, -0.01, 1.70);
    const buttCap = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.1, 6), m.iron);
    buttCap.rotation.x = -Math.PI * 0.5;
    buttCap.position.set(0, 0, -0.53);
    g.add(shaft, ferrule, spearhead, tassel, buttCap);
    return mergeBoneParts(g);
  }

  function buildRattanBucklerProp() {
    const m = getMats();
    const g = new THREE.Group();
    const prof = [[0, 0.09], [0.1, 0.082], [0.24, 0.05], [0.36, 0.01], [0.37, 0.0], [0.35, -0.02], [0, 0.05]];
    const disc = new THREE.Mesh(new THREE.LatheGeometry(prof.map((p) => new THREE.Vector2(p[0], p[1])), 18), m.bamboo);
    disc.rotation.x = Math.PI * 0.5;
    const boss = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), m.iron);
    boss.rotation.x = Math.PI * 0.5;
    boss.position.z = 0.075;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.018, 8, 20), m.clothCrimson);
    g.add(disc, boss, rim);
    return mergeBoneParts(g);
  }

  function buildMingCivilian(role) {
    const m = getMats();
    const ag = getArmorGeos();
    const isChild = role === "civ";
    const root = new THREE.Group();
    if (isChild) root.scale.setScalar(0.75);

    const robeMat = isChild ? m.clothYouth : m.clothCiv;

    for (const sx of [-0.085, 0.085]) {
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.065, 0.19), m.clothCoat);
      shoe.position.set(sx, 0.032, 0.03);
      root.add(shoe);
    }

    const gown = new THREE.Mesh(ag.gownGeo, robeMat);
    gown.receiveShadow = true;
    root.add(gown);

    const torso = new THREE.Group();
    torso.position.y = 0.86;
    root.add(torso);

    const vest = new THREE.Mesh(new THREE.CylinderGeometry(0.198, 0.218, 0.48, 16), m.clothCoat);
    vest.position.y = 0.24;
    const sash = new THREE.Mesh(new THREE.CylinderGeometry(0.208, 0.208, 0.085, 16), m.leather);
    sash.position.y = 0.02;
    const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.11, 0.05), m.leather);
    pouch.position.set(0.14, -0.05, 0.15);
    const collarL = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.26, 0.036), m.clothCrimson);
    collarL.position.set(-0.045, 0.39, 0.178);
    collarL.rotation.z = -0.35;
    const collarR = collarL.clone();
    collarR.position.x = 0.045;
    collarR.rotation.z = 0.35;
    torso.add(vest, sash, pouch, collarL, collarR);

    const makeArticulatedArm = (sx) => {
      const arm = new THREE.Group();
      arm.position.set(sx * 0.225, 0.44, 0);
      const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), robeMat);
      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.078, 0.25, 12), robeMat);
      upper.position.y = -0.125;
      const foreGrp = new THREE.Group();
      foreGrp.position.set(0, -0.25, 0);
      foreGrp.rotation.x = -0.55;
      foreGrp.rotation.z = -sx * 0.14;
      const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.09, 0.23, 12), robeMat);
      fore.position.y = -0.11;
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.094, 0.094, 0.05, 12), m.clothCoat);
      cuff.position.y = -0.21;
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 8), m.skin);
      hand.position.y = -0.25;
      foreGrp.add(fore, cuff, hand);
      arm.add(shoulder, upper, foreGrp);
      return mergeBoneParts(arm);
    };
    const lArm = makeArticulatedArm(1);
    const rArm = makeArticulatedArm(-1);
    lArm.rotation.z = 0.08;
    rArm.rotation.z = -0.08;

    if (isChild) {
      const bundle = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 8), m.bamboo);
      bundle.scale.set(1.15, 0.78, 0.9);
      bundle.position.set(0, 0.16, 0.22);
      torso.add(bundle);
      lArm.rotation.x = -0.28;
      rArm.rotation.x = -0.28;
    } else {
      const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.018, 1.32, 8), m.wood);
      staff.position.set(-0.27, -0.21, 0.18);
      torso.add(staff);
    }
    torso.add(lArm, rArm);

    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.53, 0);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.068, 0.11, 10), m.skin);
    neck.position.y = 0.04;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.118, 16, 12), isChild ? m.faceChild : m.faceElder);
    head.rotation.y = -Math.PI * 0.5;
    head.scale.set(0.94, 1.06, 0.94);
    head.position.y = 0.155;
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.04, 6), m.skin);
    nose.rotation.x = Math.PI * 0.42;
    nose.position.set(0, 0.148, 0.114);
    headPivot.add(neck, head, nose);
    for (const sx of [-0.095, 0.095]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), m.skin);
      ear.position.set(sx, 0.155, 0);
      headPivot.add(ear);
    }

    if (isChild) {
      const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.122, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.54), m.hairDark);
      hairCap.position.set(0, 0.165, -0.006);
      headPivot.add(hairCap);
      for (const sx of [-0.088, 0.088]) {
        const bun = new THREE.Mesh(new THREE.SphereGeometry(0.046, 8, 8), m.hairDark);
        bun.position.set(sx, 0.245, -0.01);
        const rib = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.01, 6, 10), m.clothCrimson);
        rib.rotation.x = Math.PI * 0.5;
        rib.position.set(sx, 0.222, -0.01);
        headPivot.add(bun, rib);
      }
    } else {
      const mustache = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.022, 0.032), m.beardWhite);
      mustache.position.set(0, 0.112, 0.105);
      const beard = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.15, 8), m.beardWhite);
      beard.rotation.x = Math.PI;
      beard.position.set(0, 0.032, 0.094);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.124, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.54), m.clothCiv);
      cap.position.set(0, 0.175, 0);
      const trim = new THREE.Mesh(new THREE.TorusGeometry(0.122, 0.024, 8, 16), m.leather);
      trim.rotation.x = Math.PI * 0.5;
      trim.position.set(0, 0.178, 0);
      headPivot.add(mustache, beard, cap, trim);
    }
    torso.add(headPivot);

    root.userData.mingRig = {
      isRigged: false,
      isCivilian: true,
      torso,
      headBone: headPivot,
      lArm,
      rArm,
      phase: Math.random() * 6.28,
    };
    return root;
  }

  function buildMingCharacter(role, scale = 1.0, isCavalry = false) {
    if (role === "zhou" || role === "civ") {
      return buildMingCivilian(role);
    }

    const m = getMats();
    const ag = getArmorGeos();
    const assets = window.MING_ASSETS;
    const skClone = assets && assets.ready ? assets.getSkinnedClone("soldier") : null;

    if (!skClone) {
      return buildFallbackWarrior(role, scale);
    }

    const root = new THREE.Group();
    root.scale.setScalar(scale);

    const model = skClone.scene;
    model.rotation.y = Math.PI;

    const isOfficer = role === "lu" || role === "boss";
    const isHeavy = role === "shield" || role === "sniper" || isOfficer;

    model.traverse((obj) => {
      if (!obj.isMesh) return;
      if (obj.name.toLowerCase().includes("visor")) {
        obj.visible = false;
        return;
      }
      obj.castShadow = false;
      obj.receiveShadow = true;
      if (obj.isSkinnedMesh) obj.frustumCulled = false;
      obj.material = isOfficer ? m.bodyOfficer : isHeavy ? m.bodyHeavy : m.bodyRebel;
    });

    let horseObj = null;
    if (isCavalry) {
      const hVar = role === "boss" ? "armored" : role === "gull" ? "dapple" : "bay";
      horseObj = buildMingWarhorse(hVar);
      horseObj.riderMount.add(model);
      root.add(horseObj.horseRoot);
    } else {
      root.add(model);
    }

    const boneScale = 100;
    const findBone = (name) => {
      const clean = name.replace(/:/g, "");
      const bare = clean.replace(/^mixamorig/, "");
      for (const c of [clean, name, "mixamorig" + bare, bare]) {
        const direct = model.getObjectByName(c);
        if (direct) return direct;
      }
      let found = null;
      model.traverse((o) => {
        if (!found && o.isBone && (o.name === clean || o.name === bare || o.name.endsWith(bare))) {
          found = o;
        }
      });
      return found;
    };

    const attachToBone = (boneName, child, posM = [0, 0, 0], rotM = [0, 0, 0]) => {
      const bone = findBone(boneName);
      if (!bone) return null;
      const holder = new THREE.Group();
      holder.scale.setScalar(boneScale);
      holder.position.set(posM[0] * boneScale, posM[1] * boneScale, posM[2] * boneScale);
      holder.rotation.set(rotM[0], rotM[1], rotM[2]);
      holder.add(child);
      bone.add(holder);
      return holder;
    };

    const headMeshGroup = buildSculptedMingHead(role);
    attachToBone("Head", headMeshGroup);

    const chestGroup = new THREE.Group();
    if (isHeavy) {
      const cuirass = new THREE.Mesh(
        new THREE.CylinderGeometry(0.215, 0.195, 0.39, 14),
        isOfficer ? m.clothMingArmor : m.iron
      );
      cuirass.scale.set(1.06, 1.0, 0.86);
      cuirass.position.set(0, -0.03, 0.0);
      chestGroup.add(cuirass);

      for (let ry = -0.13; ry <= 0.09; ry += 0.075) {
        for (let rx = -0.12; rx <= 0.12; rx += 0.06) {
          if (Math.abs(rx) < 0.045 && Math.abs(ry) < 0.045) continue;
          const stud = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 6), m.brass);
          stud.position.set(rx, ry, 0.172);
          chestGroup.add(stud);
        }
      }
      const mirror = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.022, 14), m.brass);
      mirror.rotation.x = Math.PI * 0.5;
      mirror.position.set(0, 0.02, 0.18);
      chestGroup.add(mirror);

      for (const sx of [-1, 1]) {
        const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.118, 10, 8, 0, Math.PI, 0, Math.PI * 0.65), m.iron);
        pauldron.rotation.set(0, sx > 0 ? Math.PI * 0.5 : -Math.PI * 0.5, -sx * 0.35);
        pauldron.position.set(sx * 0.2, 0.1, 0);
        chestGroup.add(pauldron);
      }
    } else {
      const coat = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.195, 0.4, 14), m.clothCoat);
      coat.scale.set(1.06, 1.0, 0.84);
      coat.position.set(0, -0.03, 0);
      const collarMantle = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.045, 8, 14), m.clothRebel);
      collarMantle.rotation.x = Math.PI * 0.5;
      collarMantle.position.set(0, 0.16, 0);
      const sash = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.42, 0.34), m.clothCrimson);
      sash.rotation.z = 0.46;
      sash.position.set(0, -0.02, 0.01);
      chestGroup.add(coat, collarMantle, sash);
    }

    const sleeveMat = isOfficer ? m.clothMingArmor : isHeavy ? m.clothCoat : m.clothRebel;
    const attachSleeve = (boneName, rTop, rBot, len, yOff, cuffMat = null) => {
      const sg = new THREE.Group();
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, len, 10), sleeveMat);
      seg.position.y = yOff;
      sg.add(seg);
      if (cuffMat) {
        const cuff = new THREE.Mesh(new THREE.CylinderGeometry(rBot * 1.08, rBot * 1.08, 0.07, 10), cuffMat);
        cuff.position.y = yOff + len * 0.32;
        sg.add(cuff);
      }
      attachToBone(boneName, mergeBoneParts(sg));
    };
    attachSleeve("LeftArm", 0.088, 0.078, 0.26, 0.13);
    attachSleeve("RightArm", 0.088, 0.078, 0.26, 0.13);
    attachSleeve("LeftForeArm", 0.074, 0.062, 0.24, 0.12, isHeavy ? m.iron : m.leather);
    attachSleeve("RightForeArm", 0.074, 0.062, 0.24, 0.12, isHeavy ? m.iron : m.leather);
    attachSleeve("LeftUpLeg", 0.11, 0.092, 0.38, 0.19);
    attachSleeve("RightUpLeg", 0.11, 0.092, 0.38, 0.19);
    attachSleeve("LeftLeg", 0.084, 0.066, 0.38, 0.19, m.clothCoat);
    attachSleeve("RightLeg", 0.084, 0.066, 0.38, 0.19, m.clothCoat);

    if (role === "gull") {
      const quiver = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.034, 0.42, 10), m.wood);
      quiver.position.set(-0.12, 0.04, -0.17);
      quiver.rotation.z = -0.32;
      chestGroup.add(quiver);
    }

    let cloakMesh = null;
    if (isOfficer) {
      cloakMesh = new THREE.Mesh(ag.cloakGeo, m.clothCrimson);
      cloakMesh.userData.__noMerge = true;
      cloakMesh.position.set(0, -0.34, -0.08);
      cloakMesh.rotation.x = 0.04;
      chestGroup.add(cloakMesh);
    }

    if (role === "boss") {
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 10), m.ember);
      core.position.set(0, 0.02, 0.162);
      chestGroup.add(core);
      for (const [fx, fa] of [[-0.14, 0.42], [-0.055, 0.18], [0.055, -0.18], [0.14, -0.42]]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.012, 0.72, 6), m.wood);
        pole.position.set(fx, 0.22, -0.16);
        pole.rotation.set(-0.22, 0, fa);
        const pennant = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.28, 0.012), m.clothCrimson);
        pennant.position.set(0, 0.22, -0.04);
        pole.add(pennant);
        chestGroup.add(pole);
      }
    }
    attachToBone("Spine2", mergeBoneParts(chestGroup));

    const hipGroup = new THREE.Group();
    const beltWrap = new THREE.Mesh(new THREE.CylinderGeometry(0.212, 0.215, 0.13, 14), m.leather);
    beltWrap.position.y = 0.015;
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.075, 0.05), m.brass);
    buckle.position.set(0, 0.02, 0.21);
    hipGroup.add(beltWrap, buckle);

    const tassetMat = isHeavy ? (isOfficer ? m.clothMingArmor : m.iron) : m.clothCoat;
    for (const [tx, tz, ry, angX] of [
      [0, 0.185, 0, -0.1],
      [0, -0.185, Math.PI, -0.1],
      [0.2, 0, Math.PI * 0.5, -0.12],
      [-0.2, 0, -Math.PI * 0.5, -0.12],
    ]) {
      const flap = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.39, 0.032), tassetMat);
      flap.position.set(tx, -0.2, tz);
      flap.rotation.y = ry;
      flap.rotation.x = angX;
      hipGroup.add(flap);
    }
    attachToBone("Hips", mergeBoneParts(hipGroup));

    let emberTip = null;
    let cartWheel = null;
    if (role === "hound" || role === "shield" || role === "boss" || role === "lu") {
      const saber = assets.getModelClone("saber");
      if (saber) {
        if (role === "boss") saber.scale.setScalar(1.38);
        attachToBone("RightHand", saber, [-0.04, 0, 0.02], [Math.PI * 0.48, 0.1, -Math.PI * 0.45]);
      }
    }
    if (role === "shield" || role === "boss") {
      const shield = buildRattanBucklerProp();
      shield.scale.setScalar(role === "boss" ? 1.25 : 1.18);
      attachToBone("LeftForeArm", shield, [0.15, 0.12, 0.1], [0, Math.PI * 0.5, 0]);
    } else if (role === "gull") {
      const lance = buildMingCavalryLanceProp();
      attachToBone("RightHand", lance, [-0.03, 0.02, 0.02], [Math.PI * 0.48, 0.06, -Math.PI * 0.45]);
    } else if (role === "sniper") {
      const mp = buildMatchlockProp();
      emberTip = mp.ember;
      attachToBone("RightHand", mp.mesh, [-0.04, -0.02, 0.04], [Math.PI * 0.45, 0.25, -Math.PI * 0.4]);
    } else if (role === "spider") {
      const cart = new THREE.Group();
      cart.position.set(0, 0, 0.92);

      cartWheel = new THREE.Group();
      cartWheel.position.set(0, 0.32, 0.34);
      const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.032, 8, 18), m.iron);
      wheelRim.rotation.y = Math.PI * 0.5;
      const wheelHub = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.14, 10), m.wood);
      wheelHub.rotation.z = Math.PI * 0.5;
      cartWheel.add(wheelRim, wheelHub);
      for (let sp = 0; sp < 4; sp++) {
        const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.58, 6), m.wood);
        spoke.rotation.x = (sp * Math.PI) / 4;
        cartWheel.add(spoke);
      }
      mergeBoneParts(cartWheel);
      cart.add(cartWheel);

      const cartFrame = new THREE.Group();
      for (const sx of [-0.34, 0.34]) {
        const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.065, 1.48), m.wood);
        shaft.position.set(sx, 0.46, -0.06);
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.26, 0.95), m.wood);
        rail.position.set(sx, 0.62, -0.15);
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.022, 0.44, 6), m.wood);
        leg.position.set(sx, 0.22, -0.58);
        cartFrame.add(shaft, rail, leg);
      }
      const bed = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.06, 0.96), m.wood);
      bed.position.set(0, 0.45, -0.15);
      const strap = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.022, 6, 16), m.clothCrimson);
      strap.position.set(0, 0.72, -0.15);
      cart.add(mergeBoneParts(cartFrame));

      const barrel = assets.getModelClone("barrel") || new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.65, 14), m.kegBand);
      barrel.rotation.x = Math.PI * 0.5;
      barrel.position.set(0, 0.72, -0.22);
      emberTip = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), m.ember);
      emberTip.position.set(0, 0.98, 0.22);
      cart.add(barrel, emberTip);
      root.add(cart);
    }

    const mixer = new THREE.AnimationMixer(model);
    const clips = skClone.animations || [];
    const findClip = (nm) => clips.find((c) => c.name.toLowerCase() === nm) || clips[0];
    const actIdle = clips.length ? mixer.clipAction(findClip("idle")) : null;
    const actWalk = clips.length ? mixer.clipAction(findClip("walk")) : null;
    const actRun = clips.length ? mixer.clipAction(findClip("run")) : null;

    if (actIdle) { actIdle.play(); actIdle.setEffectiveWeight(1); }
    if (actWalk) { actWalk.play(); actWalk.setEffectiveWeight(0); }
    if (actRun) { actRun.play(); actRun.setEffectiveWeight(0); }
    if (clips.length) mixer.update(Math.random() * 2.5);

    root.userData.mingRig = {
      isRigged: true,
      isCavalry,
      role,
      model,
      horseObj,
      mixer,
      actIdle,
      actWalk,
      actRun,
      emberTip,
      cartWheel,
      cloakMesh,
      rArm: findBone("RightArm"),
      rFore: findBone("RightForeArm"),
      lArm: findBone("LeftArm"),
      lFore: findBone("LeftForeArm"),
      lUpLeg: findBone("LeftUpLeg"),
      rUpLeg: findBone("RightUpLeg"),
      lLeg: findBone("LeftLeg"),
      rLeg: findBone("RightLeg"),
      spine: findBone("Spine1"),
      headBone: findBone("Head"),
      phase: Math.random() * 6.28,
      wIdle: 1,
      wWalk: 0,
      wRun: 0,
      alertT: 0,
      telegraphT: 0,
      slashT: 0,
      fireT: 0,
      lanceCd: 0.4 + Math.random() * 0.5,
      chargePassT: 0,
      flankSign: Math.random() < 0.5 ? -1 : 1,
      hitFlinch: 0,
      dying: false,
      dieT: 0,
      dieDir: (Math.random() < 0.5 ? -1 : 1) * (0.25 + Math.random() * 0.25),
      dieImpX: 0,
      dieImpZ: 0,
      gallopPh: Math.random() * 6.28,
      stepAccum: Math.random() * 1.1,
      attackCd: 0.4 + Math.random() * 0.8,
    };
    return root;
  }

  function buildFallbackWarrior(role, scale = 1.0) {
    const m = getMats();
    const root = new THREE.Group();
    root.scale.setScalar(scale);
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.24, 0.95, 10), role === "lu" ? m.clothCrimson : m.iron);
    torso.position.y = 0.88;
    const hg = buildSculptedMingHead(role);
    hg.position.y = 1.44;
    root.add(torso, hg);
    root.userData.mingRig = { isRigged: false, hitFlinch: 0, slashT: 0, fireT: 0, telegraphT: 0, dying: false, dieT: 0, dieDir: 0.3, dieImpX: 0, dieImpZ: 0, wIdle: 1, wWalk: 0, wRun: 0 };
    return root;
  }

  function dressMingBoss4(grp) {
    if (!grp || grp.__mingBoss4Dressed) return;
    grp.__mingBoss4Dressed = true;
    const m = getMats();

    grp.children.forEach((part, idx) => {
      for (const sub of part.children) {
        sub.visible = false;
      }
      if (idx === 0) {
        const hg = new THREE.Group();
        const skull = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.62, 1.35), m.clothCrimson);
        skull.position.set(0, 0.05, 0.05);
        const snout = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.36, 0.68), m.clothMingArmor);
        snout.position.set(0, -0.08, 0.85);
        const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.2, 0.82), m.wood);
        jaw.position.set(0, -0.42, 0.68);
        const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), m.ember);
        pearl.position.set(0, -0.18, 0.92);
        hg.add(skull, snout, jaw, pearl);
        for (const s of [-1, 1]) {
          const horn = new THREE.Mesh(new THREE.ConeGeometry(0.11, 1.05, 8), m.brass);
          horn.position.set(s * 0.36, 0.62, -0.3);
          horn.rotation.set(-0.55, 0, s * 0.35);
          const eye = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), m.ember);
          eye.position.set(s * 0.38, 0.16, 0.68);
          const whisker = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.38, 0.72), m.brass);
          whisker.position.set(s * 0.56, 0.05, 0.15);
          whisker.rotation.z = s * 0.45;
          hg.add(horn, eye, whisker);
        }
        part.add(hg);
      } else {
        const k = Math.max(0.35, 1 - idx * 0.07);
        const r = 0.45 + 0.28 * k;
        const sg = new THREE.Group();
        const drum = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.88, r, 1.08, 12), m.clothCrimson);
        drum.rotation.x = Math.PI * 0.5;
        const rim = new THREE.Mesh(new THREE.TorusGeometry(r * 0.96, 0.06, 8, 14), m.brass);
        const slit = new THREE.Mesh(new THREE.BoxGeometry(r * 1.45, 0.12, 0.45), m.ember);
        slit.position.set(0, r * 0.85, 0);
        const dorsal = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.52 * k + 0.15, 5), m.brass);
        dorsal.position.set(0, r + 0.2, 0);
        dorsal.rotation.x = -0.35;
        sg.add(drum, rim, slit, dorsal);
        for (const s of [-1, 1]) {
          const wing = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.35 * k + 0.14, 0.75), m.wood);
          wing.position.set(s * (r + 0.18), 0.06, -0.08);
          wing.rotation.z = s * 0.52;
          sg.add(wing);
        }
        part.add(mergeBoneParts(sg));
      }
    });
  }

  window.buildMingCharacter = buildMingCharacter;

  // === Visceral Combat UI: Hitmarker, 3D-Projected Damage Numbers, Kill Banner & Audio ===
  const fxLayer = document.createElement("div");
  fxLayer.id = "ming-combat-fx";
  fxLayer.innerHTML = '<div id="ming-hitmarker"></div><div id="ming-kill-toast"></div>';
  document.body.appendChild(fxLayer);
  const hitmarkerEl = document.getElementById("ming-hitmarker");
  const killToastEl = document.getElementById("ming-kill-toast");
  let hmTimer = 0;
  let ktTimer = 0;

  let combatAudioCtx = null;
  function playHitAudio(isCrit, isKill) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!combatAudioCtx) combatAudioCtx = new AC();
      if (combatAudioCtx.state === "suspended") combatAudioCtx.resume();
      const now = combatAudioCtx.currentTime;
      if (isCrit || isKill) {
        const osc = combatAudioCtx.createOscillator();
        const g = combatAudioCtx.createGain();
        osc.type = isKill ? "triangle" : "sine";
        osc.frequency.setValueAtTime(isCrit ? 1120 : 210, now);
        osc.frequency.exponentialRampToValueAtTime(isCrit ? 480 : 75, now + (isKill ? 0.22 : 0.12));
        g.gain.setValueAtTime(isKill ? 0.3 : 0.24, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + (isKill ? 0.24 : 0.13));
        osc.connect(g); g.connect(combatAudioCtx.destination);
        osc.start(now); osc.stop(now + 0.25);
      } else {
        const osc = combatAudioCtx.createOscillator();
        const g = combatAudioCtx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(290, now);
        osc.frequency.exponentialRampToValueAtTime(95, now + 0.08);
        g.gain.setValueAtTime(0.18, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
        osc.connect(g); g.connect(combatAudioCtx.destination);
        osc.start(now); osc.stop(now + 0.1);
      }
    } catch {}
  }

  let lastHoofAudioMs = 0;
  function playHoofThud(dist) {
    const nowMs = performance.now();
    if (nowMs - lastHoofAudioMs < 160 || dist > 15) return;
    lastHoofAudioMs = nowMs;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!combatAudioCtx) combatAudioCtx = new AC();
      if (combatAudioCtx.state !== "running") return;
      const t = combatAudioCtx.currentTime;
      const gainVal = Math.max(0.02, (1 - dist / 15) * 0.14);
      const osc = combatAudioCtx.createOscillator();
      const g = combatAudioCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(105 + Math.random() * 25, t);
      osc.frequency.exponentialRampToValueAtTime(38, t + 0.075);
      g.gain.setValueAtTime(gainVal, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      osc.connect(g); g.connect(combatAudioCtx.destination);
      osc.start(t); osc.stop(t + 0.085);
    } catch {}
  }

  const ROLE_LABELS = {
    hound: "流寇弯刀轻骑",
    gull: "游骑长枪突骑",
    spider: "连环火药滚雷兵",
    sniper: "高台神机火铳哨",
    shield: "重甲藤牌盾卫",
    boss: "铁面阎罗 · 郝黑虎",
    boss4: "破关火龙将 · 赵铁山",
  };

  function spawnDamagePopup(worldPos, dmg, isCrit, isKill) {
    if (!G.camera || !worldPos) return;
    const v = worldPos.clone().project(G.camera);
    if (v.z > 1) return;
    const x = (v.x * 0.5 + 0.5) * window.innerWidth + (Math.random() - 0.5) * 26;
    const y = (-v.y * 0.5 + 0.5) * window.innerHeight - 10;
    const el = document.createElement("div");
    el.className = "ming-dmg-pop" + (isCrit || isKill ? " crit" : "");
    el.style.left = x + "px";
    el.style.top = y + "px";
    const val = Math.max(1, Math.round(dmg || 85));
    el.textContent = isKill ? (isCrit ? `爆头斩杀 -${val}` : `斩杀 -${val}`) : (isCrit ? `爆头 -${val}` : `-${val}`);
    fxLayer.appendChild(el);
    setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 780);
  }

  // Wrap G.combat.playerShot to record exact hit position + damage amount for popup display
  if (G.combat && typeof G.combat.playerShot === "function" && !G.combat.__mingShotWrapped) {
    const origShot = G.combat.playerShot.bind(G.combat);
    G.combat.playerShot = function (origin, dir, opts = {}) {
      const res = origShot(origin, dir, opts);
      if (res && res.enemy) {
        res.enemy.__lastHitPoint = res.point ? res.point.clone() : null;
      }
      return res;
    };
    G.combat.__mingShotWrapped = true;
  }

  // === Accurate Humanoid & Cavalry Raycast Hitbox Engine ===
  const _rsOc = new THREE.Vector3();
  const _rcU = new THREE.Vector3();
  const _rcV = new THREE.Vector3();
  const _rcW = new THREE.Vector3();
  const _rcBestPt = new THREE.Vector3();
  const _rcBestNrm = new THREE.Vector3();

  function raySphereDist(ro, rd, cx, cy, cz, r, maxD) {
    const ox = ro.x - cx, oy = ro.y - cy, oz = ro.z - cz;
    const b = ox * rd.x + oy * rd.y + oz * rd.z;
    const c = ox * ox + oy * oy + oz * oz - r * r;
    const disc = b * b - c;
    if (disc < 0) return -1;
    const s = Math.sqrt(disc);
    let t = -b - s;
    if (t < 0) t = -b + s;
    if (t < 0 || t > maxD) return -1;
    return t;
  }

  function rayCapsuleDist(ro, rd, ax, ay, az, bx, by, bz, r, maxD) {
    _rcU.set(bx - ax, by - ay, bz - az);
    const lenSq = _rcU.lengthSq();
    if (lenSq < 1e-6) return raySphereDist(ro, rd, ax, ay, az, r, maxD);
    _rcW.set(ro.x - ax, ro.y - ay, ro.z - az);
    const b = rd.dot(_rcU);
    const d = rd.dot(_rcW);
    const e = _rcU.dot(_rcW);
    const denom = lenSq - b * b;

    let sc = 0, tc = 0;
    if (denom < 1e-5) {
      sc = 0;
      tc = Math.max(0, Math.min(1, e / lenSq));
    } else {
      sc = (b * e - lenSq * d) / denom;
      if (sc < 0) {
        sc = 0;
        tc = Math.max(0, Math.min(1, e / lenSq));
      } else {
        tc = (b * sc + e) / lenSq;
        if (tc < 0) {
          tc = 0;
          sc = Math.max(0, -d);
        } else if (tc > 1) {
          tc = 1;
          sc = Math.max(0, b - d);
        }
      }
    }

    const px = ax + _rcU.x * tc, py = ay + _rcU.y * tc, pz = az + _rcU.z * tc;
    const qx = ro.x + rd.x * sc, qy = ro.y + rd.y * sc, qz = ro.z + rd.z * sc;
    const dx = qx - px, dy = qy - py, dz = qz - pz;
    const distSq = dx * dx + dy * dy + dz * dz;
    if (distSq > r * r) return -1;
    // Refine exact entry surface distance onto sphere at closest segment point (px, py, pz)
    const entry = raySphereDist(ro, rd, px, py, pz, r, maxD);
    if (entry >= 0) return entry;
    return sc <= maxD ? sc : -1;
  }

  if (G.enemies && typeof G.enemies.raycast === "function" && !G.enemies.__mingRayWrapped) {
    const origEnemyRaycast = G.enemies.raycast.bind(G.enemies);
    G.enemies.raycast = function (ro, rd, maxDist = 300) {
      let best = null;
      let bestDist = maxDist;
      const list = G.enemies.list || [];

      for (let i = 0; i < list.length; i++) {
        const e = list[i];
        if (!e || !e.alive || !e.pos) continue;

        if (e.type === "boss4") {
          const b4Out = { dist: bestDist, point: _rcBestPt, normal: _rcBestNrm, enemy: null, part: "body" };
          if (e._raycast) e._raycast(ro, rd, maxDist, b4Out);
          if (b4Out.enemy && b4Out.dist < bestDist) {
            bestDist = b4Out.dist;
            best = {
              dist: b4Out.dist,
              point: b4Out.point.clone(),
              normal: b4Out.normal.clone(),
              enemy: b4Out.enemy,
              part: b4Out.part || "body",
            };
          }
          continue;
        }

        const sc = e.__mingScale || 1.0;
        const px = e.pos.x, py = e.pos.y, pz = e.pos.z;
        const isCav = !!e.__isCavalry;

        let eHitDist = Infinity;
        let ePart = "body";
        let cxHit = px, cyHit = py + 1.2, czHit = pz;

        if (isCav) {
          // 1) Rider Head (weakpoint crit!)
          const hY = py + 2.34 * sc;
          const dHead = raySphereDist(ro, rd, px, hY, pz, 0.36 * sc, bestDist);
          if (dHead >= 0) {
            eHitDist = dHead;
            ePart = "weak";
            cxHit = px; cyHit = hY; czHit = pz;
          }
          // 2) Rider Torso
          const dTorso = rayCapsuleDist(ro, rd, px, py + 1.38 * sc, pz, px, py + 2.12 * sc, pz, 0.48 * sc, bestDist);
          if (dTorso >= 0 && (ePart !== "weak" || dTorso + 0.18 < eHitDist)) {
            eHitDist = dTorso;
            ePart = "body";
            cxHit = px; cyHit = ro.y + rd.y * dTorso; czHit = pz;
          }
          // 3) Warhorse Body horizontal capsule along e.yaw
          const yaw = e.yaw || 0;
          const fx = Math.sin(yaw), fz = Math.cos(yaw);
          const hMidY = py + 0.90 * sc;
          const dHorse = rayCapsuleDist(
            ro, rd,
            px - fx * 0.88 * sc, hMidY, pz - fz * 0.88 * sc,
            px + fx * 0.92 * sc, hMidY, pz + fz * 0.92 * sc,
            0.64 * sc, bestDist
          );
          if (dHorse >= 0 && (ePart !== "weak" || dHorse + 0.18 < eHitDist) && dHorse < eHitDist) {
            eHitDist = dHorse;
            ePart = "body";
            cxHit = px; cyHit = hMidY; czHit = pz;
          }
        } else {
          // Foot Soldier (`sniper`, `shield`, `spider`)
          const hY = py + 1.66 * sc;
          const dHead = raySphereDist(ro, rd, px, hY, pz, 0.32 * sc, bestDist);
          if (dHead >= 0) {
            eHitDist = dHead;
            ePart = "weak";
            cxHit = px; cyHit = hY; czHit = pz;
          }
          const dBody = rayCapsuleDist(ro, rd, px, py + 0.16 * sc, pz, px, py + 1.50 * sc, pz, 0.50 * sc, bestDist);
          if (dBody >= 0 && (ePart !== "weak" || dBody + 0.18 < eHitDist)) {
            eHitDist = dBody;
            ePart = "body";
            cxHit = px; cyHit = ro.y + rd.y * dBody; czHit = pz;
          }
          if (e.type === "spider") {
            const yaw = e.yaw || 0;
            const kx = px + Math.sin(yaw) * 0.75, ky = py + 0.72, kz = pz + Math.cos(yaw) * 0.75;
            const dKeg = raySphereDist(ro, rd, kx, ky, kz, 0.44, bestDist);
            if (dKeg >= 0 && dKeg < eHitDist + 0.12) {
              eHitDist = dKeg;
              ePart = "weak";
              cxHit = kx; cyHit = ky; czHit = kz;
            }
          }
        }

        if (eHitDist < bestDist) {
          bestDist = eHitDist;
          const hitPt = _rsOc.copy(ro).addScaledVector(rd, eHitDist).clone();
          const nrm = hitPt.clone().sub(new THREE.Vector3(cxHit, cyHit, czHit));
          if (nrm.lengthSq() < 1e-5) nrm.copy(rd).negate();
          else nrm.normalize();
          best = {
            dist: eHitDist,
            point: hitPt,
            normal: nrm,
            enemy: e,
            part: ePart,
          };
        }
      }

      if (!best) return origEnemyRaycast(ro, rd, maxDist);
      return best;
    };
    G.enemies.__mingRayWrapped = true;
  }

  // === Dynamic Combat VFX Lists: Slash Arcs & Flying Knocked-off Helmet Debris ===
  const slashArcs = [];
  const debrisList = [];

  function spawnSlashArc(pos, yaw, isHeavy = false, comboIdx = 0) {
    const ag = getArmorGeos();
    const mat = new THREE.MeshBasicMaterial({
      color: isHeavy ? 0xffcc70 : 0xf4ead5,
      transparent: true,
      opacity: isHeavy ? 0.56 : 0.44,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(isHeavy ? ag.saberSlashGeo : ag.slashGeo, mat);
    mesh.position.set(pos.x, pos.y + 1.24, pos.z);
    const tilt = isHeavy ? Math.PI * 0.08 : comboIdx === 1 ? Math.PI * 0.46 : Math.PI * 0.34;
    mesh.rotation.set(tilt, yaw + (comboIdx === 1 ? -0.4 : 0.35), -0.4, "YXZ");
    G.scene.add(mesh);
    slashArcs.push({ mesh, mat, life: isHeavy ? 0.32 : 0.24, maxLife: isHeavy ? 0.32 : 0.24 });
  }

  window.__mingSpawnPlayerSlashArc = (origin, camDir, isHeavy, comboIdx) => {
    const yaw = Math.atan2(-camDir.x, -camDir.z);
    const pos = origin.clone().addScaledVector(camDir, 1.35);
    pos.y -= 1.2;
    spawnSlashArc(pos, yaw, isHeavy, comboIdx);
  };

  function spawnFlyingHelmDebris(pos, isCrit, role) {
    const m = getMats();
    const ag = getArmorGeos();
    const geo = role === "gull" ? ag.hatGeo : ag.helmGeo;
    const mat = role === "gull" ? m.bamboo : m.iron;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos.x, pos.y + 2.1, pos.z);
    G.scene.add(mesh);
    debrisList.push({
      mesh,
      vx: (Math.random() - 0.5) * 4.5,
      vy: 4.5 + (isCrit ? 2.8 : 1.0),
      vz: (Math.random() - 0.5) * 4.5,
      rx: (Math.random() - 0.5) * 12,
      rz: (Math.random() - 0.5) * 12,
      life: 1.5,
    });
  }

  function convertEnemy(e, forceUpgrade = false) {
    if (!e || !e.rig || !e.rig.group) return;
    if (!forceUpgrade && e.__mingConverted) return;
    e.__mingConverted = true;

    const grp = e.rig.group;
    if (e.type === "boss4") {
      dressMingBoss4(grp);
      return;
    }

    for (const child of grp.children) {
      if (!child.userData.__isMingProxy) child.visible = false;
    }

    if (e.__mingWarrior && e.__mingWarrior.parent) {
      e.__mingWarrior.parent.remove(e.__mingWarrior);
    }

    // Wrap e.damage ONCE to track exact damage & directional knockback
    if (typeof e.damage === "function" && !e.__mingDamageWrapped) {
      const rawDmg = e.damage.bind(e);
      e.damage = function (amount, point, dir, part, opts) {
        e.__lastDmg = Math.round(amount || 0);
        if (point) e.__lastHitPoint = point.clone ? point.clone() : new THREE.Vector3(point.x, point.y, point.z);
        if (dir) {
          e.__lastDirX = dir.x || 0;
          e.__lastDirZ = dir.z || 0;
        }
        return rawDmg(amount, point, dir, part, opts);
      };
      e.__mingDamageWrapped = true;
    }

    const isCavalry = (e.type === "hound" || e.type === "gull" || e.type === "boss");
    const scale = e.type === "boss" ? 1.24 : e.type === "shield" ? 1.08 : 1.0;
    e.__isCavalry = isCavalry;
    e.__mingScale = scale;

    const warrior = buildMingCharacter(e.type, scale, isCavalry);
    warrior.userData.__isMingProxy = true;
    grp.add(warrior);
    e.__mingWarrior = warrior;
    e.__mingPrevPos = e.pos ? e.pos.clone() : new THREE.Vector3();
    e.__mingPrevYaw = e.yaw || 0;
    e.__mingSmoothSpd = 0;
  }

  if (window.MING_ASSETS) {
    window.MING_ASSETS.onReady(() => {
      if (!G.enemies || !G.enemies.list) return;
      for (const e of G.enemies.list) {
        if (e && e.type !== "boss4" && (!e.__mingWarrior || !e.__mingWarrior.userData?.mingRig?.isRigged)) {
          convertEnemy(e, true);
        }
      }
    });
  }

  if (G.fx && typeof G.fx.smoke === "function" && !G.fx.__mingSmokeWrapped) {
    const rawSmoke = G.fx.smoke.bind(G.fx);
    G.fx.smoke = function (pos, opts) {
      if (opts && (opts.color === 1513499 || opts.color === 16742946)) return;
      return rawSmoke(pos, opts);
    };
    G.fx.__mingSmokeWrapped = true;
  }
  if (G.fx && typeof G.fx.explosion === "function" && !G.fx.__mingExplodeWrapped) {
    const rawExplosion = G.fx.explosion.bind(G.fx);
    G.fx.explosion = function (pos, opts) {
      const sz = opts && opts.size ? opts.size : 1.0;
      if (sz < 1.2 && pos && G.enemies && G.enemies.list) {
        const nearKegOrBoss = G.enemies.list.some((u) => u && u.pos && (u.type === "spider" || u.type === "boss4") && u.pos.distanceToSquared(pos) < 12);
        const nearGrenade = G.weapon && G.weapon.liveGrenades && G.weapon.liveGrenades.length > 0;
        if (!nearKegOrBoss && !nearGrenade) return;
      }
      return rawExplosion(pos, opts);
    };
    G.fx.__mingExplodeWrapped = true;
  }

  G.events.on("player:hitEnemy", (ev) => {
    try {
      const e = ev && ev.enemy;
      const isCrit = !!(ev && ev.weak);
      const isKill = !!(ev && ev.killed);
      const dmg = (ev && ev.damage) || (e && e.__lastDmg) || (isCrit ? 190 : 96);

      if (hitmarkerEl) {
        hitmarkerEl.classList.toggle("crit", isCrit || isKill);
        hitmarkerEl.classList.add("on");
        hmTimer = isCrit || isKill ? 0.28 : 0.16;
      }
      playHitAudio(isCrit, isKill);

      const popPos = (ev && ev.point) || (e && e.__lastHitPoint) || (e && e.pos && e.pos.clone().setY(e.pos.y + (e.__isCavalry ? 2.0 : 1.5)));
      if (popPos) {
        spawnDamagePopup(popPos, dmg, isCrit, isKill);
        if (G.fx) {
          if (G.fx.smoke) G.fx.smoke(popPos, { size: isKill ? 0.28 : 0.16, life: isKill ? 0.50 : 0.34, color: 0x6b120e, alpha: 0.52 });
          if (G.fx.sparks) G.fx.sparks(popPos, new THREE.Vector3(0, 1, 0), isCrit || isKill ? 16 : 7);
        }
      }

      if (isKill && killToastEl) {
        const label = ROLE_LABELS[e && e.type] || "敌军";
        killToastEl.textContent = (isCrit ? "爆头击毙 · " : "已斩杀 · ") + label;
        killToastEl.classList.add("on");
        ktTimer = 1.25;
      }
    } catch {}
  });

  G.events.on("enemy:alert", (ev) => {
    try { const rig = ev?.enemy?.__mingWarrior?.userData?.mingRig; if (rig) rig.alertT = 1.0; } catch {}
  });
  G.events.on("enemy:telegraph", (ev) => {
    try { const rig = ev?.enemy?.__mingWarrior?.userData?.mingRig; if (rig) rig.telegraphT = 0.65; } catch {}
  });
  G.events.on("enemy:melee", (ev) => {
    try {
      const e = ev?.enemy;
      const rig = e?.__mingWarrior?.userData?.mingRig;
      if (rig) rig.slashT = 0.44;
      if (e && e.pos) {
        spawnSlashArc(e.pos, e.yaw || 0);
        if (G.fx && G.fx.sparks) G.fx.sparks(e.pos.clone().setY(e.pos.y + 1.15), new THREE.Vector3(0, 1, 0), 8);
      }
    } catch {}
  });
  G.events.on("enemy:fire", (ev) => {
    try {
      const e = ev?.enemy;
      const rig = e?.__mingWarrior?.userData?.mingRig;
      if (rig) rig.fireT = 0.3;
      const p = ev?.pos || (e && e.pos && e.pos.clone().setY(e.pos.y + (e.__isCavalry ? 1.85 : 1.4)));
      if (p && G.fx) {
        if (G.fx.smoke) G.fx.smoke(p, { size: 0.42, life: 0.85, color: 0xc8ced6 });
        if (G.fx.sparks) G.fx.sparks(p, new THREE.Vector3(0, 1, 0), 5);
      }
    } catch {}
  });
  G.events.on("enemy:hit", (ev) => {
    try {
      const rig = ev?.enemy?.__mingWarrior?.userData?.mingRig;
      if (rig) rig.hitFlinch = 1.0;
      if (ev?.point && G.fx && G.fx.sparks) G.fx.sparks(ev.point, new THREE.Vector3(0, 1, 0), 8);
    } catch {}
  });
  G.events.on("enemy:killed", (ev) => {
    try {
      const e = ev?.enemy;
      const rig = e?.__mingWarrior?.userData?.mingRig;
      if (rig) {
        rig.dying = true;
        rig.dieT = 0;
        rig.dieImpX = e.__lastDirX || 0;
        rig.dieImpZ = e.__lastDirZ || 0;
      }
      // Suppress upstream robotic oil-barrel fire/explosion smoke loops on human/cavalry units
      if (e && e.type !== "spider" && e.type !== "boss4") {
        e.smokeT = 9999;
        e.wreck = true;
      }
      const p = ev?.pos || e?.pos;
      if (p) {
        if (e && e.type !== "boss4") spawnFlyingHelmDebris(p, true, e.type);
        if (G.fx && G.fx.sparks) {
          G.fx.sparks(p.clone().setY(p.y + (e?.__isCavalry ? 1.4 : 1.0)), new THREE.Vector3(0, 1, 0), e?.type === "spider" ? 26 : 14);
        }
      }
    } catch {}
  });

  const qPose = new THREE.Quaternion();
  const ePose = new THREE.Euler();
  function addBoneRot(bone, rx, ry, rz) {
    if (!bone) return;
    ePose.set(rx, ry, rz);
    qPose.setFromEuler(ePose);
    bone.quaternion.multiply(qPose);
  }

  window.__MING_QA_METRICS = () => {
    const slots = (G.weapon && G.weapon.slots) || [];
    const weapons = slots.map((s, idx) => s ? ({
      slot: idx,
      name: s.name || s.shortName || ("slot_" + idx),
      ammo: s.ammo ?? 0,
      magSize: s.magSize ?? 0,
      reserve: s.reserve ?? 0,
      rpm: s.rpm ?? 0,
      semiAuto: !!s.semiAuto,
      isMelee: !!s.isMelee,
    }) : null).filter(Boolean);

    const out = {
      chapter: G.level ? G.level.chapter : 1,
      assetsReady: !!(window.MING_ASSETS && window.MING_ASSETS.ready),
      errors: window.__errors || [],
      backdropInfo: window.__MING_BACKDROP_INFO || null,
      weapons,
      enemyCount: G.enemies && G.enemies.list ? G.enemies.list.length : 0,
      activeEnemies: [],
    };
    if (G.enemies && G.enemies.list) {
      for (const e of G.enemies.list) {
        if (!e || !e.pos) continue;
        const rig = e.__mingWarrior?.userData?.mingRig;
        const gY = (G.physics && G.physics.groundHeight) ? G.physics.groundHeight(e.pos.x, e.pos.z, e.pos.y + 1.2) : 0;
        out.activeEnemies.push({
          type: e.type,
          cavalry: !!e.__isCavalry,
          alive: !!e.alive,
          hp: +(e.hp ?? e.health ?? 0).toFixed(1),
          spd: +(e.__mingSmoothSpd || 0).toFixed(2),
          wIdle: rig ? +rig.wIdle.toFixed(2) : 0,
          wWalk: rig ? +rig.wWalk.toFixed(2) : 0,
          wRun: rig ? +rig.wRun.toFixed(2) : 0,
          pos: [+e.pos.x.toFixed(1), +e.pos.y.toFixed(2), +e.pos.z.toFixed(1)],
          groundDelta: +(e.pos.y - gY).toFixed(2),
        });
      }
    }
    return out;
  };

  function updateEnemiesAndGround(dt, now) {
    if (hmTimer > 0) {
      hmTimer -= dt;
      if (hmTimer <= 0 && hitmarkerEl) hitmarkerEl.classList.remove("on");
    }
    if (ktTimer > 0) {
      ktTimer -= dt;
      if (ktTimer <= 0 && killToastEl) killToastEl.classList.remove("on");
    }

    for (let i = slashArcs.length - 1; i >= 0; i--) {
      const sa = slashArcs[i];
      sa.life -= dt;
      if (sa.life <= 0) {
        if (sa.mesh.parent) sa.mesh.parent.remove(sa.mesh);
        sa.mat.dispose();
        slashArcs.splice(i, 1);
      } else {
        const k = 1 - sa.life / sa.maxLife;
        sa.mesh.rotation.z = -0.35 + k * 2.1;
        sa.mat.opacity = 0.48 * (1 - k);
        sa.mesh.scale.setScalar(0.9 + k * 0.35);
      }
    }

    for (let i = debrisList.length - 1; i >= 0; i--) {
      const d = debrisList[i];
      d.life -= dt;
      d.vy -= 14.5 * dt;
      d.mesh.position.x += d.vx * dt;
      d.mesh.position.y = Math.max(0.08, d.mesh.position.y + d.vy * dt);
      d.mesh.position.z += d.vz * dt;
      if (d.mesh.position.y > 0.1) {
        d.mesh.rotation.x += d.rx * dt;
        d.mesh.rotation.z += d.rz * dt;
      }
      if (d.life <= 0) {
        if (d.mesh.parent) d.mesh.parent.remove(d.mesh);
        debrisList.splice(i, 1);
      }
    }

    if (!G.enemies || !G.enemies.list) return;
    const plPos = G.player && G.player.pos;

    for (const e of G.enemies.list) {
      if (!e || !e.rig || !e.rig.group) continue;
      if (!e.__mingConverted) convertEnemy(e, false);

      let turnRate = 0;
      if (e.pos) {
        if (!e.__mingPrevPos) e.__mingPrevPos = e.pos.clone();
        const dx = e.pos.x - e.__mingPrevPos.x;
        const dz = e.pos.z - e.__mingPrevPos.z;
        const dispSpd = Math.hypot(dx, dz) / dt;
        const velSpd = e.vel ? Math.hypot(e.vel.x, e.vel.z) : 0;
        const rawSpd = dispSpd > 0.04 ? Math.min(dispSpd, 15.0) : velSpd;
        e.__mingSmoothSpd = THREE.MathUtils.lerp(e.__mingSmoothSpd || 0, rawSpd, 1 - Math.exp(-12 * dt));
        e.__mingPrevPos.copy(e.pos);

        let dYaw = (e.yaw || 0) - (e.__mingPrevYaw || 0);
        while (dYaw > Math.PI) dYaw -= Math.PI * 2;
        while (dYaw < -Math.PI) dYaw += Math.PI * 2;
        turnRate = THREE.MathUtils.clamp(dYaw / dt, -4, 4);
        e.__mingPrevYaw = e.yaw || 0;
      }

      if (e.pos && e.alive && e.type !== "boss4") {
        // Active high-mobility flanking lance-charge steering for `gull` (游骑长枪突骑)
        if (e.type === "gull" && !e.passive && !e.hoverFixed && plPos && (e.mode === "engage" || e.mode === "investigate" || Math.hypot(plPos.x - e.pos.x, plPos.z - e.pos.z) < 28)) {
          const rigG = e.__mingWarrior?.userData?.mingRig;
          if (rigG) {
            rigG.lanceCd = Math.max(0, (rigG.lanceCd || 0) - dt);
            rigG.chargePassT = Math.max(0, (rigG.chargePassT || 0) - dt);
            const dxP = plPos.x - e.pos.x;
            const dzP = plPos.z - e.pos.z;
            const distP = Math.hypot(dxP, dzP) || 1;
            const chargeSpd = rigG.chargePassT > 0 ? 11.2 : distP > 10 ? 10.6 : 9.4;

            // Flank & ride past on hit so squadrons circle like real shock cavalry instead of piling into the camera
            let tx = plPos.x, tz = plPos.z;
            if (rigG.chargePassT > 0) {
              const fy = e.yaw || 0;
              tx = e.pos.x + Math.sin(fy) * 8;
              tz = e.pos.z + Math.cos(fy) * 8;
            } else if (distP > 4.2) {
              const flankAmt = Math.min(3.2, distP * 0.25) * (rigG.flankSign || 1);
              tx = plPos.x + (-dzP / distP) * flankAmt;
              tz = plPos.z + (dxP / distP) * flankAmt;
            }

            const steerX = tx - e.pos.x;
            const steerZ = tz - e.pos.z;
            const sLen = Math.hypot(steerX, steerZ) || 1;
            const nx = steerX / sLen, nz = steerZ / sLen;
            let wallHit = false;
            if (G.physics && G.physics.raycast) {
              _rsOc.set(e.pos.x, e.pos.y + 1.05, e.pos.z);
              _rcU.set(nx, 0, nz);
              const wh = G.physics.raycast(_rsOc, _rcU, 2.0);
              if (wh && wh.dist < 1.8) wallHit = true;
            }
            if (!wallHit && distP > 1.35) {
              e.pos.x += nx * chargeSpd * dt * 0.55;
              e.pos.z += nz * chargeSpd * dt * 0.55;
              const wantYaw = Math.atan2(nx, nz);
              let dY = wantYaw - (e.yaw || 0);
              while (dY > Math.PI) dY -= Math.PI * 2;
              while (dY < -Math.PI) dY += Math.PI * 2;
              e.yaw = (e.yaw || 0) + THREE.MathUtils.clamp(dY, -4.5 * dt, 4.5 * dt);
              if (e.rig && e.rig.group) e.rig.group.rotation.y = e.yaw;
            } else if (wallHit) {
              rigG.flankSign = -(rigG.flankSign || 1);
            }

            // Mounted lance strike when charging past player!
            if (distP < 2.65 && rigG.lanceCd <= 0 && G.player && G.player.alive && typeof G.player.damage === "function") {
              const dmgMult = G.difficulty ? (G.difficulty.enemyDmgMult || 1) : 1;
              G.player.damage(Math.round(20 * dmgMult), e.pos);
              if (G.player.addShake) G.player.addShake(0.24);
              rigG.slashT = 0.44;
              rigG.lanceCd = 1.85;
              rigG.chargePassT = 0.72;
              spawnSlashArc(e.pos, e.yaw || 0, false, 0);
              G.events.emit("enemy:melee", { enemy: e, pos: e.pos, type: "gull" });
            }
          }
        }

        if (e.type === "gull" || e.type === "sniper") {
          if (G.level && G.level.chapter === 2 && e.pos.x > 24.0) e.pos.x = 22.5;
          const gY = (G.physics && G.physics.groundHeight) ? G.physics.groundHeight(e.pos.x, e.pos.z, 2.2) : 0;
          const targetY = (Math.abs(gY) < 6.0 && gY >= -0.2) ? gY : 0;
          e.pos.y = targetY;
          if (e.vel) e.vel.y = 0;
          e.rig.group.position.set(e.pos.x, targetY, e.pos.z);
        }
      }

      if (e.__mingWarrior) {
        for (const ch of e.rig.group.children) {
          if (ch !== e.__mingWarrior) ch.visible = false;
        }
        const rig = e.__mingWarrior.userData.mingRig;
        if (e.alive) {
          e.__mingWarrior.rotation.set(0, 0, 0);
          e.__mingWarrior.position.set(0, 0, 0);
          const spd = e.__mingSmoothSpd || 0;

          if (rig && rig.cartWheel) {
            rig.cartWheel.rotation.x += (spd * dt) / 0.3;
          }

          if (rig && rig.isRigged && rig.mixer) {
            if (rig.isCavalry && rig.horseObj) {
              // Rider stays seated in idle upper-body pose; horse handles locomotion!
              if (rig.actIdle) rig.actIdle.setEffectiveWeight(1);
              if (rig.actWalk) rig.actWalk.setEffectiveWeight(0);
              if (rig.actRun) rig.actRun.setEffectiveWeight(0);
              rig.mixer.timeScale = 1.0;
              rig.mixer.update(dt);

              // Astride riding leg pose gripping saddle flanks cleanly
              addBoneRot(rig.lUpLeg, -0.82, 0.14, 0.34);
              addBoneRot(rig.rUpLeg, -0.82, -0.14, -0.34);
              addBoneRot(rig.lLeg, 1.05, 0, 0);
              addBoneRot(rig.rLeg, 1.05, 0, 0);

              // Warhorse Gallop / Charge / Idle breathing animation
              rig.gallopPh += (spd > 0.35 ? (4.2 + Math.min(spd, 13.5) * 1.35) : 1.4) * dt;
              const ph = rig.gallopPh;
              const moveAmp = THREE.MathUtils.clamp(spd / 4.2, 0.04, 1.18);
              const ho = rig.horseObj;
              ho.bodyGrp.position.y = spd > 0.35 ? Math.abs(Math.sin(ph)) * 0.095 * moveAmp : Math.sin(ph) * 0.015;
              ho.bodyGrp.rotation.x = spd > 0.35 ? Math.cos(ph) * 0.09 * moveAmp : 0;
              ho.bodyGrp.rotation.z = -turnRate * 0.055;
              ho.neckPivot.rotation.x = spd > 0.35 ? Math.sin(ph + 0.5) * 0.16 * moveAmp : Math.sin(ph) * 0.04;
              ho.tailPivot.rotation.x = 0.12 + moveAmp * 0.38 + Math.sin(ph * 1.5) * 0.08;
              ho.flLeg.rotation.x = Math.sin(ph) * 0.68 * moveAmp;
              ho.frLeg.rotation.x = Math.sin(ph + 0.75) * 0.68 * moveAmp;
              ho.blLeg.rotation.x = Math.sin(ph + Math.PI) * 0.68 * moveAmp;
              ho.brLeg.rotation.x = Math.sin(ph + Math.PI + 0.75) * 0.68 * moveAmp;

              if (spd > 1.2 && e.pos) {
                rig.stepAccum += spd * dt;
                if (rig.stepAccum > 1.35) {
                  rig.stepAccum = 0;
                  if (plPos) playHoofThud(Math.hypot(e.pos.x - plPos.x, e.pos.z - plPos.z));
                  try {
                    if (G.fx && G.fx.smoke) G.fx.smoke(e.pos, { size: 0.32, life: 0.55, color: 0xd8e2ee, rise: 0.25, count: 1 });
                  } catch {}
                }
              }
            } else {
              const wWalk = THREE.MathUtils.clamp((spd - 0.18) / 1.1, 0, 1) * (1 - THREE.MathUtils.clamp((spd - 2.3) / 1.2, 0, 1));
              const wRun = THREE.MathUtils.clamp((spd - 2.3) / 1.2, 0, 1);
              const wIdle = Math.max(0, 1 - wWalk - wRun);
              rig.wIdle = wIdle; rig.wWalk = wWalk; rig.wRun = wRun;
              if (rig.actIdle) rig.actIdle.setEffectiveWeight(wIdle);
              if (rig.actWalk) rig.actWalk.setEffectiveWeight(wWalk);
              if (rig.actRun) rig.actRun.setEffectiveWeight(wRun);
              rig.mixer.timeScale = spd > 0.35 ? THREE.MathUtils.clamp(0.85 + spd * 0.2, 0.85, 1.85) : 1.0;
              rig.mixer.update(dt);

              if (spd > 0.7 && e.pos) {
                rig.stepAccum += spd * dt;
                if (rig.stepAccum > 1.25) {
                  rig.stepAccum = 0;
                  try {
                    if (G.fx && G.fx.smoke) G.fx.smoke(e.pos, { size: 0.2, life: 0.45, color: 0xdce4ef, rise: 0.22, count: 1 });
                  } catch {}
                }
              }
            }

            rig.attackCd = Math.max(0, rig.attackCd - dt);
            if (rig.attackCd <= 0 && plPos && e.pos) {
              const distP = Math.hypot(e.pos.x - plPos.x, e.pos.z - plPos.z);
              if (e.atk === "tele") {
                rig.telegraphT = 0.5;
                rig.attackCd = 0.6;
              } else if (e.atk === "burst" || e.atk === "fire") {
                rig.fireT = 0.28;
                rig.attackCd = 0.55;
              } else if ((e.type === "hound" || e.type === "gull" || e.type === "shield" || e.type === "boss") && distP < 4.5 && (e.mode === "engage" || spd > 2.0)) {
                rig.slashT = 0.44;
                rig.attackCd = 1.05;
                spawnSlashArc(e.pos, e.yaw || 0);
              } else if (e.type === "sniper" && distP < 24 && e.mode === "engage") {
                rig.fireT = 0.28;
                rig.attackCd = 1.5;
                if (G.fx && G.fx.smoke) {
                  try { G.fx.smoke(e.pos.clone().setY(e.pos.y + (e.__isCavalry ? 1.85 : 1.4)), { size: 0.32, life: 0.75, color: 0xc8ced6 }); } catch {}
                }
              }
            }

            rig.alertT = Math.max(0, rig.alertT - dt * 1.4);
            rig.telegraphT = Math.max(0, rig.telegraphT - dt);
            rig.slashT = Math.max(0, rig.slashT - dt);
            rig.fireT = Math.max(0, rig.fireT - dt);
            rig.hitFlinch = Math.max(0, rig.hitFlinch - dt * 4.2);

            const t = now * 0.004 + rig.phase;
            const slashSw = rig.slashT > 0 ? Math.sin((1 - rig.slashT / 0.44) * Math.PI) : 0;
            const windUp = rig.telegraphT > 0 ? Math.sin(Math.min(1, rig.telegraphT / 0.65) * Math.PI * 0.5) : 0;
            const fireKick = rig.fireT > 0 ? Math.sin((rig.fireT / 0.3) * Math.PI) : 0;

            if (e.type === "shield" || e.type === "boss") {
              addBoneRot(rig.lArm, -0.58, 0.38, 0.24);
              addBoneRot(rig.lFore, -0.48, 0, 0);
              addBoneRot(rig.rArm, -0.45 - windUp * 0.9 + slashSw * 1.35 + Math.sin(t * 1.3) * 0.12, 0, -0.18);
              addBoneRot(rig.spine, -windUp * 0.16 + slashSw * 0.28, 0, -turnRate * 0.06);
            } else if (e.type === "sniper") {
              addBoneRot(rig.rArm, -0.78 - fireKick * 0.24, -0.22, -0.2);
              addBoneRot(rig.lArm, -0.72 - fireKick * 0.16, 0.32, 0.18);
              addBoneRot(rig.spine, -fireKick * 0.15, 0, -turnRate * 0.05);
            } else if (e.type === "hound") {
              const windPose = e.es === "wind" ? 0.65 : 0;
              const lungeBoost = e.es === "lunge" ? 0.45 : 0;
              addBoneRot(rig.rArm, -0.78 - windUp * 0.9 - windPose + (slashSw + lungeBoost) * 1.45 + Math.sin(t * 1.9) * 0.14, 0, -0.2);
              addBoneRot(rig.lArm, -0.48, 0.22, 0.18);
              addBoneRot(rig.spine, -windUp * 0.18 + (slashSw + lungeBoost) * 0.34, slashSw * 0.25, -turnRate * 0.08);
            } else if (e.type === "spider") {
              addBoneRot(rig.rArm, -0.68, -0.1, -0.15);
              addBoneRot(rig.lArm, -0.68, 0.1, 0.15);
              addBoneRot(rig.spine, 0.14, 0, -turnRate * 0.05);
            } else if (e.type === "gull") {
              // Couched cavalry lance stance: spear tilted forward horizontally during gallop charge & thrust on strike
              const chargeFwd = spd > 2.5 ? 0.24 : 0.05;
              addBoneRot(rig.lArm, -0.52, 0.24, 0.22);
              addBoneRot(rig.rArm, -1.12 - chargeFwd + slashSw * 0.58 + Math.sin(t * 2.2) * 0.07, -0.1, -0.16);
              addBoneRot(rig.spine, 0.18 + chargeFwd * 0.35 + slashSw * 0.26, -0.12, -turnRate * 0.08);
            }

            if (rig.hitFlinch > 0) {
              addBoneRot(rig.spine, -rig.hitFlinch * 0.45, rig.dieDir * rig.hitFlinch * 0.28, 0);
              addBoneRot(rig.headBone, -rig.hitFlinch * 0.35, 0, 0);
            }
            if (rig.cloakMesh) {
              rig.cloakMesh.rotation.x = 0.05 + spd * 0.06 + Math.sin(t * 1.4) * 0.04 + slashSw * 0.18;
            }
          }
          if (rig && rig.emberTip) {
            const flare = rig.telegraphT > 0 ? 1.45 : 0.9;
            rig.emberTip.scale.setScalar(flare + Math.sin(now * 0.025) * 0.28);
          }
        } else if (rig) {
          rig.dieT += dt;
          const k = Math.min(1, rig.dieT / 0.58);
          const ease = 1 - Math.pow(1 - k, 3);
          const impScale = 0.85 * ease;
          if (rig.isCavalry && rig.horseObj) {
            // Dramatic warhorse collapse & rider tumbles sideways out of the saddle!
            const ho = rig.horseObj;
            const side = rig.dieDir >= 0 ? 1 : -1;
            const rearT = k < 0.28 ? Math.sin((k / 0.28) * Math.PI) * -0.26 : 0;
            ho.bodyGrp.rotation.x = rearT;
            ho.bodyGrp.rotation.z = side * 1.38 * ease;
            ho.bodyGrp.position.y = -0.22 * ease;
            ho.neckPivot.rotation.x = 0.45 * ease;
            ho.riderMount.position.set(side * 0.72 * ease, 0.92 - 0.65 * ease, -0.2 * ease);
            ho.riderMount.rotation.set(-0.9 * ease, 0, side * 1.4 * ease);
          } else {
            e.__mingWarrior.rotation.x = -Math.PI * 0.48 * ease;
            e.__mingWarrior.rotation.z = rig.dieDir * 0.48 * ease;
            e.__mingWarrior.position.y = -0.16 * Math.sin(k * Math.PI * 0.5);
          }
          e.__mingWarrior.position.x = (rig.dieImpX || 0) * impScale;
          e.__mingWarrior.position.z = (rig.dieImpZ || 0) * impScale;

          if (rig.isRigged && rig.mixer) {
            if (rig.actIdle) rig.actIdle.setEffectiveWeight(1);
            if (rig.actWalk) rig.actWalk.setEffectiveWeight(0);
            if (rig.actRun) rig.actRun.setEffectiveWeight(0);
            addBoneRot(rig.rArm, -0.9 * ease, 0, -0.5 * ease);
            addBoneRot(rig.lArm, -0.7 * ease, 0, 0.5 * ease);
          }
        }
      }
    }
  }

  if (G.enemies && typeof G.enemies.update === "function" && !G.enemies.__mingUpdateHooked) {
    const origEnemiesUpdate = G.enemies.update.bind(G.enemies);
    G.enemies.update = function (dt) {
      origEnemiesUpdate(dt);
      updateEnemiesAndGround(Math.min(0.05, Math.max(0.001, dt || 0.016)), performance.now());
    };
    G.enemies.__mingUpdateHooked = true;
  } else {
    let lastT = performance.now();
    function fallbackTick(now) {
      requestAnimationFrame(fallbackTick);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
      lastT = now;
      updateEnemiesAndGround(dt, now);
    }
    requestAnimationFrame(fallbackTick);
  }
};
