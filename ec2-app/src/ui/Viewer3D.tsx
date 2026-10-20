import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import type { DirectionalLight, Group, Object3D, PerspectiveCamera, Plane, Scene, Sprite, WebGLRenderer } from 'three';
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { SlabResult } from '../engine/slab/types';
import { richParts } from '../render/richText';
import type * as SceneModule from '../three/slabScene';
import type { LabelSpec } from '../three/slabScene';
import { SCENE_COLOURS } from '../three/colours';

export interface Viewer3DHandle {
  /** PNG data URL of the current view, or '' before the 3D view has loaded */
  snapshot(): string;
}

type View = '3d' | 'plan' | 'front' | 'side';
const VIEWS: { id: View; label: string; dir: [number, number, number] }[] = [
  { id: '3d', label: '3D', dir: [0.55, 0.62, 1] },
  { id: 'plan', label: 'Plan', dir: [0, 1, 0.002] },
  { id: 'front', label: 'Front', dir: [0, 0.05, 1] },
  { id: 'side', label: 'Side', dir: [1, 0.05, 0] },
];

interface Ctx {
  THREE: typeof import('three');
  renderer: WebGLRenderer;
  scene: Scene;
  camera: PerspectiveCamera;
  controls: OrbitControls;
  sun: DirectionalLight;
  ground: Group;
  labels: Group;
  cut: Plane;
  model: Group | null;
  lastSize: number;
  mod: typeof SceneModule;
  render: () => void;
  home: (view?: View) => void;
}

const TONE: Record<NonNullable<LabelSpec['tone']>, string> = { dim: '#1f2937', bar: '#2b3440', top: '#15803d' };

/** A label drawn on a canvas (engineering subscripts included), shown as a sprite that faces the camera at a fixed screen size. */
function labelSprite(THREE: typeof import('three'), spec: LabelSpec, height: number): Sprite {
  const px = 30;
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
  const r = 10;
  g.beginPath();
  if (typeof g.roundRect === 'function') g.roundRect(1, 1, canvas.width - 2, canvas.height - 2, r);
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
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, depthWrite: false, transparent: true, toneMapped: false, sizeAttenuation: false }));
  sprite.scale.set((height * canvas.width) / canvas.height, height, 1);
  sprite.position.set(...spec.at);
  sprite.renderOrder = 10;
  return sprite;
}

function dispose(o: Object3D) {
  o.traverse((n) => {
    const m = n as Object3D & { geometry?: { dispose(): void }; material?: { dispose(): void; map?: { dispose(): void } | null } };
    m.geometry?.dispose();
    m.material?.map?.dispose();
    m.material?.dispose();
  });
}

