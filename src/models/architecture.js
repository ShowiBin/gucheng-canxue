import * as THREE from 'three';
import {
  createArchedWall,
  createBeveledExtrude,
  createCurvedMingRoof,
  createLatheProfile,
  createMingWindow,
  createTaperedBox,
  createTubeSweep,
} from './geomCraft.js';
import { getMaterials } from './materials.js';

/**
 * Modular Late Ming Dynasty Architectural Kit
 * Every structure registers its own solid collision boxes / walkable ramps
 * so visual geometry and physics collision never drift apart.
 */

export function buildWallSegment(scene, physics, x, y, z, length = 12, height = 4.6, thickness = 1.6, rotY = 0) {
  const mats = getMaterials();
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = rotY;

  // Battered city wall body
  const wallGeo = createTaperedBox(length, thickness * 0.88, length, thickness, height);
  const wall = new THREE.Mesh(wallGeo, mats.mingBrick);
  wall.castShadow = true;
  wall.receiveShadow = true;
  group.add(wall);

  // Stone coping walkway on top
  const walkway = new THREE.Mesh(new THREE.BoxGeometry(length, 0.16, thickness * 0.92), mats.agedStone);
  walkway.position.y = height + 0.08;
  walkway.receiveShadow = true;
  group.add(walkway);

  // Crenellated Battlements (女墙垛口) on outer face
  const merlonCount = Math.max(2, Math.floor(length / 1.9));
  const spacing = length / merlonCount;
  for (let i = 0; i < merlonCount; i++) {
    const mx = -length * 0.5 + spacing * (i + 0.5);
    const merlon = new THREE.Mesh(new THREE.BoxGeometry(spacing * 0.62, 0.95, 0.34), mats.mingBrick);
    merlon.position.set(mx, height + 0.62, -thickness * 0.44 + 0.16);
    merlon.castShadow = true;
    merlon.receiveShadow = true;
    group.add(merlon);

    const snow = new THREE.Mesh(new THREE.BoxGeometry(spacing * 0.64, 0.08, 0.36), mats.snowCap);
    snow.position.set(mx, height + 1.13, -thickness * 0.44 + 0.16);
    group.add(snow);
  }

  scene.add(group);

  if (physics) {
    const isRot90 = Math.abs(Math.sin(rotY)) > 0.7;
    const sx = isRot90 ? thickness : length;
    const sz = isRot90 ? length : thickness;
    physics.addBoxCenter(x, y + height * 0.5, z, sx, height, sz, 'wall');
  }
  return group;
}

export function buildGatehouse(scene, physics, x, z, rotY = 0, width = 14, height = 6.4, thickness = 2.4) {
  const mats = getMaterials();
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = rotY;

  const { wallGeo, trimGeo } = createArchedWall({
    width,
    height,
    thickness,
    archWidth: 4.4,
    archHeight: 4.4,
    segments: 20,
  });

  const wall = new THREE.Mesh(wallGeo, mats.mingBrick);
  wall.castShadow = true;
  wall.receiveShadow = true;
  group.add(wall);

  const trim = new THREE.Mesh(trimGeo, mats.agedStone);
  trim.castShadow = true;
  trim.receiveShadow = true;
  group.add(trim);

  // Open timber double doors recessed inside archway
  for (const s of [-1, 1]) {
    const door = new THREE.Mesh(new THREE.BoxGeometry(2.05, 3.8, 0.18), mats.darkTimber);
    door.position.set(s * 2.15, 1.9, s * 0.9);
    door.rotation.y = s * 1.25;
    door.castShadow = true;
    group.add(door);
  }

  // Stone Plaque 「宁石卫」
  const plaque = new THREE.Mesh(
    new THREE.BoxGeometry(2.5, 0.78, 0.16),
    mats.createSignMaterial('宁 石 卫', '#2c2927', '#e6d6b3')
  );
  plaque.position.set(0, 5.15, thickness * 0.5 + 0.08);
  group.add(plaque);

  // Top Gatehouse Pavilion (城楼)
  const pav = new THREE.Mesh(new THREE.BoxGeometry(8.2, 2.7, 3.8), mats.lacquerWood);
  pav.position.set(0, height + 1.35, 0);
  pav.castShadow = true;
  pav.receiveShadow = true;
  group.add(pav);

  const roof = createCurvedMingRoof({
    width: 8.6,
    depth: 4.2,
    height: 1.95,
    overhang: 0.75,
    roofMat: mats.roofTile,
    timberMat: mats.darkTimber,
    snowMat: mats.snowCap,
  });
  roof.position.set(0, height + 2.75, 0);
  group.add(roof);

  // Tattered Ming War Banner
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 3.8, 8), mats.darkTimber);
  pole.position.set(-4.6, height + 1.9, thickness * 0.45);
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.9, 6, 4), mats.bannerMing);
  banner.position.set(-3.9, height + 2.7, thickness * 0.45);
  banner.userData.isBanner = true;
  group.add(pole, banner);

  scene.add(group);

  if (physics) {
    // Two solid side piers leaving the 4.4m arch passage cleanly walkable!
    const pierW = (width - 4.4) * 0.5;
    const isRot90 = Math.abs(Math.sin(rotY)) > 0.7;
    for (const s of [-1, 1]) {
      const off = s * (4.4 * 0.5 + pierW * 0.5);
      const px = isRot90 ? x : x + off;
      const pz = isRot90 ? z + off : z;
      const sx = isRot90 ? thickness : pierW;
      const sz = isRot90 ? pierW : thickness;
      physics.addBoxCenter(px, height * 0.5, pz, sx, height, sz, 'wall');
    }
  }
  return group;
}

