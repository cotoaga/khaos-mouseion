/**
 * Library taxonomy v1.2 — enums, definitions and derived views.
 *
 * Hand-transcribed from data/library_taxonomy_v1_2.md, which carries over
 * everything it does not mention from data/library_taxonomy_v1_1.md. The
 * documents are canonical; if this file disagrees with them, this file is wrong.
 *
 * Imported by the .mjs build scripts through Node's type stripping (≥ 22.18),
 * so keep the syntax erasable: no enums, no parameter properties.
 */

export const TAXONOMY_VERSION = '1.2';

export type BookType = 'Story' | 'Knowledge' | 'Reference';

/** Type → Category → definition. Membership and enum in one structure. */
export const CATEGORIES: Record<BookType, Record<string, string>> = {
  Story: {
    'Space Opera': 'Galactic scale, civilizations, epic sweep',
    'Hard Science': 'Physics matters, scientifically rigorous',
    'Near Future': "Tomorrow's problems, current +10-50 years",
    Cyberpunk: 'Tech dystopia, corporate control, street level',
    'Classic SF': 'The canon, foundational works',
    'Post-Human': 'Transhumanism, consciousness upload, evolution',
    'High Fantasy': 'Epic worldbuilding, magic systems, quests',
    'Urban Fantasy': 'Modern world + magic',
    Thriller: 'Suspense drives plot, tension as engine',
    Crime: 'Noir, procedural, investigation',
    Comedy: 'Humor is the point',
    'Literary Fiction': 'Character and language over plot',
    'Historical Fiction': 'Past settings, fictional characters',
    'Business Fiction': 'Teaching through narrative',
    Biography: 'Lives as stories',
  },
  Knowledge: {
    Psychology: 'Behavior, cognition, self, mind',
    Neuroscience: 'Brain mechanics, neural systems',
    Consciousness: 'Mind, meditation, altered states',
    Philosophy: 'Western tradition, rational inquiry',
    'Eastern Philosophy': 'Buddhism, Taoism, Vedanta',
    Anthropology: 'Human societies, cultures, development',
    History: 'Past events and periods as analysis',
    Politics: 'Power, governance, geopolitics',
    Economics: 'Markets, money, policy, incentives',
    Organization: 'Org design, change management, teams, scaling',
    'Agile & Lean': 'Methodologies, frameworks, practices',
    Product: 'PM, discovery, roadmaps, what to build',
    Design: 'UI, UX, service design, how users experience',
    Startup: 'Entrepreneurship, growth, building from zero',
    DevOps: 'CI/CD, infrastructure, SRE, platform',
    Leadership: 'Leading people, vision, responsibility',
    Strategy: 'Winning games, competitive dynamics',
    Communication: 'Writing, influence, persuasion, language',
    'Systems Thinking': 'Feedback loops, leverage points, dynamics',
    Complexity: 'Emergence, CAS, Cynefin, adaptive systems',
    Science: 'Physics, cosmology, biology, evolution',
    Math: 'Quantitative method as the subject: statistics, probability, algorithms, formal systems',
    AI: 'Machine intelligence, alignment, AI futures',
    'Computer Science': 'Software craft, architecture, engineering',
    Health: 'Body, nutrition, medicine, wellness',
  },
  Reference: {
    Technical: 'Manuals, programming guides, specifications',
    Business: 'HBR collections, frameworks, quick reference',
    Lifestyle: 'Cooking, travel, hobbies',
  },
};

