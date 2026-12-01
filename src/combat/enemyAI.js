import * as THREE from 'three';
import {
  buildEnemyModel,
  buildGeneralZhaoBoss,
  buildSiegeRamBoss,
} from '../models/characters.js';

/**
 * Enemy AI, Multi-Stage Bosses, and Configurable Difficulty Engine
 */

export const DIFFICULTY_PRESETS = {
  narrative: {
    id: 'narrative',
    name: '史诗叙事',
    desc: '敌伤较低，弹药充沛，适合从容体验剧情与建筑细节。',
    enemyDamage: 0.65,
    enemyHp: 0.75,
    supplyScale: 1.4,
    aimAssist: 1.0,
  },
  standard: {
    id: 'standard',
    name: '标准守城',
    desc: '攻守平衡，步步惊心，还原宁石卫孤城血战。',
    enemyDamage: 1.0,
    enemyHp: 1.0,
    supplyScale: 1.0,
    aimAssist: 0.5,
  },
  desperate: {
    id: 'desperate',
    name: '绝境孤军',
    desc: '弹药匮乏，敌军凶悍，需善用格挡、爆头与重炮制敌。',
    enemyDamage: 1.45,
    enemyHp: 1.25,
    supplyScale: 0.75,
    aimAssist: 0.0,
  },
};

const ARCHETYPES = {
  bandit: { name: '流寇刀匪', hp: 85, speed: 4.5, range: 2.3, dmg: 14, cooldown: 1.15, score: 50 },
  archer: { name: '叛军弓手', hp: 75, speed: 3.5, range: 28, dmg: 13, cooldown: 2.0, score: 70 },
  musketeer: { name: '火铳悍卒', hp: 95, speed: 3.2, range: 32, dmg: 19, cooldown: 2.5, score: 90 },
  shieldman: { name: '重甲藤牌盾卫', hp: 145, speed: 3.1, range: 2.5, dmg: 18, cooldown: 1.35, score: 110 },
  firecart: { name: '火药推车手', hp: 70, speed: 4.7, range: 2.6, dmg: 34, cooldown: 1.5, score: 120 },
};

export class EnemyManager {
  constructor(scene, physics, effects, sound, engine) {
    this.scene = scene;
    this.physics = physics;
    this.effects = effects;
    this.sound = sound;
    this.engine = engine;

    this.enemies = [];
    this.difficulty = { ...DIFFICULTY_PRESETS.standard };
    this.activeBoss = null;

    this.onEnemyKilled = null;
    this.onBossEvent = null;
    this.onPlayerDamaged = null;
  }

  setDifficulty(cfg) {
    this.difficulty = { ...this.difficulty, ...cfg };
  }

  clear() {
    for (const e of this.enemies) {
      if (e.mesh) this.scene.remove(e.mesh);
    }
    this.enemies.length = 0;
    this.activeBoss = null;
    this.sound.setBossIntensity(false);
  }

  spawnEnemy(type, x, y, z, opts = {}) {
    const spec = ARCHETYPES[type] || ARCHETYPES.bandit;
    const mesh = buildEnemyModel(type);
    mesh.position.set(x, y, z);
    this.scene.add(mesh);

    const maxHp = Math.round(spec.hp * this.difficulty.enemyHp);
    const enemy = {
      id: `e_${Math.random().toString(36).slice(2, 8)}`,
      type,
      name: spec.name,
      isBoss: false,
      mesh,
      position: mesh.position,
      yaw: opts.yaw || 0,
      hp: maxHp,
      maxHp,
      speed: spec.speed,
      range: spec.range,
      dmg: spec.dmg,
      cooldown: 0.6 + Math.random() * 1.1,
      telegraphTimer: 0,
      alive: true,
      deathTimer: 0,
      staggerTimer: 0,
      walkPhase: Math.random() * Math.PI * 2,
      zoneTag: opts.zoneTag || null,
      aggroRadius: opts.aggroRadius || 42,
      alerted: opts.alerted ?? false,
      shieldIntact: type === 'shieldman',
    };
    mesh.userData.enemyRef = enemy;
    this.enemies.push(enemy);
    return enemy;
  }