export function buildWatchtower(scene, physics, x, z, baseH = 4.6, rotY = 0) {
  const mats = getMaterials();
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = rotY;

  // Brick plinth base
  const baseGeo = createTaperedBox(6.8, 6.8, 7.6, 7.6, baseH);
  const base = new THREE.Mesh(baseGeo, mats.mingBrick);
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  // Upper timber pavilion with corner lacquer columns
  const pavW = 5.8;
  const pavH = 3.1;
  const body = new THREE.Mesh(new THREE.BoxGeometry(pavW - 0.5, pavH, pavW - 0.5), mats.darkTimber);
  body.position.y = baseH + pavH * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, pavH + 0.1, 10), mats.lacquerWood);
      col.position.set(sx * (pavW * 0.46), baseH + pavH * 0.5, sz * (pavW * 0.46));
      col.castShadow = true;
      group.add(col);
    }
  }

  // Warm windows on all 4 sides
  for (let i = 0; i < 4; i++) {
    const win = createMingWindow(1.3, 1.35, mats.lacquerWood, mats.windowGlow);
    const angle = (i * Math.PI) / 2;
    win.position.set(Math.sin(angle) * (pavW * 0.5 - 0.22), baseH + 1.55, Math.cos(angle) * (pavW * 0.5 - 0.22));
    win.rotation.y = angle;
    group.add(win);
  }

  // Double-tier Swept Eave Roof
  const roof1 = createCurvedMingRoof({
    width: 6.6,
    depth: 6.6,
    height: 1.3,
    overhang: 0.7,
    roofMat: mats.roofTile,
    timberMat: mats.darkTimber,
    snowMat: mats.snowCap,
  });
  roof1.position.y = baseH + pavH;
  group.add(roof1);

  const upperTier = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.5, 3.8), mats.lacquerWood);
  upperTier.position.y = baseH + pavH + 1.1;
  upperTier.castShadow = true;
  group.add(upperTier);

  const roof2 = createCurvedMingRoof({
    width: 4.2,
    depth: 4.2,
    height: 1.65,
    overhang: 0.65,
    roofMat: mats.roofTile,
    timberMat: mats.darkTimber,
    snowMat: mats.snowCap,
  });
  roof2.position.y = baseH + pavH + 1.85;
  group.add(roof2);

  // Flagpole & Ming Banner
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 4.2, 8), mats.darkTimber);
  pole.position.set(2.4, baseH + pavH + 2.0, 2.4);
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.1, 6, 4), mats.bannerMing);
  banner.position.set(3.12, baseH + pavH + 3.0, 2.4);
  banner.userData.isBanner = true;
  group.add(pole, banner);

  scene.add(group);

  if (physics) {
    physics.addBoxCenter(x, baseH * 0.5, z, 7.2, baseH, 7.2, 'wall');
  }
  return group;
}

