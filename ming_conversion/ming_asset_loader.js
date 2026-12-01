/**
 * 《孤城残雪》 Real GLTF/GLB & Poly Haven 1K PBR Texture Asset Loader (Optimized)
 * - Removed unused Xbot.glb / readyplayer.me.glb preloads (saves ~4.7MB & 19 textures)
 * - Caches repeated PBR texture variants by (texName, repX, repY) — ZERO duplicate GPU uploads!
 * - Disables expensive real-time shadow casting on ultra-high-poly photogrammetry props
 */
window.initMingAssetLoader = function (G) {
  if (window.MING_ASSETS) return window.MING_ASSETS;
  const THREE = G.THREE;

  let loaders = null;
  try {
    if (typeof window.__createMingLoaders === "function") {
      loaders = window.__createMingLoaders(THREE);
    }
  } catch (e) {
    console.warn("[ming-assets] loader bind failed:", e);
  }

  const readyCallbacks = [];
  const texRepeatCache = new Map();

  const getCachedTex = (baseTex, key) => {
    if (!baseTex) return null;
    if (texRepeatCache.has(key)) return texRepeatCache.get(key);
    const [repX, repY] = key.split("|").slice(1).map(Number);
    if (baseTex.repeat.x === repX && baseTex.repeat.y === repY) {
      texRepeatCache.set(key, baseTex);
      return baseTex;
    }
    const cloned = baseTex.clone();
    cloned.repeat.set(repX, repY);
    cloned.needsUpdate = true;
    texRepeatCache.set(key, cloned);
    return cloned;
  };

  const api = {
    ready: false,
    models: {},
    textures: {},
    SkeletonUtils: loaders ? loaders.SkeletonUtils : null,
    onReady(fn) {
      if (typeof fn !== "function") return;
      if (api.ready) {
        try { fn(api); } catch (e) { console.warn(e); }
      } else {
        readyCallbacks.push(fn);
      }
    },
    getModelClone(name) {
      const m = api.models[name];
      if (!m || !m.scene) return null;
      if (m.hasSkinned && api.SkeletonUtils && api.SkeletonUtils.clone) {
        return api.SkeletonUtils.clone(m.scene);
      }
      return m.scene.clone(true);
    },
    getSkinnedClone(name) {
      const m = api.models[name];
      if (!m || !m.scene || !api.SkeletonUtils || !api.SkeletonUtils.clone) return null;
      const cloned = api.SkeletonUtils.clone(m.scene);
      return { scene: cloned, animations: m.animations || [] };
    },
    getTexSet(name) {
      return api.textures[name] || null;
    },
    applyPBR(mat, texName, repX = 2, repY = 2) {
      const ts = api.textures[texName];
      if (!ts || !mat) return mat;
      const d = getCachedTex(ts.diff, `${texName}_d|${repX}|${repY}`);
      const n = getCachedTex(ts.nor, `${texName}_n|${repX}|${repY}`);
      const r = getCachedTex(ts.rough, `${texName}_r|${repX}|${repY}`);
      if (d) mat.map = d;
      if (n) {
        mat.normalMap = n;
        if (!mat.normalScale) mat.normalScale = new THREE.Vector2(0.85, 0.85);
        else mat.normalScale.set(0.85, 0.85);
      }
      if (r) mat.roughnessMap = r;
      mat.needsUpdate = true;
      return mat;
    },
  };

  window.MING_ASSETS = api;

  if (location.protocol === "file:" || !loaders || !loaders.GLTFLoader) {
    api.ready = true;
    return api;
  }

  const gltfLoader = new loaders.GLTFLoader();
  const texLoader = new THREE.TextureLoader();

  const loadTex = (url, isColor) =>
    new Promise((resolve) => {
      texLoader.load(
        url,
        (tex) => {
          tex.wrapS = THREE.RepeatWrapping;
          tex.wrapT = THREE.RepeatWrapping;
          tex.repeat.set(2, 2);
          tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
          tex.anisotropy = 2;
          resolve(tex);
        },
        undefined,
        () => resolve(null)
      );
    });

  const loadTexSet = async (slot) => {
    const [diff, nor, rough] = await Promise.all([
      loadTex(`./assets/textures/${slot}/diff.jpg`, true),
      loadTex(`./assets/textures/${slot}/nor.jpg`, false),
      loadTex(`./assets/textures/${slot}/rough.jpg`, false),
    ]);
    api.textures[slot] = { diff, nor, rough };
  };

  const normalizeProp = (scene, targetSize, axis = "y", anchor = "bottom", castShadow = false) => {
    scene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(scene);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    const dim = axis === "x" ? size.x : axis === "z" ? size.z : axis === "max" ? Math.max(size.x, size.y, size.z) : size.y;
    const rawSc = dim > 1e-4 ? targetSize / dim : 1.0;
    const sc = Math.max(0.05, Math.min(5.0, rawSc));

    const wrapper = new THREE.Group();
    if (anchor === "origin") {
      scene.position.set(0, 0, 0);
    } else {
      scene.position.set(
        -center.x * sc,
        anchor === "bottom" ? -box.min.y * sc : anchor === "top" ? -box.max.y * sc : -center.y * sc,
        -center.z * sc
      );
    }
    scene.scale.setScalar(sc);
    scene.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = castShadow;
        o.receiveShadow = true;
      }
    });
    wrapper.add(scene);
    return wrapper;
  };

  const loadGLTF = (name, url, normCfg = null) =>
    new Promise((resolve) => {
      gltfLoader.load(
        url,
        (gltf) => {
          let sc = gltf.scene;
          if (normCfg) {
            sc = normalizeProp(sc, normCfg.size, normCfg.axis || "y", normCfg.anchor || "bottom", !!normCfg.castShadow);
          } else {
            sc.traverse((o) => {
              if (o.isMesh) {
                o.castShadow = false;
                o.receiveShadow = true;
              }
            });
          }
          let hasSkinned = false;
          sc.traverse((o) => {
            if (o.isSkinnedMesh) {
              hasSkinned = true;
              o.frustumCulled = false;
            }
          });
          api.models[name] = { scene: sc, animations: gltf.animations || [], hasSkinned };
          resolve(true);
        },
        undefined,
        () => resolve(false)
      );
    });

  api.readyPromise = Promise.all([
    loadTexSet("wood"),
    loadTexSet("iron"),
    loadTexSet("leather"),
    loadTexSet("cloth"),
    loadGLTF("soldier", "./assets/models/Soldier.glb", null),
    loadGLTF("cannon", "./assets/models/cannon_01/cannon_01_1k.gltf", { size: 1.25, axis: "y", anchor: "bottom", castShadow: false }),
    loadGLTF("saber", "./assets/models/wooden_handle_saber/wooden_handle_saber_1k.gltf", { size: 0.92, axis: "y", anchor: "origin", castShadow: false }),
    loadGLTF("lantern", "./assets/models/wooden_lantern_01/wooden_lantern_01_1k.gltf", { size: 0.44, axis: "y", anchor: "top", castShadow: false }),
    loadGLTF("barrel", "./assets/models/wine_barrel_01/wine_barrel_01_1k.gltf", { size: 0.84, axis: "y", anchor: "bottom", castShadow: false }),
    loadGLTF("crate", "./assets/models/wooden_crate_01/wooden_crate_01_1k.gltf", { size: 0.78, axis: "y", anchor: "bottom", castShadow: false }),
  ]).then(() => {
    api.ready = true;
    for (const fn of readyCallbacks.splice(0)) {
      try { fn(api); } catch (e) { console.warn("[ming-assets] callback err:", e); }
    }
    return api;
  });

  return api;
};