/** Interactive 3D model. three.js is downloaded the first time this mounts (or, on phones, when asked). */
export const Viewer3D = forwardRef<Viewer3DHandle, { result: SlabResult }>(function Viewer3D({ result }, ref) {
  const [requested, setRequested] = useState(() => typeof window === 'undefined' || window.innerWidth >= 768);
  const [state, setState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [showLoads, setShowLoads] = useState(false);
  const [xray, setXray] = useState(true);
  const [cut, setCut] = useState(false);
  const [labels, setLabels] = useState(true);
  const [view, setView] = useState<View>('3d');
  const host = useRef<HTMLDivElement>(null);
  const ctx = useRef<Ctx | null>(null);

  useImperativeHandle(ref, () => ({
    snapshot: () => {
      const c = ctx.current;
      if (!c) return '';
      c.render();
      return c.renderer.domElement.toDataURL('image/png');
    },
  }), []);

  useEffect(() => {
    if (!requested) return;
    let cancelled = false;
    let cleanup = () => {};
    setState('loading');
    (async () => {
      try {
        const [THREE, { OrbitControls }, mod] = await Promise.all([
          import('three'),
          import('three/examples/jsm/controls/OrbitControls.js'),
          import('../three/slabScene'),
        ]);
        if (cancelled || !host.current) return;
        const el = host.current;
        const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.05;
        renderer.localClippingEnabled = true;
        el.appendChild(renderer.domElement);
        const scene = new THREE.Scene();
        scene.add(new THREE.HemisphereLight('#ffffff', '#a9b4ad', 1.5));
        const sun = new THREE.DirectionalLight('#fffaf0', 2.4);
        sun.castShadow = true;
        sun.shadow.mapSize.set(2048, 2048);
        sun.shadow.bias = -0.0004;
        sun.shadow.normalBias = 0.6;
        scene.add(sun, sun.target);
        const fill = new THREE.DirectionalLight('#e8f0ff', 0.7);
        fill.position.set(-1, 0.4, -0.8);
        scene.add(fill);
        const ground = new THREE.Group();
        ground.name = 'ground';
        scene.add(ground);
        const labelGroup = new THREE.Group();
        labelGroup.name = 'labels';
        scene.add(labelGroup);
        const camera = new THREE.PerspectiveCamera(35, 1.6, 10, 500000);
        const controls = new OrbitControls(camera, renderer.domElement);
        controls.enableDamping = false;
        const render = () => renderer.render(scene, camera);
        controls.addEventListener('change', render);
        const fit = () => {
          const w = el.clientWidth;
          if (w === 0) return;
          const h = Math.max(300, Math.round(w * 0.6));
          renderer.setSize(w, h);
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          render();
        };
        const ro = new ResizeObserver(fit);
        ro.observe(el);
        const c: Ctx = {
          THREE, renderer, scene, camera, controls, sun, ground, labels: labelGroup, cut: new THREE.Plane(new THREE.Vector3(0, 0, -1), 0),
          model: null, lastSize: 0, mod, render,
          home: (v: View = '3d') => {
            if (!c.model) return;
            const b = new THREE.Box3().setFromObject(c.model);
            const centre = b.getCenter(new THREE.Vector3());
            const radius = b.getSize(new THREE.Vector3()).length() / 2;
            // fit the bounding sphere in the narrower of the two fields of view
            const vFov = THREE.MathUtils.degToRad(camera.fov);
            const hFov = 2 * Math.atan(Math.tan(vFov / 2) * camera.aspect);
            const dist = (radius / Math.sin(Math.min(vFov, hFov) / 2)) * 0.78; // the sphere overestimates thin, long slabs
            const dir = VIEWS.find((x) => x.id === v)!.dir;
            camera.position.copy(centre).add(new THREE.Vector3(...dir).normalize().multiplyScalar(dist));
            camera.near = dist / 200;
            camera.far = dist * 20;
            camera.updateProjectionMatrix();
            controls.target.copy(centre);
            controls.update();
            render();
          },
        };
        ctx.current = c;
        fit();
        setState('ready');
        cleanup = () => {
          ro.disconnect();
          controls.dispose();
          if (c.model) mod.disposeScene(c.model);
          dispose(ground);
          dispose(labelGroup);
          renderer.dispose();
          renderer.domElement.remove();
          ctx.current = null;
        };
      } catch {
        if (!cancelled) setState('error');
      }
    })();
    return () => {
      cancelled = true;
      cleanup();
    };
  }, [requested]);

  // rebuild the model (and its ground, light and labels) when the design changes
  useEffect(() => {
    const c = ctx.current;
    if (state !== 'ready' || !c) return;
    const { THREE } = c;
    if (c.model) {
      c.scene.remove(c.model);
      c.mod.disposeScene(c.model);
    }
    c.model = c.mod.buildSlabScene(result, { showLoads });
    c.scene.add(c.model);
    const b = new THREE.Box3().setFromObject(c.model);
    const size = b.getSize(new THREE.Vector3());
    const centre = b.getCenter(new THREE.Vector3());
    const radius = size.length() / 2 || 1;

    // ground: a soft shadow and a faint 1 m grid under the supports
    dispose(c.ground);
    c.ground.clear();
    const span = Math.max(size.x, size.z) * 2.2;
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(span, span), new THREE.ShadowMaterial({ opacity: 0.16 }));
    shadow.rotation.x = -Math.PI / 2;
    shadow.receiveShadow = true;
    const grid = new THREE.GridHelper(Math.ceil(span / 1000) * 1000, Math.ceil(span / 1000), '#c4cdc7', '#dde3df');
    c.ground.add(shadow, grid);
    c.ground.position.set(centre.x, b.min.y - 1, centre.z);

    // the sun follows the model so its shadow camera fits it
    c.sun.position.copy(centre).add(new THREE.Vector3(0.45, 1, 0.6).normalize().multiplyScalar(radius * 3));
    c.sun.target.position.copy(centre);
    const sc = c.sun.shadow.camera;
    sc.left = -radius * 1.4; sc.right = radius * 1.4; sc.top = radius * 1.4; sc.bottom = -radius * 1.4;
    sc.near = radius * 0.5; sc.far = radius * 6;
    sc.updateProjectionMatrix();

    // the section cut runs along the span through the middle of the slab
    c.cut.set(new THREE.Vector3(0, 0, -1), centre.z);

    dispose(c.labels);
    c.labels.clear();
    const labelHeight = 0.024; // fraction of the view height (sizeAttenuation off)
    for (const spec of c.mod.labelSpecs(result)) c.labels.add(labelSprite(THREE, spec, labelHeight));

    // re-frame when the model's size changes noticeably (new geometry), keep the student's view otherwise
    const total = result.layout.spans.reduce((a, s) => a + s, 0) + result.layout.h;
    if (!c.lastSize || Math.abs(total - c.lastSize) / c.lastSize > 0.2) c.home(view);
    c.lastSize = total;
    setTimeout(() => ctx.current?.render(), 0);
  }, [state, result, showLoads]);

  // X-ray, section cut, labels: material settings only
  useEffect(() => {
    const c = ctx.current;
    if (state !== 'ready' || !c || !c.model) return;
    c.model.traverse((o) => {
      const m = o as Object3D & { material?: import('three').Material & { userData: Record<string, unknown> }; isMesh?: boolean; isInstancedMesh?: boolean };
      if (!m.material) return;
      if (m.isMesh || m.isInstancedMesh) {
        m.castShadow = true;
        m.receiveShadow = !m.isInstancedMesh;
      }
      const mat = m.material;
      if (mat.userData.concrete) {
        const isSlab = o.name === 'slab-body' || o.name === 'slab';
        mat.transparent = xray;
        mat.opacity = xray ? (isSlab ? 0.3 : 0.55) : 1;
        mat.depthWrite = !xray;
        m.castShadow = !xray || !isSlab;
      }
      mat.clippingPlanes = cut ? [c.cut] : [];
      mat.needsUpdate = true;
    });
    c.labels.visible = labels;
    c.render();
  }, [state, result, showLoads, xray, cut, labels]);

  if (!requested) {
    return (
      <div className="ec2-3d-gate">
        <p>The 3D view downloads about 180 kB of extra code.</p>
        <button type="button" className="ec2-btn ec2-btn--primary" onClick={() => setRequested(true)}>Load 3D view</button>
      </div>
    );
  }

  const twoWay = result.kind === 'two-way';
  const legend: [string, string][] = [
    [SCENE_COLOURS.bottom, twoWay ? 'Bottom bars, short span (B1)' : 'Bottom bars (B1)'],
    ...(twoWay ? [[SCENE_COLOURS.bottomY, 'Bottom bars, long span (B2)'] as [string, string]] : [[SCENE_COLOURS.distribution, 'Distribution bars'] as [string, string]]),
    ...((result.layout.top.length > 0 || !!result.layout.topFull || !!result.layout.twoWay?.topMesh || Object.keys(result.layout.twoWay?.topEdges ?? {}).length > 0) ? [[SCENE_COLOURS.top, 'Top bars (T1)'] as [string, string]] : []),
    ...(result.layout.twoWay?.corners ? [[SCENE_COLOURS.corner, 'Corner bars (top and bottom)'] as [string, string]] : []),
    [SCENE_COLOURS.slab, 'Concrete'],
    ...(showLoads ? ([[SCENE_COLOURS.G, 'Permanent load G'], [SCENE_COLOURS.Q, 'Imposed load Q'], ...(result.input.loads.wk ? [[SCENE_COLOURS.W, 'Wind W']] : [])] as [string, string][]) : []),
  ];

  return (
    <div className="ec2-3d">
      <div className="ec2-3d-frame">
        <div className="ec2-3d-canvas" ref={host} role="img" aria-label="3D model of the slab with its supports and reinforcement" />
        {state === 'ready' && (
          <div className="ec2-3d-views" role="group" aria-label="View">
            {VIEWS.map((v) => (
              <button key={v.id} type="button" aria-pressed={view === v.id} onClick={() => { setView(v.id); ctx.current?.home(v.id); }}>{v.label}</button>
            ))}
          </div>
        )}
        {state === 'loading' && <p className="ec2-3d-msg">Loading the 3D view…</p>}
        {state === 'error' && <p className="ec2-3d-msg">The 3D view needs WebGL, which is turned off or not supported in this browser.</p>}
      </div>
      <div className="ec2-3d-bar">
        <button type="button" className="ec2-btn" onClick={() => { setView('3d'); ctx.current?.home('3d'); }} disabled={state !== 'ready'}>Reset view</button>
        <label className="ec2-3d-check"><input type="checkbox" checked={xray} onChange={(e) => setXray(e.target.checked)} />See-through concrete</label>
        <label className="ec2-3d-check"><input type="checkbox" checked={cut} onChange={(e) => setCut(e.target.checked)} />Section cut</label>
        <label className="ec2-3d-check"><input type="checkbox" checked={labels} onChange={(e) => setLabels(e.target.checked)} />Labels</label>
        <label className="ec2-3d-check"><input type="checkbox" checked={showLoads} onChange={(e) => setShowLoads(e.target.checked)} />Show loads</label>
      </div>
      <p className="ec2-hint">Drag to orbit, scroll or pinch to zoom, right-drag to pan.</p>
      <ul className="ec2-legend">
        {legend.map(([colour, label]) => (
          <li key={label}><span className="ec2-swatch" style={{ background: colour }} />{label}</li>
        ))}
      </ul>
    </div>
  );
});