export function buildMingHouse(scene, physics, x, z, opts = {}) {
  const {
    width = 7.4,
    depth = 5.6,
    height = 3.5,
    rotY = 0,
    ruined = false,
    signText = '',
    warmWindow = true,
  } = opts;
  const mats = getMaterials();
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = rotY;

  // Stone foundation plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(width + 0.35, 0.38, depth + 0.35), mats.agedStone);
  plinth.position.y = 0.19;
  plinth.receiveShadow = true;
  group.add(plinth);

  // Main brick body
  const wallH = ruined ? height * 0.72 : height;
  const walls = new THREE.Mesh(new THREE.BoxGeometry(width, wallH, depth), mats.mingBrick);
  walls.position.y = 0.38 + wallH * 0.5;
  walls.castShadow = true;
  walls.receiveShadow = true;
  group.add(walls);

  // Corner timber posts
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, wallH + 0.05, 8), mats.lacquerWood);
      post.position.set(sx * (width * 0.5 - 0.04), 0.38 + wallH * 0.5, sz * (depth * 0.5 - 0.04));
      post.castShadow = true;
      group.add(post);
    }
  }

  // Front wooden door & lattice windows
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.45, 2.25, 0.16), mats.darkTimber);
  doorFrame.position.set(0, 0.38 + 1.12, depth * 0.5 + 0.04);
  group.add(doorFrame);

  for (const sx of [-1, 1]) {
    const win = createMingWindow(
      1.25,
      1.15,
      mats.darkTimber,
      warmWindow && !ruined ? mats.windowGlow : mats.windowDark
    );
    win.position.set(sx * (width * 0.3), 0.38 + 1.65, depth * 0.5 + 0.06);
    group.add(win);
  }

  if (signText) {
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(1.85, 0.65, 0.1),
      mats.createSignMaterial(signText, '#291c14', '#e5cfa0')
    );
    sign.position.set(0, 0.38 + 2.65, depth * 0.5 + 0.24);
    group.add(sign);
  }

  if (!ruined) {
    const roof = createCurvedMingRoof({
      width,
      depth,
      height: 1.75,
      overhang: 0.6,
      roofMat: mats.roofTile,
      timberMat: mats.darkTimber,
      snowMat: mats.snowCap,
    });
    roof.position.y = 0.38 + wallH;
    group.add(roof);
  } else {
    // Charred broken rafters for ruined house
    for (let i = -2; i <= 2; i++) {
      const rafter = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, depth + 0.6), mats.darkTimber);
      rafter.position.set(i * (width * 0.2), 0.38 + wallH + 0.1, 0);
      rafter.rotation.set(0.18 * (i % 2 === 0 ? 1 : -1), 0.08 * i, 0.14);
      rafter.castShadow = true;
      group.add(rafter);
    }
  }

  scene.add(group);

  if (physics) {
    const isRot90 = Math.abs(Math.sin(rotY)) > 0.7;
    const sx = isRot90 ? depth + 0.3 : width + 0.3;
    const sz = isRot90 ? width + 0.3 : depth + 0.3;
    physics.addBoxCenter(x, (wallH + 0.38) * 0.5, z, sx, wallH + 1.0, sz, 'building');
  }
  return group;
}

/**
 * Ceremonial Ming Stone & Timber Paifang (忠烈牌坊)
 */
