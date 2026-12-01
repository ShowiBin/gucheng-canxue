import * as THREE from 'three';
import { createBeveledExtrude, createLatheProfile, createTubeSweep } from './geomCraft.js';
import { getMaterials, applyWeaponFinish } from './materials.js';

/**
 * First-Person 6-Slot 100% Authentic Late Ming Arsenal Viewmodels
 * 0: 鲁密鸟铳 (Rumi Matchlock Musket)
 * 1: 三眼铳 (Three-Eyed Hand Cannon / Scattergun)
 * 2: 红夷抬枪 (Heavy Ming Wall-Gun / Jingal with Folding Bipod)
 * 3: 神机诸葛连弩 (Ming Repeating Crossbow)
 * 4: 绣春雁翎刀 (Ming Goose-Quill Saber with Parry Stance)
 * 5: 震天雷 (Ceramic Black-Powder Grenade)
 */

function tagSlot(mesh, slot) {
  mesh.userData.finishSlot = slot;
  return mesh;
}

function buildMingArms(mats) {
  const arms = new THREE.Group();

  // Left forearm (supports forend)
  const leftGroup = new THREE.Group();
  const lSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.052, 0.34, 12), mats.mingArmor);
  lSleeve.rotation.x = Math.PI * 0.5;
  lSleeve.position.set(-0.14, -0.14, -0.02);
  lSleeve.rotation.y = -0.35;
  const lBracer = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.045, 0.14, 12), mats.forgedIron);
  lBracer.rotation.x = Math.PI * 0.5;
  lBracer.position.set(-0.09, -0.11, -0.14);
  lBracer.rotation.y = -0.35;
  const lHand = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.045, 0.075), mats.skinTone);
  lHand.position.set(-0.03, -0.075, -0.22);
  leftGroup.add(lSleeve, lBracer, lHand);

  // Right forearm (trigger / grip hand)
  const rightGroup = new THREE.Group();
  const rSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.052, 0.32, 12), mats.mingArmor);
  rSleeve.rotation.x = Math.PI * 0.5;
  rSleeve.position.set(0.14, -0.14, 0.08);
  rSleeve.rotation.y = 0.25;
  const rBracer = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.045, 0.13, 12), mats.forgedIron);
  rBracer.rotation.x = Math.PI * 0.5;
  rBracer.position.set(0.09, -0.11, -0.02);
  rBracer.rotation.y = 0.25;
  const rHand = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.05, 0.072), mats.skinTone);
  rHand.position.set(0.03, -0.08, -0.09);
  rightGroup.add(rSleeve, rBracer, rHand);

  arms.add(leftGroup, rightGroup);
  arms.leftArm = leftGroup;
  arms.rightArm = rightGroup;
  return arms;
}

