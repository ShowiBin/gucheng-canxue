import * as THREE from 'three';

/**
 * First-Person Player Controller
 * Supports Pointer Lock mouse look, drag-look fallback, and keyboard turn fallback.
 */

export class PlayerController {
  constructor(camera, domElement) {
    this.camera = camera;
    this.domElement = domElement;

    this.position = new THREE.Vector3(0, 0, 26);
    this.velocity = new THREE.Vector3();
    this.yaw = 0;
    this.pitch = 0;

    this.radius = 0.42;
    this.standHeight = 1.72;
    this.crouchHeight = 1.15;
    this.currentHeight = 1.72;
    this.onGround = true;

    this.hp = 100;
    this.maxHp = 100;
    this.stamina = 100;
    this.maxStamina = 100;
    this.alive = true;
    this.godMode = false;
    this.spawnShieldTimer = 2.0;

    this.crouch = false;
    this.ads = false;
    this.adsFov = 52;
    this.bobPhase = 0;
    this.recoilPitch = 0;
    this.recoilYaw = 0;
    this.screenShake = 0;
    this.damageFlash = 0;
    this.parryActive = false;

    this.keys = Object.create(null);
    this.mouseButtons = { left: false, right: false, leftClicked: false };
    this.pointerLocked = false;
    this.draggingLook = false;
    this.sensitivity = 0.0022;

    this._onMouseDown = null;
    this._callbacks = {
      onWeaponKey: null,
      onReload: null,
      onInteract: null,
      onMelee: null,
      onQuickGrenade: null,
      onCycleFinish: null,
      onToggleMinimap: null,
      onPause: null,
      onInspect: null,
    };

    this._bindInput();
  }

  setCallbacks(cbs) {
    Object.assign(this._callbacks, cbs);
  }

  reset(x, y, z, yaw = 0) {
    this.position.set(x, y, z);
    this.velocity.set(0, 0, 0);
    this.yaw = yaw;
    this.pitch = 0;
    this.hp = this.maxHp;
    this.stamina = this.maxStamina;
    this.alive = true;
    this.crouch = false;
    this.ads = false;
    this.recoilPitch = 0;
    this.recoilYaw = 0;
    this.screenShake = 0;
    this.damageFlash = 0;
    this.spawnShieldTimer = 2.5;
    this.syncCamera();
  }

