import * as THREE from 'three';
import {
  buildBarricade,
  buildBeaconBrazier,
  buildBrokenStele,
  buildGatehouse,
  buildGrainCart,
  buildGrainDepot,
  buildHangingLantern,
  buildLanternRope,
  buildMingCannon,
  buildMingHouse,
  buildPaifang,
  buildPowderCache,
  buildRampStairs,
  buildRelicPedestal,
  buildShopBanner,
  buildSnowDrift,
  buildStoneWell,
  buildSupplyCrate,
  buildSurroundingHorizon,
  buildWallSegment,
  buildWatchtower,
  buildWinterTree,
} from '../models/architecture.js';
import { buildFriendlyNPC } from '../models/characters.js';
import { getMaterials } from '../models/materials.js';
import { CHAPTER_SCRIPTS } from '../narrative/script.js';
import { CHAPTER_CONFIGS } from './chapters.js';

/**
 * Level Builder for all 3 Chapters + Animated Main Menu Diorama
 */

export function buildMenuDiorama(scene) {
  const group = new THREE.Group();
  const mats = getMaterials();

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), mats.snowGround);
  ground.rotation.x = -Math.PI * 0.5;
  ground.receiveShadow = true;
  group.add(ground);

  const subScene = { add: (o) => group.add(o) };
  buildSurroundingHorizon(subScene);
  buildWatchtower(subScene, null, -5, -14, 4.6, 0.35);
  buildWallSegment(subScene, null, -14, 0, -14, 12, 4.6, 1.6, 0);
  buildWallSegment(subScene, null, 4, 0, -14, 12, 4.6, 1.6, 0);
  buildPaifang(subScene, null, 7, -4, -0.32);
  buildMingHouse(subScene, null, -13, -1, { rotY: 0.5, signText: '周铁匠铺' });
  buildStoneWell(subScene, null, 2.5, 2.5);
  buildGrainCart(subScene, null, -6.5, 4.0, 0.6);
  buildBeaconBrazier(subScene, null, -1.5, 0, -6.5, true);
  buildHangingLantern(subScene, -8.5, 3.2, -3.5, 0xd93a28);
  buildWinterTree(subScene, null, 13, -8, 1.2);
  buildWinterTree(subScene, null, -14, 6, 1.0);

  scene.add(group);
  return group;
}

export class LevelBuilder {
  constructor(scene, physics, effects, enemyMgr, sound) {
    this.scene = scene;
    this.physics = physics;
    this.effects = effects;
    this.enemyMgr = enemyMgr;
    this.sound = sound;

    this.levelRoot = new THREE.Group();
    this.scene.add(this.levelRoot);

    this.interactables = [];
    this.caches = [];
    this.beacons = [];
    this.cannons = [];
    this.radarStatic = []; // { x, z, w, d, color }
    this.npcs = [];
    this.banners = [];
    this.objectives = [];
    this.currentObjIndex = 0;
    this.chapterId = 1;
    this.extractPoint = null;
    this.extractUnlocked = false;
  }

  clear() {
    this.scene.remove(this.levelRoot);
    this.levelRoot = new THREE.Group();
    this.scene.add(this.levelRoot);

    this.physics.clear();
    this.effects.clearDynamic();
    this.enemyMgr.clear();

    this.interactables.length = 0;
    this.caches.length = 0;
    this.beacons.length = 0;
    this.cannons.length = 0;
    this.radarStatic.length = 0;
    this.npcs.length = 0;
    this.banners.length = 0;
    this.objectives.length = 0;
    this.currentObjIndex = 0;
    this.extractPoint = null;
    this.extractUnlocked = false;
  }

  _collectBanners() {
    this.levelRoot.traverse((obj) => {
      if (obj.userData?.isBanner) this.banners.push(obj);
    });
  }