function buildLumiMusket(mats) {
  const root = new THREE.Group();

  // Carved rosewood full stock (profile extruded with bevel)
  const stockPts = [
    [-0.08, -0.03],
    [0.14, -0.055],
    [0.24, -0.11],
    [0.24, -0.04],
    [0.12, 0.015],
    [-0.46, 0.012],
    [-0.48, -0.018],
    [-0.12, -0.022],
  ];
  const stockGeo = createBeveledExtrude(stockPts, 0.038, { bevelSize: 0.004, bevelThickness: 0.004 });
  stockGeo.rotateY(Math.PI * 0.5);
  const stock = tagSlot(new THREE.Mesh(stockGeo, mats.rosewood), 'wood');
  stock.position.set(0, -0.02, -0.18);
  root.add(stock);

  // Brass buttplate
  const buttPlate = tagSlot(new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.075, 0.015), mats.agedBrass), 'brass');
  buttPlate.position.set(0, -0.095, 0.065);
  buttPlate.rotation.x = 0.15;
  root.add(buttPlate);

  // Octagonal tapered forged iron barrel (Lathe with 8 segments)
  const barrelProfile = [
    [0.019, 0.0],
    [0.019, 0.12],
    [0.015, 0.52],
    [0.013, 0.72],
    [0.018, 0.74], // flared muzzle
    [0.018, 0.76],
    [0.009, 0.76],
  ];
  const barrelGeo = createLatheProfile(barrelProfile, 8);
  barrelGeo.rotateX(-Math.PI * 0.5);
  const barrel = tagSlot(new THREE.Mesh(barrelGeo, mats.forgedIron), 'metal');
  barrel.position.set(0, 0.008, -0.12);
  root.add(barrel);

  // Brass barrel bands
  for (const bz of [-0.26, -0.44, -0.62, -0.78]) {
    const band = tagSlot(new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.022, 12), mats.agedBrass), 'brass');
    band.rotation.x = Math.PI * 0.5;
    band.position.set(0, -0.004, bz);
    root.add(band);
  }

  // Brass rear & front sights
  const rearSight = tagSlot(new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.016, 0.014), mats.agedBrass), 'brass');
  rearSight.position.set(0, 0.028, -0.18);
  const frontSight = tagSlot(new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.016, 0.012), mats.agedBrass), 'brass');
  frontSight.position.set(0, 0.026, -0.85);
  root.add(rearSight, frontSight);

  // Lock plate & Serpentine Hammer (龙头火绳夹)
  const lockPlate = tagSlot(new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.036, 0.12), mats.agedBrass), 'brass');
  lockPlate.position.set(0.022, -0.008, -0.15);
  root.add(lockPlate);

  const hammerPivot = new THREE.Group();
  hammerPivot.position.set(0.032, -0.002, -0.17);
  const hammerArm = tagSlot(
    new THREE.Mesh(
      createBeveledExtrude([[0, 0], [0.012, 0.045], [-0.015, 0.065], [-0.026, 0.048], [-0.01, 0]], 0.01, { bevelSize: 0.002, bevelThickness: 0.002 }),
      mats.forgedIron
    ),
    'metal'
  );
  hammerArm.rotation.y = Math.PI * 0.5;
  hammerPivot.add(hammerArm);

  // Smoldering matchcord (火绳) with glowing ember tip
  const cordGeo = createTubeSweep([[0, 0.055, 0], [0.01, 0.065, -0.022], [0.016, 0.03, 0.04], [0.018, -0.04, 0.09]], 0.004, 14, 6);
  const cord = new THREE.Mesh(cordGeo, mats.hempRope);
  const ember = new THREE.Mesh(new THREE.SphereGeometry(0.007, 8, 8), mats.matchEmber);
  ember.position.set(0.01, 0.065, -0.024);
  hammerPivot.add(cord, ember);
  root.add(hammerPivot);

  // Ramrod (通条) beneath barrel
  const ramrod = tagSlot(new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.68, 8), mats.bluedSteel), 'metal');
  ramrod.rotation.x = Math.PI * 0.5;
  ramrod.position.set(0, -0.022, -0.5);
  root.add(ramrod);

  root.userData.hammerPivot = hammerPivot;
  root.userData.ramrod = ramrod;
  root.userData.ember = ember;
  root.userData.muzzlePos = new THREE.Vector3(0, 0.01, -0.9);
  root.userData.hipPos = new THREE.Vector3(0.22, -0.22, -0.34);
  root.userData.adsPos = new THREE.Vector3(0.0, -0.146, -0.26);
  return root;
}

function buildSanyanchong(mats) {
  const root = new THREE.Group();

  // Long hardwood shaft/handle
  const handle = tagSlot(new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.025, 0.44, 12), mats.rosewood), 'wood');
  handle.rotation.x = Math.PI * 0.5;
  handle.position.set(0, -0.02, -0.06);
  root.add(handle);

  // Iron mace-head buttcap (可作铁锤近砸)
  const butt = tagSlot(new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.022, 0.05, 8), mats.forgedIron), 'metal');
  butt.rotation.x = Math.PI * 0.5;
  butt.position.set(0, -0.02, 0.16);
  root.add(butt);

  // Three parallel forged iron barrels in triangular cluster
  const barrelOffsets = [
    [0, 0.02],
    [-0.02, -0.012],
    [0.02, -0.012],
  ];
  for (const [ox, oy] of barrelOffsets) {
    const bGeo = createLatheProfile([[0.015, 0], [0.015, 0.36], [0.018, 0.38], [0.018, 0.4], [0.009, 0.4]], 12);
    bGeo.rotateX(-Math.PI * 0.5);
    const b = tagSlot(new THREE.Mesh(bGeo, mats.forgedIron), 'metal');
    b.position.set(ox, oy, -0.24);
    root.add(b);
  }

  // Heavy iron & brass binding hoops
  for (const hz of [-0.28, -0.44, -0.58]) {
    const hoop = tagSlot(new THREE.Mesh(new THREE.CylinderGeometry(0.039, 0.039, 0.028, 12), hz === -0.44 ? mats.agedBrass : mats.forgedIron), hz === -0.44 ? 'brass' : 'metal');
    hoop.rotation.x = Math.PI * 0.5;
    hoop.position.set(0, -0.002, hz);
    root.add(hoop);
  }

  // Glowing touchhole fuse on top
  const fuse = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 8), mats.matchEmber);
  fuse.position.set(0.01, 0.036, -0.27);
  root.add(fuse);

  root.userData.muzzlePos = new THREE.Vector3(0, 0.0, -0.66);
  root.userData.hipPos = new THREE.Vector3(0.22, -0.23, -0.32);
  root.userData.adsPos = new THREE.Vector3(0.0, -0.155, -0.28);
  return root;
}