export function buildPaifang(scene, physics, x, z, rotY = 0) {
  const mats = getMaterials();
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = rotY;

  const colXs = [-4.5, -1.8, 1.8, 4.5];
  const colHeights = [5.0, 6.2, 6.2, 5.0];

  colXs.forEach((cx, i) => {
    const h = colHeights[i];
    // Carved stone drum pedestal (抱鼓石底座)
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.85, 1.25), mats.agedStone);
    plinth.position.set(cx, 0.425, 0);
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    group.add(plinth);

    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, h, 12), mats.agedStone);
    col.position.set(cx, h * 0.5 + 0.4, 0);
    col.castShadow = true;
    col.receiveShadow = true;
    group.add(col);
  });

  // Crossbeams (额枋) spanning center & side bays
  const centerLintels = [4.4, 5.6];
  for (const ly of centerLintels) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.38, 0.42), mats.agedStone);
    beam.position.set(0, ly, 0);
    beam.castShadow = true;
    group.add(beam);
  }
  for (const sx of [-1, 1]) {
    const sideBeam = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.32, 0.36), mats.agedStone);
    sideBeam.position.set(sx * 3.15, 4.35, 0);
    sideBeam.castShadow = true;
    group.add(sideBeam);
  }

  // Central Inscribed Plaque 「忠烈千秋」
  const plaque = new THREE.Mesh(
    new THREE.BoxGeometry(2.1, 0.85, 0.24),
    mats.createSignMaterial('忠 烈 千 秋', '#262321', '#e8d7b2')
  );
  plaque.position.set(0, 5.0, 0);
  group.add(plaque);

  // Three Tiered Swept Stone Roofs
  const centerRoof = createCurvedMingRoof({
    width: 4.1,
    depth: 1.5,
    height: 1.15,
    overhang: 0.45,
    roofMat: mats.roofTile,
    timberMat: mats.agedStone,
    snowMat: mats.snowCap,
  });
  centerRoof.position.set(0, 6.45, 0);
  group.add(centerRoof);

  for (const sx of [-1, 1]) {
    const sideRoof = createCurvedMingRoof({
      width: 2.8,
      depth: 1.35,
      height: 0.9,
      overhang: 0.35,
      roofMat: mats.roofTile,
      timberMat: mats.agedStone,
      snowMat: mats.snowCap,
    });
    sideRoof.position.set(sx * 3.15, 5.2, 0);
    group.add(sideRoof);
  }

  scene.add(group);

  if (physics) {
    const isRot90 = Math.abs(Math.sin(rotY)) > 0.7;
    for (const cx of colXs) {
      const px = isRot90 ? x : x + cx;
      const pz = isRot90 ? z + cx : z;
      physics.addBoxCenter(px, 2.5, pz, 0.8, 5.0, 1.25, 'pillar');
    }
  }
  return group;
}

export function buildRampStairs(scene, physics, x, z, width, length, height, dirAxis = 'z', sign = 1) {
  const mats = getMaterials();
  const group = new THREE.Group();
  const steps = Math.max(8, Math.floor(length * 2.2));

  for (let i = 0; i < steps; i++) {
    const t = (i + 0.5) / steps;
    const h = ((i + 1) / steps) * height;
    const stepLen = length / steps;
    const posOffset = (t - 0.5) * length * sign;

    const sx = dirAxis === 'z' ? width : stepLen;
    const sz = dirAxis === 'z' ? stepLen : width;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, h, sz), mats.agedStone);
    mesh.position.set(dirAxis === 'x' ? x + posOffset : x, h * 0.5, dirAxis === 'z' ? z + posOffset : z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  scene.add(group);

  if (physics) {
    const minX = dirAxis === 'x' ? x - length * 0.5 : x - width * 0.5;
    const maxX = dirAxis === 'x' ? x + length * 0.5 : x + width * 0.5;
    const minZ = dirAxis === 'z' ? z - length * 0.5 : z - width * 0.5;
    const maxZ = dirAxis === 'z' ? z + length * 0.5 : z + width * 0.5;
    const yStart = sign > 0 ? 0 : height;
    const yEnd = sign > 0 ? height : 0;
    physics.addRamp(minX, maxX, minZ, maxZ, yStart, yEnd, dirAxis);
  }
  return group;
}

