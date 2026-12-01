import * as THREE from 'three';

/**
 * 6-Slot 100% Authentic Late Ming Arsenal State Machine & Ballistics
 * 0: 鲁密鸟铳 (Matchlock Musket)
 * 1: 三眼铳 (Three-Eyed Scattergun)
 * 2: 红夷抬枪 (Heavy Ming Wall-Gun / Armor-Piercing Jingal)
 * 3: 神机诸葛连弩 (Repeating Crossbow)
 * 4: 绣春雁翎刀 (Goose-Quill Saber + Parry Stance)
 * 5: 震天雷 (Ceramic Black-Powder Grenade)
 */

export const WEAPON_DEFS = [
  {
    id: 'musket',
    name: '鲁密鸟铳',
    shortName: '鸟铳',
    key: '1',
    magSize: 6,
    reserveMax: 48,
    fireRate: 0.68,
    reloadTime: 1.5,
    damage: 62,
    headMult: 2.1,
    spreadHip: 0.016,
    spreadAds: 0.0022,
    auto: false,
    kind: 'hitscan',
  },
  {
    id: 'scatter',
    name: '三眼铳',
    shortName: '三眼铳',
    key: '2',
    magSize: 3,
    reserveMax: 24,
    fireRate: 0.85,
    reloadTime: 1.7,
    damage: 24,
    pellets: 7,
    headMult: 1.5,
    spreadHip: 0.072,
    spreadAds: 0.045,
    auto: false,
    kind: 'hitscan',
  },
  {
    id: 'jingal',
    name: '红夷抬枪',
    shortName: '抬枪',
    key: '3',
    magSize: 4,
    reserveMax: 28,
    fireRate: 1.05,
    reloadTime: 1.85,
    damage: 112,
    headMult: 2.4,
    spreadHip: 0.012,
    spreadAds: 0.001,
    adsFov: 40,
    auto: false,
    kind: 'hitscan',
  },
  {
    id: 'crossbow',
    name: '神机诸葛连弩',
    shortName: '连弩',
    key: '4',
    magSize: 12,
    reserveMax: 72,
    fireRate: 0.2,
    reloadTime: 1.3,
    damage: 36,
    headMult: 1.9,
    spreadHip: 0.014,
    spreadAds: 0.003,
    auto: true,
    kind: 'projectile',
  },
  {
    id: 'saber',
    name: '绣春雁翎刀',
    shortName: '绣春刀',
    key: '5',
    magSize: 1,
    reserveMax: 1,
    fireRate: 0.35,
    reloadTime: 0,
    damage: 68,
    headMult: 1.4,
    auto: false,
    kind: 'melee',
  },
  {
    id: 'grenade',
    name: '震天雷火药罐',
    shortName: '震天雷',
    key: '6',
    magSize: 3,
    reserveMax: 6,
    fireRate: 0.72,
    reloadTime: 0,
    damage: 220,
    auto: false,
    kind: 'grenade',
  },
];

export class WeaponSystem {
  constructor(player, viewmodel, physics, effects, sound, engine) {
    this.player = player;
    this.viewmodel = viewmodel;
    this.physics = physics;
    this.effects = effects;
    this.sound = sound;
    this.engine = engine;

    this.activeSlot = 0;
    this.lastFirearmSlot = 0;
    this.states = [];
    this.cooldown = 0;
    this.reloading = false;
    this.reloadTimer = 0;
    this.wasTriggerDown = false;
    this.hitMarkerTimer = 0;
    this.hitMarkerCrit = false;

    this.onDamageEnemy = null;
    this.onExplosion = null;

    this.resetAmmo();
  }

  resetAmmo(supplyScale = 1.0) {
    this.states = WEAPON_DEFS.map((d) => ({
      mag: d.magSize,
      reserve: Math.round(d.reserveMax * supplyScale),
    }));
    this.cooldown = 0;
    this.reloading = false;
    this.reloadTimer = 0;
    this.switchWeapon(0);
  }

