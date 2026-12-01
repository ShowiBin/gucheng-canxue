/**
 * 《孤城残雪》 Procedural 3D Late Ming Backdrop, Fortress Architecture & Atmospheric Snow
 * - Replaces ALL modern harbor cranes, container ships, industrial skylines & patrol boats via window.buildMingBackdrop
 * - Adds chapter-specific Ming roofs, 4-pillar carved stone Paifang, cannons, lanterns, bronze braziers, & NPCs
 * - Drives snowfall, banner sway, wolf-smoke plumes, and NPC breathing/head-look animation
 */
(function () {
  function mergeGroupByMaterial(THREE, group, defaultCastShadow = false) {
    if (!group) return group;
    group.updateMatrixWorld(true);
    const invGroup = new THREE.Matrix4().copy(group.matrixWorld).invert();
    const mat4 = new THREE.Matrix4();
    const buckets = new Map();
    const toRemove = [];

    group.traverse((obj) => {
      if (!obj.isMesh || !obj.geometry || !obj.material) return;
      if (obj.isSkinnedMesh || obj.userData.__noMerge) return;
      let cur = obj;
      while (cur && cur !== group) {
        if (cur.userData && cur.userData.__noMerge) return;
        cur = cur.parent;
      }
      const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
      if (!mat) return;
      mat4.multiplyMatrices(invGroup, obj.matrixWorld);
      let g = obj.geometry.index ? obj.geometry.toNonIndexed() : obj.geometry.clone();
      g.applyMatrix4(mat4);
      if (!g.attributes.normal) g.computeVertexNormals();
      const count = g.attributes.position ? g.attributes.position.count : 0;
      if (!count) return;
      if (!g.attributes.uv) g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(count * 2), 2));
      let b = buckets.get(mat.uuid);
      if (!b) {
        b = { mat, geos: [], totalVerts: 0, useColor: !!mat.vertexColors };
        buckets.set(mat.uuid, b);
      }
      b.geos.push(g);
      b.totalVerts += count;
      toRemove.push(obj);
    });

    for (const obj of toRemove) {
      if (obj.parent) obj.parent.remove(obj);
    }

    for (const b of buckets.values()) {
      const n = b.totalVerts;
      const pos = new Float32Array(n * 3);
      const nrm = new Float32Array(n * 3);
      const uv = new Float32Array(n * 2);
      const col = b.useColor ? new Float32Array(n * 3) : null;
      let off = 0;
      for (const g of b.geos) {
        const cnt = g.attributes.position.count;
        pos.set(g.attributes.position.array, off * 3);
        nrm.set(g.attributes.normal.array, off * 3);
        uv.set(g.attributes.uv.array, off * 2);
        if (col) {
          if (g.attributes.color) {
            col.set(g.attributes.color.array, off * 3);
          } else {
            for (let k = 0; k < cnt * 3; k++) col[off * 3 + k] = 1.0;
          }
        }
        off += cnt;
        g.dispose();
      }
      const merged = new THREE.BufferGeometry();
      merged.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      merged.setAttribute("normal", new THREE.BufferAttribute(nrm, 3));
      merged.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
      if (col) merged.setAttribute("color", new THREE.BufferAttribute(col, 3));
      merged.computeBoundingSphere();
      const mesh = new THREE.Mesh(merged, b.mat);
      mesh.castShadow = defaultCastShadow;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    return group;
  }

  function createMingMatsFor(THREE, G) {
    const makeCanvasTex = (w, h, drawFn) => {
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const ctx = c.getContext("2d");
      drawFn(ctx, w, h);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    };

    const brickTex = makeCanvasTex(256, 256, (ctx) => {
      ctx.fillStyle = "#484d54";
      ctx.fillRect(0, 0, 256, 256);
      for (let r = 0; r < 8; r++) {
        const off = (r % 2) * 32;
        for (let c = -1; c <= 4; c++) {
          const v = 86 + ((r * 13 + c * 29) % 30);
          ctx.fillStyle = `rgb(${v - 4},${v},${v + 7})`;
          ctx.fillRect(c * 64 + off + 2, r * 32 + 2, 60, 28);
        }
      }
    });
    brickTex.wrapS = brickTex.wrapT = THREE.RepeatWrapping;
    brickTex.repeat.set(3, 2);

    const tileTex = makeCanvasTex(256, 256, (ctx) => {
      ctx.fillStyle = "#262c34";
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 10; i++) {
        const x = i * 25.6;
        const g = ctx.createLinearGradient(x, 0, x + 25.6, 0);
        g.addColorStop(0, "#1c2026");
        g.addColorStop(0.5, "#4a535f");
        g.addColorStop(1, "#1c2026");
        ctx.fillStyle = g;
        ctx.fillRect(x, 0, 25.6, 256);
      }
      for (let y = 0; y < 256; y += 28) {
        ctx.fillStyle = "rgba(220,228,238,0.26)";
        ctx.fillRect(0, y, 256, 5);
      }
    });
    tileTex.wrapS = tileTex.wrapT = THREE.RepeatWrapping;
    tileTex.repeat.set(2, 2);

    const makeBannerMat = (charText, bg, border, fg) => {
      const tex = makeCanvasTex(256, 384, (ctx) => {
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, 256, 384);
        ctx.strokeStyle = border;
        ctx.lineWidth = 10;
        ctx.strokeRect(14, 14, 228, 356);
        ctx.fillStyle = fg;
        ctx.font = 'bold 124px "KaiTi","STKaiti","Noto Serif SC",serif';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(charText, 128, 174);
        ctx.font = 'bold 28px "KaiTi","Noto Serif SC",serif';
        ctx.fillText("宁石卫", 128, 286);
      });
      return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, side: THREE.DoubleSide });
    };

    const makeSignMat = (titleText) => {
      const tex = makeCanvasTex(320, 96, (ctx) => {
        ctx.fillStyle = "#261812";
        ctx.fillRect(0, 0, 320, 96);
        ctx.strokeStyle = "#b88a44";
        ctx.lineWidth = 6;
        ctx.strokeRect(6, 6, 308, 84);
        ctx.fillStyle = "#f0dcba";
        ctx.font = 'bold 40px "KaiTi","STKaiti","Noto Serif SC",serif';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(titleText, 160, 50);
      });
      return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.72 });
    };

    const mats = {
      brick: new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.88, metalness: 0.05 }),
      stone: new THREE.MeshStandardMaterial({ color: 0x5c616a, roughness: 0.9, metalness: 0.04 }),
      roof: new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.72, metalness: 0.08 }),
      snow: new THREE.MeshStandardMaterial({ color: 0xdfe7f0, roughness: 0.92, metalness: 0.02 }),
      mountain: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0.02, flatShading: true }),
      lacquer: new THREE.MeshStandardMaterial({ color: 0x6c1e18, roughness: 0.62, metalness: 0.06 }),
      timber: new THREE.MeshStandardMaterial({ color: 0x482f1f, roughness: 0.86, metalness: 0.04 }),
      iron: new THREE.MeshStandardMaterial({ color: 0x464d58, roughness: 0.48, metalness: 0.78 }),
      brass: new THREE.MeshStandardMaterial({ color: 0xbe9242, roughness: 0.36, metalness: 0.84 }),
      ember: new THREE.MeshStandardMaterial({ color: 0xff6e1c, emissive: 0xff5208, emissiveIntensity: 2.6, roughness: 0.4 }),
      windowWarm: new THREE.MeshStandardMaterial({ color: 0xffaa4c, emissive: 0xff8424, emissiveIntensity: 1.5, roughness: 0.5 }),
      smoke: new THREE.MeshStandardMaterial({ color: 0x4e5259, transparent: true, opacity: 0.55, roughness: 0.96, depthWrite: false }),
      lantern: new THREE.MeshStandardMaterial({ color: 0xd83a24, emissive: 0xc83218, emissiveIntensity: 1.45, roughness: 0.6 }),
      clothMing: new THREE.MeshStandardMaterial({ color: 0x7b231c, roughness: 0.82, metalness: 0.1 }),
      clothCiv: new THREE.MeshStandardMaterial({ color: 0x5e5348, roughness: 0.88, metalness: 0.04 }),
      skin: new THREE.MeshStandardMaterial({ color: 0xc59a7a, roughness: 0.76 }),
      scroll: new THREE.MeshStandardMaterial({ color: 0xebd9b4, emissive: 0x9b7028, emissiveIntensity: 0.55, roughness: 0.7 }),
      bannerMing: makeBannerMat("明", "#721814", "#d2a954", "#f4e2bc"),
      bannerRebel: makeBannerMat("闯", "#2c2826", "#916d3b", "#dfd0ae"),
      makeCanvasTex,
      makeSignMat,
    };

    const applyTex = (assets) => {
      if (!assets) return;
      assets.applyPBR(mats.timber, "wood", 2, 2);
      assets.applyPBR(mats.iron, "iron", 2, 2);
    };
    if (window.MING_ASSETS) {
      if (window.MING_ASSETS.ready) applyTex(window.MING_ASSETS);
      window.MING_ASSETS.onReady(applyTex);
    }
    return mats;
  }

  function buildSweptMingRoof(THREE, mats, w, d, h, overhang = 0.65, upturn = 0.36) {
    const g = new THREE.Group();
    const fw = w + overhang * 2;
    const fd = d + overhang * 2;
    const ridgeHalf = Math.max(0.35, fw * 0.5 - fd * 0.28);
    const nx = 10, nz = 8, thick = 0.15;

    const ry = (u, v) => {
      const x = u * fw * 0.5, z = v * fd * 0.5;
      const dx = Math.max(0, Math.abs(x) - ridgeHalf);
      const dist = Math.max(dx / Math.max(0.01, fw * 0.5 - ridgeHalf), Math.abs(z) / (fd * 0.5));
      const slope = Math.pow(1 - Math.min(1, dist), 1.45) * h;
      const corner = Math.pow(Math.abs(u), 2.0) * Math.pow(Math.abs(v), 2.0);
      return slope + corner * upturn;
    };

    const pos = [], uvs = [], gT = [], gB = [];
    for (let iz = 0; iz <= nz; iz++) {
      const rT = [], rB = [], v = (iz / nz) * 2 - 1;
      for (let ix = 0; ix <= nx; ix++) {
        const u = (ix / nx) * 2 - 1;
        const x = u * fw * 0.5, z = v * fd * 0.5, y = ry(u, v);
        rT.push([x, y, z]);
        rB.push([x, y - thick, z]);
      }
      gT.push(rT);
      gB.push(rB);
    }
    const quad = (a, b, c, d2, u0, v0, u1, v1) => {
      pos.push(...a, ...b, ...c, ...a, ...c, ...d2);
      uvs.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
    };
    for (let iz = 0; iz < nz; iz++) {
      for (let ix = 0; ix < nx; ix++) {
        const u0 = (ix / nx) * 3, u1 = ((ix + 1) / nx) * 3, v0 = (iz / nz) * 2, v1 = ((iz + 1) / nz) * 2;
        quad(gT[iz][ix], gT[iz + 1][ix], gT[iz + 1][ix + 1], gT[iz][ix + 1], u0, v0, u1, v1);
        quad(gB[iz][ix], gB[iz][ix + 1], gB[iz + 1][ix + 1], gB[iz + 1][ix], u0, v0, u1, v1);
      }
    }
    for (let ix = 0; ix < nx; ix++) {
      quad(gB[nz][ix], gB[nz][ix + 1], gT[nz][ix + 1], gT[nz][ix], 0, 0, 1, 0.2);
      quad(gB[0][ix + 1], gB[0][ix], gT[0][ix], gT[0][ix + 1], 0, 0, 1, 0.2);
    }
    for (let iz = 0; iz < nz; iz++) {
      quad(gB[iz][0], gB[iz + 1][0], gT[iz + 1][0], gT[iz][0], 0, 0, 1, 0.2);
      quad(gB[iz + 1][nx], gB[iz][nx], gT[iz][nx], gT[iz + 1][nx], 0, 0, 1, 0.2);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mats.roof);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);

    const ridge = new THREE.Mesh(new THREE.BoxGeometry(ridgeHalf * 2 + 0.24, 0.22, 0.24), mats.roof);
    ridge.position.y = h + 0.08;
    const snow = new THREE.Mesh(new THREE.BoxGeometry(ridgeHalf * 1.9, 0.08, 0.26), mats.snow);
    snow.position.y = h + 0.2;
    g.add(ridge, snow);
    return g;
  }

  /**
   * Global Late Ming Frontier Fortress Backdrop replacing upstream Eb() (cranes, ships, containers, modern skyline)
   */
  window.buildMingBackdrop = function (i, opts = {}) {
    const THREE = opts.THREE || i.THREE || (window.__G && window.__G.THREE);
    const mats = createMingMatsFor(THREE, i);
    const s = new THREE.Group();
    s.name = "backdrop";

    const animatedBanners = [];
    const wolfSmokes = [];
    const watchtowers = [];
    const beacons = [];

    // 1. Crenellated Ming Frontier Fortress Walls (边墙垛口) replacing distant harbor horizon
    const addCrenellatedWall = (x0, z0, x1, z1, h = 6.8, thick = 2.2) => {
      const dx = x1 - x0, dz = z1 - z0;
      const len = Math.hypot(dx, dz);
      const ang = Math.atan2(dx, dz);
      const wg = new THREE.Group();
      wg.position.set((x0 + x1) * 0.5, 0, (z0 + z1) * 0.5);
      wg.rotation.y = ang;

      const body = new THREE.Mesh(new THREE.BoxGeometry(thick, h, len), mats.brick);
      body.position.y = h * 0.5;
      body.receiveShadow = true;
      wg.add(body);

      const coping = new THREE.Mesh(new THREE.BoxGeometry(thick + 0.28, 0.24, len + 0.2), mats.stone);
      coping.position.y = h + 0.1;
      wg.add(coping);

      const snowStrip = new THREE.Mesh(new THREE.BoxGeometry(thick * 0.68, 0.08, len), mats.snow);
      snowStrip.position.y = h + 0.24;
      wg.add(snowStrip);

      // Merlons (女墙垛口)
      const step = 2.4;
      const count = Math.floor(len / step);
      for (let k = 0; k < count; k++) {
        const lz = -len * 0.5 + (k + 0.5) * step;
        const merlon = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.95, 1.45), mats.brick);
        merlon.position.set(-thick * 0.34, h + 0.68, lz);
        wg.add(merlon);
      }
      // Stone buttresses (马面墩台)
      for (let k = 1; k < Math.floor(len / 14); k++) {
        const lz = -len * 0.5 + k * 14;
        const pier = new THREE.Mesh(new THREE.BoxGeometry(thick + 1.3, h + 0.2, 2.8), mats.stone);
        pier.position.set(0, (h + 0.2) * 0.5, lz);
        wg.add(pier);
      }
      s.add(wg);
    };

    // East perimeter split around dock gate z=17..25 so Ming ferry skiff docks outside the water-gate
    addCrenellatedWall(35.5, -45, 35.5, 16.2, 6.8, 2.2);
    addCrenellatedWall(35.5, 25.8, 35.5, 45, 6.8, 2.2);
    addCrenellatedWall(-46, -45, 36.5, -45, 7.0, 2.4);
    addCrenellatedWall(-46, 45, 36.5, 45, 7.0, 2.4);
    addCrenellatedWall(-46, -45, -46, 45, 7.0, 2.4);

    // 2. Three Towering Double-Eave Ming Arrow Watchtowers (重檐箭楼) in former crane & ship sightlines
    const addArrowWatchtower = (x, z, rotY) => {
      const tg = new THREE.Group();
      tg.position.set(x, 0, z);
      tg.rotation.y = rotY;

      // Battered masonry citadel plinth
      const base = new THREE.Mesh(new THREE.BoxGeometry(10.5, 8.6, 8.8), mats.brick);
      base.position.y = 4.3;
      tg.add(base);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.42, 9.3), mats.stone);
      trim.position.y = 8.6;
      tg.add(trim);

      // Crimson lacquered 2nd-story timber hall + colonnade pillars
      const hall = new THREE.Mesh(new THREE.BoxGeometry(8.6, 4.2, 6.8), mats.lacquer);
      hall.position.y = 10.9;
      tg.add(hall);
      for (const px of [-4.1, -1.4, 1.4, 4.1]) {
        for (const pz of [-3.3, 3.3]) {
          const col = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 4.3, 8), mats.lacquer);
          col.position.set(px, 10.9, pz);
          tg.add(col);
        }
      }
      // Glowing amber arrow slits (箭窗灯火) on front & back faces
      for (const sx of [-2.6, 0, 2.6]) {
        for (const rowY of [5.8, 10.8]) {
          const slit = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.05, 8.95), mats.windowWarm);
          slit.position.set(sx, rowY, 0);
          tg.add(slit);
        }
      }
      // Lower & upper swept Ming roofs (重檐歇山顶)
      const lowerRoof = buildSweptMingRoof(THREE, mats, 9.6, 7.6, 1.85, 0.95, 0.52);
      lowerRoof.position.y = 13.05;
      tg.add(lowerRoof);

      const upperHall = new THREE.Mesh(new THREE.BoxGeometry(6.4, 2.5, 4.8), mats.lacquer);
      upperHall.position.y = 15.1;
      tg.add(upperHall);

      const upperRoof = buildSweptMingRoof(THREE, mats, 7.2, 5.4, 2.15, 0.85, 0.56);
      upperRoof.position.y = 16.35;
      tg.add(upperRoof);

      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.22, 1.15, 8), mats.brass);
      spire.position.y = 19.0;
      tg.add(spire);

      // Pair of Ming war banners atop watchtower rampart (keep separate for wind animation)
      for (const sx of [-3.8, 3.8]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 4.8, 8), mats.timber);
        pole.position.set(sx, 11.0, 4.2);
        const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 2.4, 4, 2), mats.bannerMing);
        flag.position.set(sx + 0.82, 12.1, 4.2);
        flag.userData.__noMerge = true;
        tg.add(pole, flag);
        animatedBanners.push(flag);
      }

      s.add(tg);
      watchtowers.push(tg);
    };

    addArrowWatchtower(37.5, -14.5, -Math.PI * 0.5);
    addArrowWatchtower(37.5, 9.5, -Math.PI * 0.5);
    addArrowWatchtower(-6.0, -46.5, 0);

    // 3. Four Tall Stone Beacon Fire Towers (烽火台) with burning fire baskets & soft wispy Sprite wolf-smoke
    const smokeTex = mats.makeCanvasTex(64, 64, (ctx) => {
      const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
      g.addColorStop(0, "rgba(180,185,192,0.52)");
      g.addColorStop(0.55, "rgba(120,126,136,0.22)");
      g.addColorStop(1, "rgba(80,86,96,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 64, 64);
    });
    const smokeSpriteMat = new THREE.SpriteMaterial({
      map: smokeTex, transparent: true, opacity: 0.6, depthWrite: false
    });

    const addBeaconTower = (x, z, h = 14.5) => {
      const bg = new THREE.Group();
      bg.position.set(x, 0, z);
      const body = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 3.6, h, 4), mats.brick);
      body.rotation.y = Math.PI * 0.25;
      body.position.y = h * 0.5;
      bg.add(body);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.55, 4.2), mats.stone);
      cap.position.y = h + 0.25;
      bg.add(cap);
      const ironCage = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.55, 0.75, 8), mats.iron);
      ironCage.position.y = h + 1.05;
      const fireCore = new THREE.Mesh(new THREE.DodecahedronGeometry(0.68, 0), mats.ember);
      fireCore.position.y = h + 1.45;
      bg.add(ironCage, fireCore);

      for (let pi = 0; pi < 5; pi++) {
        const puff = new THREE.Sprite(smokeSpriteMat);
        puff.scale.setScalar(2.4 + pi * 0.75);
        puff.position.set(0, h + 2.2 + pi * 2.1, 0);
        bg.add(puff);
        wolfSmokes.push({ mesh: puff, baseY: h + 2.0, idx: pi, phase: x * 0.13 + pi * 1.1 });
      }
      s.add(bg);
      beacons.push(bg);
    };

    addBeaconTower(56, -34, 15.0);
    addBeaconTower(58, 28, 13.5);
    addBeaconTower(-54, -40, 14.0);
    addBeaconTower(16, 56, 13.0);

    // 4. Soft Organic Misty Northern Frontier Mountain Ridges (燕山辽东远山 — NO blocky white cones!)
    const addMountainRidge = (x, z, rx, rz, height, seed) => {
      const geo = new THREE.SphereGeometry(1.0, 14, 7, 0, Math.PI * 2, 0, Math.PI * 0.5);
      const pos = geo.attributes.position;
      const col = new Float32Array(pos.count * 3);
      for (let k = 0; k < pos.count; k++) {
        let vx = pos.getX(k), vy = pos.getY(k), vz = pos.getZ(k);
        const ridgeNoise = 0.78 + 0.22 * Math.sin(vx * 3.4 + seed) + 0.16 * Math.cos(vz * 2.9 - seed * 1.3);
        const yScaled = Math.max(0, vy * height * ridgeNoise);
        const hNorm = Math.min(1, yScaled / Math.max(1, height));
        pos.setXYZ(k, vx * rx * (1 + 0.12 * Math.sin(seed + k)), yScaled, vz * rz * (1 + 0.12 * Math.cos(seed + k)));
        // Dark slate foothills fading into subtle misty grey frost at upper ridge (blends with night fog)
        const frost = Math.max(0, Math.min(1, (hNorm - 0.55) * 1.6)) * 0.16;
        col[k * 3] = 0.08 + hNorm * 0.07 + frost;
        col[k * 3 + 1] = 0.095 + hNorm * 0.08 + frost;
        col[k * 3 + 2] = 0.125 + hNorm * 0.09 + frost;
      }
      geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
      geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, mats.mountain);
      m.position.set(x, -1.5, z);
      m.rotation.y = seed;
      s.add(m);
    };

    for (let k = 0; k < 20; k++) {
      const a = (k / 20) * Math.PI * 2;
      const dist = 115 + (k % 3) * 16;
      addMountainRidge(Math.cos(a) * dist, Math.sin(a) * dist, 28 + (k % 3) * 8, 18 + (k % 2) * 5, 13 + (k % 4) * 3.2, k * 1.7);
    }
    for (let k = 0; k < 22; k++) {
      const a = ((k + 0.5) / 22) * Math.PI * 2;
      const dist = 165 + (k % 2) * 24;
      addMountainRidge(Math.cos(a) * dist, Math.sin(a) * dist, 38 + (k % 3) * 9, 24 + (k % 2) * 6, 19 + (k % 4) * 3.8, k * 2.9);
    }

    // 5. Traditional Ming Black-Awning Ferry Skiff (乌篷木船) at dock (31.5, -1.6, 21)
    const boatBase = new THREE.Vector3(31.5, -1.6, 21);
    if (opts.showcase) boatBase.set(24, 0.34, 15);
    const boatGrp = new THREE.Group();
    boatGrp.userData.__noMerge = true;
    boatGrp.position.copy(boatBase);
    boatGrp.rotation.y = -Math.PI * 0.5;
    const hullGrp = new THREE.Group();
    boatGrp.add(hullGrp);

    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.68, 6.6), mats.timber);
    hull.position.y = 0.34;
    const prow = new THREE.Mesh(new THREE.ConeGeometry(1.02, 1.5, 4), mats.timber);
    prow.rotation.y = Math.PI * 0.25;
    prow.rotation.x = Math.PI * 0.5;
    prow.position.set(0, 0.42, 3.85);
    const awning = new THREE.Mesh(new THREE.CylinderGeometry(1.04, 1.04, 3.1, 10, 1, true, -Math.PI * 0.5, Math.PI), mats.roof);
    awning.rotation.x = Math.PI * 0.5;
    awning.rotation.z = Math.PI * 0.5;
    awning.scale.set(0.75, 1, 1);
    awning.position.set(0, 0.72, -0.2);
    const bowPost = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.3, 6), mats.timber);
    bowPost.position.set(0.45, 1.05, 2.3);
    const bowLantern = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), mats.lantern);
    bowLantern.position.set(0.45, 1.55, 2.3);
    hullGrp.add(hull, prow, awning, bowPost, bowLantern);
    s.add(boatGrp);

    let gulls = null;
    if (typeof opts.wb === "function") {
      try {
        const pbState = opts.pb ? opts.pb() : { uTime: { value: 0 } };
        gulls = opts.wb(i, pbState.uTime, 12);
        s.add(gulls);
      } catch {}
    }

    i.scene.add(s);
    // Merge all ~320 static walls, merlons, watchtowers, beacons & mountains into ~10 draw calls!
    mergeGroupByMaterial(THREE, s, false);
    const colliders = [];
    if (!opts.showcase && i.physics && i.physics.addBox) {
      colliders.push(i.physics.addBox([30.25, -1.7, 17.4], [32.8, -0.7, 24.6], { surface: "wood", tag: "backdrop", noNav: true }));
    }

    let tAcc = 0;
    function update(dt) {
      tAcc += dt || 0;
      for (const b of animatedBanners) {
        b.rotation.y = Math.sin(tAcc * 2.4 + b.position.x) * 0.16;
      }
      for (const ws of wolfSmokes) {
        const cyc = ((tAcc * 0.28 + ws.phase) % 1 + 1) % 1;
        ws.mesh.position.y = ws.baseY + cyc * 11.5;
        ws.mesh.position.x = Math.sin(tAcc * 0.9 + ws.phase) * 0.7 - cyc * 2.4;
        ws.mesh.scale.setScalar(0.8 + cyc * 1.45);
      }
      boatGrp.position.y = boatBase.y + (opts.showcase ? 0 : 0.05 * Math.sin(tAcc * 1.15));
      hullGrp.rotation.x = 0.04 * Math.sin(tAcc * 0.9);
      hullGrp.rotation.z = 0.02 * Math.sin(tAcc * 1.3 + 2);
    }
    update(0);

    window.__MING_BACKDROP_INFO = {
      hasCrane: false,
      hasShip: false,
      mingLandmarks: true,
      watchtowers: watchtowers.length,
      beacons: beacons.length,
    };

    return {
      update,
      root: s,
      boat: boatGrp,
      crane: null,
      ship: null,
      skyline: null,
      gulls,
      lamps: null,
      colliders,
      spreader: null,
      boatBase,
      extractionPoint: opts.W ? new opts.W(30, 0, 20) : new THREE.Vector3(30, 0, 20),
      shipName: "南门渡口乌篷船",
      craneId: "宁石卫箭楼",
      stats: { tris: 4200, drawCalls: 48 },
    };
  };
})();