  _addGround(w, d) {
    const mats = getMaterials();
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mats.snowGround);
    ground.rotation.x = -Math.PI * 0.5;
    ground.receiveShadow = true;
    this.levelRoot.add(ground);
  }

  _addPerimeterWalls(halfW, halfD) {
    // North, East, West enclosure walls
    for (let x = -halfW + 6; x <= halfW - 6; x += 12) {
      buildWallSegment(this.levelRoot, this.physics, x, 0, halfD, 12, 4.6, 1.6, Math.PI);
      this.radarStatic.push({ x, z: halfD, w: 12, d: 1.6 });
    }
    for (let z = -halfD + 6; z <= halfD - 6; z += 12) {
      buildWallSegment(this.levelRoot, this.physics, -halfW, 0, z, 12, 4.6, 1.6, Math.PI * 0.5);
      buildWallSegment(this.levelRoot, this.physics, halfW, 0, z, 12, 4.6, 1.6, -Math.PI * 0.5);
      this.radarStatic.push({ x: -halfW, z, w: 1.6, d: 12 });
      this.radarStatic.push({ x: halfW, z, w: 1.6, d: 12 });
    }
  }

  _addRelics(chapterId, positions) {
    const relics = CHAPTER_SCRIPTS[chapterId].relics;
    positions.forEach(([x, y, z], idx) => {
      const r = relics[idx];
      if (!r) return;
      const mesh = buildRelicPedestal(this.levelRoot, x, y, z);
      this.interactables.push({
        id: r.id,
        kind: 'relic',
        pos: new THREE.Vector3(x, y, z),
        radius: 2.8,
        prompt: `[E] 检视残卷：${r.title}`,
        done: false,
        mesh,
        relic: r,
      });
    });
  }

  _addSupply(x, y, z) {
    const mesh = buildSupplyCrate(this.levelRoot, this.physics, x, y, z);
    this.interactables.push({
      id: `sup_${x}_${z}`,
      kind: 'supply',
      pos: new THREE.Vector3(x, y, z),
      radius: 2.8,
      prompt: '[E] 开启神机军械箱（补满弹药与气血）',
      done: false,
      cooldown: 0,
      mesh,
    });
  }

  buildChapter(chapterId) {
    this.clear();
    this.chapterId = chapterId;
    const cfg = CHAPTER_CONFIGS[chapterId];
    this.physics.setBounds(cfg.bounds.minX, cfg.bounds.maxX, cfg.bounds.minZ, cfg.bounds.maxZ);

    if (chapterId === 1) this._buildChapter1();
    else if (chapterId === 2) this._buildChapter2();
    else this._buildChapter3();

    this._collectBanners();
    return cfg;
  }

  _buildChapter1() {
    this._addGround(120, 120);
    buildSurroundingHorizon(this.levelRoot);
    this._addPerimeterWalls(38, 38);

    // North Barbican Gatehouse (Exit to Chapter 2)
    buildGatehouse(this.levelRoot, this.physics, 0, -34, 0, 16, 6.4, 2.4);
    buildWallSegment(this.levelRoot, this.physics, -14, 0, -34, 12, 4.6, 1.6, 0);
    buildWallSegment(this.levelRoot, this.physics, 14, 0, -34, 12, 4.6, 1.6, 0);
    buildWallSegment(this.levelRoot, this.physics, -26, 0, -34, 12, 4.6, 1.6, 0);
    buildWallSegment(this.levelRoot, this.physics, 26, 0, -34, 12, 4.6, 1.6, 0);

    // Ming Courtyard Houses along main snowy street
    buildMingHouse(this.levelRoot, this.physics, -16, 12, { rotY: Math.PI * 0.5, signText: '宁石义仓', warmWindow: true });
    buildShopBanner(this.levelRoot, -11.5, 3.6, 15.2, '义', Math.PI * 0.5);
    buildGrainDepot(this.levelRoot, this.physics, -10.5, 11);
    buildGrainDepot(this.levelRoot, this.physics, -10.5, 14.5);

    buildMingHouse(this.levelRoot, this.physics, 17, 6, { rotY: -Math.PI * 0.5, signText: '周铁匠铺', warmWindow: true });
    buildShopBanner(this.levelRoot, 12.2, 3.6, 9.5, '铁', -Math.PI * 0.5);
    buildMingHouse(this.levelRoot, this.physics, -17, -12, { rotY: Math.PI * 0.5, ruined: true });
    buildMingHouse(this.levelRoot, this.physics, 18, -14, { rotY: -Math.PI * 0.5, signText: '惠民药局', warmWindow: false });
    buildShopBanner(this.levelRoot, 13.0, 3.6, -11.0, '药', -Math.PI * 0.5);
    buildMingHouse(this.levelRoot, this.physics, -24, 24, { rotY: 0, ruined: true });

    // Authentic 1644 street props: overhead lantern rope, stone well, wooden grain cart, snowdrifts
    buildLanternRope(this.levelRoot, -11.5, 5.0, 18.0, 12.0, 5.0, 18.0);
    buildLanternRope(this.levelRoot, -11.5, 5.0, 3.0, 12.0, 5.0, 3.0);
    buildStoneWell(this.levelRoot, this.physics, 6.8, 22.0);
    buildGrainCart(this.levelRoot, this.physics, -5.8, 20.5, 0.45);
    buildBrokenStele(this.levelRoot, this.physics, 7.5, -4.5, -0.3);
    buildSnowDrift(this.levelRoot, -12.2, 22.5, 3.2, 0.7, 1.8, 0.2);
    buildSnowDrift(this.levelRoot, 12.2, 16.5, 2.8, 0.65, 1.7, -0.3);

    this.radarStatic.push(
      { x: -16, z: 12, w: 5.6, d: 7.4 },
      { x: 17, z: 6, w: 5.6, d: 7.4 },
      { x: -17, z: -12, w: 5.6, d: 7.4 },
      { x: 18, z: -14, w: 5.6, d: 7.4 }
    );

    // Drum Watchtower with climbable ramp on west side
    buildWatchtower(this.levelRoot, this.physics, 0, -10, 3.6, 0);
    buildRampStairs(this.levelRoot, this.physics, -6.2, -10, 3.2, 8.2, 3.6, 'z', -1);

    // Street cover & atmosphere
    buildBarricade(this.levelRoot, this.physics, -3, 21, 0.12, 3.4);
    buildBarricade(this.levelRoot, this.physics, 4, 14, -0.18, 3.4);
    buildBarricade(this.levelRoot, this.physics, -2, -2, 0.08, 3.6);
    buildHangingLantern(this.levelRoot, -11.5, 3.0, 12, 0xd93a28);
    buildHangingLantern(this.levelRoot, 12.2, 3.0, 6, 0xff9438);
    buildWinterTree(this.levelRoot, this.physics, -25, 2, 1.15);
    buildWinterTree(this.levelRoot, this.physics, 26, -24, 1.25);
    this.effects.addFireEmitter(-16.5, 1.6, -12, 1.1);
    this.effects.addFireEmitter(-24, 1.4, 24, 0.9);

    // Friendly NPC: 周阿伯 & 小满 sheltering near Blacksmith
    const zhou = buildFriendlyNPC('laozhou');
    zhou.position.set(12.2, 0, 8.8);
    zhou.rotation.y = -1.2;
    this.levelRoot.add(zhou);
    this.npcs.push({ mesh: zhou, name: '周阿伯', pos: zhou.position });

    const civ = buildFriendlyNPC('civilian');
    civ.position.set(12.8, 0, 9.8);
    civ.scale.setScalar(0.75);
    this.levelRoot.add(civ);
    this.npcs.push({ mesh: civ, name: '小满', pos: civ.position });

    // Signal Beacon Brazier atop Watchtower Ramp / Plaza
    const beacon = buildBeaconBrazier(this.levelRoot, this.physics, 0, 0, -2.8, false);
    this.beacons.push(beacon);
    this.interactables.push({
      id: 'c1_beacon',
      kind: 'beacon',
      pos: new THREE.Vector3(0, 0, -2.8),
      radius: 3.0,
      prompt: '[E] 点燃鼓楼求援烽火',
      done: false,
      locked: true,
      mesh: beacon,
    });

    // Supply Crates & Relics
    this._addSupply(-11.5, 0, 16);
    this._addSupply(11.5, 0, 5.2);
    this._addSupply(5.5, 0, -22);
    this._addRelics(1, [
      [-6.5, 0, -8.5],
      [11.2, 0, 3.2],
      [-12.2, 0, 8.2],
    ]);

    // Enemy Waves tagged by zone
    this.enemyMgr.spawnEnemy('bandit', -8, 0, 15, { zoneTag: 'granary', alerted: true });
    this.enemyMgr.spawnEnemy('bandit', -10, 0, 9, { zoneTag: 'granary', alerted: true });
    this.enemyMgr.spawnEnemy('archer', -12, 0, 4, { zoneTag: 'granary' });

    this.enemyMgr.spawnEnemy('bandit', 10, 0, 10, { zoneTag: 'blacksmith' });
    this.enemyMgr.spawnEnemy('musketeer', 11, 0, 3, { zoneTag: 'blacksmith' });
    this.enemyMgr.spawnEnemy('shieldman', 8, 0, 6, { zoneTag: 'blacksmith' });

    this.enemyMgr.spawnEnemy('musketeer', -5, 0, -17, { zoneTag: 'plaza' });
    this.enemyMgr.spawnEnemy('archer', 6, 0, -18, { zoneTag: 'plaza' });
    this.enemyMgr.spawnEnemy('shieldman', 0, 0, -20, { zoneTag: 'plaza' });
    this.enemyMgr.spawnEnemy('firecart', -2, 0, 7, { zoneTag: 'plaza', alerted: true });

    this.extractPoint = new THREE.Vector3(0, 0, -32.5);

    this.objectives = [
      { id: 'granary', text: '清剿【宁石义仓】流寇，保住余粮 (0/3)', done: false },
      { id: 'blacksmith', text: '驰援【周铁匠铺】，救下周阿伯与百姓 (0/3)', done: false },
      { id: 'beacon', text: '前往鼓楼前庭，按 [E] 点燃求援烽火', done: false },
      { id: 'retreat', text: '退守北面【瓮城城门】，准备迎战主力', done: false },
    ];
  }

  _buildChapter2() {
    this._addGround(120, 120);
    buildSurroundingHorizon(this.levelRoot);
    this._addPerimeterWalls(40, 36);

    // North City Wall Battle Line (elevated platform y = 4.5m, z = -22..-14)
    buildWallSegment(this.levelRoot, this.physics, -24, 0, -18, 16, 4.5, 3.2, 0);
    buildWallSegment(this.levelRoot, this.physics, -8, 0, -18, 16, 4.5, 3.2, 0);
    buildWallSegment(this.levelRoot, this.physics, 8, 0, -18, 16, 4.5, 3.2, 0);
    buildWallSegment(this.levelRoot, this.physics, 24, 0, -18, 16, 4.5, 3.2, 0);

    // Central Watchtower behind wall
    buildWatchtower(this.levelRoot, this.physics, 0, -28, 4.6, 0);

    // Two wide Stone Ramps climbing onto the elevated battlements
    buildRampStairs(this.levelRoot, this.physics, -20, -9.5, 4.2, 11, 4.5, 'z', -1);
    buildRampStairs(this.levelRoot, this.physics, 20, -9.5, 4.2, 11, 4.5, 'z', -1);

    // Courtyard Cover & Ruined Barracks
    buildMingHouse(this.levelRoot, this.physics, -26, 12, { rotY: Math.PI * 0.5, ruined: true });
    buildMingHouse(this.levelRoot, this.physics, 26, 10, { rotY: -Math.PI * 0.5, signText: '火器库' });
    buildShopBanner(this.levelRoot, 21.2, 3.6, 12.5, '火', -Math.PI * 0.5);
    buildGrainCart(this.levelRoot, this.physics, -14, 13, 0.7);
    buildSnowDrift(this.levelRoot, -20, 4, 2.8, 0.65, 1.8, 0.3);
    buildBarricade(this.levelRoot, this.physics, -7, 4, 0.2, 3.6);
    buildBarricade(this.levelRoot, this.physics, 7, 4, -0.2, 3.6);
    buildBarricade(this.levelRoot, this.physics, 0, 11, 0, 4.2);

    this.radarStatic.push(
      { x: 0, z: -18, w: 64, d: 3.2 },
      { x: -26, z: 12, w: 5.6, d: 7.4 },
      { x: 26, z: 10, w: 5.6, d: 7.4 }
    );

    // Friendly Officer: 陆明远守备 on East Battlement
    const lu = buildFriendlyNPC('luMingyuan');
    lu.position.set(5.5, 4.5, -17.8);
    this.levelRoot.add(lu);
    this.npcs.push({ mesh: lu, name: '陆明远守备', pos: lu.position });

    // 2 Beacon Braziers on Battlements
    const b1 = buildBeaconBrazier(this.levelRoot, this.physics, -14, 4.5, -17.5, false);
    const b2 = buildBeaconBrazier(this.levelRoot, this.physics, 14, 4.5, -17.5, false);
    this.beacons.push(b1, b2);
    this.interactables.push(
      {
        id: 'c2_b1',
        kind: 'beacon',
        pos: new THREE.Vector3(-14, 4.5, -17.5),
        radius: 3.2,
        prompt: '[E] 点燃西侧警夜烽火',
        done: false,
        mesh: b1,
      },
      {
        id: 'c2_b2',
        kind: 'beacon',
        pos: new THREE.Vector3(14, 4.5, -17.5),
        radius: 3.2,
        prompt: '[E] 点燃东侧警夜烽火',
        done: false,
        mesh: b2,
      }
    );

    // 2 Interactive Ming Heavy Cannons on Battlements facing courtyard (rotY = Math.PI aims +Z)
    const can1 = buildMingCannon(this.levelRoot, this.physics, -7.5, 4.5, -16.8, Math.PI);
    const can2 = buildMingCannon(this.levelRoot, this.physics, 7.5, 4.5, -16.8, Math.PI);
    this.cannons.push(can1, can2);
    this.interactables.push(
      {
        id: 'c2_can1',
        kind: 'cannon',
        pos: new THREE.Vector3(-7.5, 4.5, -16.8),
        radius: 3.4,
        prompt: '[E] 击发西炮位 · 洪武重炮！',
        cooldown: 0,
        mesh: can1,
      },
      {
        id: 'c2_can2',
        kind: 'cannon',
        pos: new THREE.Vector3(7.5, 4.5, -16.8),
        radius: 3.4,
        prompt: '[E] 击发东炮位 · 洪武重炮！',
        cooldown: 0,
        mesh: can2,
      }
    );

    this._addSupply(0, 0, 19);
    this._addSupply(-11, 4.5, -18.2);
    this._addSupply(11, 4.5, -18.2);
    this._addRelics(2, [
      [3.5, 4.5, -18.5],
      [21, 0, 10],
      [-5.5, 4.5, -17.8],
    ]);

    // Initial wave guarding battlements
    this.enemyMgr.spawnEnemy('musketeer', -13, 4.5, -17, { alerted: true });
    this.enemyMgr.spawnEnemy('archer', 13, 4.5, -17, { alerted: true });
    this.enemyMgr.spawnEnemy('bandit', -10, 0, -2, { alerted: true });
    this.enemyMgr.spawnEnemy('shieldman', 8, 0, 0, { alerted: true });
    this.enemyMgr.spawnEnemy('firecart', 0, 0, 6, { alerted: true });
    this.enemyMgr.spawnEnemy('bandit', 0, 0, -6);

    this.objectives = [
      { id: 'beacons', text: '登上城墙，按 [E] 点亮两座警夜烽火 (0/2)', done: false },
      { id: 'boss1', text: '摧毁【铁甲攻城冲车】（重炮/震天雷破盾，再击火油中枢）', done: false },
    ];
  }

  _buildChapter3() {
    this._addGround(120, 120);
    buildSurroundingHorizon(this.levelRoot);
    this._addPerimeterWalls(40, 38);

    // Monumental Centerpiece: 忠烈牌坊
    buildPaifang(this.levelRoot, this.physics, 0, -4, 0);

    // South Escape Tunnel Gatehouse & Sheltering Civilians
    buildGatehouse(this.levelRoot, this.physics, 0, 34, Math.PI, 16, 6.0, 2.4);
    const zhou = buildFriendlyNPC('laozhou');
    zhou.position.set(-2.5, 0, 31.5);
    zhou.rotation.y = Math.PI;
    this.levelRoot.add(zhou);
    this.npcs.push({ mesh: zhou, name: '周阿伯', pos: zhou.position });

    for (const [cx, cz] of [[2.2, 31.8], [3.5, 30.8]]) {
      const civ = buildFriendlyNPC('civilian');
      civ.position.set(cx, 0, cz);
      civ.scale.setScalar(0.8);
      this.levelRoot.add(civ);
      this.npcs.push({ mesh: civ, name: '避难百姓', pos: civ.position });
    }

    // Ruined Parade Barracks & Bare Cypresses
    buildMingHouse(this.levelRoot, this.physics, -24, 6, { rotY: Math.PI * 0.5, ruined: true });
    buildMingHouse(this.levelRoot, this.physics, 24, 6, { rotY: -Math.PI * 0.5, ruined: true });
    buildMingHouse(this.levelRoot, this.physics, -22, -18, { rotY: 0.4, signText: '点将台' });
    buildMingHouse(this.levelRoot, this.physics, 22, -18, { rotY: -0.4, ruined: true });

    buildWinterTree(this.levelRoot, this.physics, -13, -12, 1.3);
    buildWinterTree(this.levelRoot, this.physics, 13, -12, 1.25);
    buildWinterTree(this.levelRoot, this.physics, -16, 18, 1.15);
    buildWinterTree(this.levelRoot, this.physics, 16, 18, 1.1);

    buildBarricade(this.levelRoot, this.physics, -7, 10, 0.25, 3.6);
    buildBarricade(this.levelRoot, this.physics, 7, 10, -0.25, 3.6);
    buildBrokenStele(this.levelRoot, this.physics, -9.5, -5.5, 0.25);
    buildBrokenStele(this.levelRoot, this.physics, 9.5, -5.5, -0.25);
    buildGrainCart(this.levelRoot, this.physics, -7.5, 22, -0.6);
    buildStoneWell(this.levelRoot, this.physics, 11.5, 21);
    buildBeaconBrazier(this.levelRoot, this.physics, -6.5, 0, -4, true);
    buildBeaconBrazier(this.levelRoot, this.physics, 6.5, 0, -4, true);

    this.effects.addFireEmitter(-24, 1.5, 6, 1.0);
    this.effects.addFireEmitter(22, 1.5, -18, 1.1);

    this.radarStatic.push(
      { x: 0, z: -4, w: 9.2, d: 1.4 },
      { x: -24, z: 6, w: 5.6, d: 7.4 },
      { x: 24, z: 6, w: 5.6, d: 7.4 },
      { x: -22, z: -18, w: 7.4, d: 5.6 },
      { x: 22, z: -18, w: 7.4, d: 5.6 }
    );

    // 3 Destructible Enemy Powder/Banner Caches
    const cacheCoords = [
      [-15, 2],
      [15, 2],
      [0, -16],
    ];
    cacheCoords.forEach(([cx, cz], idx) => {
      const cMesh = buildPowderCache(this.levelRoot, this.physics, cx, cz);
      const cacheObj = {
        id: `c3_cache_${idx}`,
        pos: new THREE.Vector3(cx, 0, cz),
        hp: 80,
        destroyed: false,
        mesh: cMesh,
        damage: (amt) => {
          if (cacheObj.destroyed) return;
          cacheObj.hp -= amt;
          if (cacheObj.hp <= 0) {
            cacheObj.destroyed = true;
            cMesh.visible = false;
            this.sound.playExplosion();
            this.effects.spawnExplosion(cacheObj.pos, 5.5);
          }
        },
      };
      this.caches.push(cacheObj);
    });

    this._addSupply(-6, 0, 22);
    this._addSupply(10, 0, -8);
    this._addSupply(-10, 0, -8);
    this._addRelics(3, [
      [-2.8, 0, -5.2],
      [2.6, 0, 26],
      [5.5, 0, -5.2],
    ]);

    // Vanguard Defenders
    this.enemyMgr.spawnEnemy('bandit', -12, 0, 4, { alerted: true });
    this.enemyMgr.spawnEnemy('shieldman', 12, 0, 4, { alerted: true });
    this.enemyMgr.spawnEnemy('firecart', 4, 0, -1, { alerted: true });
    this.enemyMgr.spawnEnemy('archer', -8, 0, -14);
    this.enemyMgr.spawnEnemy('musketeer', 8, 0, -14);
    this.enemyMgr.spawnEnemy('musketeer', 0, 0, -19);

    this.objectives = [
      { id: 'caches', text: '摧毁校场三处敌军火药旗桩（枪击或震天雷）(0/3)', done: false },
      { id: 'boss2', text: '于忠烈牌坊下击败重甲降将 · 赵铁山', done: false },
    ];
  }
}