export function buildMingCannon(scene, physics, x, y, z, rotY = 0) {
  const mats = getMaterials();
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = rotY;

  // Heavy wheeled timber carriage
  const bed = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.32, 1.9), mats.darkTimber);
  bed.position.y = 0.48;
  bed.castShadow = true;
  group.add(bed);

  for (const sx of [-1, 1]) {
    for (const sz of [-0.55, 0.55]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.14, 14), mats.darkTimber);
      wheel.rotation.z = Math.PI * 0.5;
      wheel.position.set(sx * 0.55, 0.3, sz);
      wheel.castShadow = true;
      group.add(wheel);

      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.08, 14), mats.forgedIron);
      rim.rotation.z = Math.PI * 0.5;
      rim.position.set(sx * 0.55, 0.3, sz);
      group.add(rim);
    }
  }

  // Lathed Bronze/Iron Red-Barbarian Cannon Barrel (红夷/佛朗机重炮)
  const barrelProfile = [
    [0.0, 0],
    [0.14, 0.05],
    [0.2, 0.25],
    [0.17, 1.1],
    [0.19, 1.14], // reinforcing ring
    [0.15, 1.85],
    [0.21, 2.05], // flared muzzle
    [0.21, 2.15],
    [0.09, 2.15],
  ];
  const barrelGeo = createLatheProfile(barrelProfile, 18);
  barrelGeo.rotateX(-Math.PI * 0.5);
  const barrel = new THREE.Mesh(barrelGeo, mats.forgedIron);
  barrel.position.set(0, 0.78, 0.75);
  barrel.rotation.x = -0.06;
  barrel.castShadow = true;
  group.add(barrel);

  // Brass priming pan
  const pan = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 10), mats.agedBrass);
  pan.position.set(0, 0.96, 0.52);
  group.add(pan);

  scene.add(group);
  if (physics && y < 1.0) {
    physics.addBoxCenter(x, y + 0.6, z, 1.4, 1.2, 2.1, 'prop');
  }

  group.userData.muzzleLocal = new THREE.Vector3(0, 0.92, -1.45);
  return group;
}

export function buildBeaconBrazier(scene, physics, x, y, z, lit = false) {
  const mats = getMaterials();
  const group = new THREE.Group();
  group.position.set(x, y, z);

  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.58, 0.85, 8), mats.agedStone);
  stand.position.y = 0.425;
  stand.castShadow = true;
  group.add(stand);

  const bowlGeo = createLatheProfile([[0, 0], [0.55, 0.15], [0.72, 0.45], [0.64, 0.48], [0.46, 0.2], [0, 0.14]], 14);
  const bowl = new THREE.Mesh(bowlGeo, mats.forgedIron);
  bowl.position.y = 0.82;
  bowl.castShadow = true;
  group.add(bowl);

  const embers = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 0), mats.brazierEmber);
  embers.position.y = 1.08;
  embers.scale.set(1, 0.5, 1);
  embers.visible = lit;
  group.add(embers);

  const fireLight = new THREE.PointLight(0xff6b1a, lit ? 10 : 0, 18, 1.6);
  fireLight.position.y = 1.6;
  group.add(fireLight);

  scene.add(group);
  if (physics && y < 1.0) {
    physics.addBoxCenter(x, y + 0.7, z, 1.3, 1.4, 1.3, 'prop');
  }

  group.userData.embers = embers;
  group.userData.fireLight = fireLight;
  group.userData.setLit = (val) => {
    embers.visible = val;
    fireLight.intensity = val ? 11 : 0;
  };
  return group;
}

export function buildSupplyCrate(scene, physics, x, y, z) {
  const mats = getMaterials();
  const group = new THREE.Group();
  group.position.set(x, y, z);

  const box = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.72, 0.8), mats.lacquerWood);
  box.position.y = 0.36;
  box.castShadow = true;
  box.receiveShadow = true;
  group.add(box);

  // Brass corner straps & plaque
  const strap = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.12, 0.84), mats.agedBrass);
  strap.position.y = 0.62;
  group.add(strap);

  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 10), mats.brazierEmber);
  glow.position.set(0, 0.86, 0);
  group.add(glow);

  scene.add(group);
  if (physics) physics.addBoxCenter(x, y + 0.4, z, 1.15, 0.8, 0.85, 'prop');
  group.userData.glow = glow;
  return group;
}

export function buildRelicPedestal(scene, x, y, z) {
  const mats = getMaterials();
  const group = new THREE.Group();
  group.position.set(x, y, z);

  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, 0.9, 8), mats.agedStone);
  stand.position.y = 0.45;
  stand.castShadow = true;
  group.add(stand);

  const scroll = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.46, 10), mats.scrollPaper);
  scroll.rotation.z = Math.PI * 0.5;
  scroll.rotation.y = 0.35;
  scroll.position.y = 0.98;
  group.add(scroll);

  scene.add(group);
  group.userData.scroll = scroll;
  return group;
}

