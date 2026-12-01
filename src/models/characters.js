import * as THREE from 'three';
import { createBeveledExtrude, createLatheProfile, createTubeSweep } from './geomCraft.js';
import { getMaterials } from './materials.js';

/**
 * Articulated Procedural Humanoid Rigs, Friendly NPCs, and Multi-Stage Bosses
 * Every mesh carries `userData.hitZone` ('head' | 'body' | 'shield' | 'weakpoint').
 */

function tagZone(mesh, zone) {
  mesh.userData.hitZone = zone;
  return mesh;
}

export function buildEnemyModel(type = 'bandit') {
  const mats = getMaterials();
  const root = new THREE.Group();

  const armorMat =
    type === 'musketeer' ? mats.heavyArmor : type === 'shieldman' ? mats.heavyArmor : mats.rebelArmor;

  // Pelvis & Legs
  const pelvis = new THREE.Group();
  pelvis.position.y = 0.9;
  root.add(pelvis);

  // Waist / hip block bridging legs seamlessly into torso
  const waist = tagZone(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.24, 0.26), armorMat), 'body');
  waist.position.y = 0.04;
  pelvis.add(waist);

  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.13, 0.02, 0);
  const lThigh = tagZone(new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.08, 0.48, 8), armorMat), 'body');
  lThigh.position.y = -0.22;
  const lShin = tagZone(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.47, 8), mats.darkTimber), 'body');
  lShin.position.y = -0.66;
  leftLeg.add(lThigh, lShin);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.13, 0.02, 0);
  const rThigh = lThigh.clone();
  const rShin = lShin.clone();
  rightLeg.add(rThigh, rShin);
  pelvis.add(leftLeg, rightLeg);

  // Torso (layered Ming padded armor + collar + shoulder pauldrons)
  const torso = new THREE.Group();
  torso.position.y = 0.04;
  pelvis.add(torso);

  const chest = tagZone(new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.56, 0.29), armorMat), 'body');
  chest.position.y = 0.3;
  chest.castShadow = true;
  torso.add(chest);

  const belt = tagZone(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.09, 0.31), mats.agedBrass), 'body');
  belt.position.y = 0.07;
  torso.add(belt);

  // Ming Knee-Length Brigandine Skirt Tassets (罩甲衣摆) & Brass Chest Mirror (护心镜)
  const skirt = tagZone(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.31, 0.42, 10, 1, false), armorMat), 'body');
  skirt.position.y = -0.14;
  torso.add(skirt);

  if (type === 'musketeer' || type === 'shieldman') {
    const mirror = tagZone(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 12), mats.agedBrass), 'body');
    mirror.rotation.x = Math.PI * 0.5;
    mirror.position.set(0, 0.33, 0.155);
    torso.add(mirror);
  }

  // Shoulder pauldrons
  for (const sx of [-0.28, 0.28]) {
    const pauldron = tagZone(new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.6), armorMat), 'body');
    pauldron.position.set(sx, 0.52, 0);
    pauldron.rotation.z = sx < 0 ? 0.35 : -0.35;
    torso.add(pauldron);
  }

  // Solid collar & neck bridging chest into head
  const neck = tagZone(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.16, 10), mats.skinTone), 'body');
  neck.position.y = 0.62;
  torso.add(neck);

  // Head + Ming Helmet / Conical Bamboo Hat / Headband
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.64, 0);
  const head = tagZone(new THREE.Mesh(new THREE.SphereGeometry(0.148, 12, 10), mats.skinTone), 'head');
  head.position.y = 0.1;
  head.castShadow = true;
  headGroup.add(head);

  if (type === 'archer') {
    // Bamboo conical hat (斗笠) + back quiver
    const hat = tagZone(new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.16, 16), mats.hempRope), 'head');
    hat.position.y = 0.23;
    headGroup.add(hat);
    const quiver = tagZone(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.48, 8), mats.darkTimber), 'body');
    quiver.position.set(-0.12, 0.36, -0.18);
    quiver.rotation.z = -0.25;
    torso.add(quiver);
  } else if (type === 'musketeer' || type === 'shieldman') {
    // Iron Ming bowl helmet (明军尖顶盔) with crimson tassel plume
    const helmProfile = [[0.16, 0.0], [0.165, 0.07], [0.12, 0.17], [0.02, 0.24], [0, 0.29]];
    const helm = tagZone(new THREE.Mesh(createLatheProfile(helmProfile, 14), mats.forgedIron), 'head');
    helm.position.y = 0.12;
    const plume = tagZone(new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.16, 8), mats.crimsonCloth), 'head');
    plume.position.y = 0.42;
    headGroup.add(helm, plume);
  } else {
    // Crimson rebel headband
    const band = tagZone(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.06, 12), mats.crimsonCloth), 'head');
    band.position.y = 0.16;
    headGroup.add(band);
  }
  torso.add(headGroup);

  // Arms
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.29, 0.48, 0);
  const lArmMesh = tagZone(new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.055, 0.52, 8), armorMat), 'body');
  lArmMesh.position.y = -0.22;
  leftArm.add(lArmMesh);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.29, 0.48, 0);
  const rArmMesh = lArmMesh.clone();
  rightArm.add(rArmMesh);
  torso.add(leftArm, rightArm);

  // Weapon & Shield attachments
  let telegraphGlow = null;
  let shieldMesh = null;

  if (type === 'bandit') {
    const saber = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.72, 0.08), mats.bluedSteel);
    saber.position.set(0, -0.45, 0.28);
    saber.rotation.x = Math.PI * 0.4;
    rightArm.add(saber);
  } else if (type === 'archer') {
    const bow = new THREE.Mesh(
      createTubeSweep([[0, -0.45, 0.1], [0, -0.15, 0.28], [0, 0.15, 0.28], [0, 0.45, 0.1]], 0.02, 12, 6),
      mats.darkTimber
    );
    bow.position.set(0, -0.25, 0.18);
    leftArm.add(bow);
  } else if (type === 'musketeer') {
    const gun = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.95, 8), mats.forgedIron);
    gun.rotation.x = Math.PI * 0.5;
    gun.position.set(-0.08, -0.24, 0.44);
    rightArm.add(gun);

    telegraphGlow = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), mats.matchEmber);
    telegraphGlow.position.set(-0.08, -0.2, 0.92);
    telegraphGlow.visible = false;
    rightArm.add(telegraphGlow);
  } else if (type === 'shieldman') {
    const saber = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.78, 0.09), mats.bluedSteel);
    saber.position.set(0, -0.45, 0.3);
    saber.rotation.x = Math.PI * 0.4;
    rightArm.add(saber);

    // Iron-rimmed Rattan Round Shield (藤牌)
    const shieldGroup = new THREE.Group();
    const shieldDisk = tagZone(new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.08, 16), mats.hempRope), 'shield');
    shieldDisk.rotation.x = Math.PI * 0.5;
    const shieldRim = tagZone(new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.035, 6, 18), mats.forgedIron), 'shield');
    const shieldBoss = tagZone(new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), mats.agedBrass), 'shield');
    shieldBoss.scale.z = 0.5;
    shieldBoss.position.z = 0.04;
    shieldGroup.add(shieldDisk, shieldRim, shieldBoss);
    shieldGroup.position.set(0.05, -0.22, 0.36);
    leftArm.add(shieldGroup);
    shieldMesh = shieldGroup;
  } else if (type === 'firecart') {
    // Authentic Late Ming Siege Unit: Rebel pushing a wooden gunpowder wheelbarrow!
    leftArm.rotation.x = -0.85;
    rightArm.rotation.x = -0.85;

    const cart = new THREE.Group();
    cart.position.set(0, 0, 0.85);
    const wheel = tagZone(new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.08, 12), mats.darkTimber), 'body');
    wheel.rotation.z = Math.PI * 0.5;
    wheel.position.set(0, 0.34, 0.32);
    const frame = tagZone(new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.1, 1.15), mats.darkTimber), 'body');
    frame.position.set(0, 0.48, 0);
    // Glowing red gunpowder keg (weakpoint: shooting triggers massive chain blast!)
    const kegMat = mats.crimsonCloth.clone();
    kegMat.emissive = new THREE.Color(0x881a08);
    kegMat.emissiveIntensity = 0.55;
    const keg = tagZone(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.68, 12), kegMat), 'weakpoint');
    keg.rotation.x = Math.PI * 0.5;
    keg.position.set(0, 0.72, 0.05);
    keg.castShadow = true;
    const fuseTip = tagZone(new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), mats.matchEmber), 'weakpoint');
    fuseTip.position.set(0, 0.96, 0.3);
    cart.add(wheel, frame, keg, fuseTip);
    root.add(cart);
  }

  root.userData.rig = {
    pelvis,
    torso,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    telegraphGlow,
    shieldMesh,
  };
  return root;
}

