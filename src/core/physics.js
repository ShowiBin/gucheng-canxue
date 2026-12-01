import * as THREE from 'three';

/**
 * Collision, Ramp Walkability, Line-of-Sight & Articulated Hit-Zone Raycasting
 */

export class PhysicsWorld {
  constructor() {
    this.boxes = [];
    this.ramps = [];
    this.bounds = { minX: -45, maxX: 45, minZ: -45, maxZ: 45 };
    this._raycaster = new THREE.Raycaster();
  }

  clear() {
    this.boxes.length = 0;
    this.ramps.length = 0;
    this.bounds = { minX: -45, maxX: 45, minZ: -45, maxZ: 45 };
  }

  setBounds(minX, maxX, minZ, maxZ) {
    this.bounds = { minX, maxX, minZ, maxZ };
  }

  addBox(minX, minY, minZ, maxX, maxY, maxZ, tag = 'wall') {
    this.boxes.push({
      minX: Math.min(minX, maxX),
      minY: Math.min(minY, maxY),
      minZ: Math.min(minZ, maxZ),
      maxX: Math.max(minX, maxX),
      maxY: Math.max(minY, maxY),
      maxZ: Math.max(minZ, maxZ),
      tag,
    });
  }

  addBoxCenter(cx, cy, cz, sx, sy, sz, tag = 'wall') {
    this.addBox(cx - sx * 0.5, cy - sy * 0.5, cz - sz * 0.5, cx + sx * 0.5, cy + sy * 0.5, cz + sz * 0.5, tag);
  }

  addRamp(minX, maxX, minZ, maxZ, yStart, yEnd, axis = 'z') {
    this.ramps.push({
      minX: Math.min(minX, maxX),
      maxX: Math.max(minX, maxX),
      minZ: Math.min(minZ, maxZ),
      maxZ: Math.max(minZ, maxZ),
      yStart,
      yEnd,
      axis,
    });
  }

  getFloorHeightAt(x, z, currentY) {
    let floorY = 0;

    // Walkable ramps
    for (const r of this.ramps) {
      if (x >= r.minX - 0.15 && x <= r.maxX + 0.15 && z >= r.minZ - 0.15 && z <= r.maxZ + 0.15) {
        const t =
          r.axis === 'z'
            ? THREE.MathUtils.clamp((z - r.minZ) / Math.max(0.01, r.maxZ - r.minZ), 0, 1)
            : THREE.MathUtils.clamp((x - r.minX) / Math.max(0.01, r.maxX - r.minX), 0, 1);
        const ry = r.yStart + (r.yEnd - r.yStart) * t;
        if (ry <= currentY + 0.65 && ry > floorY) {
          floorY = ry;
        }
      }
    }

    // Walkable platforms/boxes
    for (const b of this.boxes) {
      if (x >= b.minX - 0.22 && x <= b.maxX + 0.22 && z >= b.minZ - 0.22 && z <= b.maxZ + 0.22) {
        if (b.maxY <= currentY + 0.55 && b.maxY > floorY) {
          floorY = b.maxY;
        }
      }
    }
    return floorY;
  }

  resolveCylinderXZ(pos, radius, height, stepAllowance = 0.5) {
    // Clamp world arena bounds
    pos.x = THREE.MathUtils.clamp(pos.x, this.bounds.minX + radius, this.bounds.maxX - radius);
    pos.z = THREE.MathUtils.clamp(pos.z, this.bounds.minZ + radius, this.bounds.maxZ - radius);

    for (let pass = 0; pass < 2; pass++) {
      for (const b of this.boxes) {
        // Ignore if above or below player's vertical span
        if (pos.y + height <= b.minY + 0.05) continue;
        if (pos.y >= b.maxY - stepAllowance) continue;

        const closestX = THREE.MathUtils.clamp(pos.x, b.minX, b.maxX);
        const closestZ = THREE.MathUtils.clamp(pos.z, b.minZ, b.maxZ);
        const dx = pos.x - closestX;
        const dz = pos.z - closestZ;
        const distSq = dx * dx + dz * dz;

        if (distSq < radius * radius) {
          if (distSq > 1e-6) {
            const dist = Math.sqrt(distSq);
            const push = radius - dist;
            pos.x += (dx / dist) * push;
            pos.z += (dz / dist) * push;
          } else {
            // Inside AABB: push out along shallowest axis
            const left = Math.abs(pos.x - b.minX);
            const right = Math.abs(b.maxX - pos.x);
            const back = Math.abs(pos.z - b.minZ);
            const front = Math.abs(b.maxZ - pos.z);
            const m = Math.min(left, right, back, front);
            if (m === left) pos.x = b.minX - radius;
            else if (m === right) pos.x = b.maxX + radius;
            else if (m === back) pos.z = b.minZ - radius;
            else pos.z = b.maxZ + radius;
          }
        }
      }
    }
  }

