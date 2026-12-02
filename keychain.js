/* =========================================================
   Zupcycled — shared procedural keychain (used by index.html and shop.html)
   A realistic LGA-style processor in a machined frame on a keyring, built from code.
   Returns { root, parts } where parts can be moved apart for the exploded view.
   ========================================================= */
/* --- Procedural keychain: a realistic LGA-style desktop processor (nickel heat spreader with laser-etched
       text, green substrate, ceramic capacitors, gold contact lands) sandwiched in a machined frame on a keyring.
       Everything is code: extruded shapes, instanced meshes and canvas-drawn textures. No model file needed. --- */
export function buildKeychain(THREE, renderer, small) {
  const seg = small ? 6 : 14;
  const TEX = small ? 512 : 1024;
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  let seed = 7;
  const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };   // repeatable "random"

  /* Draw a texture on a hidden 2D canvas */
  const tex = (w, h, draw) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso;
    return t;
  };

  /* Heat-spreader top: brushed nickel + laser-etched text + data-matrix block */
  const ihsTex = tex(TEX, Math.round(TEX * 0.84), (g, w, h) => {
    g.fillStyle = '#c4c6ca'; g.fillRect(0, 0, w, h);
    const rg = g.createRadialGradient(w * .35, h * .3, 0, w * .5, h * .5, w * .75);
    rg.addColorStop(0, 'rgba(255,255,255,.35)'); rg.addColorStop(1, 'rgba(0,0,0,.18)');
    g.fillStyle = rg; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1400; i++) {                         // fine horizontal brushing
      g.globalAlpha = 0.05 + rand() * 0.07;
      g.strokeStyle = rand() > 0.5 ? '#ffffff' : '#555a60';
      g.lineWidth = 0.6 + rand() * 1.4;
      const y = rand() * h, x = rand() * w * 0.4;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + w * (0.4 + rand() * 0.6), y + (rand() - 0.5) * 2); g.stroke();
    }
    g.globalAlpha = 1;
    g.strokeStyle = 'rgba(60,64,70,.55)'; g.lineWidth = w * 0.004;   // inset line
    g.strokeRect(w * .035, h * .04, w * .93, h * .92);
    g.fillStyle = '#464a50'; g.textBaseline = 'alphabetic';
    g.font = `700 ${w * 0.108}px "Space Grotesk", Arial, sans-serif`;
    g.fillText('ZUPCYCLED', w * .09, h * .34);
    g.font = `500 ${w * 0.04}px "DM Mono", "Courier New", monospace`;
    g.fillText('CORE · RECLAIMED', w * .09, h * .45);
    g.fillText('OBJECT 001 · SR-0001', w * .09, h * .53);
    g.fillText('SECOND LIFE / NEW FORM', w * .09, h * .61);
    g.fillText('© 2026', w * .09, h * .86);
    const cell = w * 0.016, ox = w * .72, oy = h * .66;          // data-matrix style block
    g.fillRect(ox - cell, oy - cell, cell * 16, cell);
    g.fillRect(ox - cell, oy - cell, cell, cell * 16);
    for (let i = 0; i < 14; i++) for (let j = 0; j < 14; j++) if (rand() > 0.5) g.fillRect(ox + i * cell, oy + j * cell, cell, cell);
    g.fillStyle = '#464a50'; g.beginPath();                      // corner triangle
    g.moveTo(w * .06, h * .08); g.lineTo(w * .13, h * .08); g.lineTo(w * .06, h * .17); g.fill();
  });

  /* Substrate top: green solder mask with faint traces, specks and silkscreen */
  const pcbTex = tex(TEX, Math.round(TEX * 0.84), (g, w, h) => {
    g.fillStyle = '#0e4a33'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) {
      g.strokeStyle = `rgba(190,255,220,${0.03 + rand() * 0.05})`; g.lineWidth = 1 + rand() * 2;
      g.beginPath(); const x = rand() * w, y = rand() * h; g.moveTo(x, y);
      g.lineTo(x + (rand() - 0.5) * w * 0.3, y); g.lineTo(x + (rand() - 0.5) * w * 0.3, y + (rand() - 0.5) * h * 0.2); g.stroke();
    }
    for (let i = 0; i < 4500; i++) { g.fillStyle = `rgba(${rand() > .5 ? '255,255,255' : '0,0,0'},${rand() * 0.09})`; g.fillRect(rand() * w, rand() * h, 1 + rand() * 2, 1 + rand() * 2); }
    g.strokeStyle = 'rgba(235,240,225,.6)'; g.lineWidth = 3;
    g.strokeRect(w * .02, h * .03, w * .96, h * .94);
    g.fillStyle = '#d8b24a';
    [[.045, .06], [.955, .06], [.045, .94], [.955, .94]].forEach(([px, py]) => g.fillRect(w * px - 8, h * py - 8, 16, 16));
  });

  const frameMat = new THREE.MeshStandardMaterial({ color: 0xc2c5cb, metalness: 0.9, roughness: 0.42 });
  const darkSteel = new THREE.MeshStandardMaterial({ color: 0x25262a, metalness: 0.9, roughness: 0.4 });
  const nickel = new THREE.MeshStandardMaterial({ color: 0xe2e4e8, metalness: 0.9, roughness: 0.3 });
  const ringMat = new THREE.MeshStandardMaterial({ color: 0xdcdde0, metalness: 1, roughness: 0.18 });
  const ihsTopMat = new THREE.MeshStandardMaterial({ map: ihsTex, metalness: 0.8, roughness: 0.38 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 1, roughness: 0.28 });
  const pcbSide = new THREE.MeshStandardMaterial({ color: 0x0d3d2b, metalness: 0.1, roughness: 0.6 });
  const pcbTop = new THREE.MeshStandardMaterial({ map: pcbTex, metalness: 0.05, roughness: 0.55 });
  const capBody = new THREE.MeshStandardMaterial({ color: 0x9a7442, metalness: 0.15, roughness: 0.5 });
  const capEnd = new THREE.MeshStandardMaterial({ color: 0xcfd1d5, metalness: 1, roughness: 0.3 });
  const accent = new THREE.MeshStandardMaterial({ color: 0xA78BFA, emissive: 0xA78BFA, emissiveIntensity: 0.9, roughness: 0.4 });

  const root = new THREE.Group();
  const gFront = new THREE.Group(), gRear = new THREE.Group(), gRing = new THREE.Group(),
        gSub = new THREE.Group(), gCaps = new THREE.Group(), gIhs = new THREE.Group();
  root.add(gFront, gRear, gRing, gSub, gCaps, gIhs);

  const rr = (w, h, r) => {
    const s = new THREE.Shape(), x = -w / 2, y = -h / 2, P = Math.PI;
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -P / 2, 0, false);
    s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, P / 2, false);
    s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, P / 2, P, false);
    s.lineTo(x, y + r); s.absarc(x + r, y + r, r, P, P * 1.5, false);
    return s;
  };
  /* A bevelled slab centred on zc */
  const slab = (g, shape, depth, bev, mat, zc, x = 0, y = 0) => {
    const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 3, curveSegments: seg });
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, zc - depth / 2); g.add(m); return m;
  };
  const box = (g, w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); g.add(m); return m; };

  /* Substrate (the green board) */
  slab(gSub, rr(1.8, 1.5, 0.05), 0.08, 0.004, pcbSide, 0);
  const top = new THREE.Mesh(new THREE.PlaneGeometry(1.79, 1.49), pcbTop); top.position.z = 0.0445; gSub.add(top);
  const tri = new THREE.Shape(); tri.moveTo(0, 0); tri.lineTo(0.1, 0); tri.lineTo(0, 0.1); tri.closePath();
  const pin1 = new THREE.Mesh(new THREE.ShapeGeometry(tri), gold); pin1.position.set(-0.8, 0.58, 0.046); gSub.add(pin1);

  /* Gold contact lands on the back, with an empty centre like a real LGA socket chip */
  const lands = [];
  for (let i = 0; i < 25; i++) for (let j = 0; j < 19; j++) {
    const x = (i - 12) * 0.058, y = (j - 9) * 0.058;
    if (Math.abs(x) < 0.3 && Math.abs(y) < 0.2) continue;
    lands.push([x, y]);
  }
  const pads = new THREE.InstancedMesh(new THREE.BoxGeometry(0.04, 0.04, 0.012), gold, lands.length);
  const o = new THREE.Object3D();
  lands.forEach(([x, y], k) => { o.position.set(x, y, -0.048); o.rotation.set(0, 0, 0); o.updateMatrix(); pads.setMatrixAt(k, o.matrix); });
  pads.frustumCulled = false; gSub.add(pads);
  [[-0.16, 0.08], [0.16, 0.08], [-0.16, -0.08], [0.16, -0.08], [0, 0.1], [0, -0.1]].forEach(([x, y]) => box(gSub, 0.07, 0.04, 0.03, darkSteel, x, y, -0.055));

  /* Ceramic capacitors around the spreader (body + silver end terminals) */
  const spots = [];
  for (let i = 0; i < 9; i++) { const x = -0.44 + i * 0.11; spots.push([x, 0.61, 0], [x, -0.61, 0]); }
  for (let j = 0; j < 8; j++) { const y = -0.4 + j * 0.115; [-0.76, -0.7, 0.7, 0.76].forEach((x) => spots.push([x, y, 1])); }
  const bodies = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.026, 0.024), capBody, spots.length);
  const ends = new THREE.InstancedMesh(new THREE.BoxGeometry(0.008, 0.027, 0.026), capEnd, spots.length * 2);
  spots.forEach(([x, y, v], k) => {
    o.rotation.set(0, 0, v ? Math.PI / 2 : 0);
    o.position.set(x, y, 0.0525); o.updateMatrix(); bodies.setMatrixAt(k, o.matrix);
    [-1, 1].forEach((s, q) => {
      const off = new THREE.Vector3(s * 0.0235, 0, 0).applyEuler(o.rotation);
      o.position.set(x + off.x, y + off.y, 0.0525); o.updateMatrix(); ends.setMatrixAt(k * 2 + q, o.matrix);
    });
  });
  bodies.frustumCulled = false; ends.frustumCulled = false; gCaps.add(bodies, ends);

  /* Nickel heat spreader: wide base plate, raised top plate, laser-etched face */
  slab(gIhs, rr(1.3, 1.12, 0.09), 0.03, 0.006, nickel, 0.055);
  slab(gIhs, rr(1.16, 0.98, 0.08), 0.05, 0.012, nickel, 0.095);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1.14, 0.96), ihsTopMat); face.position.z = 0.1345; gIhs.add(face);
  box(gIhs, 0.05, 0.05, 0.004, accent, 0.5, -0.4, 0.137);

  /* Front bezel + rear plate hold the processor like a sandwich; each has a tab with an eyelet */
  const eyeHole = () => { const p = new THREE.Path(); p.absarc(0, 0.12, 0.15, 0, Math.PI * 2, true); return p; };
  const bezel = rr(2.1, 1.8, 0.14); bezel.holes.push(rr(1.62, 1.32, 0.06));
  slab(gFront, bezel, 0.10, 0.015, frameMat, 0.09);
  const tabF = rr(0.74, 0.62, 0.2); tabF.holes.push(eyeHole());
  slab(gFront, tabF, 0.10, 0.015, frameMat, 0.09, 0, 1.12);
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy]) => {          // four socket-head screws
    const sc = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.026, 18), darkSteel);
    sc.rotation.x = Math.PI / 2; sc.position.set(sx * 0.93, sy * 0.78, 0.168); gFront.add(sc);
    box(gFront, 0.07, 0.012, 0.006, nickel, sx * 0.93, sy * 0.78, 0.184).rotation.z = (sx * sy) * 0.6;
  });
  const rear = rr(2.1, 1.8, 0.14); rear.holes.push(rr(1.6, 1.3, 0.06));
  slab(gRear, rear, 0.10, 0.015, frameMat, -0.09);
  const tabR = rr(0.74, 0.62, 0.2); tabR.holes.push(eyeHole());
  slab(gRear, tabR, 0.10, 0.015, frameMat, -0.09, 0, 1.12);

  /* Polished keyring through both eyelets */
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.04, 14, small ? 40 : 72), ringMat);
  ring.position.set(0, 1.74, 0); ring.rotation.y = Math.PI / 2 - 0.3; gRing.add(ring);

  return { root, parts: { front: gFront, rear: gRear, ring: gRing, sub: gSub, caps: gCaps, ihs: gIhs } };
}