export function buildPowderCache(scene, physics, x, z) {
  const mats = getMaterials();
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  for (const [bx, bz] of [[-0.45, 0], [0.45, 0.1], [0, -0.45]]) {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.88, 12), mats.darkTimber);
    barrel.position.set(bx, 0.44, bz);
    barrel.castShadow = true;
    group.add(barrel);

    const hoop = new THREE.Mesh(new THREE.CylinderGeometry(0.335, 0.335, 0.08, 12), mats.forgedIron);
    hoop.position.set(bx, 0.65, bz);
    group.add(hoop);
  }

  // Rebel Banner beside cache
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 3.2, 8), mats.darkTimber);
  pole.position.set(0, 1.6, 0);
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.6, 5, 3), mats.bannerRebel);
  banner.position.set(0.58, 2.35, 0);
  banner.userData.isBanner = true;
  group.add(pole, banner);

  scene.add(group);
  if (physics) physics.addBoxCenter(x, 0.5, z, 1.4, 1.0, 1.4, 'prop');
  return group;
}

export function buildBarricade(scene, physics, x, z, rotY = 0, width = 3.2) {
  const mats = getMaterials();
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = rotY;

  // Cheval-de-frise (拒马)
  const crossBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, width, 8), mats.darkTimber);
  crossBeam.rotation.z = Math.PI * 0.5;
  crossBeam.position.y = 0.68;
  crossBeam.castShadow = true;
  group.add(crossBeam);

  const count = Math.max(3, Math.floor(width / 0.75));
  for (let i = 0; i < count; i++) {
    const lx = -width * 0.42 + (i / Math.max(1, count - 1)) * width * 0.84;
    for (const ang of [0.65, -0.65]) {
      const stake = new THREE.Mesh(new THREE.ConeGeometry(0.06, 1.55, 6), mats.darkTimber);
      stake.position.set(lx, 0.68, 0);
      stake.rotation.x = ang;
      stake.castShadow = true;
      group.add(stake);
    }
  }
  scene.add(group);

  if (physics) {
    const isRot90 = Math.abs(Math.sin(rotY)) > 0.7;
    physics.addBoxCenter(x, 0.65, z, isRot90 ? 1.1 : width, 1.3, isRot90 ? width : 1.1, 'cover');
  }
  return group;
}

export function buildWinterTree(scene, physics, x, z, scale = 1.0) {
  const mats = getMaterials();
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.scale.setScalar(scale);

  const trunkGeo = createTubeSweep([[0, 0, 0], [0.1, 1.4, 0.08], [-0.08, 2.8, -0.05], [0.12, 4.1, 0.04]], 0.16, 12, 8);
  const trunk = new THREE.Mesh(trunkGeo, mats.darkTimber);
  trunk.castShadow = true;
  group.add(trunk);

  const branches = [
    [[0.02, 2.0, 0.04], [0.7, 2.6, 0.5], [1.35, 3.0, 0.8]],
    [[-0.04, 2.5, -0.02], [-0.8, 3.1, -0.4], [-1.3, 3.5, -0.7]],
    [[0.05, 3.2, 0.02], [0.4, 3.9, -0.7], [0.75, 4.4, -1.1]],
  ];
  for (const pts of branches) {
    const bGeo = createTubeSweep(pts, 0.065, 10, 6);
    const bMesh = new THREE.Mesh(bGeo, mats.darkTimber);
    bMesh.castShadow = true;
    group.add(bMesh);
  }

  // Snow patches seated directly on branch forks
  const snowPatch = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 6), mats.snowCap);
  snowPatch.scale.set(1.2, 0.32, 0.9);
  snowPatch.position.set(0.7, 2.63, 0.5);
  group.add(snowPatch);

  scene.add(group);
  if (physics) physics.addBoxCenter(x, 1.5, z, 0.6 * scale, 3.0, 0.6 * scale, 'tree');
  return group;
}

export function buildHangingLantern(scene, x, y, z, colorHex = 0xd93a28) {
  const mats = getMaterials();
  const group = new THREE.Group();
  group.position.set(x, y, z);

  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, y, 8), mats.darkTimber);
  post.position.set(-0.35, -y * 0.5, 0);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.06, 0.06), mats.darkTimber);
  arm.position.set(-0.1, 0.25, 0);
  group.add(post, arm);

  const lMat = mats.paperLanternRed.clone();
  lMat.color.setHex(colorHex);
  lMat.emissive.setHex(colorHex);
  const body = new THREE.Mesh(
    createLatheProfile([[0, -0.22], [0.16, -0.18], [0.22, 0], [0.16, 0.18], [0, 0.22]], 12),
    lMat
  );
  body.position.set(0.12, -0.05, 0);
  group.add(body);

  const pl = new THREE.PointLight(colorHex, 3.2, 11, 1.8);
  pl.position.set(0.12, -0.08, 0);
  group.add(pl);

  scene.add(group);
  return group;
}