export const THEMES: Record<string, string> = {
  consciousness: 'Awareness, subjective experience, meditation, altered states',
  creativity: 'Making new things, innovation, artistic process',
  ethics: 'Moral philosophy, right action, responsibility, values',
  'human-behavior': 'How humans act, decide, behave, cognitive biases',
  identity: 'Self, individuation, becoming, personal development',
  'systems-thinking': 'Feedback loops, stocks & flows, leverage points, dynamics',
  complexity: 'Emergence, CAS, nonlinear dynamics, Cynefin',
  emergence: 'Properties arising from interactions, self-organization',
  flow: 'Value streams, process optimization, state of flow',
  chaos: 'Disorder as generative, edge states, VUCA, the ungovernable',
  lean: 'Waste elimination, pull systems, efficiency, continuous improvement',
  'numbers-rule': 'Numerate empiricism: the argument stands or falls on measured quantities. Smil, Rosling, Taleb, Levitin, Silver. Not "contains a chart".',
  'power-dynamics': 'Political power, hierarchy, control, organizational politics',
  strategy: 'Winning, positioning, competitive thinking, game theory',
  influence: 'Persuasion, negotiation, changing minds',
  leadership: 'Leading others, vision, responsibility, coaching',
  civilization: 'Societies, cultures, rise and fall, macro-history',
  'ai-impact': 'Effects of AI on society, work, humanity, alignment',
  'future-scenarios': 'Speculation, forecasting, scenario planning',
  evolution: 'Biological, cultural, technological evolution',
  digital: 'Digital transformation, tech adoption, platform dynamics',
  'business-value': 'Outcomes vs outputs, value streams, ROI thinking',
  'customer-centricity': 'Outside-in thinking, user focus, JTBD, empathy',
  'business-agility': 'Organizational responsiveness, pivot capability, adaptability',
  delivery: 'Getting shit done, CI/CD, shipping, execution',
  agile: 'Iterative, adaptive, responding to change, agile mindset',
  'product-thinking': 'Discovery, validation, product sense, roadmapping',
  'user-experience': 'UX principles, usability, interaction design',
  'design-thinking': 'Empathy, ideation, prototyping, design methods',
  coaching: 'Developing people and teams through questions and reflection rather than instruction. Agile coaching, systemic questioning, solution-focused work.',
  health: 'Physical wellbeing, nutrition, medicine, body optimization',
};

export const METHODOLOGIES = [
  'SAFe', 'Scrum', 'Kanban', 'LeSS', 'XP', 'Lean', 'TOC', 'JTBD', 'OKR', 'Wardley',
  'Design-Thinking', 'DevOps', 'Six-Sigma', 'Agile-Generic', 'Systems-Modeling',
];

export const MEDIUMS = ['Kindle', 'Audible'];

/** The stored columns the derived views read. Plain strings: the CSV may hold strays. */
export interface Classified {
  type: string;
  category: string;
  methodology: string;
  themes: string[];
}

export type Cynefin =
  | 'Clear' | 'Complicated' | 'Complex' | 'Chaotic' | 'Aporetic' | 'Confused' | 'N/A';

/** First match wins. Type, Methodology and Category rules precede theme rules. */
export function deriveCynefin({ type, category, methodology, themes }: Classified): Cynefin {
  if (type === 'Story') return 'N/A';
  if (type === 'Reference' || ['Scrum', 'Six-Sigma'].includes(methodology)) return 'Clear';
  if (
    ['Strategy', 'Science', 'Math', 'Computer Science'].includes(category) ||
    ['Wardley', 'TOC'].includes(methodology)
  ) return 'Complicated';
  if (['Complexity', 'Systems Thinking', 'Organization'].includes(category)) return 'Complex';
  if (['Philosophy', 'Consciousness', 'Eastern Philosophy'].includes(category)) return 'Aporetic';
  // v1.2 states no precedence between theme rules, and its table lists Complex above
  // Chaotic. Kurt ruled on 2026-12-23: chaos first (COT-398).
  if (themes.includes('chaos')) return 'Chaotic';
  if (themes.includes('complexity') || themes.includes('emergence')) return 'Complex';
  return 'Confused';
}

/** `placed`: fired by type, method or shelf. `theme`: by a theme alone. Confused has neither. */
export interface Hit { domain: Exclude<Cynefin, 'N/A'>; reason: string; kind?: 'placed' | 'theme' }

/**
 * Every rule of `deriveCynefin` that fires, in its order: the first hit is its answer.
 * A story is the exception: `deriveCynefin` says N/A, and only its theme rules are reported.
 */
