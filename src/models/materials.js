import * as THREE from 'three';

/**
 * Procedural PBR CanvasTexture Material Library (Zero External Assets)
 * Generates diffuse albedo, bump, and roughness maps at startup.
 */

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

function seededRand(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function toTex(canvas, repeatX = 1, repeatY = 1, isColor = true) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function buildMingBrickTextures() {
  const [c, ctx] = makeCanvas(256, 256);
  const [bc, bctx] = makeCanvas(256, 256);
  const rand = seededRand(1644);

  // Mortar base
  ctx.fillStyle = '#4e5256';
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#303030';
  bctx.fillRect(0, 0, 256, 256);

  const rows = 8;
  const cols = 4;
  const bh = 256 / rows;
  const bw = 256 / cols;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (bw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const x = col * bw + offset;
      const y = r * bh;
      const v = Math.floor(104 + rand() * 34);
      const b = Math.floor(v + 8 + rand() * 8);
      ctx.fillStyle = `rgb(${v - 4},${v},${b})`;
      ctx.fillRect(x + 2, y + 2, bw - 4, bh - 4);

      const bv = Math.floor(175 + rand() * 60);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(x + 2, y + 2, bw - 4, bh - 4);

      // Frost/saltpeter flecks
      if (rand() < 0.35) {
        ctx.fillStyle = `rgba(215, 222, 230, ${0.12 + rand() * 0.18})`;
        ctx.fillRect(x + 4 + rand() * (bw - 18), y + 4, 10 + rand() * 14, 4 + rand() * 6);
      }
    }
  }

  return {
    map: toTex(c, 2, 2, true),
    bumpMap: toTex(bc, 2, 2, false),
  };
}

function buildRoofTileTextures() {
  const [c, ctx] = makeCanvas(256, 256);
  const [bc, bctx] = makeCanvas(256, 256);
  const rand = seededRand(1627);

  ctx.fillStyle = '#252a30';
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#404040';
  bctx.fillRect(0, 0, 256, 256);

  const cols = 10;
  const cw = 256 / cols;
  for (let i = 0; i < cols; i++) {
    const x = i * cw;
    const grad = ctx.createLinearGradient(x, 0, x + cw, 0);
    grad.addColorStop(0, '#1c2026');
    grad.addColorStop(0.45, '#3b414b');
    grad.addColorStop(0.55, '#464d58');
    grad.addColorStop(1, '#1a1e24');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, cw, 256);

    const bgrad = bctx.createLinearGradient(x, 0, x + cw, 0);
    bgrad.addColorStop(0, '#252525');
    bgrad.addColorStop(0.5, '#eaeaea');
    bgrad.addColorStop(1, '#252525');
    bctx.fillStyle = bgrad;
    bctx.fillRect(x, 0, cw, 256);
  }

  // Horizontal tile lap lines + frost in valleys
  for (let y = 0; y < 256; y += 24) {
    ctx.fillStyle = 'rgba(10, 12, 16, 0.55)';
    ctx.fillRect(0, y, 256, 3);
    bctx.fillStyle = '#181818';
    bctx.fillRect(0, y, 256, 3);

    if (rand() < 0.75) {
      ctx.fillStyle = `rgba(218, 226, 236, ${0.2 + rand() * 0.28})`;
      ctx.fillRect(0, y + 3, 256, 5);
    }
  }

  return {
    map: toTex(c, 2, 2, true),
    bumpMap: toTex(bc, 2, 2, false),
  };
}

function buildWoodTextures(baseHex, grainHex, seed = 99) {
  const [c, ctx] = makeCanvas(256, 256);
  const [bc, bctx] = makeCanvas(256, 256);
  const rand = seededRand(seed);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#909090';
  bctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 160; i++) {
    const x = rand() * 256;
    const w = 1 + rand() * 3;
    ctx.fillStyle = grainHex;
    ctx.globalAlpha = 0.08 + rand() * 0.22;
    ctx.fillRect(x, 0, w, 256);

    bctx.fillStyle = rand() > 0.5 ? '#c8c8c8' : '#585858';
    bctx.globalAlpha = 0.2;
    bctx.fillRect(x, 0, w, 256);
  }
  ctx.globalAlpha = 1;
  bctx.globalAlpha = 1;

  return {
    map: toTex(c, 1, 1, true),
    bumpMap: toTex(bc, 1, 1, false),
  };
}

