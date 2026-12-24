import type { Hit } from '@/lib/taxonomy';

/** Field and where its name stands, in a 400 × 400 box. The hook between Clear and Chaotic is the cliff. */
const FIELDS: { domain: Hit['domain']; d: string; x: number; y: number; size?: number }[] = [
  { domain: 'Complex', x: 92, y: 96, d: 'M0,0 L200,0 C185,60 215,110 200,152 L200,200 L152,200 C110,212 60,188 0,200 Z' },
  { domain: 'Complicated', x: 308, y: 96, d: 'M200,0 L400,0 L400,200 C340,212 290,188 248,200 L200,200 L200,152 C215,110 185,60 200,0 Z' },
  { domain: 'Chaotic', x: 92, y: 306, d: 'M0,200 C60,188 110,212 152,200 L200,200 L200,248 C190,290 215,320 205,345 L224,353 C211,370 205,385 200,400 L0,400 Z' },
  { domain: 'Clear', x: 312, y: 306, d: 'M400,200 L400,400 L200,400 C205,385 211,370 224,353 L205,345 C215,320 190,290 200,248 L200,200 L248,200 C290,188 340,212 400,200 Z' },
  { domain: 'Aporetic', x: 179, y: 179, size: 13, d: 'M150.5,249.5 A70,70 0 0 1 249.5,150.5 Z' },
  { domain: 'Confused', x: 221, y: 221, size: 13, d: 'M249.5,150.5 A70,70 0 0 1 150.5,249.5 Z' },
];

/** A deliberate placement, a theme's hint, or no rule at all. */
const GRADES = { placed: 0.85, theme: 0.55, none: 0.25 };

/** "Chaotic, because of theme chaos. Also firing: Complex (theme complexity)." */
function sentence(hits: Hit[], story: boolean): string {
  const [first] = hits;
  if (first.domain === 'Confused') return 'No rule fires for this book.';
  const reasons = (domain: string) => hits.filter(hit => hit.domain === domain).map(hit => hit.reason).join(' and ');
  if (story) {
    const through = [...new Set(hits.map(hit => hit.domain))].map(domain => `${domain} (${reasons(domain)})`);
    return `A story. Its themes move through ${through.join(' and ')}.`;
  }
  const others = [...new Set(hits.map(hit => hit.domain))].filter(domain => domain !== first.domain);
  const also = others.map(domain => `${domain} (${reasons(domain)})`).join(', ');
  return `${first.domain}, because of ${reasons(first.domain)}.${also && ` Also firing: ${also}.`}`;
}

/** One colour; only opacity speaks. `hits` must not be empty: then there is no map. */
export function CynefinMap({ hits, story }: { hits: Hit[]; story: boolean }) {
  const said = sentence(hits, story);
  // The first hit's domain shows at its grade, any other that fires at half of its own.
  const opacity = (domain: Hit['domain']) => {
    const grades = hits.filter(hit => hit.domain === domain).map(hit => GRADES[hit.kind ?? 'none']);
    return grades.length ? Math.max(...grades) / (domain === hits[0].domain ? 1 : 2) : 0.06;
  };
  return (
    <div>
      <svg viewBox="0 0 400 400" role="img" aria-label={said}>
        <title>{said}</title>
        {FIELDS.map(({ domain, d, size }) => (
          <g key={domain}>
            {/* The centre lies on the four fields: without a floor they would shine through it. */}
            {size && <path d={d} fill="var(--lib-ground)" />}
            <path d={d} fill="var(--lib-shelf)" fillOpacity={opacity(domain)} stroke="var(--lib-ground)" strokeWidth={3} />
          </g>
        ))}
        {FIELDS.map(({ domain, x, y, size = 16 }) => (
          <text key={domain} x={x} y={y} fontSize={size} fill={opacity(domain) > 0.6 ? 'var(--lib-ground)' : 'var(--lib-text)'}>
            {domain.toUpperCase()}
          </text>
        ))}
      </svg>
      <p className="mono">{said}</p>
    </div>
  );
}