export function buildFriendlyNPC(role = 'laozhou') {
  const mats = getMaterials();
  const root = new THREE.Group();
  const isOfficer = role === 'luMingyuan';
  const clothMat = isOfficer ? mats.mingArmor : mats.rebelArmor;

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.27, 0.95, 10), clothMat);
  body.position.y = 0.85;
  body.castShadow = true;
  root.add(body);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.095, 0.18, 10), mats.skinTone);
  neck.position.y = 1.36;
  root.add(neck);

  const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.55, 8), mats.darkTimber);
  legs.position.y = 0.28;
  root.add(legs);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.148, 12, 10), mats.skinTone);
  head.position.y = 1.48;
  head.castShadow = true;
  root.add(head);

  if (isOfficer) {
    const helm = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.22, 12), mats.forgedIron);
    helm.position.y = 1.6;
    const plume = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.18, 8), mats.crimsonCloth);
    plume.position.y = 1.75;
    root.add(helm, plume);
  } else {
    // Old blacksmith / civilian cap
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.08, 10), mats.darkTimber);
    cap.position.y = 1.59;
    root.add(cap);
  }

  const rArm = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.48, 8), clothMat);
  rArm.position.set(0.28, 1.12, 0.14);
  rArm.rotation.x = -0.6;
  root.add(rArm);

  root.userData.arm = rArm;
  return root;
}

