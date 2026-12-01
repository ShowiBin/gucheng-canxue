import * as THREE from 'three';

/**
 * Procedural 3D Geometry Craft Toolkit
 * Follows polygon-first profiles, beveled edges, continuous solid shells,
 * and shared-curve openings per threejs-procedural-geometry & architecture skills.
 */

export function createBeveledExtrude(points2D, depth, opts = {}) {
  const {
    bevelSize = 0.006,
    bevelThickness = 0.006,
    bevelSegments = 2,
    curveSegments = 12,
    centerZ = true,
  } = opts;

  const shape = new THREE.Shape();
  points2D.forEach(([x, y], i) => {
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  });
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevelSize > 0 && bevelThickness > 0,
    bevelSize,
    bevelThickness,
    bevelSegments,
    curveSegments,
  });

  if (centerZ) {
    geo.translate(0, 0, -depth * 0.5);
  }
  geo.computeVertexNormals();
  return geo;
}

export function createLatheProfile(profile2D, segments = 24, phiStart = 0, phiLength = Math.PI * 2) {
  const pts = profile2D.map((p) => (p instanceof THREE.Vector2 ? p : new THREE.Vector2(p[0], p[1])));
  const geo = new THREE.LatheGeometry(pts, segments, phiStart, phiLength);
  geo.computeVertexNormals();
  return geo;
}

export function createTubeSweep(points3D, radius = 0.02, tubularSegments = 24, radialSegments = 10, closed = false) {
  const vectors = points3D.map((p) => (p instanceof THREE.Vector3 ? p : new THREE.Vector3(p[0], p[1], p[2])));
  const curve = new THREE.CatmullRomCurve3(vectors, closed, 'catmullrom', 0.35);
  const geo = new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, closed);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Battered Ming city wall / plinth solid (trapezoidal cross-section with real top/bottom caps).
 */