  resolvePlayerMove(pos, vel, radius, height, dt) {
    pos.x += vel.x * dt;
    pos.z += vel.z * dt;
    this.resolveCylinderXZ(pos, radius, height, 0.55);

    const floorY = this.getFloorHeightAt(pos.x, pos.z, pos.y);
    pos.y += vel.y * dt;

    let onGround = false;
    if (pos.y <= floorY) {
      pos.y = floorY;
      if (vel.y < 0) vel.y = 0;
      onGround = true;
    }

    // Ceiling check
    for (const b of this.boxes) {
      if (pos.x + radius > b.minX && pos.x - radius < b.maxX && pos.z + radius > b.minZ && pos.z - radius < b.maxZ) {
        if (pos.y + height > b.minY && pos.y < b.minY && vel.y > 0) {
          pos.y = b.minY - height;
          vel.y = 0;
        }
      }
    }

    return { onGround };
  }

  raycastWorld(origin, dir, maxDist = 120) {
    let closest = null;
    const invX = Math.abs(dir.x) > 1e-8 ? 1 / dir.x : 1e8;
    const invY = Math.abs(dir.y) > 1e-8 ? 1 / dir.y : 1e8;
    const invZ = Math.abs(dir.z) > 1e-8 ? 1 / dir.z : 1e8;

    for (const b of this.boxes) {
      const t1 = (b.minX - origin.x) * invX;
      const t2 = (b.maxX - origin.x) * invX;
      const t3 = (b.minY - origin.y) * invY;
      const t4 = (b.maxY - origin.y) * invY;
      const t5 = (b.minZ - origin.z) * invZ;
      const t6 = (b.maxZ - origin.z) * invZ;

      const tmin = Math.max(Math.min(t1, t2), Math.min(t3, t4), Math.min(t5, t6));
      const tmax = Math.min(Math.max(t1, t2), Math.max(t3, t4), Math.max(t5, t6));

      if (tmax < 0 || tmin > tmax || tmin > maxDist) continue;
      const dist = tmin >= 0 ? tmin : tmax;
      if (dist < 0 || dist > maxDist) continue;
      if (!closest || dist < closest.dist) {
        const point = origin.clone().addScaledVector(dir, dist);
        const normal = new THREE.Vector3(0, 1, 0);
        const eps = 0.02;
        if (Math.abs(point.x - b.minX) < eps) normal.set(-1, 0, 0);
        else if (Math.abs(point.x - b.maxX) < eps) normal.set(1, 0, 0);
        else if (Math.abs(point.y - b.minY) < eps) normal.set(0, -1, 0);
        else if (Math.abs(point.y - b.maxY) < eps) normal.set(0, 1, 0);
        else if (Math.abs(point.z - b.minZ) < eps) normal.set(0, 0, -1);
        else if (Math.abs(point.z - b.maxZ) < eps) normal.set(0, 0, 1);
        closest = { dist, point, normal, tag: b.tag };
      }
    }

    // Ground plane y = 0
    if (dir.y < -1e-6 && origin.y > 0) {
      const tFloor = -origin.y / dir.y;
      if (tFloor > 0 && tFloor <= maxDist && (!closest || tFloor < closest.dist)) {
        closest = {
          dist: tFloor,
          point: origin.clone().addScaledVector(dir, tFloor),
          normal: new THREE.Vector3(0, 1, 0),
          tag: 'ground',
        };
      }
    }

    return closest;
  }

  hasLineOfSight(from, to) {
    const delta = new THREE.Vector3().subVectors(to, from);
    const dist = delta.length();
    if (dist < 0.05) return true;
    const dir = delta.divideScalar(dist);
    const hit = this.raycastWorld(from, dir, dist - 0.15);
    return !hit;
  }

  raycastEnemies(origin, dir, maxDist, enemies) {
    const worldHit = this.raycastWorld(origin, dir, maxDist);
    const limitDist = worldHit ? worldHit.dist : maxDist;

    this._raycaster.set(origin, dir);
    this._raycaster.near = 0.05;
    this._raycaster.far = limitDist;

    const hitMeshes = [];
    for (const e of enemies) {
      if (!e.alive || !e.mesh) continue;
      e.mesh.updateMatrixWorld(true);
      hitMeshes.push(e.mesh);
    }

    if (hitMeshes.length > 0) {
      const hits = this._raycaster.intersectObjects(hitMeshes, true);
      for (const h of hits) {
        if (!h.object.visible) continue;
        // Find owning enemy
        let cur = h.object;
        let owner = null;
        while (cur) {
          if (cur.userData && cur.userData.enemyRef) {
            owner = cur.userData.enemyRef;
            break;
          }
          cur = cur.parent;
        }
        if (!owner || !owner.alive) continue;
        const zone = h.object.userData?.hitZone || 'body';
        return {
          type: 'enemy',
          enemy: owner,
          hitZone: zone,
          dist: h.distance,
          point: h.point.clone(),
          normal: h.face ? h.face.normal.clone().transformDirection(h.object.matrixWorld) : dir.clone().negate(),
        };
      }
    }

    if (worldHit) {
      return {
        type: 'world',
        dist: worldHit.dist,
        point: worldHit.point,
        normal: worldHit.normal,
        tag: worldHit.tag,
      };
    }
    return null;
  }
}