function buildHongyiJingal(mats) {
  const root = new THREE.Group();

  // Heavy carved rosewood wall-gun stock
  const stockPts = [
    [-0.08, -0.035],
    [0.16, -0.06],
    [0.25, -0.115],
    [0.25, -0.035],
    [0.12, 0.02],
    [-0.62, 0.014],
    [-0.65, -0.02],
    [-0.12, -0.024],
  ];
  const stockGeo = createBeveledExtrude(stockPts, 0.044, { bevelSize: 0.005, bevelThickness: 0.005 });
  stockGeo.rotateY(Math.PI * 0.5);
  const stock = tagSlot(new THREE.Mesh(stockGeo, mats.rosewood), 'wood');
  stock.position.set(0, -0.02, -0.18);
  root.add(stock);

  // Extra-long heavy forged iron barrel with flared cannon muzzle
  const barrelProfile = [
    [0.024, 0.0],
    [0.024, 0.16],
    [0.019, 0.72],
    [0.017, 1.02],
    [0.024, 1.05],
    [0.024, 1.08],
    [0.011, 1.08],
  ];
  const barrelGeo = createLatheProfile(barrelProfile, 10);
  barrelGeo.rotateX(-Math.PI * 0.5);
  const barrel = tagSlot(new THREE.Mesh(barrelGeo, mats.forgedIron), 'metal');
  barrel.position.set(0, 0.01, -0.12);
  root.add(barrel);

  // Brass reinforcing barrel rings & tall rear/front aperture sights
  for (const bz of [-0.28, -0.5, -0.72, -0.94, -1.12]) {
    const band = tagSlot(new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.026, 12), mats.agedBrass), 'brass');
    band.rotation.x = Math.PI * 0.5;
    band.position.set(0, -0.002, bz);
    root.add(band);
  }
  const rearRing = tagSlot(new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.003, 6, 14), mats.agedBrass), 'brass');
  rearRing.position.set(0, 0.042, -0.2);
  const frontBlade = tagSlot(new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.02, 0.012), mats.agedBrass), 'brass');
  frontBlade.position.set(0, 0.036, -1.16);
  root.add(rearRing, frontBlade);

  // Folding iron bipod legs under forend
  for (const s of [-1, 1]) {
    const leg = tagSlot(new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.005, 0.24, 8), mats.forgedIron), 'metal');
    leg.position.set(s * 0.055, -0.08, -0.84);
    leg.rotation.set(0.35, 0, s * 0.38);
    root.add(leg);
  }

  // Heavy serpentine matchlock hammer & glowing matchcord
  const hammerPivot = new THREE.Group();
  hammerPivot.position.set(0.034, 0.0, -0.18);
  const hArm = tagSlot(
    new THREE.Mesh(
      createBeveledExtrude([[0, 0], [0.014, 0.05], [-0.016, 0.07], [-0.028, 0.05], [-0.01, 0]], 0.012, { bevelSize: 0.002, bevelThickness: 0.002 }),
      mats.forgedIron
    ),
    'metal'
  );
  hArm.rotation.y = Math.PI * 0.5;
  const ember = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 8), mats.matchEmber);
  ember.position.set(0.012, 0.07, -0.022);
  hammerPivot.add(hArm, ember);
  root.add(hammerPivot);

  root.userData.hammerPivot = hammerPivot;
  root.userData.ember = ember;
  root.userData.muzzlePos = new THREE.Vector3(0, 0.012, -1.22);
  root.userData.hipPos = new THREE.Vector3(0.22, -0.23, -0.34);
  root.userData.adsPos = new THREE.Vector3(0.0, -0.156, -0.28);
  return root;
}