export function buildGrainDepot(scene, physics, x, z) {
  const mats = getMaterials();
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  for (let i = 0; i < 6; i++) {
    const row = Math.floor(i / 3);
    const col = i % 3;
    const sack = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), mats.hempRope);
    sack.scale.set(1.25, 0.65, 0.9);
    sack.position.set((col - 1) * 0.78, 0.28 + row * 0.48, (row - 0.5) * 0.35);
    sack.castShadow = true;
    sack.receiveShadow = true;
    group.add(sack);
  }
  scene.add(group);
  if (physics) physics.addBoxCenter(x, 0.55, z, 2.4, 1.1, 1.4, 'cover');
  return group;
}

/**
 * Surrounding Snow-Capped Yan Mountain & Distant Great Wall Skyline
 */
export function buildSurroundingHorizon(scene) {
  const mats = getMaterials();
  const group = new THREE.Group();
  const mountainMat = new THREE.MeshStandardMaterial({ color: 0x2f3a48, roughness: 0.95, metalness: 0.02 });

  const count = 24;
  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2;
    const dist = 76 + (i % 3) * 14;
    const h = 16 + ((i * 7) % 14);
    const r = 16 + ((i * 5) % 9);

    const peak = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), mountainMat);
    peak.position.set(Math.cos(ang) * dist, h * 0.44 - 1.5, Math.sin(ang) * dist);
    peak.rotation.y = i * 0.8;
    group.add(peak);

    const snowCap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.44, h * 0.36, 7), mats.snowCap);
    snowCap.position.set(Math.cos(ang) * dist, h * 0.76 - 1.5, Math.sin(ang) * dist);
    snowCap.rotation.y = i * 0.8;
    group.add(snowCap);

    // Distant beacon watchtower silhouette on ridge
    if (i % 4 === 0) {
      const tower = new THREE.Mesh(new THREE.BoxGeometry(3.4, 5.2, 3.4), mats.mingBrick);
      tower.position.set(Math.cos(ang + 0.12) * 58, 2.6, Math.sin(ang + 0.12) * 58);
      group.add(tower);
    }
  }
  scene.add(group);
  return group;
}

/**
 * Traditional Ming Stone Well (井台与辘轳)
 */
export function buildStoneWell(scene, physics, x, z) {
  const mats = getMaterials();
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  const curbGeo = createLatheProfile([[0.58, 0], [0.82, 0], [0.82, 0.75], [0.58, 0.75], [0.58, 0.12]], 14);
  const curb = new THREE.Mesh(curbGeo, mats.agedStone);
  curb.castShadow = true;
  curb.receiveShadow = true;
  group.add(curb);

  for (const sx of [-0.72, 0.72]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.9, 0.14), mats.darkTimber);
    post.position.set(sx, 0.95, 0);
    post.castShadow = true;
    group.add(post);
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.14, 0.16), mats.darkTimber);
  beam.position.set(0, 1.88, 0);
  const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.95, 10), mats.rosewood);
  roller.rotation.z = Math.PI * 0.5;
  roller.position.set(0, 1.48, 0);
  group.add(beam, roller);

  scene.add(group);
  if (physics) physics.addBoxCenter(x, 0.65, z, 1.65, 1.3, 1.65, 'prop');
  return group;
}

/**
 * Ming Wooden Grain Wheelbarrow (独轮粮车)
 */