export function createTaperedBox(topW, topD, botW, botD, height) {
  const tw = topW * 0.5;
  const td = topD * 0.5;
  const bw = botW * 0.5;
  const bd = botD * 0.5;
  const h = height;

  // 8 corners: bottom 0..3 (y=0), top 4..7 (y=h)
  const v = [
    [-bw, 0,  bd], [ bw, 0,  bd], [ bw, 0, -bd], [-bw, 0, -bd],
    [-tw, h,  td], [ tw, h,  td], [ tw, h, -td], [-tw, h, -td],
  ];

  // Quads split into triangles, outward winding
  const quads = [
    [0, 1, 5, 4], // front (+Z)
    [1, 2, 6, 5], // right (+X)
    [2, 3, 7, 6], // back (-Z)
    [3, 0, 4, 7], // left (-X)
    [4, 5, 6, 7], // top (+Y)
    [3, 2, 1, 0], // bottom (-Y)
  ];

  const positions = [];
  const uvs = [];
  for (const [a, b, c, d] of quads) {
    const pa = v[a], pb = v[b], pc = v[c], pd = v[d];
    const wSpan = Math.hypot(pb[0] - pa[0], pb[2] - pa[2]);
    const hSpan = Math.max(0.5, Math.hypot(pd[0] - pa[0], pd[1] - pa[1], pd[2] - pa[2]));
    const uScale = wSpan * 0.35;
    const vScale = hSpan * 0.35;

    positions.push(...pa, ...pb, ...pc, ...pa, ...pc, ...pd);
    uvs.push(0, 0, uScale, 0, uScale, vScale, 0, 0, uScale, vScale, 0, vScale);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Full-thickness wall with a true through-arch notch and matching shared-curve archivolt trim.
 * Follows architectural-construction-and-junctions.md: opening cut as outer contour notch,
 * shared arch curve array for opening and trim so zero flickering or z-fighting teeth occur.
 */
export function createArchedWall({
  width = 12,
  height = 6.5,
  thickness = 1.6,
  archWidth = 4.2,
  archHeight = 4.2,
  segments = 20,
}) {
  const hw = width * 0.5;
  const ahw = archWidth * 0.5;
  const r = ahw;
  const springY = Math.max(0.5, archHeight - r);

  // Outer wall contour with arch notch cut cleanly from y = 0
  const shape = new THREE.Shape();
  shape.moveTo(-hw, 0);
  shape.lineTo(-ahw, 0);
  shape.lineTo(-ahw, springY);

  const archPts = [];
  for (let i = 0; i <= segments; i++) {
    const t = Math.PI - (i / segments) * Math.PI;
    const ax = Math.cos(t) * r;
    const ay = springY + Math.sin(t) * r;
    archPts.push([ax, ay]);
    if (i > 0) shape.lineTo(ax, ay);
  }

  shape.lineTo(ahw, 0);
  shape.lineTo(hw, 0);
  shape.lineTo(hw, height);
  shape.lineTo(-hw, height);
  shape.closePath();

  const wallGeo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelSize: 0.025,
    bevelThickness: 0.025,
    bevelSegments: 1,
    curveSegments: segments,
  });
  wallGeo.translate(0, 0, -thickness * 0.5);
  wallGeo.computeVertexNormals();

  // Concentric voussoir / stone archivolt trim sharing the exact arch curve
  const trimRInner = r;
  const trimROuter = r + 0.34;
  const trimShape = new THREE.Shape();
  trimShape.moveTo(-trimROuter, 0.02);
  trimShape.lineTo(-trimRInner, 0.02);
  trimShape.lineTo(-trimRInner, springY);
  for (let i = 1; i <= segments; i++) {
    const t = Math.PI - (i / segments) * Math.PI;
    trimShape.lineTo(Math.cos(t) * trimRInner, springY + Math.sin(t) * trimRInner);
  }
  trimShape.lineTo(trimRInner, 0.02);
  trimShape.lineTo(trimROuter, 0.02);
  trimShape.lineTo(trimROuter, springY);
  for (let i = segments; i >= 0; i--) {
    const t = Math.PI - (i / segments) * Math.PI;
    trimShape.lineTo(Math.cos(t) * trimROuter, springY + Math.sin(t) * trimROuter);
  }
  trimShape.closePath();

  const trimDepth = thickness + 0.14;
  const trimGeo = new THREE.ExtrudeGeometry(trimShape, {
    depth: trimDepth,
    bevelEnabled: true,
    bevelSize: 0.018,
    bevelThickness: 0.018,
    bevelSegments: 1,
  });
  trimGeo.translate(0, 0, -trimDepth * 0.5);
  trimGeo.computeVertexNormals();

  return { wallGeo, trimGeo, springY, archRadius: r };
}

/**
 * Authentic Chinese Ming Swept-Eave Roof (举折反宇)
 * Constructs a thick double-faced roof shell with concave catenary slope,
 * upturned corner eaves, central ridge beam, and ribbed tile ridges.
 */
