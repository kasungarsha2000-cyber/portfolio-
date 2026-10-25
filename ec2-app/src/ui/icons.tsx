// Small line icons for the input groups and toolbar (decorative; every control also has a text label).
const PATHS = {
  general: 'M4 7h9M17 7h3M4 17h4M12 17h8M15 4.5v5M10 14.5v5',
  annex: 'M5 4.5h10.5A3.5 3.5 0 0 1 19 8v12H8.5A3.5 3.5 0 0 1 5 16.5Z M5 16.5A3.5 3.5 0 0 1 8.5 13H19 M9 8h6',
  geometry: 'M3.5 17.5 17.5 3.5l3 3-14 14Z M7 14l2 2M10 11l2 2M13 8l2 2',
  materials: 'M12 3l8 4.5v9L12 21l-8-4.5v-9Z M4 7.5 12 12l8-4.5M12 12v9',
  loads: 'M6 3v11M3.5 11.5 6 14l2.5-2.5M12 3v11M9.5 11.5 12 14l2.5-2.5M18 3v11M15.5 11.5 18 14l2.5-2.5M3 19h18',
  bars: 'M3 8h18M3 16h18M7 4v16M12 4v16M17 4v16',
  service: 'M3 7q9 12 18 0M3 4v6M21 4v6M12 15v5',
  download: 'M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19h14',
  upload: 'M12 15V4M7.5 8.5 12 4l4.5 4.5M5 19h14',
  reset: 'M4 12a8 8 0 1 0 2.4-5.7M4 4v4.5h4.5',
  document: 'M6.5 3h8l4 4v14h-12Z M14.5 3v4h4 M9.5 12h6M9.5 16h6',
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false" className="ec2-icon">
      <path d={PATHS[name]} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
