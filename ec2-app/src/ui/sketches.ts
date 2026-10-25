// Small line sketches for the choice tiles of the input sheet (48 × 28 grid): the support layout of each member type
// and the shape of each beam section. Decorative; every tile also has its text label.
export const SKETCHES = {
  single: 'M4 8h40v4H4Z M8 12l-4 7h8Z M40 12l-4 7h8Z',
  continuous: 'M2 8h44v4H2Z M6 12l-4 7h8Z M24 12l-4 7h8Z M42 12l-4 7h8Z',
  cantilever: 'M8 2v22 M8 5l-4 4 M8 11l-4 4 M8 17l-4 4 M8 8h34v4H8',
  'two-way': 'M8 4h32v20H8Z M14 14h20 M24 8v12 M16.5 11.5 14 14l2.5 2.5 M31.5 11.5 34 14l-2.5 2.5 M21.5 10.5 24 8l2.5 2.5 M21.5 17.5 24 20l2.5-2.5',
  rect: 'M18 3h12v22H18Z',
  T: 'M6 3h36v6H28v16h-8V9H6Z',
  L: 'M20 3h22v6H28v16h-8Z',
} as const;
