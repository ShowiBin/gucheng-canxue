import * as THREE from 'three';

/**
 * Core WebGL2 Renderer, Dual-Scene Viewmodel Render Pipeline,
 * Coherent Single-Sun Sky Shader, and Dynamic PointLight Pool.
 */

const SKY_VERT = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldDir = position;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SKY_FRAG = /* glsl */ `
  uniform vec3 uZenithColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uGroundColor;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform float uGlowPower;
  uniform float uTime;
  varying vec3 vWorldDir;

  float hash2(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }
  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash2(i), hash2(i + vec2(1.0, 0.0)), u.x),
      mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }
  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise2(p);
      p *= 2.05;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float h = dir.y;
    vec3 col;
    if (h >= 0.0) {
      float t = pow(clamp(h, 0.0, 1.0), 0.55);
      col = mix(uHorizonColor, uZenithColor, t);
      // Drifting winter storm clouds
      vec2 cuv = dir.xz / (h + 0.18) * 1.45 + vec2(uTime * 0.012, uTime * 0.006);
      float c = fbm(cuv);
      float cloudMask = smoothstep(0.42, 0.78, c) * smoothstep(0.02, 0.25, h);
      vec3 cloudCol = mix(uHorizonColor * 0.85, uSunColor * 0.45 + uZenithColor * 0.6, 0.45);
      col = mix(col, cloudCol, cloudMask * 0.55);
    } else {
      float t = pow(clamp(-h, 0.0, 1.0), 0.6);
      col = mix(uHorizonColor, uGroundColor, t);
    }
    // Coherent sun/moon aureole aligned with directional light vector
    float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
    float halo = pow(sunDot, uGlowPower) * 0.62;
    float disc = smoothstep(0.9965, 0.9992, sunDot) * 1.25;
    col += uSunColor * (halo + disc);
    gl_FragColor = vec4(col, 1.0);
  }
`;

export function createEngine(container) {
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.autoClear = false;

  container.innerHTML = '';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x1f2836, 0.015);

  const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.12, 240);
  camera.rotation.order = 'YXZ';

  // Dedicated Viewmodel Scene rendered over world after depth clear (prevents weapon wall clipping)
  const vmScene = new THREE.Scene();
  const vmCamera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.04, 12);

  const vmAmbient = new THREE.HemisphereLight(0xaec4dc, 0x3b2a22, 0.9);
  const vmKey = new THREE.DirectionalLight(0xffdfb8, 1.65);
  vmKey.position.set(1.5, 2.5, 1.2);
  const vmRim = new THREE.DirectionalLight(0x88b4e6, 0.95);
  vmRim.position.set(-1.8, 1.2, -1.5);
  vmScene.add(vmAmbient, vmKey, vmRim);

  // Coherent World Sky Dome
  const skyUniforms = {
    uZenithColor: { value: new THREE.Color(0x131d2b) },
    uHorizonColor: { value: new THREE.Color(0x4b5869) },
    uGroundColor: { value: new THREE.Color(0x181c24) },
    uSunDir: { value: new THREE.Vector3(-0.55, 0.36, -0.75).normalize() },
    uSunColor: { value: new THREE.Color(0xffb570) },
    uGlowPower: { value: 18.0 },
    uTime: { value: 0 },
  };
  const skyMesh = new THREE.Mesh(
    new THREE.SphereGeometry(180, 28, 18),
    new THREE.ShaderMaterial({
      vertexShader: SKY_VERT,
      fragmentShader: SKY_FRAG,
      uniforms: skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
    })
  );
  scene.add(skyMesh);

  // World Lighting: Single Key Sun/Moon + Calibrated Hemisphere Sky Fill + Subtle Cool Rim
  const sunLight = new THREE.DirectionalLight(0xffd2a1, 2.3);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 160;
  const sBound = 48;
  sunLight.shadow.camera.left = -sBound;
  sunLight.shadow.camera.right = sBound;
  sunLight.shadow.camera.top = sBound;
  sunLight.shadow.camera.bottom = -sBound;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.025;
  scene.add(sunLight);
  scene.add(sunLight.target);

  const hemiLight = new THREE.HemisphereLight(0x88a4c4, 0x2f2926, 0.58);
  scene.add(hemiLight);

  // Pooled Dynamic PointLights (muzzle flashes, explosions, torches)
  const flashPool = [];
  for (let i = 0; i < 6; i++) {
    const pl = new THREE.PointLight(0xff9944, 0, 14, 1.8);
    scene.add(pl);
    flashPool.push({ light: pl, ttl: 0, maxTtl: 0.1, baseIntensity: 0 });
  }

  function spawnFlashLight(pos, color = 0xff9944, intensity = 7, distance = 16, duration = 0.14) {
    let slot = flashPool.find((f) => f.ttl <= 0);
    if (!slot) slot = flashPool[0];
    slot.light.position.copy(pos);
    slot.light.color.setHex(color);
    slot.light.intensity = intensity;
    slot.light.distance = distance;
    slot.baseIntensity = intensity;
    slot.ttl = duration;
    slot.maxTtl = duration;
  }

  function setChapterAtmosphere(cfg) {
    const dir = new THREE.Vector3(...(cfg.sunDir || [-0.55, 0.35, -0.75])).normalize();
    skyUniforms.uZenithColor.value.setHex(cfg.zenithColor ?? 0x131d2b);
    skyUniforms.uHorizonColor.value.setHex(cfg.horizonColor ?? 0x4b5869);
    skyUniforms.uGroundColor.value.setHex(cfg.groundColor ?? 0x181c24);
    skyUniforms.uSunDir.value.copy(dir);
    skyUniforms.uSunColor.value.setHex(cfg.sunColor ?? 0xffb570);
    skyUniforms.uGlowPower.value = cfg.glowPower ?? 18.0;

    sunLight.position.copy(dir).multiplyScalar(75);
    sunLight.target.position.set(0, 0, 0);
    sunLight.color.setHex(cfg.sunLightColor ?? 0xffd2a1);
    sunLight.intensity = cfg.sunIntensity ?? 2.3;

    hemiLight.color.setHex(cfg.skyFillColor ?? 0x88a4c4);
    hemiLight.groundColor.setHex(cfg.groundFillColor ?? 0x2f2926);
    hemiLight.intensity = cfg.hemiIntensity ?? 0.58;

    scene.fog.color.setHex(cfg.fogColor ?? 0x273242);
    scene.fog.density = cfg.fogDensity ?? 0.014;
    renderer.toneMappingExposure = cfg.exposure ?? 1.12;
  }

  function update(dt) {
    skyMesh.position.copy(camera.position);
    skyUniforms.uTime.value += dt;
    for (const slot of flashPool) {
      if (slot.ttl > 0) {
        slot.ttl = Math.max(0, slot.ttl - dt);
        slot.light.intensity = slot.baseIntensity * (slot.ttl / Math.max(0.001, slot.maxTtl));
      }
    }
  }

  function render() {
    renderer.clear();
    renderer.render(scene, camera);
    renderer.clearDepth();
    renderer.render(vmScene, vmCamera);
  }

  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    vmCamera.aspect = w / h;
    vmCamera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }

  window.addEventListener('resize', resize);

  return {
    renderer,
    scene,
    camera,
    vmScene,
    vmCamera,
    sunLight,
    hemiLight,
    setChapterAtmosphere,
    spawnFlashLight,
    update,
    render,
    resize,
  };
}
