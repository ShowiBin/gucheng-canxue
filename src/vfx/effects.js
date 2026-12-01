import * as THREE from 'three';

/**
 * Procedural Particle, Snowfall, Black-Powder Smoke, Tracers, Crossbow Bolts,
 * and Bouncing Zhentianlei Grenades.
 */

function createSoftCircleTexture(innerColor, outerColor) {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, innerColor);
  g.addColorStop(1, outerColor);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class EffectsManager {
  constructor(scene, physics) {
    this.scene = scene;
    this.physics = physics;

    this.smokeTex = createSoftCircleTexture('rgba(215,215,220,0.75)', 'rgba(120,125,135,0)');
    this.sparkTex = createSoftCircleTexture('rgba(255,245,190,1)', 'rgba(255,110,20,0)');

    this.particles = [];
    this.tracers = [];
    this.projectiles = [];
    this.grenades = [];
    this.fireEmitters = [];

    this._snowPoints = null;
    this._snowPositions = null;
    this._snowCount = 900;
    this._initSnow();
  }

  _initSnow() {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(this._snowCount * 3);
    for (let i = 0; i < this._snowCount; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 60;
      pos[i * 3 + 1] = Math.random() * 24;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 60;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const snowTex = createSoftCircleTexture('rgba(240,246,255,0.95)', 'rgba(220,232,245,0)');
    const mat = new THREE.PointsMaterial({
      color: 0xe6eff8,
      map: snowTex,
      size: 0.24,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      alphaTest: 0.04,
    });
    this._snowPoints = new THREE.Points(geo, mat);
    this._snowPositions = pos;
    this.scene.add(this._snowPoints);
  }

  clearDynamic() {
    for (const p of this.particles) this.scene.remove(p.mesh);
    for (const t of this.tracers) this.scene.remove(t.line);
    for (const pr of this.projectiles) this.scene.remove(pr.mesh);
    for (const g of this.grenades) this.scene.remove(g.mesh);
    this.particles.length = 0;
    this.tracers.length = 0;
    this.projectiles.length = 0;
    this.grenades.length = 0;
    this.fireEmitters.length = 0;
  }

  addFireEmitter(x, y, z, scale = 1.0) {
    this.fireEmitters.push({ pos: new THREE.Vector3(x, y, z), scale, timer: Math.random() * 0.2 });
  }

  spawnSmoke(pos, count = 5, speed = 1.8, scale = 0.85, color = 0xcfd6de) {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.smokeTex,
        color,
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(mat);
      sp.position.copy(pos).add(new THREE.Vector3((Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.2, (Math.random() - 0.5) * 0.3));
      sp.scale.setScalar(scale * (0.7 + Math.random() * 0.6));
      this.scene.add(sp);
      this.particles.push({
        mesh: sp,
        vel: new THREE.Vector3((Math.random() - 0.5) * speed, 0.7 + Math.random() * speed * 0.8, (Math.random() - 0.5) * speed),
        life: 0,
        maxLife: 0.65 + Math.random() * 0.55,
        grow: 1.5,
        gravity: -0.25,
      });
    }
  }

  spawnSparks(pos, count = 10, color = 0xffbb55, speed = 6.5) {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.sparkTex,
        color,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(mat);
      sp.position.copy(pos);
      sp.scale.setScalar(0.14 + Math.random() * 0.14);
      this.scene.add(sp);
      this.particles.push({
        mesh: sp,
        vel: new THREE.Vector3((Math.random() - 0.5) * speed, 1.5 + Math.random() * speed * 0.7, (Math.random() - 0.5) * speed),
        life: 0,
        maxLife: 0.22 + Math.random() * 0.24,
        grow: -0.5,
        gravity: 14.0,
      });
    }
  }

  spawnHitBurst(pos, hitZone) {
    if (hitZone === 'shield') {
      this.spawnSparks(pos, 12, 0xffcc66, 7.0);
    } else if (hitZone === 'head' || hitZone === 'weakpoint') {
      this.spawnSparks(pos, 10, 0xff4422, 5.0);
      this.spawnSmoke(pos, 2, 1.2, 0.45, 0x8b1e1a);
    } else {
      this.spawnSmoke(pos, 2, 1.0, 0.42, 0x771c19);
    }
  }

  spawnExplosion(pos, radius = 6.0) {
    this.spawnSparks(pos, 28, 0xff8822, 12.0);
    this.spawnSmoke(pos, 14, 4.2, radius * 0.35, 0x3b3836);
    this.spawnSmoke(pos.clone().add(new THREE.Vector3(0, 0.6, 0)), 8, 3.0, radius * 0.26, 0xff7722);
  }

  spawnTracer(start, end, color = 0xffe29a, duration = 0.09) {
    const geo = new THREE.BufferGeometry().setFromPoints([start, end]);
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.88 });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.tracers.push({ line, life: 0, maxLife: duration });
  }

  spawnProjectile({ origin, velocity, damage, isEnemy = false, kind = 'bolt', radius = 0.08, onHit }) {
    let mesh;
    if (kind === 'cannonball') {
      mesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 10, 8),
        new THREE.MeshStandardMaterial({ color: 0x22262c, roughness: 0.4, metalness: 0.8 })
      );
    } else if (kind === 'bolt') {
      mesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.015, 0.015, 0.48, 6),
        new THREE.MeshBasicMaterial({ color: isEnemy ? 0xff9966 : 0xffe099 })
      );
      mesh.rotation.x = Math.PI * 0.5;
      const wrap = new THREE.Group();
      wrap.add(mesh);
      mesh = wrap;
    } else {
      // Musket lead ball tracer
      mesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.055, 6, 6),
        new THREE.MeshBasicMaterial({ color: 0xffaa44 })
      );
    }
    mesh.position.copy(origin);
    mesh.lookAt(origin.clone().add(velocity));
    this.scene.add(mesh);

    this.projectiles.push({
      mesh,
      pos: origin.clone(),
      vel: velocity.clone(),
      damage,
      isEnemy,
      kind,
      radius,
      life: 0,
      maxLife: kind === 'cannonball' ? 3.5 : 2.4,
      onHit,
    });
  }

  spawnGrenade(origin, velocity, fuseSeconds = 2.0, onDetonate) {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0x2a2320, emissive: 0xff4500, emissiveIntensity: 0.4 })
    );
    mesh.position.copy(origin);
    this.scene.add(mesh);
    this.grenades.push({
      mesh,
      pos: origin.clone(),
      vel: velocity.clone(),
      fuse: fuseSeconds,
      onDetonate,
    });
  }

  update(dt, playerPos, enemies, player, onEnemyProjHitPlayer) {
    // 1. Update snowfall box centered on player
    if (this._snowPoints) {
      const p = this._snowPositions;
      const cx = playerPos.x;
      const cz = playerPos.z;
      for (let i = 0; i < this._snowCount; i++) {
        const ix = i * 3;
        p[ix] += Math.sin(i * 0.7) * 0.65 * dt - 1.1 * dt;
        p[ix + 1] -= (2.4 + (i % 5) * 0.35) * dt;
        p[ix + 2] += Math.cos(i * 0.5) * 0.45 * dt;
        if (p[ix + 1] < 0) {
          p[ix + 1] = 22 + Math.random() * 4;
          p[ix] = cx + (Math.random() - 0.5) * 56;
          p[ix + 2] = cz + (Math.random() - 0.5) * 56;
        }
        if (Math.abs(p[ix] - cx) > 30) p[ix] = cx + (Math.random() - 0.5) * 56;
        if (Math.abs(p[ix + 2] - cz) > 30) p[ix + 2] = cz + (Math.random() - 0.5) * 56;
      }
      this._snowPoints.geometry.attributes.position.needsUpdate = true;
    }

    // 2. Ambient fire emitters
    for (const fe of this.fireEmitters) {
      fe.timer -= dt;
      if (fe.timer <= 0) {
        fe.timer = 0.14 + Math.random() * 0.12;
        this.spawnSmoke(fe.pos, 1, 0.9 * fe.scale, 0.7 * fe.scale, 0x35312e);
        this.spawnSparks(fe.pos, 2, 0xff7722, 2.5 * fe.scale);
      }
    }

    // 3. Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life += dt;
      if (pt.life >= pt.maxLife) {
        this.scene.remove(pt.mesh);
        pt.mesh.material.dispose();
        this.particles.splice(i, 1);
        continue;
      }
      pt.vel.y -= pt.gravity * dt;
      pt.mesh.position.addScaledVector(pt.vel, dt);
      const frac = pt.life / pt.maxLife;
      const curScale = Math.max(0.02, pt.mesh.scale.x + pt.grow * dt);
      pt.mesh.scale.setScalar(curScale);
      pt.mesh.material.opacity = (1 - frac) * 0.85;
    }

    // 4. Tracers
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const tr = this.tracers[i];
      tr.life += dt;
      if (tr.life >= tr.maxLife) {
        this.scene.remove(tr.line);
        tr.line.geometry.dispose();
        tr.line.material.dispose();
        this.tracers.splice(i, 1);
      } else {
        tr.line.material.opacity = 1 - tr.life / tr.maxLife;
      }
    }

    // 5. Flying Projectiles (Crossbow bolts, Cannonballs, Enemy bullets/arrows)
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life += dt;
      if (pr.life >= pr.maxLife) {
        this.scene.remove(pr.mesh);
        this.projectiles.splice(i, 1);
        continue;
      }

      if (pr.kind === 'bolt') pr.vel.y -= 5.2 * dt;
      if (pr.kind === 'cannonball') pr.vel.y -= 9.5 * dt;

      const step = pr.vel.clone().multiplyScalar(dt);
      const dist = step.length();
      const dir = dist > 1e-5 ? step.clone().divideScalar(dist) : new THREE.Vector3(0, 0, -1);

      let removed = false;
      if (pr.isEnemy) {
        // Check player cylinder hit
        const pCenter = playerPos.clone().add(new THREE.Vector3(0, player.currentHeight * 0.55, 0));
        const toPlayer = pCenter.clone().sub(pr.pos);
        const proj = THREE.MathUtils.clamp(toPlayer.dot(dir), 0, dist);
        const closest = pr.pos.clone().addScaledVector(dir, proj);
        if (closest.distanceTo(pCenter) < 0.52) {
          onEnemyProjHitPlayer?.(pr.damage, pr.pos);
          this.scene.remove(pr.mesh);
          this.projectiles.splice(i, 1);
          removed = true;
        }
      } else {
        // Player projectile hits enemy
        const hit = this.physics.raycastEnemies(pr.pos, dir, dist + pr.radius, enemies);
        if (hit) {
          pr.onHit?.(hit);
          this.scene.remove(pr.mesh);
          this.projectiles.splice(i, 1);
          removed = true;
        }
      }

      if (!removed) {
        const wHit = this.physics.raycastWorld(pr.pos, dir, dist);
        if (wHit) {
          this.spawnSparks(wHit.point, pr.kind === 'cannonball' ? 18 : 4, 0xffaa55, 4);
          if (pr.kind === 'cannonball') pr.onHit?.({ type: 'world', point: wHit.point });
          this.scene.remove(pr.mesh);
          this.projectiles.splice(i, 1);
        } else {
          pr.pos.add(step);
          pr.mesh.position.copy(pr.pos);
          pr.mesh.lookAt(pr.pos.clone().add(pr.vel));
        }
      }
    }

    // 6. Zhentianlei Grenades
    for (let i = this.grenades.length - 1; i >= 0; i--) {
      const gr = this.grenades[i];
      gr.fuse -= dt;
      gr.vel.y -= 16.5 * dt;

      const step = gr.vel.clone().multiplyScalar(dt);
      const dist = step.length();
      if (dist > 1e-4) {
        const dir = step.clone().divideScalar(dist);
        const wHit = this.physics.raycastWorld(gr.pos, dir, dist + 0.12);
        if (wHit) {
          gr.pos.copy(wHit.point).addScaledVector(wHit.normal, 0.12);
          gr.vel.reflect(wHit.normal).multiplyScalar(0.42);
        } else {
          gr.pos.add(step);
        }
      }
      gr.mesh.position.copy(gr.pos);
      gr.mesh.rotation.x += dt * 7;
      gr.mesh.rotation.z += dt * 5;

      if (gr.fuse <= 0) {
        this.scene.remove(gr.mesh);
        this.grenades.splice(i, 1);
        gr.onDetonate?.(gr.pos);
      }
    }
  }
}