  spawnBoss(kind, x, y, z) {
    let mesh;
    let maxHp;
    let name;
    if (kind === 'siegeRam') {
      mesh = buildSiegeRamBoss();
      maxHp = Math.round(920 * this.difficulty.enemyHp);
      name = '铁甲攻城冲车';
    } else {
      mesh = buildGeneralZhaoBoss();
      maxHp = Math.round(1050 * this.difficulty.enemyHp);
      name = '重甲降将 · 赵铁山';
    }
    mesh.position.set(x, y, z);
    this.scene.add(mesh);

    const boss = {
      id: `boss_${kind}`,
      type: kind,
      name,
      isBoss: true,
      phase: 1,
      mesh,
      position: mesh.position,
      yaw: 0,
      hp: maxHp,
      maxHp,
      speed: kind === 'siegeRam' ? 2.5 : 4.2,
      cooldown: 1.5,
      chargeTimer: 0,
      alive: true,
      deathTimer: 0,
      staggerTimer: 0,
      walkPhase: 0,
      alerted: true,
      aggroRadius: 95,
      shieldHp: kind === 'generalZhao' ? 260 : 440,
      shieldMaxHp: kind === 'generalZhao' ? 260 : 440,
      coreExposed: false,
    };
    mesh.userData.enemyRef = boss;
    this.enemies.push(boss);
    this.activeBoss = boss;
    this.sound.setBossIntensity(true);
    return boss;
  }

  damageEnemy(enemy, rawDmg, hitZone, hitPoint, weaponId) {
    if (!enemy.alive) return;

    let dmg = rawDmg;

    if (enemy.type === 'siegeRam') {
      const rig = enemy.mesh.userData.bossRig;
      if (hitZone === 'shield') {
        if (weaponId === 'explosion' || weaponId === 'cannon' || weaponId === 'scatter') {
          const splash = weaponId === 'cannon' ? 240 : rawDmg * 1.35;
          rig.leftShieldHp = Math.max(0, rig.leftShieldHp - splash * 0.65);
          rig.rightShieldHp = Math.max(0, rig.rightShieldHp - splash * 0.65);
        } else {
          // Small arms barely scratch iron plate shields
          dmg = rawDmg * 0.2;
          rig.leftShieldHp = Math.max(0, rig.leftShieldHp - dmg);
          rig.rightShieldHp = Math.max(0, rig.rightShieldHp - dmg);
        }
        if (rig.leftShieldHp <= 0 && rig.shieldLeft.visible) {
          rig.shieldLeft.visible = false;
          this.effects.spawnExplosion(enemy.position.clone().add(new THREE.Vector3(0, 1.5, 0)), 4.0);
        }
        if (rig.rightShieldHp <= 0 && rig.shieldRight.visible) {
          rig.shieldRight.visible = false;
          this.effects.spawnExplosion(enemy.position.clone().add(new THREE.Vector3(0, 1.5, 0)), 4.0);
        }
        enemy.shieldHp = rig.leftShieldHp + rig.rightShieldHp;
        if (enemy.shieldHp <= 0 && !enemy.coreExposed) {
          enemy.coreExposed = true;
          this.onBossEvent?.('ramShieldBroken', enemy);
        }
      } else if (hitZone === 'weakpoint') {
        dmg = enemy.coreExposed ? rawDmg * 2.4 : rawDmg * 1.25;
      } else if (weaponId === 'cannon' || weaponId === 'explosion') {
        dmg = rawDmg * 1.35;
        if (!enemy.coreExposed) {
          rig.leftShieldHp = Math.max(0, rig.leftShieldHp - rawDmg * 0.7);
          rig.rightShieldHp = Math.max(0, rig.rightShieldHp - rawDmg * 0.7);
          if (rig.leftShieldHp <= 0) rig.shieldLeft.visible = false;
          if (rig.rightShieldHp <= 0) rig.shieldRight.visible = false;
          enemy.shieldHp = rig.leftShieldHp + rig.rightShieldHp;
          if (enemy.shieldHp <= 0) {
            enemy.coreExposed = true;
            this.onBossEvent?.('ramShieldBroken', enemy);
          }
        }
      } else {
        dmg = enemy.coreExposed ? rawDmg * 0.95 : rawDmg * 0.35;
      }
    } else if (enemy.type === 'generalZhao') {
      const rig = enemy.mesh.userData.bossRig;
      if (hitZone === 'shield' && enemy.shieldHp > 0) {
        const sDmg = weaponId === 'explosion' || weaponId === 'scatter' ? rawDmg * 1.5 : rawDmg * 0.55;
        enemy.shieldHp = Math.max(0, enemy.shieldHp - sDmg);
        dmg = sDmg * 0.35;
        if (enemy.shieldHp <= 0) {
          rig.shieldGroup.visible = false;
          enemy.phase = 2;
          rig.rageAura.visible = true;
          enemy.speed = 5.6;
          this.effects.spawnExplosion(enemy.position.clone().add(new THREE.Vector3(0, 1.2, 0)), 4.5);
          this.onBossEvent?.('zhaoPhase2', enemy);
        }
      } else if (enemy.hp - dmg <= enemy.maxHp * 0.5 && enemy.phase === 1) {
        enemy.phase = 2;
        enemy.shieldHp = 0;
        rig.shieldGroup.visible = false;
        rig.rageAura.visible = true;
        enemy.speed = 5.6;
        this.onBossEvent?.('zhaoPhase2', enemy);
      }
    } else if (enemy.type === 'shieldman' && hitZone === 'shield' && enemy.shieldIntact) {
      if (weaponId === 'explosion' || weaponId === 'scatter' || weaponId === 'saber') {
        enemy.shieldIntact = false;
        if (enemy.mesh.userData.rig.shieldMesh) enemy.mesh.userData.rig.shieldMesh.visible = false;
        enemy.staggerTimer = 0.85;
      } else {
        dmg = rawDmg * 0.25;
      }
    }

    if (enemy.type === 'firecart' && hitZone === 'weakpoint') {
      dmg = Math.max(dmg, enemy.hp + 10);
    }

    enemy.hp -= dmg;
    enemy.alerted = true;
    if (!enemy.isBoss && hitZone !== 'shield') {
      enemy.staggerTimer = Math.max(enemy.staggerTimer, 0.16);
    }

    if (enemy.hp <= 0) {
      enemy.hp = 0;
      enemy.alive = false;
      enemy.deathTimer = 0;
      if (enemy.type === 'firecart') {
        const blastPos = enemy.position.clone().add(new THREE.Vector3(0, 0.9, 0));
        this.sound.playExplosion();
        this.effects.spawnExplosion(blastPos, 6.2);
        this.engine.spawnFlashLight(blastPos, 0xff6e22, 16, 22, 0.28);
        // Chain-damage nearby enemies!
        for (const other of this.enemies) {
          if (other !== enemy && other.alive && other.position.distanceTo(enemy.position) < 5.5) {
            other.hp -= 95;
            if (other.hp <= 0) {
              other.hp = 0;
              other.alive = false;
              other.deathTimer = 0;
              this.onEnemyKilled?.(other);
            }
          }
        }
      }
      if (enemy.isBoss) {
        this.sound.setBossIntensity(false);
        this.effects.spawnExplosion(enemy.position.clone().add(new THREE.Vector3(0, 1.4, 0)), 6.5);
        this.onBossEvent?.('bossKilled', enemy);
      }
      this.onEnemyKilled?.(enemy);
    }
  }

