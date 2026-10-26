import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import type { Box3, DirectionalLight, Group, PerspectiveCamera, Plane, Scene, WebGLRenderer } from 'three';
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { memberExtent, type MemberResult } from '../engine/member';
import type * as SceneModule from '../three/scene';
import type * as StageModule from '../three/stage';
import { SCENE_COLOURS } from '../three/colours';
import { Icon } from './icons';
import { Rich } from './Rich';

export interface Viewer3DHandle {
  /** PNG data URL of the current view, or '' before the 3D view has loaded */
  snapshot(): string;
}

type View = '3d' | 'plan' | 'front' | 'side';
/** the height of a 3D label on screen, in CSS pixels (about 15 px text) */
const LABEL_PX = 26;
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
  box: Box3 | null;
  lastSize: number;
  /** the canvas height in CSS pixels, which sets the label size */
  viewHeight: number;
  /** the 3D view direction for the member shown */
  dir3d: [number, number, number];
  mod: typeof SceneModule;
  stage: typeof StageModule;
  render: () => void;
  home: (view?: View) => void;
}

/** The colour key under the model: what is drawn, in the colours the model uses. */
function legendFor(result: MemberResult, showLoads: boolean): [string, string][] {
  if (result.kind === 'column')
    return [
      [SCENE_COLOURS.bottom, 'Column bars'],
      [SCENE_COLOURS.top, 'Starter bars, lapped at the bottom'],
      [SCENE_COLOURS.link, 'Links and cross-ties'],
      [SCENE_COLOURS.slab, 'Concrete'],
      [SCENE_COLOURS.support, 'Floors above and below'],
      ...(showLoads ? [[SCENE_COLOURS.G, 'Axial load N_Ed'] as [string, string]] : []),
    ];
  const loads: [string, string][] = showLoads
    ? [[SCENE_COLOURS.G, 'Permanent load G'], [SCENE_COLOURS.Q, 'Imposed load Q'], ...(result.input.loads.wk ? [[SCENE_COLOURS.W, 'Wind W'] as [string, string]] : [])]
    : [];
  if (result.kind === 'beam') {
    const tf = result.layout.topFull;
    const role = tf.reversal ? 'load reversal' : result.sections.some((s) => s.face === 'bottom' && s.comp.used) ? 'compression' : 'hangers';
    return [
      [SCENE_COLOURS.bottom, 'Bottom bars (B)'],
      ...(result.layout.top.length > 0 ? [[SCENE_COLOURS.top, 'Top bars over the supports (T)'] as [string, string]] : []),
      [tf.reversal ? SCENE_COLOURS.W : SCENE_COLOURS.hanger, `Top bars, full length (${role})`],
      [SCENE_COLOURS.link, 'Links'],
      [SCENE_COLOURS.slab, 'Concrete'],
      ...loads,
    ];
  }
  const twoWay = result.kind === 'two-way';
  return [
    [SCENE_COLOURS.bottom, twoWay ? 'Bottom bars, short span (B1)' : 'Bottom bars (B1)'],
    ...(twoWay ? [[SCENE_COLOURS.bottomY, 'Bottom bars, long span (B2)'] as [string, string]] : [[SCENE_COLOURS.distribution, 'Distribution bars'] as [string, string]]),
    ...((result.layout.top.length > 0 || !!result.layout.topFull || !!result.layout.twoWay?.topMesh || Object.keys(result.layout.twoWay?.topEdges ?? {}).length > 0) ? [[SCENE_COLOURS.top, 'Top bars (T1)'] as [string, string]] : []),
    ...(result.layout.twoWay?.corners ? [[SCENE_COLOURS.corner, 'Corner bars (top and bottom)'] as [string, string]] : []),
    [SCENE_COLOURS.slab, 'Concrete'],
    ...loads,
  ];
}