function buildZhugeCrossbow(mats) {
  const root = new THREE.Group();

  // Main tiller stock
  const tiller = tagSlot(new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.048, 0.52), mats.rosewood), 'wood');
  tiller.position.set(0, -0.025, -0.28);
  root.add(tiller);

  // Curved composite bow prod (横向弓臂)
  const prodGeo = createTubeSweep(
    [[-0.36, 0.0, -0.42], [-0.2, 0.005, -0.5], [0, 0.006, -0.52], [0.2, 0.005, -0.5], [0.36, 0.0, -0.42]],
    0.015,
    24,
    8
  );
  const prod = tagSlot(new THREE.Mesh(prodGeo, mats.darkTimber), 'wood');
  root.add(prod);

  // Brass end caps on bow arms
  for (const sx of [-1, 1]) {
    const cap = tagSlot(new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.014, 0.04, 8), mats.agedBrass), 'brass');
    cap.rotation.z = sx * 0.8;
    cap.position.set(sx * 0.36, 0, -0.42);
    root.add(cap);
  }

  // Bowstring (animated on fire)
  const stringGeo = new THREE.BufferGeometry();
  const strPts = new Float32Array([-0.35, 0, -0.42, 0, 0, -0.34, 0.35, 0, -0.42]);
  stringGeo.setAttribute('position', new THREE.BufferAttribute(strPts, 3));
  const bowstring = new THREE.Line(stringGeo, new THREE.LineBasicMaterial({ color: 0xd9ccb0 }));
  root.add(bowstring);

  // Repeating top bolt magazine (箭匣)
  const magGroup = new THREE.Group();
  const magBox = tagSlot(new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.075, 0.34), mats.lacquerWood), 'wood');
  magBox.position.set(0, 0.038, -0.28);
  magGroup.add(magBox);

  // Visible stacked bolts inside top slot
  for (let i = 0; i < 3; i++) {
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.26, 6), mats.agedBrass);
    bolt.rotation.x = Math.PI * 0.5;
    bolt.position.set(0, 0.052 + i * 0.009, -0.28);
    magGroup.add(bolt);
  }
  // Brass front sight on magazine
  const sight = tagSlot(new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.022, 0.012), mats.agedBrass), 'brass');
  sight.position.set(0, 0.084, -0.43);
  magGroup.add(sight);
  root.add(magGroup);

  // Lever handle
  const lever = tagSlot(new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.11, 0.024), mats.agedBrass), 'brass');
  lever.position.set(0, -0.01, -0.08);
  lever.rotation.x = -0.35;
  root.add(lever);

  root.userData.magGroup = magGroup;
  root.userData.lever = lever;
  root.userData.bowstring = bowstring;
  root.userData.muzzlePos = new THREE.Vector3(0, 0.01, -0.56);
  root.userData.hipPos = new THREE.Vector3(0.21, -0.22, -0.3);
  root.userData.adsPos = new THREE.Vector3(0.0, -0.18, -0.26);
  return root;
}

function buildXiuchunSaber(mats) {
  const root = new THREE.Group();

  // Grip wrapped in dark cord
  const grip = tagSlot(new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.019, 0.19, 10), mats.rosewood), 'wood');
  grip.position.set(0, -0.09, 0);
  root.add(grip);

  // Pommel
  const pommel = tagSlot(new THREE.Mesh(new THREE.SphereGeometry(0.023, 10, 10), mats.agedBrass), 'brass');
  pommel.position.set(0, -0.19, 0);
  root.add(pommel);

  // Crimson silk tassel (刀穗)
  const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.11, 8), mats.crimsonCloth);
  tassel.position.set(0, -0.25, 0.01);
  root.add(tassel);

  // Brass disc guard (护手盘)
  const guard = tagSlot(new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.012, 16), mats.agedBrass), 'brass');
  guard.position.set(0, 0.008, 0);
  root.add(guard);

  // Curved Goose-Quill Blade (雁翎刀身)
  const bladePts = [
    [-0.014, 0.01],
    [0.014, 0.01],
    [0.017, 0.22],
    [0.022, 0.4],
    [0.01, 0.5], // clipped false-edge tip
    [-0.005, 0.55],
    [-0.014, 0.42],
    [-0.014, 0.2],
  ];
  const bladeGeo = createBeveledExtrude(bladePts, 0.005, { bevelSize: 0.003, bevelThickness: 0.002 });
  bladeGeo.rotateY(Math.PI * 0.5);
  const blade = tagSlot(new THREE.Mesh(bladeGeo, mats.bluedSteel), 'metal');
  root.add(blade);

  // Tilt saber naturally in lower-right foreground
  root.rotation.set(-0.56, -0.32, 0.24);
  root.userData.baseRot = new THREE.Euler(-0.56, -0.32, 0.24);
  root.userData.parryRot = new THREE.Euler(0.15, 0.52, 1.12);
  root.userData.hipPos = new THREE.Vector3(0.26, -0.26, -0.42);
  root.userData.adsPos = new THREE.Vector3(0.05, -0.14, -0.38);
  return root;
}