export function buildGrainCart(scene, physics, x, z, rotY = 0) {
  const mats = getMaterials();
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = rotY;

  const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.1, 14), mats.darkTimber);
  wheel.rotation.z = Math.PI * 0.5;
  wheel.position.set(0, 0.42, -0.35);
  wheel.castShadow = true;
  group.add(wheel);

  const deck = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.12, 1.55), mats.darkTimber);
  deck.position.set(0, 0.56, 0.05);
  deck.castShadow = true;
  group.add(deck);

  for (const sx of [-0.36, 0.36]) {
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.9), mats.darkTimber);
    handle.position.set(sx, 0.58, 0.35);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.55, 0.08), mats.darkTimber);
    leg.position.set(sx, 0.275, 0.72);
    group.add(handle, leg);
  }

  for (let i = 0; i < 3; i++) {
    const sack = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), mats.hempRope);
    sack.scale.set(1.15, 0.65, 0.9);
    sack.position.set(0, 0.78 + (i === 2 ? 0.25 : 0), i === 2 ? 0 : (i - 0.5) * 0.48);
    sack.castShadow = true;
    group.add(sack);
  }

  scene.add(group);
  if (physics) {
    const isRot90 = Math.abs(Math.sin(rotY)) > 0.7;
    physics.addBoxCenter(x, 0.55, z, isRot90 ? 1.8 : 1.1, 1.1, isRot90 ? 1.1 : 1.8, 'cover');
  }
  return group;
}

/**
 * Vertical Hanging Cloth Shop Banner (明代商铺酒旗布幡)
 */
export function buildShopBanner(scene, x, y, z, charText = '义', rotY = 0) {
  const mats = getMaterials();
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = rotY;

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, y + 1.2, 8), mats.darkTimber);
  pole.position.set(-0.45, -(y - 1.2) * 0.5, 0);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.06, 0.06), mats.darkTimber);
  arm.position.set(0, 0.55, 0);
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 1.35, 4, 4), mats.createVerticalBannerMat(charText));
  cloth.position.set(0.08, -0.15, 0);
  cloth.userData.isBanner = true;

  group.add(pole, arm, cloth);
  scene.add(group);
  return group;
}

/**
 * Overhead Cross-Street Lantern Rope (横街红灯笼索)
 */
export function buildLanternRope(scene, x1, y1, z1, x2, y2, z2) {
  const mats = getMaterials();
  const group = new THREE.Group();
  const midX = (x1 + x2) * 0.5;
  const midY = (y1 + y2) * 0.5 - 0.55;
  const midZ = (z1 + z2) * 0.5;

  const ropeGeo = createTubeSweep([[x1, y1, z1], [midX, midY, midZ], [x2, y2, z2]], 0.02, 16, 6);
  group.add(new THREE.Mesh(ropeGeo, mats.hempRope));

  for (const t of [0.25, 0.5, 0.75]) {
    const lx = THREE.MathUtils.lerp(x1, x2, t);
    const lz = THREE.MathUtils.lerp(z1, z2, t);
    const sag = Math.sin(t * Math.PI) * 0.55;
    const ly = THREE.MathUtils.lerp(y1, y2, t) - sag - 0.25;

    const lBody = new THREE.Mesh(
      createLatheProfile([[0, -0.22], [0.16, -0.18], [0.22, 0], [0.16, 0.18], [0, 0.22]], 12),
      mats.paperLanternRed
    );
    lBody.position.set(lx, ly, lz);
    group.add(lBody);
  }
  const pl = new THREE.PointLight(0xff7230, 5.0, 16, 1.7);
  pl.position.set(midX, midY - 0.3, midZ);
  group.add(pl);

  scene.add(group);
  return group;
}

/**
 * Weathered Snow Drift / Broken Stone Stele
 */
export function buildBrokenStele(scene, physics, x, z, rotY = 0) {
  const mats = getMaterials();
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = rotY;

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.45, 0.85), mats.agedStone);
  base.position.y = 0.225;
  const slab = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.65, 0.28), mats.agedStone);
  slab.position.set(0, 1.1, 0);
  slab.rotation.z = 0.06;
  slab.castShadow = true;
  group.add(base, slab);

  scene.add(group);
  if (physics) physics.addBoxCenter(x, 0.9, z, 1.3, 1.8, 0.9, 'cover');
  return group;
}

export function buildSnowDrift(scene, x, z, sx = 2.4, sy = 0.55, sz = 1.6, rotY = 0) {
  const mats = getMaterials();
  const drift = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), mats.snowCap);
  drift.scale.set(sx, sy, sz);
  drift.position.set(x, sy * 0.22, z);
  drift.rotation.y = rotY;
  drift.receiveShadow = true;
  scene.add(drift);
  return drift;
}
