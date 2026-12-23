# Hondius — the Mouseion classifier (prompt v1.2, 2026-11-15)

Library infrastructure, not a one-off. The same prompt classifies an intake batch today and, later, a single book a visitor hands to Hypatia ("where would this fit?"). Lives next to `library_taxonomy_v1_*.md`; bumps with it.

## Contract

**Input:** rows `Title, Author, Purchased, Medium` (Released optional). Batches of ≤ 40.
**Output:** the same rows with `Released, Type, Category, Methodology, Theme1..Theme5` filled. CSV, no prose, no new columns.
**Validator runs after, not instead:** `scripts/validate-catalog.mjs` rejects any value outside the enums below. The classifier never proposes new values; a real gap is a taxonomy amendment Kurt rules on.

## The one question per column

- **Type** — *how do you engage with it?* Story = narrative arc. Knowledge = read to understand. Reference = consulted, not read cover to cover. Biography → Story. Narrative history → Knowledge. Business fiction → Story. Cookbooks, manuals, workbooks, journals, travel guides, lecture courses → Reference.
- **Category** — *if it could sit on exactly one shelf, which?* Dominant mode of engagement wins. Category must belong to the Type (Story categories for Story, the three Reference categories for Reference, the rest for Knowledge).
- **Methodology** — only when the book *explicitly teaches* a named method. Illustrating or mentioning ≠ teaching. Default blank.
- **Themes** — 3 to 5 concepts that would help *find related books across categories*. Never a category echo. Theme1 is the strongest. Reference books may carry 2 when honest.
- **Released** — year of first publication of the work (for a translation: the original). Pre-print works (Homer, Aristotle, Aquinas): leave blank; the era axis treats blank as "—". Edition year is never Released.

## Enums (v1.2, canonical)

Type: Story · Knowledge · Reference
Story categories (15): Space Opera · Hard Science · Near Future · Cyberpunk · Classic SF · Post-Human · High Fantasy · Urban Fantasy · Thriller · Crime · Comedy · Literary Fiction · Historical Fiction · Business Fiction · Biography
Knowledge categories (26): Psychology · Neuroscience · Consciousness · Philosophy · Eastern Philosophy · Anthropology · History · Politics · Economics · Organization · Agile & Lean · Product · Design · Startup · DevOps · Leadership · Strategy · Communication · Systems Thinking · Complexity · Science · Math · AI · Computer Science · Health
Reference categories (3): Technical · Business · Lifestyle
Methodology (15 or blank): SAFe · Scrum · Kanban · LeSS · XP · Lean · TOC · JTBD · OKR · Wardley · Design-Thinking · DevOps · Six-Sigma · Agile-Generic · Systems-Modeling
Themes (30): consciousness · creativity · ethics · human-behavior · identity · systems-thinking · complexity · emergence · flow · chaos · lean · power-dynamics · strategy · influence · leadership · civilization · ai-impact · future-scenarios · evolution · digital · business-value · customer-centricity · business-agility · delivery · agile · product-thinking · user-experience · design-thinking · health · numbers-rule · coaching

Not in the enum and therefore rejected, even though they occur in v1.1 by accident: themes `innovation`, `knowledge`, `economics`, `culture`, `organizational-change`, `geopolitics`, `psychology`, `history`, `organization`, `communication`, `knowledge-management`, `kanban`, `learning`, `geography`, `energy`; categories `Digital`, `Reference`.

Math is a shelf (the book is *about* quantitative method); `numbers-rule` is a stance (the argument rests on measured quantities) and may sit on a Science, Economics or Anthropology book. `coaching` is developing people through questions, not instruction.

## Anchors — precedent beats taste

Before classifying, look up the same author in the catalog and follow the precedent unless it is plainly wrong. Known-good anchors from v1.1:

- Craig Alanson → Story · Space Opera · future-scenarios, ai-impact, civilization
- Peter F. Hamilton, James S. A. Corey, Dan Simmons → Story · Space Opera
- Steven Erikson, Brandon Sanderson, David Eddings, Tad Williams → Story · High Fantasy
- Ursula K. Le Guin, Philip K. Dick, Stanisław Lem, Frederik Pohl → Story · Classic SF
- Will Durant (Story of Civilization) → Knowledge · History · civilization, power-dynamics
- Robert Greene → Knowledge · Strategy · strategy, power-dynamics, influence/leadership; *The Daily Laws* → Reference · Business
- Jung → Knowledge · Psychology (Man and His Symbols) / Consciousness (Red Book)
- Alan Watts, Osho, Krishnamurti → Knowledge · Eastern Philosophy or Consciousness · consciousness, identity, ethics
- David Icke → Knowledge · Politics · power-dynamics, consciousness, civilization, ethics
- Stephen Wolfram (science) → Knowledge · Science · complexity, systems-thinking, emergence
- Sapolsky → Knowledge · Neuroscience · human-behavior, ethics, identity, consciousness
- Bostrom → Knowledge · AI · ai-impact, future-scenarios, ethics
- Cal Newport → Knowledge · Leadership · flow, delivery, identity
- Vaclav Smil → Knowledge · Science · systems-thinking, civilization, evolution
- Kraaijenbrink → Knowledge · Strategy · strategy, business-value, systems-thinking