/**
 * Boss 1 (Chapter 2): 铁甲攻城冲车 (Ironclad Siege Battering Ram)
 * Two destructible front armored shields cover an internal glowing oil/powder core (weakpoint).
 */
export function buildSiegeRamBoss() {
  const mats = getMaterials();
  const root = new THREE.Group();

  // Heavy wheeled timber chassis
  const frame = tagZone(new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.55, 5.2), mats.darkTimber), 'body');
  frame.position.y = 0.85;
  frame.castShadow = true;
  root.add(frame);

  for (const sx of [-1.75, 1.75]) {
    for (const sz of [-1.7, 0, 1.7]) {
      const wheel = tagZone(new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.28, 16), mats.darkTimber), 'body');
      wheel.rotation.z = Math.PI * 0.5;
      wheel.position.set(sx, 0.62, sz);
      wheel.castShadow = true;
      root.add(wheel);

      const tire = tagZone(new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.64, 0.14, 16), mats.forgedIron), 'body');
      tire.rotation.z = Math.PI * 0.5;
      tire.position.set(sx, 0.62, sz);
      root.add(tire);
    }
  }

  // Sloped Iron-Clad Oxhide Roof Shelter
  const roofLeft = tagZone(new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.22, 5.4), mats.heavyArmor), 'body');
  roofLeft.position.set(-0.95, 2.55, 0);
  roofLeft.rotation.z = 0.62;
  roofLeft.castShadow = true;
  const roofRight = roofLeft.clone();
  roofRight.position.x = 0.95;
  roofRight.rotation.z = -0.62;
  root.add(roofLeft, roofRight);

  // Iron-capped battering ram log suspended inside
  const ramGroup = new THREE.Group();
  const log = tagZone(new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 4.6, 12), mats.rosewood), 'body');
  log.rotation.x = Math.PI * 0.5;
  const ironCap = tagZone(new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.85, 12), mats.forgedIron), 'body');
  ironCap.rotation.x = Math.PI * 0.5;
  ironCap.position.z = 2.65;
  ramGroup.add(log, ironCap);
  ramGroup.position.set(0, 1.55, 0.2);
  root.add(ramGroup);

  // Destructible Front Armored Shields
  const shieldLeft = tagZone(new THREE.Mesh(new THREE.BoxGeometry(1.55, 2.25, 0.24), mats.heavyArmor), 'shield');
  shieldLeft.position.set(-0.88, 1.65, 2.42);
  shieldLeft.rotation.y = -0.18;
  shieldLeft.castShadow = true;
  const shieldRight = tagZone(new THREE.Mesh(new THREE.BoxGeometry(1.55, 2.25, 0.24), mats.heavyArmor), 'shield');
  shieldRight.position.set(0.88, 1.65, 2.42);
  shieldRight.rotation.y = 0.18;
  shieldRight.castShadow = true;
  root.add(shieldLeft, shieldRight);

  // Internal Glowing Powder & Oil Core (weakpoint exposed when shields shatter!)
  const weakCore = tagZone(new THREE.Mesh(new THREE.SphereGeometry(0.62, 14, 12), mats.brazierEmber), 'weakpoint');
  weakCore.position.set(0, 1.65, 1.45);
  root.add(weakCore);

  // Rebel war banners on rear
  for (const sx of [-1.2, 1.2]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.8, 8), mats.darkTimber);
    pole.position.set(sx, 3.2, -2.3);
    const ban = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.3, 4, 3), mats.bannerRebel);
    ban.position.set(sx + 0.45, 3.9, -2.3);
    ban.userData.isBanner = true;
    root.add(pole, ban);
  }

  root.userData.bossRig = {
    ramGroup,
    shieldLeft,
    shieldRight,
    weakCore,
    leftShieldHp: 220,
    rightShieldHp: 220,
  };
  return root;
}