  refillAmmo(supplyScale = 1.0) {
    WEAPON_DEFS.forEach((d, idx) => {
      if (d.kind === 'melee') return;
      if (d.kind === 'grenade') {
        this.states[idx].mag = Math.min(4, this.states[idx].mag + 2);
      } else {
        this.states[idx].reserve = Math.min(
          Math.round(d.reserveMax * 1.3),
          this.states[idx].reserve + Math.round(d.magSize * 2.5 * supplyScale)
        );
      }
    });
  }

  switchWeapon(idx) {
    if (idx < 0 || idx >= WEAPON_DEFS.length) return;
    if (this.activeSlot !== idx) {
      this.reloading = false;
      this.reloadTimer = 0;
    }
    this.activeSlot = idx;
    if (idx <= 3) this.lastFirearmSlot = idx;
    this.player.adsFov = WEAPON_DEFS[idx].adsFov || 52;
    this.viewmodel.setActiveWeapon(idx);
    this.sound.playUiClick();
  }

  startReload() {
    const def = WEAPON_DEFS[this.activeSlot];
    const st = this.states[this.activeSlot];
    if (this.reloading || def.reloadTime <= 0) return;
    if (st.mag >= def.magSize || st.reserve <= 0) return;
    this.reloading = true;
    this.reloadTimer = def.reloadTime;
    this.sound.playReloadClick();
  }

  quickMelee(enemies, props) {
    if (this.cooldown > 0) return;
    const prev = this.activeSlot;
    this.switchWeapon(4);
    this._performMelee(enemies, props);
    this.cooldown = 0.42;
    if (prev !== 4) {
      setTimeout(() => {
        if (this.activeSlot === 4) this.switchWeapon(prev);
      }, 360);
    }
  }

  quickGrenade(enemies, props) {
    const st = this.states[5];
    if (st.mag <= 0 || this.cooldown > 0) return;
    this._throwGrenade(false, enemies, props);
    this.cooldown = 0.55;
  }

  _getMuzzleWorldPos() {
    const eye = this.player.getEyePosition();
    const fwd = this.player.getForwardVector();
    const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize();
    return eye.clone().addScaledVector(fwd, 0.72).addScaledVector(right, 0.16).add(new THREE.Vector3(0, -0.08, 0));
  }

  _fireHitscan(def, enemies, props) {
    const eye = this.player.getEyePosition();
    const baseDir = this.player.getForwardVector();
    const muzzle = this._getMuzzleWorldPos();

    this.effects.spawnSmoke(muzzle, def.id === 'scatter' ? 6 : 3, 1.8, 0.45, 0xd8dde3);
    this.effects.spawnSparks(muzzle, 5, 0xffaa44, 4.0);
    this.engine.spawnFlashLight(muzzle, 0xff9a3a, 9, 14, 0.11);

    const spread = this.player.ads ? def.spreadAds : def.spreadHip;
    const count = def.pellets || 1;

    for (let i = 0; i < count; i++) {
      const dir = baseDir.clone();
      dir.x += (Math.random() - 0.5) * spread * 2;
      dir.y += (Math.random() - 0.5) * spread * 2;
      dir.z += (Math.random() - 0.5) * spread * 2;
      dir.normalize();

      const hit = this.physics.raycastEnemies(eye, dir, 120, enemies);
      const endPt = hit ? hit.point : eye.clone().addScaledVector(dir, 85);
      this.effects.spawnTracer(muzzle, endPt, def.id === 'scatter' ? 0xffbb66 : 0xffe49e, 0.08);

      if (hit && hit.type === 'enemy') {
        const isHead = hit.hitZone === 'head' || hit.hitZone === 'weakpoint';
        let dmg = def.damage * (isHead ? def.headMult : 1.0);
        if (hit.hitZone === 'shield') {
          dmg = def.id === 'scatter' || def.id === 'jingal' ? def.damage * 0.85 : def.damage * 0.15;
          this.sound.playArmorClang();
        }
        this.effects.spawnHitBurst(hit.point, hit.hitZone);
        this.onDamageEnemy?.(hit.enemy, dmg, hit.hitZone, hit.point, def.id);
        this.hitMarkerTimer = 0.16;
        this.hitMarkerCrit = isHead;
        if (isHead) this.sound.playHeadshot();
      } else if (hit && hit.type === 'world') {
        this.effects.spawnSparks(hit.point, 3, 0xffcc77, 3.5);
        this._checkPropHit(hit.point, def.damage, props);
      }
    }

    this.player.addRecoil(
      def.id === 'scatter' || def.id === 'jingal' ? 0.065 : 0.032,
      (Math.random() - 0.5) * 0.018
    );
  }

