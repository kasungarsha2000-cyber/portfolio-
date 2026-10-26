// What the 3D view and the PDF snapshot share: canvas labels, the lighting, the ground, the concrete look, the framing.
import {
  ACESFilmicToneMapping, Box3, CanvasTexture, Color, DirectionalLight, GridHelper, Group, HemisphereLight, MathUtils, Mesh,
  PCFSoftShadowMap, PerspectiveCamera, PlaneGeometry, Scene, ShadowMaterial, SRGBColorSpace, Sprite, SpriteMaterial, Vector3,
  WebGLRenderer, type Material, type Object3D, type Plane,
} from 'three';
import type { MemberResult } from '../engine/member';
import { richParts } from '../render/richText';
import { buildScene, disposeScene, homeView, sceneLabels, type LabelSpec } from './scene';

const TONE: Record<NonNullable<LabelSpec['tone']>, string> = { dim: '#1f2937', bar: '#2b3440', top: '#15803d' };

/**
 * A label drawn on a canvas (engineering subscripts included), shown as a sprite that faces the camera at a fixed screen
 * size: `height` is the label's height as a share of the view (see labelHeightFor).
 */
export function labelSprite(spec: LabelSpec, height: number): Sprite {
  const px = 36;
  const font = (size: number) => `700 ${size}px 'Plus Jakarta Sans', Arial, sans-serif`;
  const parts = richParts(spec.text);
  const probe = document.createElement('canvas').getContext('2d')!;
  const widthOf = (p: { text: string; sub?: boolean }) => { probe.font = font(p.sub ? px * 0.68 : px); return probe.measureText(p.text).width; };
  const textW = parts.reduce((w, p) => w + widthOf(p), 0);
  const pad = 14;
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(textW + 2 * pad);
  canvas.height = Math.ceil(px * 1.7);
  const g = canvas.getContext('2d')!;
  g.fillStyle = 'rgba(255,255,255,0.92)';
  g.strokeStyle = spec.tone === 'top' ? '#86efac' : '#cbd5d0';
  g.lineWidth = 2;
  g.beginPath();
  if (typeof g.roundRect === 'function') g.roundRect(1, 1, canvas.width - 2, canvas.height - 2, 10);
  else g.rect(1, 1, canvas.width - 2, canvas.height - 2);
  g.fill();
  g.stroke();
  g.fillStyle = TONE[spec.tone ?? 'dim'];
  g.textBaseline = 'middle';
  let x = pad;
  const mid = canvas.height / 2;
  for (const p of parts) {
    g.font = font(p.sub ? px * 0.68 : px);
    g.fillText(p.text, x, p.sub ? mid + px * 0.28 : mid);
    x += widthOf(p);
  }
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  const sprite = new Sprite(new SpriteMaterial({ map: tex, depthTest: false, depthWrite: false, transparent: true, toneMapped: false, sizeAttenuation: false }));
  sprite.userData.aspect = canvas.width / canvas.height;
  sprite.scale.set(height * sprite.userData.aspect, height, 1);
  sprite.position.set(...spec.at);
  if (spec.side) sprite.center.set(spec.side === 'right' ? 0 : 1, 0.5);
  sprite.renderOrder = 10;
  return sprite;
}