function buildSnowStoneTextures() {
  const [c, ctx] = makeCanvas(512, 512);
  const [rc, rctx] = makeCanvas(512, 512);
  const rand = seededRand(164403);

  // Dark wet flagstones underneath
  ctx.fillStyle = '#4e5560';
  ctx.fillRect(0, 0, 512, 512);
  rctx.fillStyle = '#a0a0a0';
  rctx.fillRect(0, 0, 512, 512);

  const n = 8;
  const s = 512 / n;
  for (let iy = 0; iy < n; iy++) {
    for (let ix = 0; ix < n; ix++) {
      const shade = Math.floor(78 + rand() * 26);
      ctx.fillStyle = `rgb(${shade},${shade + 4},${shade + 10})`;
      ctx.fillRect(ix * s + 3, iy * s + 3, s - 6, s - 6);

      // Soft feathered snow drifts over flagstones
      if (rand() < 0.72) {
        const cx = ix * s + s * (0.25 + rand() * 0.5);
        const cy = iy * s + s * (0.25 + rand() * 0.5);
        const rad = s * (0.55 + rand() * 0.45);
        const grad = ctx.createRadialGradient(cx, cy, rad * 0.15, cx, cy, rad);
        grad.addColorStop(0, `rgba(222, 230, 240, ${0.55 + rand() * 0.3})`);
        grad.addColorStop(0.65, `rgba(210, 220, 232, ${0.28 + rand() * 0.2})`);
        grad.addColorStop(1, 'rgba(200, 212, 225, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.fill();

        rctx.fillStyle = '#e5e5e5';
        rctx.fillRect(ix * s + 4, iy * s + 4, s - 8, s - 8);
      } else {
        rctx.fillStyle = '#555555';
        rctx.fillRect(ix * s + 4, iy * s + 4, s - 8, s - 8);
      }
    }
  }

  return {
    map: toTex(c, 12, 12, true),
    roughnessMap: toTex(rc, 12, 12, false),
  };
}

function buildBrigandineTextures(clothColor, rivetColor = '#b99346') {
  const [c, ctx] = makeCanvas(128, 128);
  const [bc, bctx] = makeCanvas(128, 128);

  ctx.fillStyle = clothColor;
  ctx.fillRect(0, 0, 128, 128);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 128, 128);

  const step = 32;
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  for (let y = 0; y < 128; y += step) {
    for (let x = 0; x < 128; x += step) {
      ctx.strokeRect(x + 1, y + 1, step - 2, step - 2);
      ctx.fillStyle = rivetColor;
      ctx.beginPath();
      ctx.arc(x + step * 0.5, y + step * 0.5, 3, 0, Math.PI * 2);
      ctx.fill();

      bctx.fillStyle = '#ffffff';
      bctx.beginPath();
      bctx.arc(x + step * 0.5, y + step * 0.5, 4, 0, Math.PI * 2);
      bctx.fill();
    }
  }

  return {
    map: toTex(c, 2, 2, true),
    bumpMap: toTex(bc, 2, 2, false),
  };
}

function buildBannerTexture(charText, bgColor, borderColor, textColor) {
  const [c, ctx] = makeCanvas(256, 384);
  const rand = seededRand(777);

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 256, 384);

  // Weathering stains & soot
  for (let i = 0; i < 65; i++) {
    ctx.fillStyle = `rgba(15, 12, 10, ${0.06 + rand() * 0.16})`;
    ctx.beginPath();
    ctx.arc(rand() * 256, rand() * 384, 10 + rand() * 36, 0, Math.PI * 2);
    ctx.fill();
  }

  // Border
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 10;
  ctx.strokeRect(16, 16, 224, 352);

  // Calligraphy circle + character
  ctx.fillStyle = textColor;
  ctx.font = 'bold 124px "KaiTi", "STKaiti", "Noto Serif SC", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(charText, 128, 178);

  ctx.font = 'bold 28px "KaiTi", "Noto Serif SC", serif';
  ctx.fillText('宁石卫', 128, 290);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildSignTexture(titleText, bgHex = '#2a1d14', fgHex = '#d9c398') {
  const [c, ctx] = makeCanvas(256, 96);
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = '#7c5d37';
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 244, 84);
  ctx.fillStyle = fgHex;
  ctx.font = 'bold 38px "KaiTi", "Noto Serif SC", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(titleText, 128, 50);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

let cachedMaterials = null;