  _fireCrossbow(def, enemies, props) {
    const eye = this.player.getEyePosition();
    const dir = this.player.getForwardVector();
    const spread = this.player.ads ? def.spreadAds : def.spreadHip;
    dir.x += (Math.random() - 0.5) * spread * 2;
    dir.y += (Math.random() - 0.5) * spread * 2;
    dir.z += (Math.random() - 0.5) * spread * 2;
    dir.normalize();

    const start = this._getMuzzleWorldPos();
    this.effects.spawnProjectile({
      origin: start,
      velocity: dir.multiplyScalar(54),
      damage: def.damage,
      isEnemy: false,
      kind: 'bolt',
      radius: 0.12,
      onHit: (hit) => {
        if (hit.type === 'enemy') {
          const isHead = hit.hitZone === 'head' || hit.hitZone === 'weakpoint';
          let dmg = def.damage * (isHead ? def.headMult : 1.0);
          if (hit.hitZone === 'shield') {
            dmg = def.damage * 0.12;
            this.sound.playArmorClang();
          }
          this.effects.spawnHitBurst(hit.point, hit.hitZone);
          this.onDamageEnemy?.(hit.enemy, dmg, hit.hitZone, hit.point, 'crossbow');
          this.hitMarkerTimer = 0.16;
          this.hitMarkerCrit = isHead;
          if (isHead) this.sound.playHeadshot();
        } else if (hit.type === 'world') {
          this._checkPropHit(hit.point, def.damage, props);
        }
      },
    });
    this.player.addRecoil(0.011, (Math.random() - 0.5) * 0.006);
  }

  _performMelee(enemies, props) {
    this.sound.playWeaponFire(4);
    this.viewmodel.triggerFire(4);

    const eye = this.player.getEyePosition();
    const fwd = this.player.getForwardVector();

    let hitAny = false;
    for (const e of enemies) {
      if (!e.alive) continue;
      const toE = e.position.clone().add(new THREE.Vector3(0, 1.1, 0)).sub(eye);
      const dist = toE.length();
      if (dist > 3.1) continue;
      toE.normalize();
      if (fwd.dot(toE) < 0.35) continue;
      if (!this.physics.hasLineOfSight(eye, e.position.clone().add(new THREE.Vector3(0, 1.2, 0)))) continue;

      const dmg = WEAPON_DEFS[4].damage;
      const hitPt = e.position.clone().add(new THREE.Vector3(0, 1.2, 0));
      this.effects.spawnHitBurst(hitPt, 'body');
      this.onDamageEnemy?.(e, dmg, 'melee', hitPt, 'saber');
      hitAny = true;
    }

    if (hitAny) {
      this.sound.playArmorClang();
      this.hitMarkerTimer = 0.18;
      this.hitMarkerCrit = false;
    }
    this._checkPropHit(eye.clone().addScaledVector(fwd, 2.0), WEAPON_DEFS[4].damage, props);
  }

  _throwGrenade(lowRoll, enemies, props) {
    const st = this.states[5];
    if (st.mag <= 0) return;
    st.mag -= 1;

    this.sound.playWeaponFire(5);
    this.viewmodel.triggerFire(5);

    const eye = this.player.getEyePosition();
    const fwd = this.player.getForwardVector();
    const vel = fwd.clone().multiplyScalar(lowRoll ? 11.5 : 17.5);
    vel.y += lowRoll ? 1.4 : 4.8;

    this.effects.spawnGrenade(eye.clone().addScaledVector(fwd, 0.6), vel, 1.85, (pos) => {
      this.detonateAt(pos, 7.2, WEAPON_DEFS[5].damage, enemies, props);
    });
  }