function buildZhentianlei(mats) {
  const root = new THREE.Group();

  // Glazed ceramic sphere bomb
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.068, 18, 14), mats.ceramicBomb);
  root.add(body);

  // Hemp rope cross-bands
  for (let i = 0; i < 3; i++) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.069, 0.0055, 6, 20), mats.hempRope);
    band.rotation.y = (i * Math.PI) / 3;
    band.rotation.x = 0.4;
    root.add(band);
  }

  // Wooden plug neck
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.026, 10), mats.darkTimber);
  neck.position.y = 0.066;
  root.add(neck);

  // Fuse & ember
  const fuseCurve = createTubeSweep([[0, 0.078, 0], [0.015, 0.11, 0.01], [0.032, 0.125, -0.01]], 0.004, 10, 6);
  const fuse = new THREE.Mesh(fuseCurve, mats.hempRope);
  const spark = new THREE.Mesh(new THREE.SphereGeometry(0.01, 8, 8), mats.matchEmber);
  spark.position.set(0.032, 0.125, -0.01);
  root.add(fuse, spark);

  root.userData.spark = spark;
  root.userData.hipPos = new THREE.Vector3(0.22, -0.2, -0.34);
  root.userData.adsPos = new THREE.Vector3(0.16, -0.15, -0.32);
  return root;
}

export class ViewmodelRig {
  constructor(vmScene) {
    this.vmScene = vmScene;
    this.mats = getMaterials();
    this.root = new THREE.Group();
    this.vmScene.add(this.root);

    this.arms = buildMingArms(this.mats);
    this.root.add(this.arms);

    this.models = [
      buildLumiMusket(this.mats),
      buildSanyanchong(this.mats),
      buildHongyiJingal(this.mats),
      buildZhugeCrossbow(this.mats),
      buildXiuchunSaber(this.mats),
      buildZhentianlei(this.mats),
    ];

    this.models.forEach((m, idx) => {
      m.visible = idx === 0;
      this.root.add(m);
    });

    this.activeIndex = 0;
    this.finishId = 'standard';

    this.recoilZ = 0;
    this.recoilRotX = 0;
    this.meleeTimer = 0;
    this.meleeDuration = 0.34;
    this.meleeStage = 0;
    this.reloadProgress = 0;
    this.reloading = false;
    this.inspectTimer = 0;
    this.adsBlend = 0;
    this.switchDrop = 0;
    this.time = 0;
  }

  setActiveWeapon(index) {
    if (index === this.activeIndex) return;
    this.activeIndex = index;
    this.models.forEach((m, i) => (m.visible = i === index));
    this.switchDrop = 0.18;
    this.inspectTimer = 0;
  }

  setFinish(finishId) {
    this.finishId = finishId;
    for (const m of this.models) {
      applyWeaponFinish(m, finishId);
    }
  }

  triggerFire(slotIndex) {
    if (slotIndex === 4) {
      this.meleeTimer = this.meleeDuration;
      this.meleeStage = (this.meleeStage + 1) % 3;
    } else {
      this.recoilZ = slotIndex === 1 || slotIndex === 2 ? 0.145 : slotIndex === 0 ? 0.095 : 0.045;
      this.recoilRotX = slotIndex === 1 || slotIndex === 2 ? 0.3 : slotIndex === 0 ? 0.16 : 0.05;
    }
    this.inspectTimer = 0;
  }

  triggerInspect() {
    this.inspectTimer = 2.6;
  }