window.installMingWorldDress = function (G) {
  if (!G || G.__mingWorldInstalled) return;
  G.__mingWorldInstalled = true;
  const THREE = G.THREE;

  let dressRoot = null;
  let snowPoints = null;
  let snowPos = null;
  const banners = [];
  const relicMeshes = [];
  const npcRigs = [];

  function makeCanvasTex(w, h, drawFn) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d");
    drawFn(ctx, w, h);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  let mingMats = null;
  function getMingMats() {
    if (mingMats) return mingMats;
    const brickTex = makeCanvasTex(256, 256, (ctx) => {
      ctx.fillStyle = "#484d54";
      ctx.fillRect(0, 0, 256, 256);
      for (let r = 0; r < 8; r++) {
        const off = (r % 2) * 32;
        for (let c = -1; c <= 4; c++) {
          const v = 90 + ((r * 13 + c * 29) % 28);
          ctx.fillStyle = `rgb(${v - 4},${v},${v + 7})`;
          ctx.fillRect(c * 64 + off + 2, r * 32 + 2, 60, 28);
        }
      }
    });
    brickTex.wrapS = brickTex.wrapT = THREE.RepeatWrapping;
    brickTex.repeat.set(2, 2);

    const tileTex = makeCanvasTex(256, 256, (ctx) => {
      ctx.fillStyle = "#262c34";
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 10; i++) {
        const x = i * 25.6;
        const g = ctx.createLinearGradient(x, 0, x + 25.6, 0);
        g.addColorStop(0, "#1c2026");
        g.addColorStop(0.5, "#49525e");
        g.addColorStop(1, "#1c2026");
        ctx.fillStyle = g;
        ctx.fillRect(x, 0, 25.6, 256);
      }
      for (let y = 0; y < 256; y += 28) {
        ctx.fillStyle = "rgba(220,228,238,0.26)";
        ctx.fillRect(0, y, 256, 5);
      }
    });
    tileTex.wrapS = tileTex.wrapT = THREE.RepeatWrapping;
    tileTex.repeat.set(2, 2);

    const makeBannerMat = (charText, bg, border, fg) => {
      const tex = makeCanvasTex(256, 384, (ctx) => {
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, 256, 384);
        ctx.strokeStyle = border;
        ctx.lineWidth = 10;
        ctx.strokeRect(14, 14, 228, 356);
        ctx.fillStyle = fg;
        ctx.font = 'bold 124px "KaiTi","STKaiti","Noto Serif SC",serif';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(charText, 128, 174);
        ctx.font = 'bold 28px "KaiTi","Noto Serif SC",serif';
        ctx.fillText("宁石卫", 128, 286);
      });
      return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, side: THREE.DoubleSide });
    };

    const makeSignMat = (titleText) => {
      const tex = makeCanvasTex(320, 96, (ctx) => {
        ctx.fillStyle = "#261812";
        ctx.fillRect(0, 0, 320, 96);
        ctx.strokeStyle = "#b88a44";
        ctx.lineWidth = 6;
        ctx.strokeRect(6, 6, 308, 84);
        ctx.fillStyle = "#f0dcba";
        ctx.font = 'bold 40px "KaiTi","STKaiti","Noto Serif SC",serif';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(titleText, 160, 50);
      });
      return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.72 });
    };

    mingMats = {
      brick: new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.88, metalness: 0.05 }),
      stone: new THREE.MeshStandardMaterial({ color: 0x5d626a, roughness: 0.9, metalness: 0.04 }),
      roof: new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.72, metalness: 0.08 }),
      snow: new THREE.MeshStandardMaterial({ color: 0xdfe7f0, roughness: 0.92, metalness: 0.02 }),
      lacquer: new THREE.MeshStandardMaterial({ color: 0x722019, roughness: 0.6, metalness: 0.06 }),
      timber: new THREE.MeshStandardMaterial({ color: 0x4b3121, roughness: 0.86, metalness: 0.04 }),
      iron: new THREE.MeshStandardMaterial({ color: 0x4f5662, roughness: 0.42, metalness: 0.82 }),
      brass: new THREE.MeshStandardMaterial({ color: 0xc99c46, roughness: 0.34, metalness: 0.86 }),
      ember: new THREE.MeshStandardMaterial({ color: 0xff6e1c, emissive: 0xff5208, emissiveIntensity: 2.2, roughness: 0.4 }),
      lantern: new THREE.MeshStandardMaterial({ color: 0xde3b26, emissive: 0xd03418, emissiveIntensity: 1.5, roughness: 0.6 }),
      clothMing: new THREE.MeshStandardMaterial({ color: 0x8a2922, roughness: 0.78, metalness: 0.16 }),
      clothCiv: new THREE.MeshStandardMaterial({ color: 0x6b5f52, roughness: 0.86, metalness: 0.05 }),
      skin: new THREE.MeshStandardMaterial({ color: 0xcfa382, roughness: 0.75 }),
      scroll: new THREE.MeshStandardMaterial({ color: 0xebd9b4, emissive: 0x9b7028, emissiveIntensity: 0.55, roughness: 0.7 }),
      bannerMing: makeBannerMat("明", "#7c1a16", "#d2a954", "#f4e2bc"),
      bannerRebel: makeBannerMat("闯", "#2c2826", "#916d3b", "#dfd0ae"),
      makeSignMat,
    };
    const applyTex = (assets) => {
      if (!assets) return;
      assets.applyPBR(mingMats.timber, "wood", 2, 2);
      assets.applyPBR(mingMats.iron, "iron", 2, 2);
      assets.applyPBR(mingMats.stone, "iron", 1.5, 1.5);
    };
    if (window.MING_ASSETS) {
      if (window.MING_ASSETS.ready) applyTex(window.MING_ASSETS);
      window.MING_ASSETS.onReady(applyTex);
    }
    return mingMats;
  }

  function createMingRoof(w, d, h, overhang = 0.65, upturn = 0.36) {
    const mats = getMingMats();
    const g = new THREE.Group();
    const fw = w + overhang * 2;
    const fd = d + overhang * 2;
    const ridgeHalf = Math.max(0.35, fw * 0.5 - fd * 0.28);
    const nx = 10, nz = 8, thick = 0.14;

    const ry = (u, v) => {
      const x = u * fw * 0.5, z = v * fd * 0.5;
      const dx = Math.max(0, Math.abs(x) - ridgeHalf);
      const dist = Math.max(dx / Math.max(0.01, fw * 0.5 - ridgeHalf), Math.abs(z) / (fd * 0.5));
      const slope = Math.pow(1 - Math.min(1, dist), 1.45) * h;
      const corner = Math.pow(Math.abs(u), 2.0) * Math.pow(Math.abs(v), 2.0);
      return slope + corner * upturn;
    };

    const pos = [], uvs = [], gT = [], gB = [];
    for (let iz = 0; iz <= nz; iz++) {
      const rT = [], rB = [], v = (iz / nz) * 2 - 1;
      for (let ix = 0; ix <= nx; ix++) {
        const u = (ix / nx) * 2 - 1;
        const x = u * fw * 0.5, z = v * fd * 0.5, y = ry(u, v);
        rT.push([x, y, z]);
        rB.push([x, y - thick, z]);
      }
      gT.push(rT);
      gB.push(rB);
    }
    const quad = (a, b, c, d2, u0, v0, u1, v1) => {
      pos.push(...a, ...b, ...c, ...a, ...c, ...d2);
      uvs.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
    };
    for (let iz = 0; iz < nz; iz++) {
      for (let ix = 0; ix < nx; ix++) {
        const u0 = (ix / nx) * 3, u1 = ((ix + 1) / nx) * 3, v0 = (iz / nz) * 2, v1 = ((iz + 1) / nz) * 2;
        quad(gT[iz][ix], gT[iz + 1][ix], gT[iz + 1][ix + 1], gT[iz][ix + 1], u0, v0, u1, v1);
        quad(gB[iz][ix], gB[iz][ix + 1], gB[iz + 1][ix + 1], gB[iz + 1][ix], u0, v0, u1, v1);
      }
    }
    for (let ix = 0; ix < nx; ix++) {
      quad(gB[nz][ix], gB[nz][ix + 1], gT[nz][ix + 1], gT[nz][ix], 0, 0, 1, 0.2);
      quad(gB[0][ix + 1], gB[0][ix], gT[0][ix], gT[0][ix + 1], 0, 0, 1, 0.2);
    }
    for (let iz = 0; iz < nz; iz++) {
      quad(gB[iz][0], gB[iz + 1][0], gT[iz + 1][0], gT[iz][0], 0, 0, 1, 0.2);
      quad(gB[iz + 1][nx], gB[iz][nx], gT[iz][nx], gT[iz + 1][nx], 0, 0, 1, 0.2);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mats.roof);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);

    const ridge = new THREE.Mesh(new THREE.BoxGeometry(ridgeHalf * 2 + 0.24, 0.22, 0.24), mats.roof);
    ridge.position.y = h + 0.08;
    const snow = new THREE.Mesh(new THREE.BoxGeometry(ridgeHalf * 1.9, 0.08, 0.26), mats.snow);
    snow.position.y = h + 0.2;
    g.add(ridge, snow);
    return g;
  }

  function createPaifang(x, y, z, rotY, titleText) {
    const mats = getMingMats();
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;

    const cols = [[-4.4, 4.8], [-1.8, 6.0], [1.8, 6.0], [4.4, 4.8]];
    for (const [cx, ch] of cols) {
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.88, 1.32), mats.stone);
      plinth.position.set(cx, 0.44, 0);
      const drumL = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.28, 0.22, 12), mats.stone);
      drumL.rotation.z = Math.PI * 0.5;
      drumL.position.set(cx, 0.42, 0.68);
      const drumR = drumL.clone();
      drumR.position.z = -0.68;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.25, ch, 12), mats.stone);
      col.position.set(cx, ch * 0.5 + 0.35, 0);
      col.castShadow = true;
      g.add(plinth, drumL, drumR, col);
    }
    for (const ly of [4.3, 5.45]) {
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.34, 0.38), mats.stone);
      lintel.position.set(0, ly, 0);
      g.add(lintel);
    }
    for (const sx of [-1, 1]) {
      const sl = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.3, 0.34), mats.stone);
      sl.position.set(sx * 3.1, 4.2, 0);
      g.add(sl);
    }
    const plaque = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.78, 0.24), mats.makeSignMat(titleText));
    plaque.position.set(0, 4.88, 0);
    g.add(plaque);

    const cRoof = createMingRoof(4.0, 1.4, 1.05, 0.45, 0.28);
    cRoof.position.set(0, 6.25, 0);
    g.add(cRoof);
    for (const sx of [-1, 1]) {
      const sRoof = createMingRoof(2.7, 1.25, 0.85, 0.35, 0.22);
      sRoof.position.set(sx * 3.1, 5.0, 0);
      g.add(sRoof);
    }
    return g;
  }

  function createCannon(x, y, z, rotY) {
    const mats = getMingMats();
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    const realCannon = window.MING_ASSETS && window.MING_ASSETS.ready ? window.MING_ASSETS.getModelClone("cannon") : null;
    if (realCannon) {
      g.add(realCannon);
      return g;
    }
    const bed = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.32, 1.85), mats.timber);
    bed.position.y = 0.46;
    g.add(bed);
    for (const sx of [-0.52, 0.52]) {
      for (const sz of [-0.52, 0.52]) {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.14, 14), mats.timber);
        w.rotation.z = Math.PI * 0.5;
        w.position.set(sx, 0.3, sz);
        g.add(w);
      }
    }
    const prof = [[0, 0], [0.15, 0.05], [0.21, 0.28], [0.17, 1.1], [0.19, 1.15], [0.15, 1.85], [0.21, 2.08], [0.09, 2.08]];
    const bGeo = new THREE.LatheGeometry(prof.map((p) => new THREE.Vector2(p[0], p[1])), 16);
    bGeo.rotateX(-Math.PI * 0.5);
    const barrel = new THREE.Mesh(bGeo, mats.iron);
    barrel.position.set(0, 0.76, 0.72);
    barrel.rotation.x = -0.06;
    barrel.castShadow = true;
    g.add(barrel);
    return g;
  }

  let glowTex = null;
  let warmGlowSpriteMat = null;
  function addWarmGlowSprite(parent, x, y, z, scale = 1.6, opacity = 0.55) {
    if (!glowTex) {
      glowTex = makeCanvasTex(64, 64, (ctx) => {
        const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
        g.addColorStop(0, "rgba(255,165,68,0.95)");
        g.addColorStop(0.45, "rgba(255,105,32,0.42)");
        g.addColorStop(1, "rgba(255,80,10,0)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 64, 64);
      });
      warmGlowSpriteMat = new THREE.SpriteMaterial({
        map: glowTex,
        transparent: true,
        opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
    }
    const sp = new THREE.Sprite(warmGlowSpriteMat);
    sp.position.set(x, y, z);
    sp.scale.setScalar(scale);
    sp.userData.__noMerge = true;
    parent.add(sp);
    return sp;
  }

  function createLantern(x, y, z) {
    const mats = getMingMats();
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 3.2, 8), mats.timber);
    post.position.set(-0.28, -1.6, 0);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.07, 0.07), mats.timber);
    arm.position.set(-0.04, 0.04, 0);
    g.add(post, arm);

    const realLantern = window.MING_ASSETS && window.MING_ASSETS.ready ? window.MING_ASSETS.getModelClone("lantern") : null;
    if (realLantern) {
      realLantern.position.set(0.18, 0.02, 0);
      const flame = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), mats.ember);
      flame.position.set(0.18, -0.22, 0);
      g.add(realLantern, flame);
    } else {
      const prof = [[0, -0.22], [0.16, -0.18], [0.22, 0], [0.16, 0.18], [0, 0.22]];
      const lGeo = new THREE.LatheGeometry(prof.map((p) => new THREE.Vector2(p[0], p[1])), 12);
      const body = new THREE.Mesh(lGeo, mats.lantern);
      body.position.set(0.18, -0.22, 0);
      g.add(body);
    }
    // Lightweight additive glow halo instead of heavy per-lantern PointLight!
    addWarmGlowSprite(g, 0.18, -0.22, 0, 1.85);
    return g;
  }

  function createCourtyardCluster(x, y, z, rotY = 0) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    const assets = window.MING_ASSETS;
    if (assets && assets.ready) {
      const crate = assets.getModelClone("crate");
      const b1 = assets.getModelClone("barrel");
      const b2 = assets.getModelClone("barrel");
      if (crate) { crate.position.set(0, 0, 0); g.add(crate); }
      if (b1) { b1.position.set(0.68, 0, 0.25); g.add(b1); }
      if (b2) { b2.position.set(-0.62, 0, 0.35); b2.rotation.y = 1.1; g.add(b2); }
    }
    return g;
  }

  function createBrazier(x, y, z, withLight = false) {
    const mats = getMingMats();
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.58, 0.85, 8), mats.stone);
    stand.position.y = 0.425;
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.42, 0.45, 12), mats.iron);
    bowl.position.y = 0.98;
    const coal = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), mats.ember);
    coal.scale.set(1, 0.48, 1);
    coal.position.y = 1.15;
    g.add(stand, bowl, coal);
    if (withLight) {
      const fl = new THREE.PointLight(0xff6b1a, 7.5, 22, 1.5);
      fl.position.y = 1.75;
      g.add(fl);
    } else {
      addWarmGlowSprite(g, 0, 1.45, 0, 2.2);
    }
    return g;
  }

  function createBanner(x, y, z, rotY, isMing = true) {
    const mats = getMingMats();
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 4.2, 8), mats.timber);
    pole.position.y = 2.1;
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 2.0, 4, 2), isMing ? mats.bannerMing : mats.bannerRebel);
    flag.position.set(0.7, 3.05, 0);
    flag.userData.__noMerge = true;
    banners.push(flag);
    g.add(pole, flag);
    return g;
  }

  function createBattleAltarRing(x, y, z) {
    const mats = getMingMats();
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const ring = new THREE.Mesh(new THREE.RingGeometry(4.2, 4.85, 24), mats.stone);
    ring.rotation.x = -Math.PI * 0.5;
    ring.position.y = 0.03;
    const innerRing = new THREE.Mesh(new THREE.RingGeometry(1.8, 2.15, 20), mats.brass);
    innerRing.rotation.x = -Math.PI * 0.5;
    innerRing.position.y = 0.035;
    g.add(ring, innerRing);
    return g;
  }

  function createNPC(x, y, z, rotY, role = "zhou") {
    if (typeof window.buildMingCharacter === "function") {
      const charRig = window.buildMingCharacter(role, 1.0);
      charRig.position.set(x, y, z);
      charRig.rotation.y = rotY;
      charRig.userData.__noMerge = true;
      npcRigs.push({ obj: charRig, baseRotY: rotY, role, phase: Math.random() * 6.28 });
      return charRig;
    }
    const mats = getMingMats();
    const g = new THREE.Group();
    g.userData.__noMerge = true;
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    const isOff = role === "lu";
    const cMat = isOff ? mats.clothMing : mats.clothCiv;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.27, 0.95, 10), cMat);
    body.position.y = 0.85;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.148, 12, 10), mats.skin);
    head.position.y = 1.48;
    g.add(body, head);
    return g;
  }

  function createRelicPedestal(relic) {
    const mats = getMingMats();
    const g = new THREE.Group();
    g.position.set(relic.x, relic.y || 0, relic.z);
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.14, 0.52), mats.stone);
    plinth.position.y = 0.07;
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.72, 0.42), mats.timber);
    legL.position.set(-0.24, 0.48, 0);
    const legR = legL.clone();
    legR.position.x = 0.24;
    const apron = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.22, 0.32), mats.timber);
    apron.position.y = 0.68;
    const topBoard = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.07, 0.54), mats.timber);
    topBoard.position.y = 0.84;
    const clothRunner = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.02, 0.56), mats.lacquer);
    clothRunner.position.y = 0.88;
    const paper = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.025, 0.22), mats.scroll);
    paper.position.y = 0.9;
    paper.rotation.y = 0.25;
    const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.36, 10), mats.brass);
    roller.rotation.z = Math.PI * 0.5;
    roller.rotation.y = 0.25;
    roller.position.set(0.03, 0.915, 0.1);
    g.add(plinth, legL, legR, apron, topBoard, clothRunner, paper, roller);
    addWarmGlowSprite(g, 0, 1.15, 0, 1.35);
    return g;
  }

  function initSnow() {
    if (snowPoints) return;
    const snowTex = makeCanvasTex(64, 64, (ctx) => {
      const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 28);
      g.addColorStop(0, "rgba(244,248,255,0.95)");
      g.addColorStop(1, "rgba(220,232,245,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 64, 64);
    });
    const count = 820;
    snowPos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      snowPos[i * 3] = (Math.random() - 0.5) * 56;
      snowPos[i * 3 + 1] = Math.random() * 22;
      snowPos[i * 3 + 2] = (Math.random() - 0.5) * 56;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(snowPos, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xeaf1fa,
      map: snowTex,
      size: 0.24,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      alphaTest: 0.04,
    });
    snowPoints = new THREE.Points(geo, mat);
    snowPoints.frustumCulled = false;
    G.scene.add(snowPoints);
  }

  function repaletteChapterScene(root, ch) {
    if (!root) return;
    const visitedMats = new Set();
    root.traverse((obj) => {
      if (!obj.isMesh || !obj.material) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (visitedMats.has(m)) continue;
        visitedMats.add(m);
        if (m.emissive && (m.emissive.r + m.emissive.g + m.emissive.b) > 0.12) {
          if (m.emissive.b > m.emissive.r * 1.05 || m.emissive.g > m.emissive.r * 1.15) {
            m.emissive.setHex(ch === 4 ? 0xff6218 : 0xd97a2e);
          }
        }
        if (m.color && !m.map) {
          if (m.color.b > m.color.r * 1.15 || (m.color.g > m.color.r * 1.4 && m.color.b > 0.35)) {
            if (m.isMeshBasicMaterial) {
              m.color.setHex(0xc87a2a);
            } else {
              m.color.setHex(m.transparent ? 0x3b2618 : 0x454a52);
            }
          }
        }
      }
    });
  }

  function dressChapter(ch) {
    if (dressRoot && dressRoot.parent) dressRoot.parent.remove(dressRoot);
    banners.length = 0;
    relicMeshes.length = 0;
    npcRigs.length = 0;

    dressRoot = new THREE.Group();
    dressRoot.name = "ming_dress_root";
    G.scene.add(dressRoot);

    const add = (m) => { dressRoot.add(m); return m; };

    if (ch === 1) {
      add(createPaifang(-14.0, 0, 6.0, 1.57, "宁 石 卫"));
      add(createMingRoof(12.2, 2.5, 1.65, 0.55, 0.35)).position.set(-14.5, 5.18, -3.5);
      add(createMingRoof(12.2, 2.5, 1.65, 0.55, 0.35)).position.set(-14.5, 5.18, 15.5);
      add(createLantern(-24.0, 3.2, 2.2));
      add(createLantern(-24.0, 3.2, 9.8));
      add(createLantern(-10.0, 3.2, 2.2));
      add(createBrazier(-15.5, 0, 1.5, true));
      add(createBrazier(-15.5, 0, 10.5, true));
      add(createBanner(-14.0, 0, 0.4, 1.4, true));
      add(createBanner(-14.0, 0, 11.6, 1.7, true));
      add(createCourtyardCluster(-27.2, 0, 1.8, 0.4));
      add(createCourtyardCluster(-22.5, 0, 10.2, -0.5));
      add(createNPC(-25.8, 0, 2.0, -0.5, "zhou"));
      add(createNPC(-26.7, 0, 1.4, -0.4, "civ"));
      add(createNPC(-21.8, 0, 8.2, -1.9, "lu"));
    } else if (ch === 2) {
      add(createPaifang(14.5, 0, 10.5, 0.72, "宁石瓮城"));
      add(createMingRoof(31.5, 15.0, 3.2, 1.1, 0.65)).position.set(-10.0, 7.05, -20.25);
      add(createBattleAltarRing(13.5, 0, 2.0));
      add(createCannon(20.5, 0, 14.0, -0.85));
      add(createCannon(17.5, 0, 19.0, -0.9));
      add(createBrazier(17.0, 0, 13.0, true));
      add(createBrazier(12.0, 0, 8.0, true));
      add(createBanner(22.5, 0, 14.0, 0.4, true));
      add(createBanner(18.0, 0, 22.0, 0.2, true));
      add(createCourtyardCluster(21.0, 0, 17.5, 0.9));
      add(createNPC(22.0, 0, 19.0, -2.4, "lu"));
    } else if (ch === 3) {
      add(createPaifang(17.6, 0, 11.5, 0, "神机铸坊"));
      add(createMingRoof(16.0, 12.0, 2.6, 0.95, 0.5)).position.set(-12.8, 12.4, 0);
      add(createCannon(13.2, 0, 17.5, 0.25));
      add(createCannon(22.0, 0, 17.5, -0.25));
      add(createBrazier(13.4, 0, 12.5, true));
      add(createBrazier(21.8, 0, 12.5, true));
      add(createLantern(14.2, 3.4, 19.5));
      add(createLantern(21.0, 3.4, 19.5));
      add(createBanner(12.0, 0, 11.5, 0.2, true));
      add(createBanner(23.2, 0, 11.5, -0.2, true));
      add(createCourtyardCluster(14.8, 0, 19.8, 0.3));
      add(createNPC(19.8, 0, 20.4, -0.4, "zhou"));
    } else if (ch === 4) {
      add(createPaifang(-8.8, 0, 0, 1.57, "忠烈千秋"));
      add(createMingRoof(5.0, 5.0, 1.85, 0.72, 0.45)).position.set(-31.6, 4.05, -4.0);
      add(createCannon(-13.5, 0, -4.2, 1.55));
      add(createBrazier(-7.5, 0, -5.5, true));
      add(createBrazier(-7.5, 0, 5.5, true));
      add(createBrazier(13.5, 0, -9.5, false));
      add(createBrazier(13.5, 0, 9.5, false));
      add(createBanner(-8.8, 0, -6.2, 1.4, true));
      add(createBanner(-8.8, 0, 6.2, 1.7, true));
      add(createCourtyardCluster(-19.5, 0, -2.6, 0.7));
      add(createNPC(-22.5, 0, 3.5, 1.2, "zhou"));
      add(createNPC(-21.0, 0, -2.2, 1.3, "lu"));
    }

    const relics = (window.MING_NARRATIVE?.relics || []).filter((r) => r.chapter === ch);
    for (const r of relics) {
      const ped = createRelicPedestal(r);
      add(ped);
      relicMeshes.push({ relic: r, mesh: ped });
    }

    // Batch static chapter architecture (Paifang, Roofs, Braziers, Relic tables) by material!
    mergeGroupByMaterial(THREE, dressRoot, false);

    if (G.level && G.level.root) {
      repaletteChapterScene(G.level.root, ch);
    }
    initSnow();
    window.__MING_RELIC_MESHES = relicMeshes;
  }

  let lastT = performance.now();
  function tick(now) {
    requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;

    if (snowPos && snowPoints && G.camera) {
      const cx = G.camera.position.x, cz = G.camera.position.z;
      const n = snowPos.length / 3;
      for (let i = 0; i < n; i++) {
        const ix = i * 3;
        snowPos[ix] += (Math.sin(i * 0.7) * 0.65 - 1.0) * dt;
        snowPos[ix + 1] -= (2.3 + (i % 4) * 0.4) * dt;
        snowPos[ix + 2] += Math.cos(i * 0.5) * 0.45 * dt;
        if (snowPos[ix + 1] < 0) {
          snowPos[ix + 1] = 20 + Math.random() * 4;
          snowPos[ix] = cx + (Math.random() - 0.5) * 52;
          snowPos[ix + 2] = cz + (Math.random() - 0.5) * 52;
        }
        if (Math.abs(snowPos[ix] - cx) > 28) snowPos[ix] = cx + (Math.random() - 0.5) * 52;
        if (Math.abs(snowPos[ix + 2] - cz) > 28) snowPos[ix + 2] = cz + (Math.random() - 0.5) * 52;
      }
      snowPoints.geometry.attributes.position.needsUpdate = true;
    }

    for (const b of banners) {
      b.rotation.y = Math.sin(now * 0.0028 + b.position.x) * 0.14;
    }
    for (const n of npcRigs) {
      const rig = n.obj.userData && n.obj.userData.mingRig;
      if (!rig) continue;
      const t = now * 0.002 + n.phase;
      if (rig.mixer) {
        rig.mixer.update(dt);
        if (rig.headBone) {
          rig.headBone.rotation.y += Math.sin(t) * 0.18;
          rig.headBone.rotation.x += Math.sin(t * 0.7) * 0.05;
        }
        if (n.role === "lu" && rig.rArm) {
          rig.rArm.rotation.x -= 0.42 + Math.sin(t * 1.2) * 0.06;
        }
        if (rig.cloakMesh) {
          rig.cloakMesh.rotation.x = 0.08 + Math.sin(t * 1.6) * 0.05;
        }
      } else if (rig.isCivilian) {
        // Organic breathing chest rise, cautious look-around & sleeve warmth sway
        if (rig.torso) {
          rig.torso.position.y = 0.86 + Math.sin(t * 1.4) * 0.012;
          rig.torso.rotation.y = Math.sin(t * 0.55) * 0.08;
        }
        if (rig.headBone) {
          rig.headBone.rotation.y = Math.sin(t * 0.9) * 0.24;
          rig.headBone.rotation.x = Math.sin(t * 1.3) * 0.07;
        }
        if (rig.lArm) rig.lArm.rotation.x = -0.22 + Math.sin(t * 1.1) * 0.08;
        if (rig.rArm) rig.rArm.rotation.x = -0.18 + Math.cos(t * 1.1) * 0.08;
      }
    }
  }
  requestAnimationFrame(tick);

  if (window.MING_ASSETS) {
    window.MING_ASSETS.onReady(() => {
      const curCh = (G.level && G.level.chapter) || 1;
      dressChapter(curCh);
    });
  }

  G.events.on("chapter:loaded", (ev) => {
    const ch = (ev && ev.chapter) || (G.level && G.level.chapter) || 1;
    setTimeout(() => dressChapter(ch), 60);
  });

  const initCh = (G.level && G.level.chapter) || 1;
  dressChapter(initCh);
};