  detonateAt(pos, radius, baseDamage, enemies, props) {
    this.sound.playExplosion();
    this.effects.spawnExplosion(pos, radius);
    this.engine.spawnFlashLight(pos.clone().add(new THREE.Vector3(0, 0.6, 0)), 0xff6e22, 18, 26, 0.32);

    for (const e of enemies) {
      if (!e.alive) continue;
      const ePos = e.position.clone().add(new THREE.Vector3(0, 1.0, 0));
      const d = ePos.distanceTo(pos);
      if (d <= radius) {
        const falloff = 1 - (d / radius) * 0.65;
        this.onDamageEnemy?.(e, baseDamage * falloff, 'explosion', ePos, 'explosion');
        this.hitMarkerTimer = 0.2;
        this.hitMarkerCrit = true;
      }
    }

    // Check destructible powder caches
    if (props?.caches) {
      for (const c of props.caches) {
        if (!c.destroyed && c.pos.distanceTo(pos) <= radius + 1.2) {
          c.damage(baseDamage);
        }
      }
    }
    this.onExplosion?.(pos, radius);
  }

  _checkPropHit(point, dmg, props) {
    if (!props?.caches) return;
    for (const c of props.caches) {
      if (!c.destroyed && c.pos.distanceTo(point) <= 2.1) {
        c.damage(dmg);
      }
    }
  }

  update(dt, enemies, props) {
    if (this.cooldown > 0) this.cooldown = Math.max(0, this.cooldown - dt);
    if (this.hitMarkerTimer > 0) this.hitMarkerTimer = Math.max(0, this.hitMarkerTimer - dt);

    const def = WEAPON_DEFS[this.activeSlot];
    const st = this.states[this.activeSlot];

    // Parry active when holding 绣春刀 (slot 4) + right mouse button
    this.player.parryActive = this.activeSlot === 4 && this.player.mouseButtons.right && !this.reloading;

    // Handle reload completion
    let reloadFrac = 0;
    if (this.reloading) {
      this.reloadTimer -= dt;
      reloadFrac = 1 - Math.max(0, this.reloadTimer) / Math.max(0.01, def.reloadTime);
      if (this.reloadTimer <= 0) {
        const needed = def.magSize - st.mag;
        const take = Math.min(needed, st.reserve);
        st.mag += take;
        st.reserve -= take;
        this.reloading = false;
        this.sound.playReloadClick();
      }
    }

    const triggerDown = this.player.mouseButtons.left;
    const bufferedClick = this.player.mouseButtons.leftClicked;
    this.player.mouseButtons.leftClicked = false;
    const justPressed = (triggerDown && !this.wasTriggerDown) || bufferedClick;
    this.wasTriggerDown = triggerDown;

    const wantsFire = def.auto ? (triggerDown || justPressed) : justPressed;

    if (wantsFire && this.cooldown <= 0 && !this.reloading) {
      if (def.kind === 'melee') {
        this._performMelee(enemies, props);
        this.cooldown = def.fireRate;
      } else if (def.kind === 'grenade') {
        if (st.mag > 0) {
          this._throwGrenade(this.player.mouseButtons.right, enemies, props);
          this.cooldown = def.fireRate;
        }
      } else if (st.mag > 0) {
        st.mag -= 1;
        this.cooldown = def.fireRate;
        this.sound.playWeaponFire(this.activeSlot);
        this.viewmodel.triggerFire(this.activeSlot);
        if (def.kind === 'hitscan') this._fireHitscan(def, enemies, props);
        else if (def.kind === 'projectile') this._fireCrossbow(def, enemies, props);

        if (st.mag === 0 && st.reserve > 0) {
          this.startReload();
        }
      } else if (st.reserve > 0) {
        this.startReload();
      }
    }

    this.viewmodel.update(dt, this.player, this.reloading, reloadFrac, this.player.parryActive);
  }
}