  update(dt, player, reloading, reloadFrac, parrying) {
    this.time += dt;
    this.reloading = reloading;
    this.reloadProgress = reloadFrac;

    const model = this.models[this.activeIndex];
    const hip = model.userData.hipPos;
    const ads = model.userData.adsPos;

    const adsTarget = player.ads && !reloading ? 1 : 0;
    this.adsBlend = THREE.MathUtils.lerp(this.adsBlend, adsTarget, Math.min(1, 14 * dt));

    this.recoilZ = THREE.MathUtils.lerp(this.recoilZ, 0, Math.min(1, 13 * dt));
    this.recoilRotX = THREE.MathUtils.lerp(this.recoilRotX, 0, Math.min(1, 11 * dt));
    this.switchDrop = THREE.MathUtils.lerp(this.switchDrop, 0, Math.min(1, 10 * dt));

    const horiz = Math.hypot(player.velocity.x, player.velocity.z);
    const swayAmt = (1 - this.adsBlend * 0.72) * (horiz > 0.5 ? 0.011 : 0.0025);
    const swayX = Math.cos(player.bobPhase * 0.5) * swayAmt;
    const swayY = Math.abs(Math.sin(player.bobPhase)) * swayAmt;

    const pos = new THREE.Vector3().lerpVectors(hip, ads, this.adsBlend);
    pos.x += swayX;
    pos.y -= swayY + this.switchDrop;
    pos.z += this.recoilZ;

    let rotX = this.recoilRotX - this.switchDrop * 1.4;
    let rotY = 0;
    let rotZ = 0;

    // Reload dip & ramrod / magazine motion
    if (reloading) {
      const dip = Math.sin(reloadFrac * Math.PI);
      pos.y -= dip * 0.14;
      rotX -= dip * 0.42;
      rotZ += dip * 0.25;
      if (this.activeIndex === 0 && model.userData.ramrod) {
        model.userData.ramrod.position.z = -0.5 + dip * 0.28;
      }
    } else if (this.activeIndex === 0 && model.userData.ramrod) {
      model.userData.ramrod.position.z = -0.5;
    }

    // Inspect animation
    if (this.inspectTimer > 0 && !reloading && !player.ads) {
      this.inspectTimer = Math.max(0, this.inspectTimer - dt);
      const t = Math.sin((this.inspectTimer / 2.6) * Math.PI);
      rotY += t * 0.55;
      rotZ -= t * 0.24;
      pos.x -= t * 0.06;
    }

    // Melee combo / Parry animation for 绣春刀 (slot 4)
    if (this.activeIndex === 4) {
      const base = model.userData.baseRot;
      const parry = model.userData.parryRot;
      if (this.meleeTimer > 0) {
        this.meleeTimer = Math.max(0, this.meleeTimer - dt);
        const p = 1 - this.meleeTimer / this.meleeDuration;
        const swing = Math.sin(p * Math.PI);
        const dir = this.meleeStage === 1 ? -1 : 1;
        model.rotation.set(
          base.x - swing * 1.15,
          base.y + swing * 1.35 * dir,
          base.z + swing * 1.05 * dir
        );
        pos.x -= swing * 0.18 * dir;
        pos.z -= swing * 0.14;
      } else if (parrying) {
        model.rotation.set(
          THREE.MathUtils.lerp(model.rotation.x, parry.x, 16 * dt),
          THREE.MathUtils.lerp(model.rotation.y, parry.y, 16 * dt),
          THREE.MathUtils.lerp(model.rotation.z, parry.z, 16 * dt)
        );
      } else {
        model.rotation.set(
          THREE.MathUtils.lerp(model.rotation.x, base.x, 12 * dt),
          THREE.MathUtils.lerp(model.rotation.y, base.y, 12 * dt),
          THREE.MathUtils.lerp(model.rotation.z, base.z, 12 * dt)
        );
      }
    }

    // Matchlock hammer & glowing ember pulse (slot 0 & 2)
    if (this.activeIndex === 0 || this.activeIndex === 2) {
      const hp = model.userData.hammerPivot;
      if (hp) hp.rotation.x = -this.recoilRotX * 2.2;
      if (model.userData.ember) {
        const s = 0.85 + Math.sin(this.time * 14) * 0.22;
        model.userData.ember.scale.setScalar(s);
      }
    }

    // Crossbow bowstring snap (slot 3)
    if (this.activeIndex === 3 && model.userData.bowstring) {
      const pull = this.recoilZ > 0.01 ? -0.42 : -0.34;
      const posAttr = model.userData.bowstring.geometry.getAttribute('position');
      posAttr.setZ(1, pull);
      posAttr.needsUpdate = true;
      if (model.userData.lever) {
        model.userData.lever.rotation.x = -0.35 - this.recoilZ * 6.0;
      }
    }

    // Zhentianlei fuse spark flicker (slot 5)
    if (this.activeIndex === 5 && model.userData.spark) {
      model.userData.spark.scale.setScalar(0.8 + Math.sin(this.time * 24) * 0.35);
    }

    this.root.position.copy(pos);
    this.root.rotation.set(rotX, rotY, rotZ);

    // Hide left forearm when holding single-handed saber or grenade (slots 4 & 5)
    this.arms.leftArm.visible = this.activeIndex <= 3;
  }
}
