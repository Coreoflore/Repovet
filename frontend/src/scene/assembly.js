import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  RepeatWrapping,
  SRGBColorSpace,
  TubeGeometry,
  CatmullRomCurve3,
  Vector3,
  TorusGeometry,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

// All dimensions are local to the key. Y is the switch travel axis.
function surface(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function plasticTexture() {
  return surface(1536, 960, (ctx, w, h) => {
    const pixels = ctx.createImageData(w, h);
    let seed = 42;
    for (let i = 0; i < pixels.data.length; i += 4) {
      seed = (seed * 16807) % 2147483647;
      const tone = 23 + Math.floor((seed / 2147483647) * 27);
      pixels.data.set([tone, tone + 1, tone + 1, 255], i);
    }
    ctx.putImageData(pixels, 0, 0);
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 192px "Geist Variable", sans-serif';
    ctx.fillText('Enter', 190, 614);
    ctx.strokeStyle = ctx.fillStyle;
    ctx.lineWidth = 52;
    ctx.beginPath();
    ctx.moveTo(1292, 316);
    ctx.lineTo(1292, 520);
    ctx.lineTo(927, 520);
    ctx.moveTo(1048, 388);
    ctx.lineTo(916, 520);
    ctx.lineTo(1048, 652);
    ctx.stroke();
  });
}

// Loft rounded rectangular rings to give the key a flared skirt and a dished face.
function capGeometry() {
  const vertices = [],
    uv = [],
    indices = [];
  const rings = [
    [1.98, 1.18, 0.22, 0],
    [2.04, 1.24, 0.26, 0.022],
    [2.065, 1.265, 0.275, 0.07],
    [2.065, 1.265, 0.275, 0.16],
    [1.845, 1.055, 0.24, 0.83],
    [1.82, 1.03, 0.225, 0.883],
    [1.785, 0.995, 0.211, 0.922],
    [1.738, 0.948, 0.19, 0.946],
    [1.675, 0.885, 0.155, 0.952],
    [1.58, 0.79, 0.14, 0.947],
    [1.26, 0.63, 0.12, 0.925],
    [0.88, 0.44, 0.095, 0.91],
    [0.46, 0.23, 0.08, 0.904],
    [0.02, 0.01, 0.005, 0.902],
  ];
  const segments = 12,
    count = 4 * (segments + 1);
  rings.forEach(([x, z, r, y], i) => {
    for (let corner = 0; corner < 4; corner++) {
      const cx = (corner === 0 || corner === 3 ? 1 : -1) * (x - r);
      const cz = (corner < 2 ? 1 : -1) * (z - r);
      for (let j = 0; j <= segments; j++) {
        const a = ((corner + j / segments) * Math.PI) / 2;
        const vx = cx + r * Math.cos(a),
          vz = cz + r * Math.sin(a);
        const k = vertices.length / 3;
        vertices.push(vx, y, vz);
        uv.push(0.5 + vx / 4.14, 0.5 - vz / 2.54);
        if (i) {
          const next = ((k + 1) % count) + i * count;
          indices.push(k - count, k, next, next, next - count, k - count);
        }
      }
    }
  });
  const last = vertices.length / 3 - count;
  for (let i = 1; i < count - 1; i++) indices.push(last, last + i + 1, last + i, 0, i, i + 1);
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function boardTexture() {
  return surface(1536, 960, (ctx, w, h) => {
    ctx.fillStyle = '#202522';
    ctx.fillRect(0, 0, w, h);
    ctx.lineWidth = 4;
    for (let i = 0; i < 32; i++) {
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.scale(i & 1 ? -1 : 1, i & 2 ? -1 : 1);
      const n = i >> 2;
      ctx.strokeStyle = n % 3 ? '#7a846a' : '#b4965a';
      ctx.beginPath();
      ctx.moveTo(65 + n * 33, 0);
      ctx.lineTo(65 + n * 33, 112 + n * 27);
      ctx.lineTo(225 + n * 25, 272 + n * 19);
      ctx.lineTo(510 + n * 20, 272 + n * 19);
      ctx.lineTo(600 + n * 20, 182 + n * 19);
      ctx.lineTo(600 + n * 20, 22);
      ctx.stroke();
      ctx.fillStyle = '#cca85a';
      ctx.beginPath();
      ctx.arc(600 + n * 20, 22, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.font = 'bold 32px monospace';
    ctx.fillStyle = '#f2f0e2';
    ctx.fillText('REPOVET   /   RV–01', 148, 875);
    ctx.fillText('U1', 955, 350);
    for (let i = 0; i < 18; i++) {
      ctx.fillStyle = '#ddbe71';
      ctx.fillRect(806 + i * 30, 872, 17, 72);
    }
  });
}

export function buildAssembly(accent) {
  const root = new Group();
  const layers = Array.from({ length: 4 }, () => {
    const group = new Group();
    root.add(group);
    return group;
  });
  const [cap, plate, board, base] = layers;
  const material = (color, metalness = 0, roughness = 0.5, options = {}) =>
    new MeshStandardMaterial({ color, metalness, roughness, ...options });
  const black = material(0x151617, 0.42, 0.35),
    metal = material(0xc6c8c5, 0.86, 0.25);
  const steel = material(0x858984, 0.92, 0.23),
    brass = material(0xfac35c, 0.8, 0.32);
  const polymer = material(accent, 0.12, 0.32),
    rubber = material(0x111311, 0.05, 0.66);
  const ghost = material(0xe6ebde, 0.3, 0.16, {
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const screws = new CylinderGeometry(0.103, 0.103, 0.065, 32);
  const smallBox = new BoxGeometry();
  function mount(parent, geo, mat, x = 0, y = 0, z = 0) {
    const mesh = new Mesh(geo, mat);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }
  function box(parent, mat, w, h, d, x, y, z, r = 0) {
    const m = mount(parent, r ? new RoundedBoxGeometry(w, h, d, 3, r) : smallBox, mat, x, y, z);
    if (!r) m.scale.set(w, h, d);
    return m;
  }
  function bolt(parent, x, y, z) {
    mount(parent, new CylinderGeometry(0.135, 0.135, 0.02, 28), steel, x, y - 0.025, z);
    mount(parent, screws, metal, x, y, z);
    const slot = box(parent, rubber, 0.142, 0.006, 0.024, x, y + 0.033, z);
    slot.rotation.y = x * z;
    const cross = slot.clone();
    cross.rotation.y += Math.PI / 2;
    parent.add(cross);
  }
  const texture = plasticTexture();
  texture.wrapS = texture.wrapT = RepeatWrapping;
  mount(
    cap,
    capGeometry(),
    material(0xffffff, 0.01, 0.48, { map: texture, bumpMap: texture, bumpScale: 0.002 })
  );
  box(cap, rubber, 3.89, 0.08, 2.32, 0, -0.01, 0, 0.04);
  box(cap, black, 0.87, 0.22, 0.8, 0, -0.124, 0, 0.052);
  // Milled plate with inset gasket, clear switch housing, guide pins and springs.
  box(plate, steel, 4.07, 0.24, 2.49, 0, 0, 0, 0.11);
  box(plate, metal, 4.1, 0.155, 2.52, 0, 0.066, 0, 0.064);
  box(plate, black, 3.98, 0.055, 2.41, 0, -0.132, 0, 0.022);
  box(plate, rubber, 1.37, 0.12, 1.32, 0, 0.17, 0, 0.05);
  box(plate, ghost, 1.19, 0.36, 1.16, 0, 0.36, 0, 0.09);
  box(plate, polymer, 0.72, 0.42, 0.72, 0, 0.44, 0, 0.045);
  box(plate, polymer, 0.68, 0.26, 0.224, 0, 0.765, 0, 0.018);
  box(plate, polymer, 0.224, 0.26, 0.68, 0, 0.765, 0, 0.018);
  const helix = [];
  for (let n = 0; n <= 140; n++)
    helix.push(new Vector3(0.165 * Math.sin(n * 0.24), n * 0.0046, 0.165 * Math.cos(n * 0.24)));
  const coil = new TubeGeometry(new CatmullRomCurve3(helix), 158, 0.026, 8, false);
  for (const side of [-1, 1]) {
    mount(plate, new CylinderGeometry(0.22, 0.22, 0.13, 32), black, side * 1.22, 0.195, 0);
    mount(plate, coil, metal, side * 1.22, 0.255, 0);
    mount(plate, new CylinderGeometry(0.094, 0.094, 0.72, 24), steel, side * 1.22, 0.535, 0);
    for (const across of [-1, 1]) {
      bolt(plate, side * 1.75, 0.16, across * 0.965);
      mount(
        plate,
        new CylinderGeometry(0.078, 0.078, 0.39, 20),
        brass,
        side * 1.75,
        -0.31,
        across * 0.965
      );
      box(plate, black, 0.81, 0.012, 0.13, side * 1.09, 0.146, across * 0.87, 0.005);
    }
  }
  // PCB with component pins, traces and edge contacts.
  box(board, black, 4.06, 0.114, 2.5, 0, 0, 0, 0.046);
  box(board, material(0xffffff, 0.34, 0.55, { map: boardTexture() }), 4.03, 0.01, 2.47, 0, 0.06, 0);
  box(board, rubber, 1.06, 0.16, 0.84, 0, 0.144, 0, 0.032);
  box(board, black, 0.9, 0.045, 0.69, 0, 0.234, 0, 0.018);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      box(board, brass, 0.059, 0.09, 0.17, i * 0.111 - 0.44, 0.104, side * 0.462);
      box(board, steel, 0.172, 0.08, 0.062, side * 0.554, 0.104, i * 0.088 - 0.35);
    }
    for (let j = 0; j < 5; j++) {
      box(board, steel, 0.32, 0.112, 0.144, side * 1.21, 0.122, j * 0.264 - 0.53);
      box(board, rubber, 0.206, 0.12, 0.154, side * 1.21, 0.127, j * 0.264 - 0.53);
    }
    for (const across of [-1, 1]) {
      const ring = mount(
        board,
        new TorusGeometry(0.109, 0.027, 8, 24),
        brass,
        side * 1.75,
        0.077,
        across * 0.965
      );
      ring.rotation.x = Math.PI / 2;
      mount(
        board,
        new CylinderGeometry(0.071, 0.071, 0.024, 24),
        rubber,
        side * 1.75,
        0.072,
        across * 0.965
      );
      box(board, black, 0.36, 0.151, 0.26, side * 0.79, 0.14, across * 0.655, 0.027);
    }
  }
  for (let i = 0; i < 19; i++)
    box(board, brass, 0.05, 0.064, 0.035, i * 0.077 + 0.07, 0.009, 1.246);
  // Anodized housing, internal well and exposed ribs.
  box(base, black, 4.22, 0.45, 2.65, 0, -0.04, 0, 0.145);
  box(base, steel, 4.15, 0.075, 2.59, 0, 0.145, 0, 0.037);
  box(base, black, 4.12, 0.105, 2.56, 0, 0.209, 0, 0.047);
  box(base, rubber, 3.8, 0.018, 2.24, 0, 0.265, 0, 0.009);
  box(base, rubber, 3.98, 0.065, 2.43, 0, -0.267, 0, 0.03);
  for (let i = 0; i < 13; i++) box(base, black, 0.055, 0.043, 1.72, i * 0.197 - 1.18, 0.293, 0);
  for (const side of [-1, 1]) {
    for (const across of [-1, 1]) {
      mount(
        base,
        new CylinderGeometry(0.134, 0.146, 0.22, 32),
        steel,
        side * 1.75,
        0.37,
        across * 0.965
      );
      mount(
        base,
        new CylinderGeometry(0.068, 0.068, 0.01, 24),
        rubber,
        side * 1.75,
        0.484,
        across * 0.965
      );
    }
    for (let i = 0; i < 5; i++)
      box(base, rubber, 0.17, 0.069, 0.014, side * (1.063 + i * 0.17), -0.04, 1.322);
  }
  box(base, new MeshBasicMaterial({ color: accent }), 0.53, 0.057, 0.016, 0, -0.04, 1.324);
  root.traverse((part) => {
    if (part.isMesh) {
      part.castShadow = true;
      part.receiveShadow = true;
    }
  });
  return { root, layers };
}