export function createCurvedMingRoof({
  width = 8.4,
  depth = 6.2,
  height = 2.0,
  overhang = 0.65,
  upturn = 0.38,
  roofMat,
  timberMat,
  snowMat,
  addSnow = true,
}) {
  const group = new THREE.Group();
  const fullW = width + overhang * 2;
  const fullD = depth + overhang * 2;
  const ridgeHalfW = Math.max(0.4, fullW * 0.5 - fullD * 0.28);

  const nx = 14;
  const nz = 10;
  const thickness = 0.14;

  // Compute height at (u, v) in [-1, 1] x [-1, 1] for a hip-and-gable (歇山/庑殿) curve
  function roofY(u, v) {
    const x = u * fullW * 0.5;
    const z = v * fullD * 0.5;
    // Distance from central ridge segment [-ridgeHalfW, ridgeHalfW] at z = 0
    const dx = Math.max(0, Math.abs(x) - ridgeHalfW);
    const maxDx = Math.max(0.01, fullW * 0.5 - ridgeHalfW);
    const dz = Math.abs(z);
    const maxDz = fullD * 0.5;

    // Normalized distance to ridge (0 on ridge, 1 at eave)
    const d = Math.max(dx / maxDx, dz / maxDz);
    // Concave "举折" slope: steeper near ridge, gentle near eaves
    const slope = Math.pow(1 - Math.min(1, d), 1.45) * height;
    // Upturned corner eaves "反宇飞檐"
    const cornerFactor = Math.pow(Math.abs(u), 2.1) * Math.pow(Math.abs(v), 2.1);
    return slope + cornerFactor * upturn;
  }

  // Build thick closed roof shell (top + bottom + 4 perimeter rim walls)
  const positions = [];
  const uvs = [];

  const gridTop = [];
  const gridBot = [];
  for (let iz = 0; iz <= nz; iz++) {
    const rowT = [];
    const rowB = [];
    const v = (iz / nz) * 2 - 1;
    for (let ix = 0; ix <= nx; ix++) {
      const u = (ix / nx) * 2 - 1;
      const x = u * fullW * 0.5;
      const z = v * fullD * 0.5;
      const y = roofY(u, v);
      rowT.push([x, y, z]);
      rowB.push([x, y - thickness, z]);
    }
    gridTop.push(rowT);
    gridBot.push(rowB);
  }

  function pushQuad(a, b, c, d, u0, v0, u1, v1) {
    positions.push(...a, ...b, ...c, ...a, ...c, ...d);
    uvs.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
  }

  // Top & bottom surfaces
  for (let iz = 0; iz < nz; iz++) {
    for (let ix = 0; ix < nx; ix++) {
      const u0 = (ix / nx) * 4;
      const u1 = ((ix + 1) / nx) * 4;
      const v0 = (iz / nz) * 3;
      const v1 = ((iz + 1) / nz) * 3;
      // Top (+Y normal)
      pushQuad(
        gridTop[iz][ix],
        gridTop[iz + 1][ix],
        gridTop[iz + 1][ix + 1],
        gridTop[iz][ix + 1],
        u0, v0, u1, v1
      );
      // Bottom (-Y normal)
      pushQuad(
        gridBot[iz][ix],
        gridBot[iz][ix + 1],
        gridBot[iz + 1][ix + 1],
        gridBot[iz + 1][ix],
        u0, v0, u1, v1
      );
    }
  }

  // Perimeter rim closure so undersides and eaves never show paper-thin edges
  for (let ix = 0; ix < nx; ix++) {
    // Front edge (iz = nz, +Z)
    pushQuad(gridBot[nz][ix], gridBot[nz][ix + 1], gridTop[nz][ix + 1], gridTop[nz][ix], 0, 0, 1, 0.2);
    // Back edge (iz = 0, -Z)
    pushQuad(gridBot[0][ix + 1], gridBot[0][ix], gridTop[0][ix], gridTop[0][ix + 1], 0, 0, 1, 0.2);
  }
  for (let iz = 0; iz < nz; iz++) {
    // Left edge (ix = 0, -X)
    pushQuad(gridBot[iz][0], gridBot[iz + 1][0], gridTop[iz + 1][0], gridTop[iz][0], 0, 0, 1, 0.2);
    // Right edge (ix = nx, +X)
    pushQuad(gridBot[iz + 1][nx], gridBot[iz][nx], gridTop[iz][nx], gridTop[iz + 1][nx], 0, 0, 1, 0.2);
  }

  const roofGeo = new THREE.BufferGeometry();
  roofGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  roofGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  roofGeo.computeVertexNormals();

  const roofMesh = new THREE.Mesh(roofGeo, roofMat);
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  group.add(roofMesh);

  // Main Ridge Beam (正脊) + upturned ridge finials (吻兽/翘脊)
  const ridgeGeo = new THREE.BoxGeometry(ridgeHalfW * 2 + 0.22, 0.22, 0.24);
  const ridgeMesh = new THREE.Mesh(ridgeGeo, roofMat);
  ridgeMesh.position.set(0, height + 0.08, 0);
  ridgeMesh.castShadow = true;
  group.add(ridgeMesh);

  for (const s of [-1, 1]) {
    const finialGeo = createBeveledExtrude(
      [[-0.08, 0], [0.14, 0], [0.18, 0.28], [0.02, 0.36], [-0.08, 0.2]],
      0.18,
      0.015,
      0.015
    );
    const finial = new THREE.Mesh(finialGeo, roofMat);
    finial.position.set(s * (ridgeHalfW + 0.06), height + 0.14, 0);
    finial.scale.x = s;
    finial.castShadow = true;
    group.add(finial);
  }

  // Four Hip Ridges (垂脊) running along the 4 diagonal roof ridges
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const hipPts = [];
      for (let k = 0; k <= 6; k++) {
        const t = k / 6;
        const x = sx * (ridgeHalfW + t * (fullW * 0.5 - ridgeHalfW));
        const z = sz * (t * fullD * 0.5);
        const u = x / (fullW * 0.5);
        const v = z / (fullD * 0.5);
        hipPts.push([x, roofY(u, v) + 0.06, z]);
      }
      const hipGeo = createTubeSweep(hipPts, 0.065, 10, 6);
      const hipMesh = new THREE.Mesh(hipGeo, roofMat);
      hipMesh.castShadow = true;
      group.add(hipMesh);
    }
  }

  // Under-eave timber purlin frame (檐檩) so looking upward reveals warm wood structure
  if (timberMat) {
    const purlinW = width + 0.18;
    const purlinD = depth + 0.18;
    const beamH = 0.16;
    const beamThick = 0.16;
    const fBeam = new THREE.Mesh(new THREE.BoxGeometry(purlinW, beamH, beamThick), timberMat);
    fBeam.position.set(0, -thickness - beamH * 0.45, purlinD * 0.5);
    const bBeam = fBeam.clone();
    bBeam.position.z = -purlinD * 0.5;
    const lBeam = new THREE.Mesh(new THREE.BoxGeometry(beamThick, beamH, purlinD), timberMat);
    lBeam.position.set(-purlinW * 0.5, -thickness - beamH * 0.45, 0);
    const rBeam = lBeam.clone();
    rBeam.position.x = purlinW * 0.5;
    group.add(fBeam, bBeam, lBeam, rBeam);
  }

  // Optional snow accumulation cap on ridge & upper roof slopes
  if (addSnow && snowMat) {
    const snowRidge = new THREE.Mesh(
      new THREE.BoxGeometry(ridgeHalfW * 1.9, 0.09, 0.28),
      snowMat
    );
    snowRidge.position.set(0, height + 0.21, 0);
    group.add(snowRidge);
  }

  return group;
}

