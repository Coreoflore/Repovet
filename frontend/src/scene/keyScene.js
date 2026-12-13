import {
  Scene,
  OrthographicCamera,
  DirectionalLight,
  HemisphereLight,
  WebGLRenderer,
  PMREMGenerator,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  PCFSoftShadowMap,
  CanvasTexture,
  Vector3,
  Color,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildAssembly } from './assembly.js';

// Blurred footprint shared by the ground and each of the four independent layers.
function contactMap() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const c = canvas.getContext('2d');
  c.filter = 'blur(29px)';
  c.fillStyle = 'black';
  c.beginPath();
  c.roundRect(86, 62, 340, 194, 40);
  c.fill();
  return new CanvasTexture(canvas);
}

export function keyScene(canvas) {
  const renderer = new WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'low-power',
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  const scene = new Scene();
  const camera = new OrthographicCamera(-4, 4, 4, -4, 0.1, 70);
  const studio = new RoomEnvironment();
  const pmrem = new PMREMGenerator(renderer);
  const env = pmrem.fromScene(studio, 0.035);
  scene.environment = env.texture;
  scene.environmentIntensity = 0.57;
  studio.dispose();
  pmrem.dispose();
  const fill = new HemisphereLight(0xfafffc, 0x969c80, 0.28);
  scene.add(fill);
  const light = new DirectionalLight(0xfffdfa, 2.1);
  light.position.set(-3, 8, 2);
  scene.add(light);
  light.castShadow = true;
  light.shadow.mapSize.set(1024, 1024);
  Object.assign(light.shadow.camera, {
    left: -4,
    right: 4,
    top: 4,
    bottom: -4,
    near: 0.5,
    far: 20,
  });
  light.shadow.normalBias = 0.016;
  light.shadow.bias = -0.00035;
  const rim = new DirectionalLight(0xffffff, 1.6);
  rim.position.set(4, 2, -2);
  scene.add(rim);
  const acid = new Color(getComputedStyle(canvas).getPropertyValue('--acid').trim());
  const { root, layers } = buildAssembly(acid);
  scene.add(root);
  const shade = contactMap();
  function shadow(parent, w, h, y, opacity) {
    const m = new Mesh(
      new PlaneGeometry(w, h),
      new MeshBasicMaterial({ map: shade, transparent: true, opacity, depthWrite: false })
    );
    m.rotation.x = -Math.PI / 2;
    m.position.y = y;
    parent.add(m);
    return m;
  }
  const ground = shadow(root, 5.8, 3.66, -0.46, 0.32);
  const spots = layers
    .slice(1)
    .map((part, i) => shadow(part, 4.9, 2.95, [0.16, 0.08, 0.316][i], 0.38));
  const anchors = [
    new Vector3(1.59, 0.78, 0.88),
    new Vector3(-1.94, 0.11, -0.52),
    new Vector3(1.89, 0.045, 0.68),
    new Vector3(-1.88, 0.02, -0.69),
  ];
  const pt = new Vector3();
  let ratio = 1,
    compact = false;
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    ratio = w / h;
    compact = w < 550;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.8, 1550 / Math.max(w, h)));
    renderer.setSize(w, h, false);
  }
  function render({ phase, spread, focus, press, turn, tilt, drift }, mark) {
    const span = Math.max(7.2, 7.3 / ratio);
    camera.top = span * 0.5;
    camera.bottom = -camera.top;
    camera.right = span * 0.5 * ratio;
    camera.left = -camera.right;
    camera.zoom = 1 + phase * (compact ? -0.095 : 0.12);
    const angle = 0.56 - phase * 0.23 + tilt;
    camera.position.set(0, Math.sin(angle) * 16, Math.cos(angle) * 16);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    root.rotation.y = 0.55 + turn + drift - phase * 0.26 + focus * 0.19;
    const y = [1.265, -0.07, -0.89, -1.78];
    for (let i = 0; i < 4; i++) {
      const layer = layers[i];
      layer.position.y =
        y[i] + (1.5 - i) * spread * (compact ? 0.74 : 1) - (i === 0 ? press * 0.21 : 0);
      if (i) spots[i - 1].material.opacity = 0.41 - spread * 0.15;
    }
    // Follow the selected component while keeping its neighbouring parts in view.
    const index = Math.min(2, Math.floor(focus));
    const target =
      layers[index].position.y * (1 - (focus - index)) +
      layers[index + 1].position.y * (focus - index);
    root.position.y = -0.07 - phase * target * (compact ? 0.12 : 0.65);
    ground.position.set(0.12, layers[3].position.y - 0.47, 0.09);
    renderer.render(scene, camera);
    anchors.forEach((p, i) => {
      pt.copy(p).applyMatrix4(layers[i].matrixWorld).project(camera);
      mark(i, (pt.x + 1) * 0.5, (1 - pt.y) * 0.5);
    });
  }
  function dispose() {
    const objects = new Set();
    scene.traverse((o) => {
      if (o.isMesh) {
        objects.add(o.geometry);
        objects.add(o.material);
        if (o.material.map) objects.add(o.material.map);
      }
    });
    objects.forEach((item) => item.dispose());
    light.shadow.dispose();
    env.dispose();
    renderer.dispose();
  }
  return { resize, render, dispose, lost: () => renderer.getContext().isContextLost() };
}
