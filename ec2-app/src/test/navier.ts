/**
 * Independent test oracle: Navier double-sine series for a simply supported rectangular plate
 * a × b under uniform load q (Timoshenko & Woinowsky-Krieger, §30). Sagging moments positive.
 */
export function navier(a: number, b: number, q: number, D: number, nu: number, x: number, y: number, terms = 99) {
  let w = 0;
  let mx = 0;
  let my = 0;
  for (let m = 1; m <= terms; m += 2) {
    for (let n = 1; n <= terms; n += 2) {
      const amn = (16 * q) / (Math.PI ** 6 * m * n * D * ((m / a) ** 2 + (n / b) ** 2) ** 2);
      const s = Math.sin((m * Math.PI * x) / a) * Math.sin((n * Math.PI * y) / b);
      const kx = ((m * Math.PI) / a) ** 2;
      const ky = ((n * Math.PI) / b) ** 2;
      w += amn * s;
      mx += D * amn * (kx + nu * ky) * s;
      my += D * amn * (ky + nu * kx) * s;
    }
  }
  return { w, mx, my };
}