  update(dt, player) {
    const playerPos = player.position;
    const playerEye = player.getEyePosition();

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];

      // Death collapse animation
      if (!e.alive) {
        e.deathTimer += dt;
        if (e.isBoss && e.type === 'siegeRam') {
          e.mesh.rotation.z = THREE.MathUtils.lerp(e.mesh.rotation.z, 0.22, 4 * dt);
        } else {
          e.mesh.rotation.x = THREE.MathUtils.lerp(e.mesh.rotation.x, -Math.PI * 0.46, 8 * dt);
        }
        if (e.deathTimer > 5.0 && !e.isBoss) {
          this.scene.remove(e.mesh);
          this.enemies.splice(i, 1);
        }
        continue;
      }

      const toPlayer = new THREE.Vector3().subVectors(playerPos, e.position);
      const horizDist = Math.hypot(toPlayer.x, toPlayer.z);

      if (!e.alerted) {
        if (horizDist <= e.aggroRadius) {
          const eEye = e.position.clone().add(new THREE.Vector3(0, 1.45, 0));
          if (horizDist < 12 || this.physics.hasLineOfSight(eEye, playerEye)) {
            e.alerted = true;
          }
        }
        if (!e.alerted) continue;
      }

      if (e.staggerTimer > 0) {
        e.staggerTimer = Math.max(0, e.staggerTimer - dt);
        continue;
      }

      // Face player smoothly
      const targetYaw = Math.atan2(toPlayer.x, toPlayer.z);
      e.yaw = targetYaw;
      e.mesh.rotation.y = targetYaw;

      if (e.type === 'siegeRam') {
        this._updateSiegeRam(e, dt, horizDist, toPlayer, player);
        continue;
      }

      if (e.type === 'generalZhao') {
        this._updateGeneralZhao(e, dt, horizDist, toPlayer, player);
        continue;
      }