export function cynefinHits({ type, category, methodology, themes }: Classified): Hit[] {
  const story = type === 'Story';
  const hits: Hit[] = [];
  const rule = (kind: Hit['kind'], domain: Hit['domain'], ...reasons: (string | false)[]) => {
    const reason = reasons.filter(Boolean).join(' and ');
    if (reason && !(story && kind === 'placed')) hits.push({ domain, reason, kind });
  };
  const shelf = (...names: string[]) => names.includes(category) && `shelf ${category}`;
  const method = (...names: string[]) => names.includes(methodology) && `method ${methodology}`;
  const theme = (name: string) => themes.includes(name) && `theme ${name}`;

  rule('placed', 'Clear', type === 'Reference' && 'type Reference', method('Scrum', 'Six-Sigma'));
  rule('placed', 'Complicated', shelf('Strategy', 'Science', 'Math', 'Computer Science'), method('Wardley', 'TOC'));
  rule('placed', 'Complex', shelf('Complexity', 'Systems Thinking', 'Organization'));
  rule('placed', 'Aporetic', shelf('Philosophy', 'Consciousness', 'Eastern Philosophy'));
  rule('theme', 'Chaotic', theme('chaos'));
  rule('theme', 'Complex', theme('complexity'), theme('emergence'));
  return hits.length || story ? hits : [{ domain: 'Confused', reason: 'no rule fires' }];
}

export type Face = 'business' | 'delivery' | 'design' | 'complexity';
export type Tetra = Record<Face, number>;

const FACES: Record<Face, { categories: string[]; themes: string[] }> = {
  business: {
    categories: ['Strategy', 'Startup', 'Economics', 'Business'],
    themes: ['business-value', 'strategy', 'numbers-rule'],
  },
  delivery: {
    categories: ['DevOps', 'Agile & Lean'],
    themes: ['delivery', 'lean', 'flow', 'agile'],
  },
  design: {
    categories: ['Design', 'Product'],
    themes: ['design-thinking', 'user-experience', 'customer-centricity', 'product-thinking'],
  },
  complexity: {
    categories: ['Complexity', 'Systems Thinking'],
    themes: ['complexity', 'emergence', 'chaos', 'systems-thinking'],
  },
};

/** Category match 2, each matching theme 1: the signal before it is normalized. */
export function tetraPoints({ category, themes }: Classified): Tetra {
  const score = (face: Face) =>
    (FACES[face].categories.includes(category) ? 2 : 0) +
    themes.filter(t => FACES[face].themes.includes(t)).length;
  return {
    business: score('business'),
    delivery: score('delivery'),
    design: score('design'),
    complexity: score('complexity'),
  };
}

/** The points as shares of their sum. No match → all zero, not 0.25 each. */
export function deriveTetra(book: Classified): Tetra {
  const raw = tetraPoints(book);
  const total = raw.business + raw.delivery + raw.design + raw.complexity || 1;
  return {
    business: raw.business / total,
    delivery: raw.delivery / total,
    design: raw.design / total,
    complexity: raw.complexity / total,
  };
}

/** Why each face has its points, strongest first: "Business, because of theme strategy." */
export function tetraReasons(book: Classified): string {
  const points = tetraPoints(book);
  return (Object.keys(FACES) as Face[])
    .filter(face => points[face] > 0)
    .sort((a, b) => points[b] - points[a])
    .map(face => {
      const themes = book.themes.filter(t => FACES[face].themes.includes(t)).sort();
      const because = [
        FACES[face].categories.includes(book.category) && `shelf ${book.category}`,
        themes.length > 0 && `theme${themes.length > 1 ? 's' : ''} ${themes.join(', ')}`,
      ].filter(Boolean).join(' and ');
      return `${face[0].toUpperCase()}${face.slice(1)}, because of ${because}.`;
    })
    .join(' ');
}

export function splitMedium(medium: string): string[] {
  return medium.split('|').map(m => m.trim()).filter(Boolean);
}