  _bindInput() {
    window.addEventListener('keydown', (e) => {
      this.keys[e.code] = true;
      if (e.code === 'KeyC') this.crouch = !this.crouch;
      if (e.code === 'Digit1') this._callbacks.onWeaponKey?.(0);
      if (e.code === 'Digit2') this._callbacks.onWeaponKey?.(1);
      if (e.code === 'Digit3') this._callbacks.onWeaponKey?.(2);
      if (e.code === 'Digit4') this._callbacks.onWeaponKey?.(3);
      if (e.code === 'Digit5') this._callbacks.onWeaponKey?.(4);
      if (e.code === 'Digit6') this._callbacks.onWeaponKey?.(5);
      if (e.code === 'KeyR') this._callbacks.onReload?.();
      if (e.code === 'KeyE') this._callbacks.onInteract?.();
      if (e.code === 'KeyF') this._callbacks.onMelee?.();
      if (e.code === 'KeyG') this._callbacks.onQuickGrenade?.();
      if (e.code === 'Digit8') this._callbacks.onCycleFinish?.();
      if (e.code === 'KeyM') this._callbacks.onToggleMinimap?.();
      if (e.code === 'KeyI') this._callbacks.onInspect?.();
      if (e.code === 'Escape') this._callbacks.onPause?.();
    });

    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
    });

    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === this.domElement;
    });

    window.addEventListener('mousemove', (e) => {
      if (this.pointerLocked || this.draggingLook) {
        const sens = this.ads ? this.sensitivity * 0.58 : this.sensitivity;
        this.yaw -= e.movementX * sens;
        this.pitch = THREE.MathUtils.clamp(this.pitch - e.movementY * sens, -1.38, 1.38);
      }
    });

    this.domElement.addEventListener('mousedown', (e) => {
      if (e.button === 0) {
        this.mouseButtons.left = true;
        this.mouseButtons.leftClicked = true;
      }
      if (e.button === 2) this.mouseButtons.right = true;
      if (!this.pointerLocked) {
        this.draggingLook = true;
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouseButtons.left = false;
      if (e.button === 2) this.mouseButtons.right = false;
      this.draggingLook = false;
    });

    this.domElement.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener(
      'wheel',
      (e) => {
        if (!this.pointerLocked) return;
        if (Math.abs(e.deltaY) > 4) {
          this._callbacks.onWeaponWheel?.(e.deltaY > 0 ? 1 : -1);
        }
      },
      { passive: true }
    );
  }

  requestPointerLock() {
    try {
      const res = this.domElement.requestPointerLock?.();
      if (res && typeof res.catch === 'function') {
        res.catch(() => {});
      }
    } catch {
      // Fallback drag/arrow look remains active
    }
  }

  addRecoil(pitchRad, yawRad) {
    this.recoilPitch += pitchRad;
    this.recoilYaw += yawRad;
  }

  takeDamage(amount) {
    if (!this.alive || this.godMode || this.spawnShieldTimer > 0) return false;
    if (this.parryActive) {
      return 'parried';
    }
    this.hp = Math.max(0, this.hp - amount);
    this.damageFlash = 1.0;
    this.screenShake = Math.min(0.35, this.screenShake + 0.14);
    if (this.hp <= 0) {
      this.alive = false;
    }
    return true;
  }

  heal(amount) {
    this.hp = Math.min(this.maxHp, this.hp + amount);
  }

  getEyePosition() {
    return new THREE.Vector3(this.position.x, this.position.y + this.currentHeight - 0.1, this.position.z);
  }

  getForwardVector() {
    const dir = new THREE.Vector3(0, 0, -1);
    const euler = new THREE.Euler(this.pitch + this.recoilPitch, this.yaw + this.recoilYaw, 0, 'YXZ');
    return dir.applyEuler(euler).normalize();
  }

  update(dt, physics) {
    if (!this.alive) return;

    if (this.spawnShieldTimer > 0) this.spawnShieldTimer = Math.max(0, this.spawnShieldTimer - dt);
    if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - dt * 2.5);
    if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - dt * 1.8);

    // Fallback arrow key look
    const keyTurn = 1.9 * dt;
    if (this.keys['ArrowLeft']) this.yaw += keyTurn;
    if (this.keys['ArrowRight']) this.yaw -= keyTurn;
    if (this.keys['ArrowUp']) this.pitch = Math.min(1.35, this.pitch + keyTurn * 0.65);
    if (this.keys['ArrowDown']) this.pitch = Math.max(-1.35, this.pitch - keyTurn * 0.65);

    this.ads = this.mouseButtons.right;

    // Movement vector in XZ plane
    let moveF = 0;
    let moveR = 0;
    if (this.keys['KeyW']) moveF += 1;
    if (this.keys['KeyS']) moveF -= 1;
    if (this.keys['KeyD']) moveR += 1;
    if (this.keys['KeyA']) moveR -= 1;

    const wantsSprint = (this.keys['ShiftLeft'] || this.keys['ShiftRight']) && moveF > 0 && !this.crouch && !this.ads;
    let sprinting = false;
    if (wantsSprint && this.stamina > 6) {
      sprinting = true;
      this.stamina = Math.max(0, this.stamina - 22 * dt);
    } else {
      this.stamina = Math.min(this.maxStamina, this.stamina + 16 * dt);
    }

    const baseSpeed = this.crouch ? 3.2 : sprinting ? 7.4 : this.ads ? 3.8 : 5.2;

    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const wish = new THREE.Vector3().addScaledVector(forward, moveF).addScaledVector(right, moveR);
    if (wish.lengthSq() > 0.001) wish.normalize().multiplyScalar(baseSpeed);

    const accel = this.onGround ? 14 : 5;
    this.velocity.x = THREE.MathUtils.lerp(this.velocity.x, wish.x, Math.min(1, accel * dt));
    this.velocity.z = THREE.MathUtils.lerp(this.velocity.z, wish.z, Math.min(1, accel * dt));

    // Jump & Gravity
    if (this.keys['Space'] && this.onGround) {
      this.velocity.y = 6.8;
      this.onGround = false;
      this.crouch = false;
    }
    this.velocity.y -= 19.5 * dt;

    // Height interpolation
    const targetH = this.crouch ? this.crouchHeight : this.standHeight;
    this.currentHeight = THREE.MathUtils.lerp(this.currentHeight, targetH, Math.min(1, 12 * dt));

    const res = physics.resolvePlayerMove(this.position, this.velocity, this.radius, this.currentHeight, dt);
    this.onGround = res.onGround;

    // Head bob
    const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    if (this.onGround && horizSpeed > 0.5) {
      this.bobPhase += dt * (sprinting ? 12.5 : 8.5);
    } else {
      this.bobPhase += dt * 1.6;
    }

    // Recoil decay
    this.recoilPitch = THREE.MathUtils.lerp(this.recoilPitch, 0, Math.min(1, 10 * dt));
    this.recoilYaw = THREE.MathUtils.lerp(this.recoilYaw, 0, Math.min(1, 10 * dt));

    this.syncCamera(dt, horizSpeed);
  }

  syncCamera(dt = 0.016, horizSpeed = 0) {
    const bobAmp = this.onGround && horizSpeed > 0.5 ? (this.ads ? 0.012 : 0.036) : 0.004;
    const bobY = Math.sin(this.bobPhase) * bobAmp;
    const bobX = Math.cos(this.bobPhase * 0.5) * bobAmp * 0.5;
    const shakeX = (Math.random() - 0.5) * this.screenShake * 0.08;
    const shakeY = (Math.random() - 0.5) * this.screenShake * 0.08;

    this.camera.position.set(
      this.position.x + bobX,
      this.position.y + this.currentHeight - 0.1 + bobY,
      this.position.z
    );
    this.camera.rotation.set(
      THREE.MathUtils.clamp(this.pitch + this.recoilPitch + shakeY, -1.42, 1.42),
      this.yaw + this.recoilYaw + shakeX,
      0,
      'YXZ'
    );

    const targetFov = this.ads ? (this.adsFov || 52) : 72;
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, Math.min(1, 14 * dt));
      this.camera.updateProjectionMatrix();
    }
  }
}