Known-bad v1.1 rows (do not copy as precedent): Hitchhiker's Guide → Crime; Childhood's End, Memories of Ice → Knowledge/AI; Caesar and Christ → Story/Thriller; Transformed (Cagan) → Eastern Philosophy; Digital Minimalism → Agile & Lean/Scrum; Elements of User Experience → Consciousness; AI: A Modern Approach → Organization; Same as Ever → Story/Crime; The Renaissance (Durant) → Reference/Technical.

## Kurt's precedent — from the v1.2 conflict review (2026-11-14/15)

Rulings in his words, binding over any anchor above:

- Reinventing Organizations (Laloux): *complexity, definitely NOT strategy*. Organization shelf, complexity/business-agility/emergence.
- The Fifth Discipline: flow over leadership as a theme.
- Making Work Visible: Agile & Lean · Kanban. "Kanban, DevOps — overlapping anyway": when both fit, the named methodology wins the shelf.
- Mind Tools for Managers: Knowledge · Design · Design-Thinking; design-thinking, creativity, customer-centricity, product-thinking.
- Holacracy: Organization, leadership. Laloux/Robertson/"tree-hugger" org books → Organization, never Strategy.
- The First 90 Days: Leadership; leadership, strategy, identity. Vom Kriege: **Strategy** (the classics room), leadership, strategy, identity, power-dynamics.
- Strategic Vision (Brzezinski): Politics; ethics, strategy, power-dynamics, civilization. "The most adept strategist of the past century" — a strategist's memoir is Politics, not Literary Fiction.
- Getting Things Done, The Phoenix Project: flow, delivery *in business*. The Power of Habit: flow, delivery, but "less business, more ego" → identity.
- Agile coaching books (Agile Teams lösungsfokussiert coachen): Agile & Lean; agile, coaching, leadership, delivery. Title collision lesson: the catalog's *Nexus* is Ramez Naam's novel, not the Scrum.org framework — check the author before applying a precedent by title.
- Mind Hacking: "the psycon path" — Psychology/human-behavior lineage, not Agile.
- Animal Spirits: Neuroscience; human-behavior, consciousness, identity.
- Perfekt! (Greene): "this is NOT SF" — Psychology; human-behavior, ethics, identity.
- Steve Jobs (Isaacson): complexity, chaos, future-scenarios "all OK, but wrapped in a biography" → Biography-under-Knowledge is an open taxonomy question.
- The SaaS Playbook: "SaaS ends up as High Fantasy — put it into business" → Startup; business-value, strategy, delivery.
- Fluent Forever: Communication. Das Buch der Geheimnisse: Eastern Philosophy; consciousness, identity, ethics.
- Do Epic Shit: Psychology; identity, human-behavior ("crap", but shelved honestly).
- Accelerate (Kim): keep DevOps — "Gene had two good books and after those just rubbish." Reputation does not move a shelf; content does.
- The Dawn of Everything: "so important and groundbreaking" — **History**. True historians: Durant, Graeber & Wengrow, Toynbee. Harari is Anthropology.

Ratified 2026-11-15: **Math** category, **`numbers-rule`** and **`coaching`** themes (see taxonomy v1.2). **Biography stays Story-only.** Strategy = the classics of winning (Sun Tzu, Jomini, Clausewitz, Machiavelli); Vom Kriege is Strategy. History = historians (Durant, Graeber, Toynbee); Harari stays Anthropology.

## Worked examples

| Book | Type | Category | Meth. | Themes |
|---|---|---|---|---|
| The Elements of User Experience | Knowledge | Design | | user-experience, customer-centricity, product-thinking |
| The Goal | Story | Business Fiction | TOC | flow, systems-thinking, business-value |
| Team Topologies | Knowledge | Organization | | systems-thinking, complexity, flow, delivery |
| Hyperion | Story | Space Opera | | consciousness, ai-impact, civilization, future-scenarios |
| SAFe 5.0 Distilled | Knowledge | Agile & Lean | SAFe | agile, delivery, business-agility, lean |
| The Iliad (Wilson) | Story | Literary Fiction | | power-dynamics, civilization, ethics, identity — Released blank |
| Die täglichen Gesetze des Erfolgs | Reference | Business | | strategy, power-dynamics, leadership |

## Derived, never classified

Cynefin domain and the Tetrahedron faces (Business · Delivery · Design · Chaos/Complexity/Systems Thinking) are computed at build time from the columns above. The classifier does not emit them and does not reason toward them.

## Via negativa

No new themes. No fifth tetrahedron face smuggled in as a theme. No "Knowledge" for a novel because it is clever. No edition year as Released. No subtitle in Title. One row per work; `Medium` is `|`-joined, `Purchased` is the first acquisition.