      // Standard Humanoid AI
      const eEye = e.position.clone().add(new THREE.Vector3(0, 1.45, 0));
      const canSee = this.physics.hasLineOfSight(eEye, playerEye);
      const rig = e.mesh.userData.rig;

      let moving = false;
      const desiredDist = e.type === 'archer' || e.type === 'musketeer' ? 14.5 : 1.9;

      if (horizDist > desiredDist || !canSee) {
        const dir = new THREE.Vector3(toPlayer.x, 0, toPlayer.z).normalize();
        // Slight lateral flank offset so enemies spread out naturally
        const flank = (i % 2 === 0 ? 1 : -1) * 0.25;
        const moveX = (dir.x - dir.z * flank) * e.speed * dt;
        const moveZ = (dir.z + dir.x * flank) * e.speed * dt;
        e.position.x += moveX;
        e.position.z += moveZ;
        this.physics.resolveCylinderXZ(e.position, 0.45, 1.8, 0.55);
        e.position.y = this.physics.getFloorHeightAt(e.position.x, e.position.z, e.position.y);
        moving = true;
      }

      // Walk & Attack animations
      if (moving) {
        e.walkPhase += dt * 9;
        const swing = Math.sin(e.walkPhase) * 0.55;
        rig.leftLeg.rotation.x = swing;
        rig.rightLeg.rotation.x = -swing;
      } else {
        rig.leftLeg.rotation.x = 0;
        rig.rightLeg.rotation.x = 0;
      }

      // Combat cadence
      e.cooldown -= dt;