export function getMaterials() {
  if (cachedMaterials) return cachedMaterials;

  const brick = buildMingBrickTextures();
  const tile = buildRoofTileTextures();
  const darkWood = buildWoodTextures('#332318', '#1b110b', 11);
  const lacquer = buildWoodTextures('#6d1f1a', '#44110e', 22);
  const rosewood = buildWoodTextures('#4b2518', '#291109', 33);
  const ground = buildSnowStoneTextures();
  const mingArm = buildBrigandineTextures('#8f2b24', '#dfb45d');
  const rebelArm = buildBrigandineTextures('#6a5e50', '#ab9b82');
  const heavyArm = buildBrigandineTextures('#4a515d', '#c5a562');

  cachedMaterials = {
    mingBrick: new THREE.MeshStandardMaterial({
      map: brick.map,
      bumpMap: brick.bumpMap,
      bumpScale: 0.04,
      roughness: 0.88,
      metalness: 0.04,
    }),
    agedStone: new THREE.MeshStandardMaterial({
      color: 0x7c8288,
      bumpMap: brick.bumpMap,
      bumpScale: 0.03,
      roughness: 0.86,
      metalness: 0.05,
    }),
    roofTile: new THREE.MeshStandardMaterial({
      map: tile.map,
      bumpMap: tile.bumpMap,
      bumpScale: 0.05,
      roughness: 0.72,
      metalness: 0.08,
    }),
    snowCap: new THREE.MeshStandardMaterial({
      color: 0xdce5ef,
      roughness: 0.92,
      metalness: 0.02,
    }),
    snowGround: new THREE.MeshStandardMaterial({
      map: ground.map,
      roughnessMap: ground.roughnessMap,
      roughness: 0.9,
      metalness: 0.05,
    }),
    darkTimber: new THREE.MeshStandardMaterial({
      map: darkWood.map,
      bumpMap: darkWood.bumpMap,
      bumpScale: 0.025,
      roughness: 0.85,
      metalness: 0.04,
    }),
    lacquerWood: new THREE.MeshStandardMaterial({
      map: lacquer.map,
      bumpMap: lacquer.bumpMap,
      bumpScale: 0.02,
      roughness: 0.62,
      metalness: 0.06,
    }),
    rosewood: new THREE.MeshStandardMaterial({
      map: rosewood.map,
      bumpMap: rosewood.bumpMap,
      bumpScale: 0.015,
      roughness: 0.48,
      metalness: 0.05,
    }),
    forgedIron: new THREE.MeshStandardMaterial({
      color: 0x5c6472,
      roughness: 0.4,
      metalness: 0.8,
    }),
    bluedSteel: new THREE.MeshStandardMaterial({
      color: 0x5c6776,
      roughness: 0.28,
      metalness: 0.9,
    }),
    agedBrass: new THREE.MeshStandardMaterial({
      color: 0xc29945,
      roughness: 0.34,
      metalness: 0.86,
    }),
    hempRope: new THREE.MeshStandardMaterial({
      color: 0x8d7652,
      roughness: 0.95,
      metalness: 0.0,
    }),
    ceramicBomb: new THREE.MeshStandardMaterial({
      color: 0x26211e,
      roughness: 0.38,
      metalness: 0.15,
    }),
    mingArmor: new THREE.MeshStandardMaterial({
      map: mingArm.map,
      bumpMap: mingArm.bumpMap,
      bumpScale: 0.03,
      roughness: 0.72,
      metalness: 0.22,
    }),
    rebelArmor: new THREE.MeshStandardMaterial({
      map: rebelArm.map,
      bumpMap: rebelArm.bumpMap,
      bumpScale: 0.03,
      roughness: 0.82,
      metalness: 0.14,
    }),
    heavyArmor: new THREE.MeshStandardMaterial({
      map: heavyArm.map,
      bumpMap: heavyArm.bumpMap,
      bumpScale: 0.035,
      roughness: 0.58,
      metalness: 0.48,
    }),
    skinTone: new THREE.MeshStandardMaterial({
      color: 0xc99c7b,
      roughness: 0.76,
      metalness: 0.02,
    }),
    crimsonCloth: new THREE.MeshStandardMaterial({
      color: 0x7b1d18,
      roughness: 0.88,
      metalness: 0.03,
      side: THREE.DoubleSide,
    }),
    windowGlow: new THREE.MeshStandardMaterial({
      color: 0xffc66d,
      emissive: 0xff8d2b,
      emissiveIntensity: 1.45,
      roughness: 0.6,
    }),
    windowDark: new THREE.MeshStandardMaterial({
      color: 0x161b22,
      roughness: 0.75,
      metalness: 0.1,
    }),
    paperLanternRed: new THREE.MeshStandardMaterial({
      color: 0xd93a28,
      emissive: 0xc83214,
      emissiveIntensity: 1.35,
      roughness: 0.65,
    }),
    brazierEmber: new THREE.MeshStandardMaterial({
      color: 0xff6b1a,
      emissive: 0xff5208,
      emissiveIntensity: 2.2,
      roughness: 0.5,
    }),
    matchEmber: new THREE.MeshStandardMaterial({
      color: 0xff7722,
      emissive: 0xff4500,
      emissiveIntensity: 3.0,
      roughness: 0.4,
    }),
    bannerMing: new THREE.MeshStandardMaterial({
      map: buildBannerTexture('明', '#7a1915', '#d0a856', '#f1dcb0'),
      roughness: 0.86,
      side: THREE.DoubleSide,
    }),
    bannerRebel: new THREE.MeshStandardMaterial({
      map: buildBannerTexture('闯', '#2c2927', '#8c693a', '#d7c39a'),
      roughness: 0.9,
      side: THREE.DoubleSide,
    }),
    scrollPaper: new THREE.MeshStandardMaterial({
      color: 0xe6d6b3,
      emissive: 0x7d5d28,
      emissiveIntensity: 0.42,
      roughness: 0.75,
    }),
    createSignMaterial(text, bg, fg) {
      return new THREE.MeshStandardMaterial({
        map: buildSignTexture(text, bg, fg),
        roughness: 0.78,
      });
    },
    createVerticalBannerMat(charText, bgHex = '#6e1d18', fgHex = '#f2dfc0') {
      const [c, ctx] = makeCanvas(128, 256);
      ctx.fillStyle = bgHex;
      ctx.fillRect(0, 0, 128, 256);
      ctx.strokeStyle = '#c89e4e';
      ctx.lineWidth = 6;
      ctx.strokeRect(8, 8, 112, 240);
      ctx.fillStyle = fgHex;
      ctx.font = 'bold 74px "KaiTi", "STKaiti", "Noto Serif SC", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(charText, 64, 112);
      ctx.font = 'bold 20px "KaiTi", "Noto Serif SC", serif';
      ctx.fillText('宁石卫', 64, 200);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.88, side: THREE.DoubleSide });
    },
  };

  return cachedMaterials;
}