/** Interactive 3D model. three.js is downloaded the first time this mounts (or, on phones, when asked). */
export const Viewer3D = forwardRef<Viewer3DHandle, { result: MemberResult }>(function Viewer3D({ result }, ref) {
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
        const [THREE, { OrbitControls }, mod, stage] = await Promise.all([
          import('three'),
          import('three/examples/jsm/controls/OrbitControls.js'),
          import('../three/scene'),
          import('../three/stage'),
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
        const sun = stage.addLights(scene);
        const ground = new THREE.Group();
        const labelGroup = new THREE.Group();
        scene.add(ground, labelGroup);
        const camera = new THREE.PerspectiveCamera(35, 1.6, 10, 500000);
        const controls = new OrbitControls(camera, renderer.domElement);
        const render = () => renderer.render(scene, camera);
        controls.addEventListener('change', render);
        const fit = () => {
          const w = el.clientWidth;
          if (w === 0) return;
          // the height comes from the stylesheet (a share of the screen height, so the model panel fits beside the inputs)
          const h = el.clientHeight || Math.round(w * 0.55);
          renderer.setSize(w, h);
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          c.viewHeight = h;
          stage.scaleLabels(labelGroup, stage.labelHeightFor(camera, LABEL_PX, h));
          render();
        };
        // the wheel scrolls the page; Ctrl (or ⌘) + wheel and a trackpad pinch zoom the model
        const wheel = (e: WheelEvent) => {
          if (!e.ctrlKey && !e.metaKey) e.stopPropagation();
        };
        el.addEventListener('wheel', wheel, { capture: true });
        const c: Ctx = {
          THREE, renderer, scene, camera, controls, sun, ground, labels: labelGroup, cut: new THREE.Plane(new THREE.Vector3(0, 0, -1), 0),
          model: null, box: null, lastSize: 0, viewHeight: 0, dir3d: VIEWS[0].dir, mod, stage, render,
          home: (v: View = '3d') => {
            if (!c.box) return;
            controls.target.copy(stage.frame(camera, c.box, v === '3d' ? c.dir3d : VIEWS.find((x) => x.id === v)!.dir));
            controls.update();
            render();
          },
        };
        ctx.current = c;
        const ro = new ResizeObserver(fit);
        ro.observe(el);
        fit();
        setState('ready');
        cleanup = () => {
          ro.disconnect();
          el.removeEventListener('wheel', wheel, { capture: true });
          controls.dispose();
          if (c.model) mod.disposeScene(c.model);
          mod.disposeScene(ground);
          mod.disposeScene(labelGroup);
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
    if (c.model) {
      c.scene.remove(c.model);
      c.mod.disposeScene(c.model);
    }
    c.model = c.mod.buildScene(result, { showLoads });
    c.dir3d = c.mod.homeView(result);
    c.scene.add(c.model);
    c.box = c.stage.fitStage(c.model, result, { ground: c.ground, labels: c.labels, sun: c.sun }, c.stage.labelHeightFor(c.camera, LABEL_PX, c.viewHeight || 400));
    // the section cut runs along the span through the middle of the slab
    c.cut.set(new c.THREE.Vector3(0, 0, -1), c.box.getCenter(new c.THREE.Vector3()).z);
    // re-frame when the model's size changes noticeably (new geometry), keep the student's view otherwise
    const total = memberExtent(result);
    if (!c.lastSize || Math.abs(total - c.lastSize) / c.lastSize > 0.2) c.home(view);
    c.lastSize = total;
  }, [state, result, showLoads]);

  // see-through concrete, section cut, labels: material settings only
  useEffect(() => {
    const c = ctx.current;
    if (state !== 'ready' || !c || !c.model) return;
    c.stage.applyLook(c.model, { xray, cut: cut ? c.cut : null });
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

  const legend = legendFor(result, showLoads);

  return (
    <div className="ec2-3d">
      <div className="ec2-3d-frame">
        <div className="ec2-3d-canvas" ref={host} role="img" aria-label={`3D model of the ${result.kind === 'beam' ? 'beam' : result.kind === 'column' ? 'column' : 'slab'} with its supports and reinforcement`} />
        {state === 'ready' && (
          <>
            <div className="ec2-3d-views" role="group" aria-label="View">
              {VIEWS.map((v) => (
                <button key={v.id} type="button" aria-pressed={view === v.id} onClick={() => { setView(v.id); ctx.current?.home(v.id); }}>{v.label}</button>
              ))}
            </div>
            <button type="button" className="ec2-3d-reset" aria-label="Reset view" title="Reset view" onClick={() => { setView('3d'); ctx.current?.home('3d'); }}>
              <Icon name="reset" size={16} />
            </button>
          </>
        )}
        {state === 'loading' && <p className="ec2-3d-msg">Loading the 3D view…</p>}
        {state === 'error' && <p className="ec2-3d-msg">The 3D view needs WebGL, which is turned off or not supported in this browser.</p>}
      </div>
      <div className="ec2-3d-bar">
        <label className="ec2-3d-check"><input type="checkbox" checked={xray} onChange={(e) => setXray(e.target.checked)} />See-through concrete</label>
        <label className="ec2-3d-check"><input type="checkbox" checked={cut} onChange={(e) => setCut(e.target.checked)} />Section cut</label>
        <label className="ec2-3d-check"><input type="checkbox" checked={labels} onChange={(e) => setLabels(e.target.checked)} />Labels</label>
        <label className="ec2-3d-check"><input type="checkbox" checked={showLoads} onChange={(e) => setShowLoads(e.target.checked)} />Show loads</label>
        <p className="ec2-3d-help">Drag to orbit, Ctrl + scroll to zoom, right-drag to pan</p>
      </div>
      <ul className="ec2-legend" aria-label="Colour key">
        {legend.map(([colour, label]) => (
          <li key={label}><span className="ec2-swatch" style={{ background: colour }} /><Rich text={label} /></li>
        ))}
      </ul>
    </div>
  );
});
