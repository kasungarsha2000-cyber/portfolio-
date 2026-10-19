import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import type { Group, PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { SlabResult } from '../engine/slab/types';
import type * as SceneModule from '../three/slabScene';
import { SCENE_COLOURS } from '../three/colours';

export interface Viewer3DHandle {
  /** PNG data URL of the current view, or '' before the 3D view has loaded */
  snapshot(): string;
}

interface Ctx {
  renderer: WebGLRenderer;
  scene: Scene;
  camera: PerspectiveCamera;
  controls: OrbitControls;
  model: Group | null;
  lastSize: number;
  mod: typeof SceneModule;
  render: () => void;
  home: () => void;
}

/** Interactive 3D model. three.js is downloaded the first time this mounts (or, on phones, when asked). */
export const Viewer3D = forwardRef<Viewer3DHandle, { result: SlabResult }>(function Viewer3D({ result }, ref) {
  const [requested, setRequested] = useState(() => typeof window === 'undefined' || window.innerWidth >= 768);
  const [state, setState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [showLoads, setShowLoads] = useState(false);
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
        const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        el.appendChild(renderer.domElement);
        const scene = new THREE.Scene();
        scene.background = new THREE.Color('#f9fafb');
        scene.add(new THREE.HemisphereLight('#ffffff', '#cbd5e1', 1.8));
        const sun = new THREE.DirectionalLight('#ffffff', 1.4);
        sun.position.set(0.6, 1, 0.8);
        scene.add(sun);
        const camera = new THREE.PerspectiveCamera(35, 1.6, 10, 500000);
        const controls = new OrbitControls(camera, renderer.domElement);
        const render = () => renderer.render(scene, camera);
        controls.addEventListener('change', render);
        const fit = () => {
          const w = el.clientWidth;
          if (w === 0) return;
          const h = Math.max(280, Math.round(w * 0.62));
          renderer.setSize(w, h);
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          render();
        };
        const ro = new ResizeObserver(fit);
        ro.observe(el);
        const c: Ctx = {
          renderer, scene, camera, controls, model: null, lastSize: 0, mod, render,
          home: () => {
            if (!c.model) return;
            const b = new THREE.Box3().setFromObject(c.model);
            const centre = b.getCenter(new THREE.Vector3());
            const radius = b.getSize(new THREE.Vector3()).length() / 2;
            // fit the bounding sphere in the narrower of the two fields of view
            const vFov = THREE.MathUtils.degToRad(camera.fov);
            const hFov = 2 * Math.atan(Math.tan(vFov / 2) * camera.aspect);
            const dist = (radius / Math.sin(Math.min(vFov, hFov) / 2)) * 0.75; // the sphere overestimates thin, long slabs
            camera.position.copy(centre).add(new THREE.Vector3(0.55, 0.62, 1).normalize().multiplyScalar(dist));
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

  useEffect(() => {
    const c = ctx.current;
    if (state !== 'ready' || !c) return;
    if (c.model) {
      c.scene.remove(c.model);
      c.mod.disposeScene(c.model);
    }
    c.model = c.mod.buildSlabScene(result, { showLoads });
    c.scene.add(c.model);
    // re-frame when the model's size changes noticeably (new geometry), keep the student's view otherwise
    const size = result.layout.spans.reduce((a, b) => a + b, 0) + result.layout.h;
    if (!c.lastSize || Math.abs(size - c.lastSize) / c.lastSize > 0.2) c.home();
    else c.render();
    c.lastSize = size;
  }, [state, result, showLoads]);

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
    [SCENE_COLOURS.bottom, twoWay ? 'Bottom bars, short span' : 'Bottom bars'],
    ...(twoWay ? [[SCENE_COLOURS.bottomY, 'Bottom bars, long span'] as [string, string]] : [[SCENE_COLOURS.distribution, 'Distribution bars'] as [string, string]]),
    ...((result.layout.top.length > 0 || !!result.layout.topFull || !!result.layout.twoWay?.topMesh || Object.keys(result.layout.twoWay?.topEdges ?? {}).length > 0) ? [[SCENE_COLOURS.top, 'Top bars'] as [string, string]] : []),
    ...(result.layout.twoWay?.corners ? [[SCENE_COLOURS.corner, 'Corner bars (top and bottom)'] as [string, string]] : []),
    ...(showLoads ? ([[SCENE_COLOURS.G, 'Permanent load G'], [SCENE_COLOURS.Q, 'Imposed load Q'], ...(result.input.loads.wk ? [[SCENE_COLOURS.W, 'Wind W']] : [])] as [string, string][]) : []),
  ];

  return (
    <div className="ec2-3d">
      <div className="ec2-3d-frame">
        <div className="ec2-3d-canvas" ref={host} role="img" aria-label="3D model of the slab with its supports and reinforcement" />
        {state === 'loading' && <p className="ec2-3d-msg">Loading the 3D view…</p>}
        {state === 'error' && <p className="ec2-3d-msg">The 3D view needs WebGL, which is turned off or not supported in this browser.</p>}
      </div>
      <div className="ec2-3d-bar">
        <button type="button" className="ec2-btn" onClick={() => ctx.current?.home()} disabled={state !== 'ready'}>Reset view</button>
        <label className="ec2-3d-check">
          <input type="checkbox" checked={showLoads} onChange={(e) => setShowLoads(e.target.checked)} />
          Show loads
        </label>
        <span className="ec2-hint">Drag to orbit, scroll or pinch to zoom, right-drag to pan.</span>
      </div>
      <ul className="ec2-legend">
        {legend.map(([colour, label]) => (
          <li key={label}><span className="ec2-swatch" style={{ background: colour }} />{label}</li>
        ))}
      </ul>
    </div>
  );
});