/** Sky and ground light plus a sun that casts soft shadows. */
export function addLights(scene: Scene): DirectionalLight {
  scene.add(new HemisphereLight('#ffffff', '#a9b4ad', 1.5));
  const sun = new DirectionalLight('#fffaf0', 2.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.6;
  scene.add(sun, sun.target);
  const fill = new DirectionalLight('#e8f0ff', 0.7);
  fill.position.set(-1, 0.4, -0.8);
  scene.add(fill);
  return sun;
}

/**
 * The sprite height that draws a label `px` pixels tall in a view `viewHeight` pixels tall: a sprite that keeps its screen
 * size spans P₁₁ × height of the 2-unit clip space.
 */
export function labelHeightFor(camera: PerspectiveCamera, px: number, viewHeight: number): number {
  camera.updateProjectionMatrix();
  return (2 * px) / (viewHeight * camera.projectionMatrix.elements[5]);
}

/** Every label at a new height (the view was resized). */
export function scaleLabels(labels: Group, height: number): void {
  for (const s of labels.children) s.scale.set(height * (s.userData.aspect ?? 1), height, 1);
}

/** Ground shadow and a faint 1 m grid under the model, the sun aimed at it, labels beside it. Returns the model's box. */
export function fitStage(model: Object3D, r: MemberResult, stage: { ground: Group; labels: Group; sun: DirectionalLight }, labelHeight: number): Box3 {
  const b = new Box3().setFromObject(model);
  const size = b.getSize(new Vector3());
  const centre = b.getCenter(new Vector3());
  const radius = size.length() / 2 || 1;
  disposeScene(stage.ground);
  stage.ground.clear();
  const span = Math.max(size.x, size.z) * 2.2;
  const shadow = new Mesh(new PlaneGeometry(span, span), new ShadowMaterial({ opacity: 0.16 }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.receiveShadow = true;
  const grid = new GridHelper(Math.ceil(span / 1000) * 1000, Math.ceil(span / 1000), '#c4cdc7', '#dde3df');
  stage.ground.add(shadow, grid);
  stage.ground.position.set(centre.x, b.min.y - 1, centre.z);
  stage.sun.position.copy(centre).add(new Vector3(0.45, 1, 0.6).normalize().multiplyScalar(radius * 3));
  stage.sun.target.position.copy(centre);
  const sc = stage.sun.shadow.camera;
  sc.left = -radius * 1.4; sc.right = radius * 1.4; sc.top = radius * 1.4; sc.bottom = -radius * 1.4;
  sc.near = radius * 0.5; sc.far = radius * 6;
  sc.updateProjectionMatrix();
  disposeScene(stage.labels);
  stage.labels.clear();
  for (const spec of sceneLabels(r)) stage.labels.add(labelSprite(spec, labelHeight));
  return b;
}

/** See-through or solid concrete, shadows on, and the section cut (or none) on every material of the model. */
export function applyLook(model: Object3D, o: { xray: boolean; cut: Plane | null }): void {
  model.traverse((obj) => {
    const m = obj as Object3D & { material?: Material & { userData: Record<string, unknown> }; isMesh?: boolean; isInstancedMesh?: boolean };
    if (!m.material) return;
    if (m.isMesh || m.isInstancedMesh) {
      m.castShadow = true;
      m.receiveShadow = !m.isInstancedMesh;
    }
    const mat = m.material;
    if (mat.userData.concrete) {
      // the slab, or a beam's web and flange: the main concrete, drawn lightest when see-through
      const isSlab = /^(slab|flange|column)(-body)?$/.test(obj.name);
      mat.transparent = o.xray;
      mat.opacity = o.xray ? (isSlab ? 0.3 : 0.55) : 1;
      mat.depthWrite = !o.xray;
      m.castShadow = !o.xray || !isSlab;
    }
    mat.clippingPlanes = o.cut ? [o.cut] : [];
    mat.needsUpdate = true;
  });
}

/** Put the camera on a view direction so the whole model fits. */
export function frame(camera: PerspectiveCamera, box: Box3, dir: [number, number, number]): Vector3 {
  const centre = box.getCenter(new Vector3());
  const radius = box.getSize(new Vector3()).length() / 2;
  const vFov = MathUtils.degToRad(camera.fov);
  const hFov = 2 * Math.atan(Math.tan(vFov / 2) * camera.aspect);
  const unit = new Vector3(...dir).normalize();
  const place = (dist: number) => {
    camera.position.copy(centre).add(unit.clone().multiplyScalar(dist));
    camera.near = dist / 200;
    camera.far = dist * 20;
    camera.updateProjectionMatrix();
    camera.lookAt(centre);
    camera.updateMatrixWorld();
  };
  // the bounding sphere overestimates thin, long slabs, so start closer; step back until every corner is in the picture
  // (a tall column seen from low down needs it)
  let dist = (radius / Math.sin(Math.min(vFov, hFov) / 2)) * 0.78;
  const corners = [box.min.x, box.max.x].flatMap((x) => [box.min.y, box.max.y].flatMap((y) => [box.min.z, box.max.z].map((z) => new Vector3(x, y, z))));
  const inside = () => corners.every((p) => {
    const q = p.clone().project(camera);
    return Math.abs(q.x) <= 0.96 && Math.abs(q.y) <= 0.96;
  });
  place(dist);
  for (let k = 0; k < 24 && !inside(); k++) place((dist *= 1.06));
  return centre;
}

/**
 * A 3D picture of the design for the PDF, drawn off screen at a fixed 3D view (see-through concrete, labels on).
 * Returns a PNG data URL, or '' when the browser cannot draw WebGL.
 */
export function renderSnapshot(r: MemberResult, size: { width: number; height: number } = { width: 1600, height: 1000 }): string {
  let renderer: WebGLRenderer | null = null;
  let model: Group | null = null;
  const stage = { ground: new Group(), labels: new Group(), sun: null as unknown as DirectionalLight };
  try {
    const canvas = document.createElement('canvas');
    renderer = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(1);
    renderer.setSize(size.width, size.height, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFSoftShadowMap;
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    const scene = new Scene();
    scene.background = new Color('#f3f6f4');
    stage.sun = addLights(scene);
    scene.add(stage.ground, stage.labels);
    model = buildScene(r, { showLoads: false });
    scene.add(model);
    applyLook(model, { xray: true, cut: null });
    const camera = new PerspectiveCamera(35, size.width / size.height, 10, 500000);
    // labels 64 px tall in a 1000 px picture: about 11 pt text once the picture fills the PDF page width
    const box = fitStage(model, r, stage, labelHeightFor(camera, size.height * 0.064, size.height));
    frame(camera, box, homeView(r));
    renderer.render(scene, camera);
    return canvas.toDataURL('image/png');
  } catch {
    return '';
  } finally {
    if (model) disposeScene(model);
    disposeScene(stage.ground);
    disposeScene(stage.labels);
    renderer?.dispose();
    renderer?.forceContextLoss();
  }
}