/**
 * Boss 2 (Chapter 3): 重甲降将 · 赵铁山
 * Towering Ming-turned-Rebel commander with horned iron helmet,
 * destructible iron tower shield (Phase 1), and massive Zhanmadao (斩马刀).
 */
export function buildGeneralZhaoBoss() {
  const mats = getMaterials();
  const root = new THREE.Group();
  root.scale.setScalar(1.36);

  const pelvis = new THREE.Group();
  pelvis.position.y = 0.94;
  root.add(pelvis);

  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.16, 0, 0);
  const lLegMesh = tagZone(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.92, 10), mats.heavyArmor), 'body');
  lLegMesh.position.y = -0.46;
  leftLeg.add(lLegMesh);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.16, 0, 0);
  rightLeg.add(lLegMesh.clone());
  pelvis.add(leftLeg, rightLeg);

  const torso = new THREE.Group();
  torso.position.y = 0.08;
  pelvis.add(torso);

  // Mountain-pattern cuirass + pauldrons
  const cuirass = tagZone(new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.64, 0.34), mats.heavyArmor), 'body');
  cuirass.position.y = 0.32;
  cuirass.castShadow = true;
  torso.add(cuirass);

  const brassCore = tagZone(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.06, 12), mats.agedBrass), 'weakpoint');
  brassCore.rotation.x = Math.PI * 0.5;
  brassCore.position.set(0, 0.36, 0.17);
  torso.add(brassCore);

  const belt = tagZone(new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.1, 0.36), mats.agedBrass), 'body');
  belt.position.y = 0.04;
  torso.add(belt);

  const neck = tagZone(new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.11, 0.18, 10), mats.skinTone), 'body');
  neck.position.y = 0.65;
  torso.add(neck);

  // Horned Iron General Helmet
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.68, 0);
  const head = tagZone(new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), mats.skinTone), 'head');
  head.position.y = 0.1;
  const helm = tagZone(new THREE.Mesh(createLatheProfile([[0.17, 0], [0.18, 0.08], [0.12, 0.22], [0, 0.3]], 14), mats.forgedIron), 'head');
  helm.position.y = 0.14;
  const crest = tagZone(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.24, 0.18), mats.agedBrass), 'head');
  crest.position.set(0, 0.34, 0.04);
  headGroup.add(head, helm, crest);
  torso.add(headGroup);

  // Tattered Crimson Cloak
  const cloak = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 1.25, 4, 4), mats.crimsonCloth);
  cloak.position.set(0, 0.02, -0.22);
  cloak.rotation.x = 0.12;
  torso.add(cloak);

  // Arms + Zhanmadao + Tower Shield
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.36, 0.52, 0);
  const lArmM = tagZone(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.56, 8), mats.heavyArmor), 'body');
  lArmM.position.y = -0.24;
  leftArm.add(lArmM);

  const shieldGroup = new THREE.Group();
  const towerShield = tagZone(new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.08, 0.12), mats.heavyArmor), 'shield');
  const shieldTrim = tagZone(new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.14, 0.14), mats.agedBrass), 'shield');
  shieldGroup.add(towerShield, shieldTrim);
  shieldGroup.position.set(0.08, -0.26, 0.36);
  leftArm.add(shieldGroup);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.36, 0.52, 0);
  const rArmM = lArmM.clone();
  rightArm.add(rArmM);

  // Massive Zhanmadao (斩马长刀)
  const blade = new THREE.Mesh(
    createBeveledExtrude([[-0.03, 0], [0.03, 0], [0.04, 1.15], [0.0, 1.38], [-0.03, 1.1]], 0.015, { bevelSize: 0.004, bevelThickness: 0.004 }),
    mats.bluedSteel
  );
  blade.rotation.y = Math.PI * 0.5;
  blade.rotation.x = Math.PI * 0.36;
  blade.position.set(0, -0.42, 0.25);
  rightArm.add(blade);

  torso.add(leftArm, rightArm);

  // Phase 2 Ember Aura Ring
  const rageAura = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.04, 8, 24), mats.brazierEmber);
  rageAura.rotation.x = Math.PI * 0.5;
  rageAura.position.y = 0.15;
  rageAura.visible = false;
  root.add(rageAura);

  root.userData.rig = { pelvis, torso, headGroup, leftArm, rightArm, leftLeg, rightLeg };
  root.userData.bossRig = {
    shieldGroup,
    rageAura,
    brassCore,
    cloak,
    shieldHp: 260,
  };
  return root;
}
