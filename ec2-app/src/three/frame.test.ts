import { Box3, PerspectiveCamera, Vector3 } from 'three';
import { frame } from './stage';

/** every corner of the box lies inside the picture */
function fits(camera: PerspectiveCamera, box: Box3): boolean {
  camera.updateMatrixWorld();
  const { min, max } = box;
  for (const x of [min.x, max.x]) for (const y of [min.y, max.y]) for (const z of [min.z, max.z]) {
    const p = new Vector3(x, y, z).project(camera);
    if (Math.abs(p.x) > 1 || Math.abs(p.y) > 1) return false;
  }
  return true;
}

describe('the home view fits the whole model', () => {
  test('a tall column between floors, seen from low down', () => {
    const camera = new PerspectiveCamera(35, 1110 / 640, 10, 500000);
    const box = new Box3(new Vector3(-900, -500, -900), new Vector3(900, 4200, 900));
    frame(camera, box, [0.62, 0.32, 1]);
    expect(fits(camera, box)).toBe(true);
  });

  test('a long slab still fills the picture (not pushed far back)', () => {
    const camera = new PerspectiveCamera(35, 1110 / 640, 10, 500000);
    const box = new Box3(new Vector3(0, -400, -1500), new Vector3(12000, 200, 1500));
    const dist = frame(camera, box, [0.55, 0.62, 1]).distanceTo(camera.position);
    const radius = box.getSize(new Vector3()).length() / 2;
    expect(dist / radius).toBeLessThan(2.6);
  });
});