export const WEAPON_FINISHES = {
  standard: {
    id: 'standard',
    name: '军造玄铁',
    desc: '宁石卫武库制式，冷铁乌木，朴拙耐战。',
    metal: { color: 0x4c535f, roughness: 0.4, metalness: 0.84, emissive: 0x000000, emissiveIntensity: 0 },
    brass: { color: 0xc89e48, roughness: 0.34, metalness: 0.86, emissive: 0x000000, emissiveIntensity: 0 },
    wood: { color: 0x562c1c, roughness: 0.5, metalness: 0.05 },
  },
  imperial: {
    id: 'imperial',
    name: '御林鎏金',
    desc: '天启旧赐京营之器，错金嵌铜，寒夜犹存威仪。',
    metal: { color: 0x262e3c, roughness: 0.24, metalness: 0.92, emissive: 0x101828, emissiveIntensity: 0.15 },
    brass: { color: 0xebc258, roughness: 0.2, metalness: 0.94, emissive: 0x452d05, emissiveIntensity: 0.25 },
    wood: { color: 0x701e19, roughness: 0.36, metalness: 0.08 },
  },
  frost: {
    id: 'frost',
    name: '宣大寒霜',
    desc: '塞外雪夜凝霜之器，素银冷钢，清冽如冰。',
    metal: { color: 0x9aa6b5, roughness: 0.28, metalness: 0.88, emissive: 0x162230, emissiveIntensity: 0.12 },
    brass: { color: 0xc8b896, roughness: 0.32, metalness: 0.82, emissive: 0x000000, emissiveIntensity: 0 },
    wood: { color: 0x3b3532, roughness: 0.62, metalness: 0.04 },
  },
  veteran: {
    id: 'veteran',
    name: '残雪血锈',
    desc: '百战余生老兵旧铳，玄铁凝霜，斑驳如碑。',
    metal: { color: 0x57483f, roughness: 0.62, metalness: 0.68, emissive: 0x1e0905, emissiveIntensity: 0.14 },
    brass: { color: 0x9c7e4c, roughness: 0.54, metalness: 0.72, emissive: 0x000000, emissiveIntensity: 0 },
    wood: { color: 0x3a2a22, roughness: 0.76, metalness: 0.02 },
  },
};

/**
 * Clones material per weapon finish slot so runtime finish switching
 * updates the viewmodel cleanly without mutating world props.
 */
export function applyWeaponFinish(weaponRoot, finishId) {
  const preset = WEAPON_FINISHES[finishId] || WEAPON_FINISHES.standard;
  weaponRoot.traverse((obj) => {
    if (!obj.isMesh || !obj.userData.finishSlot) return;
    const slot = obj.userData.finishSlot;
    const spec = preset[slot];
    if (!spec) return;
    if (!obj.userData._ownMat) {
      obj.material = obj.material.clone();
      obj.userData._ownMat = true;
    }
    obj.material.color.setHex(spec.color);
    obj.material.roughness = spec.roughness;
    obj.material.metalness = spec.metalness;
    if (spec.emissive !== undefined) {
      obj.material.emissive.setHex(spec.emissive);
      obj.material.emissiveIntensity = spec.emissiveIntensity || 0;
    }
  });
}
