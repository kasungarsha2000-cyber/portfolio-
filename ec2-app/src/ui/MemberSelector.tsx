// Member tiles. Slab, beam and column are released; the others show what is coming.
export type MemberId = 'slab' | 'beam' | 'column';

const MEMBERS: { id: string; name: string; active: boolean; icon: string }[] = [
  { id: 'slab', name: 'Slab', active: true, icon: 'M3 15 L17 9 L29 13 L15 19 Z M3 15 v3 L15 22 v-3 M15 22 L29 16 v-3' },
  { id: 'beam', name: 'Beam', active: true, icon: 'M3 11 h26 v7 H3 Z M7 18 l-3 5 h6 Z M25 18 l-3 5 h6 Z' },
  { id: 'column', name: 'Column', active: true, icon: 'M12 3 h8 v26 h-8 Z M9 3 h14 M9 29 h14' },
  { id: 'footing', name: 'Footing', active: false, icon: 'M13 3 h6 v15 h-6 Z M4 18 h24 v8 H4 Z' },
  { id: 'wall', name: 'Wall', active: false, icon: 'M7 4 h18 v24 H7 Z M7 12 h18 M7 20 h18' },
  { id: 'pile-cap', name: 'Pile cap', active: false, icon: 'M4 8 h24 v9 H4 Z M9 17 v12 M16 17 v12 M23 17 v12' },
  { id: 'stair', name: 'Stair', active: false, icon: 'M4 27 h6 v-5 h6 v-5 h6 v-5 h6 v-5' },
  { id: 'corbel', name: 'Corbel', active: false, icon: 'M7 3 h7 v26 H7 Z M14 10 h12 v5 L14 23' },
];

export function MemberSelector({ value, onSelect }: { value: MemberId; onSelect: (m: MemberId) => void }) {
  return (
    <nav className="ec2-members" aria-label="Structural member">
      <ul>
        {MEMBERS.map((m) => {
          const current = m.active && m.id === value;
          return (
            <li key={m.id}>
              <button
                type="button"
                className={`ec2-member${current ? ' is-active' : ''}`}
                aria-pressed={m.active ? current : undefined}
                disabled={!m.active}
                onClick={() => m.active && onSelect(m.id as MemberId)}
              >
                <svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true" focusable="false">
                  <path d={m.icon} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
                </svg>
                <span className="ec2-member-name">{m.name}</span>
                {!m.active && <span className="ec2-member-soon"><span className="ec2-visually-hidden">Coming </span>soon</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