/**
 * Ming Lattice Window Frame (格扇窗) with recessed muntins and sill.
 */
export function createMingWindow(width = 1.3, height = 1.4, frameMat, paneMat) {
  const g = new THREE.Group();
  const frameT = 0.07;
  const frameD = 0.14;

  // Outer frame bars (top, bottom sill, left, right)
  const topBar = new THREE.Mesh(new THREE.BoxGeometry(width + 0.08, frameT, frameD), frameMat);
  topBar.position.y = height * 0.5;
  const botSill = new THREE.Mesh(new THREE.BoxGeometry(width + 0.14, frameT * 1.2, frameD + 0.06), frameMat);
  botSill.position.y = -height * 0.5;
  const lBar = new THREE.Mesh(new THREE.BoxGeometry(frameT, height, frameD), frameMat);
  lBar.position.x = -width * 0.5;
  const rBar = lBar.clone();
  rBar.position.x = width * 0.5;
  g.add(topBar, botSill, lBar, rBar);

  // Recessed translucent window paper / dark opening
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(width - frameT, height - frameT), paneMat);
  pane.position.z = -0.02;
  g.add(pane);

  // Lattice muntins proud of the paper pane (avoid coplanar z-fighting)
  const cols = 3;
  const rows = 4;
  for (let i = 1; i < cols; i++) {
    const mx = -width * 0.5 + (i / cols) * width;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.028, height - frameT, 0.03), frameMat);
    bar.position.set(mx, 0, 0.01);
    g.add(bar);
  }
  for (let j = 1; j < rows; j++) {
    const my = -height * 0.5 + (j / rows) * height;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(width - frameT, 0.028, 0.03), frameMat);
    bar.position.set(0, my, 0.01);
    g.add(bar);
  }

  return g;
}