      if (e.type === 'musketeer') {
        // Show glowing match telegraph 0.55s before firing!
        const telegraphing = e.cooldown > 0 && e.cooldown < 0.55 && canSee && horizDist <= e.range;
        if (rig.telegraphGlow) rig.telegraphGlow.visible = telegraphing;
        rig.rightArm.rotation.x = telegraphing ? -1.42 : -0.6;

        if (e.cooldown <= 0 && canSee && horizDist <= e.range) {
          e.cooldown = ARCHETYPES.musketeer.cooldown;
          this._fireEnemyRanged(e, player, 'musket');
        }
      } else if (e.type === 'archer') {
        rig.leftArm.rotation.x = canSee ? -1.35 : -0.3;
        if (e.cooldown <= 0 && canSee && horizDist <= e.range) {
          e.cooldown = ARCHETYPES.archer.cooldown;
          this._fireEnemyRanged(e, player, 'bolt');
        }
      } else if (e.type === 'firecart') {
        if (horizDist <= e.range && Math.abs(playerPos.y - e.position.y) < 1.8) {
          const blastPos = e.position.clone().add(new THREE.Vector3(0, 0.9, 0));
          e.hp = 0;
          e.alive = false;
          e.deathTimer = 0;
          this.sound.playExplosion();
          this.effects.spawnExplosion(blastPos, 6.0);
          const dmg = e.dmg * this.difficulty.enemyDamage;
          if (player.takeDamage(dmg) === true) {
            this.onPlayerDamaged?.(dmg, e.position);
          }
          this.onEnemyKilled?.(e);
        }
      } else {
        // Melee: bandit & shieldman
        if (horizDist <= e.range + 0.45 && Math.abs(playerPos.y - e.position.y) < 1.8) {
          if (e.cooldown <= 0) {
            e.cooldown = ARCHETYPES[e.type].cooldown;
            rig.rightArm.rotation.x = -1.75;
            const dmg = e.dmg * this.difficulty.enemyDamage;
            const res = player.takeDamage(dmg);
            if (res === 'parried') {
              this.sound.playParrySuccess();
              this.effects.spawnSparks(player.getEyePosition().addScaledVector(player.getForwardVector(), 0.7), 14, 0xffdd66, 6);
              e.staggerTimer = 1.1;
            } else if (res) {
              this.sound.playArmorClang();
              this.onPlayerDamaged?.(dmg, e.position);
            }
          } else {
            rig.rightArm.rotation.x = THREE.MathUtils.lerp(rig.rightArm.rotation.x, -0.5, 8 * dt);
          }
        }
      }
    }
  }

  _fireEnemyRanged(e, player, kind) {
    const start = e.position.clone().add(new THREE.Vector3(0, 1.4, 0));
    const target = player.getEyePosition().add(new THREE.Vector3(0, -0.18, 0));
    const dir = target.sub(start).normalize();
    // Slight spread so dodging feels fair
    const spread = kind === 'musket' ? 0.055 : 0.04;
    dir.x += (Math.random() - 0.5) * spread;
    dir.y += (Math.random() - 0.5) * spread * 0.6;
    dir.z += (Math.random() - 0.5) * spread;
    dir.normalize();

    if (kind === 'musket') {
      this.effects.spawnSmoke(start.clone().addScaledVector(dir, 0.7), 2, 1.2, 0.45, 0xc9d0d8);
      this.sound.playWeaponFire(0);
    }

    const dmg = e.dmg * this.difficulty.enemyDamage;
    this.effects.spawnProjectile({
      origin: start.addScaledVector(dir, 0.75),
      velocity: dir.multiplyScalar(kind === 'musket' ? 38 : 26),
      damage: dmg,
      isEnemy: true,
      kind: kind === 'musket' ? 'bullet' : 'bolt',
    });
  }

  _updateSiegeRam(boss, dt, horizDist, toPlayer, player) {
    const rig = boss.mesh.userData.bossRig;
    boss.walkPhase += dt * 4.2;
    // Swinging battering ram log
    rig.ramGroup.position.z = 0.2 + Math.sin(boss.walkPhase * 1.4) * 0.45;
    if (rig.weakCore) {
      const pulse = boss.coreExposed ? 1.15 + Math.sin(boss.walkPhase * 3) * 0.2 : 0.7;
      rig.weakCore.scale.setScalar(pulse);
    }

    // Advance steadily toward player/gate
    if (horizDist > 4.0) {
      const dir = new THREE.Vector3(toPlayer.x, 0, toPlayer.z).normalize();
      boss.position.x += dir.x * boss.speed * dt;
      boss.position.z += dir.z * boss.speed * dt;
      this.physics.resolveCylinderXZ(boss.position, 1.9, 3.0, 0.5);
    }

    boss.cooldown -= dt;
    if (horizDist <= 5.2 && Math.abs(player.position.y - boss.position.y) < 2.2 && boss.cooldown <= 0) {
      boss.cooldown = 1.9;
      const dmg = 26 * this.difficulty.enemyDamage;
      if (player.takeDamage(dmg) === true) {
        this.sound.playExplosion();
        this.onPlayerDamaged?.(dmg, boss.position);
      }
    }
  }

  _updateGeneralZhao(boss, dt, horizDist, toPlayer, player) {
    const rig = boss.mesh.userData.rig;
    const bossRig = boss.mesh.userData.bossRig;

    boss.walkPhase += dt * (boss.phase === 2 ? 10.5 : 7.5);
    if (bossRig.rageAura && bossRig.rageAura.visible) {
      bossRig.rageAura.rotation.z += dt * 2.4;
      bossRig.rageAura.scale.setScalar(1.0 + Math.sin(boss.walkPhase) * 0.08);
    }

    // Lunge charge in Phase 2
    let moveSpeed = boss.speed;
    if (boss.phase === 2 && horizDist > 6 && horizDist < 18 && boss.chargeTimer <= 0) {
      boss.chargeTimer = 4.5;
      moveSpeed *= 2.4;
    }
    if (boss.chargeTimer > 0) boss.chargeTimer = Math.max(0, boss.chargeTimer - dt);

    if (horizDist > 2.6) {
      const dir = new THREE.Vector3(toPlayer.x, 0, toPlayer.z).normalize();
      boss.position.x += dir.x * moveSpeed * dt;
      boss.position.z += dir.z * moveSpeed * dt;
      this.physics.resolveCylinderXZ(boss.position, 0.72, 2.3, 0.5);

      const swing = Math.sin(boss.walkPhase) * 0.55;
      rig.leftLeg.rotation.x = swing;
      rig.rightLeg.rotation.x = -swing;
    }

    boss.cooldown -= dt;
    if (horizDist <= 3.3 && boss.cooldown <= 0) {
      boss.cooldown = boss.phase === 2 ? 0.95 : 1.35;
      rig.rightArm.rotation.x = -1.9;
      const dmg = (boss.phase === 2 ? 28 : 22) * this.difficulty.enemyDamage;
      const res = player.takeDamage(dmg);
      if (res === 'parried') {
        this.sound.playParrySuccess();
        this.effects.spawnSparks(player.getEyePosition().addScaledVector(player.getForwardVector(), 0.75), 18, 0xffdf77, 8);
        boss.staggerTimer = 0.7;
      } else if (res) {
        this.sound.playArmorClang();
        this.onPlayerDamaged?.(dmg, boss.position);
      }
    } else {
      rig.rightArm.rotation.x = THREE.MathUtils.lerp(rig.rightArm.rotation.x, -0.5, 7 * dt);
    }
  }
}
