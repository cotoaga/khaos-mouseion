# Library Taxonomy v1.2

**One row per work. Numbers rule. Strategy is a room with a dress code.**
*2026-11-15 — supersedes v1.1 (2025-12-12). Only the deltas are spelled out; everything not mentioned carries over from v1.1 unchanged.*

---

## Changes from v1.1

| Dimension | v1.1 | v1.2 | Change |
|---|---|---|---|
| Row identity | one row per acquisition | **one row per work** | duplicates collapsed (1,464 rows → 1,268 works), `Medium` multi-valued |
| Medium | single value | `Kindle` · `Audible` · `Kindle\|Audible` | pipe-joined; `Purchased` = first acquisition |
| Categories | 43 | **44** | + **Math** (Knowledge) |
| Themes | 28 | **30** | + `numbers-rule`, + `coaching` |
| Tetrahedron faces | Customer Centricity · Business Value · Complexity · Delivery | **Business · Delivery · Design · Chaos/Complexity/Systems Thinking** | renamed; weighted, not single-valued |
| Cynefin | Clear · Complicated · Complex · Chaotic · Aporetic · N/A | + **Confused** | Confused = Knowledge book matching no rule; N/A reserved for Story |
| Precedence | "strongest match" | **Category wins** | explicit, single-valued |
| Enum discipline | descriptive | **enforced** | the build rejects any value outside this document |

---

## Row identity (new)

A *work* is one title by one author, whatever the edition or medium. If it was bought twice, it is one row: `Medium` lists every medium it exists in, `Purchased` keeps the earliest date. Reading a book *and* listening to it is a signal, not a duplicate.

Match on normalized title and author, never title alone. (*Nexus* is Ramez Naam's novel and also a Scrum framework.)

---

## Category — the one addition

### Math (Knowledge · Systems & Science)

| Category | Description | Test question | Example books |
|---|---|---|---|
| **Math** | Quantitative method as the subject: statistics, probability, algorithms, formal systems | "Is the book *about* the numbers, not merely using them?" | Algorithms to Live By, The Signal and the Noise, Factfulness, A Field Guide to Lies and Statistics, Quantum Models of Cognition, the Wolfram Language |

Math is the shelf. The *stance* that numbers are the arbiter is a theme (below), so Smil stays in Science and Taleb in Economics and both are still found.

Knowledge categories are now 26; Systems & Science holds six: Systems Thinking · Complexity · Science · **Math** · AI · Computer Science.

---

## Themes — two additions

| Theme | Domain | Definition |
|---|---|---|
| `numbers-rule` | Systems & Complexity | Numerate empiricism: the argument stands or falls on measured quantities. Smil, Rosling, Taleb, Levitin, Silver. Not "contains a chart". |
| `coaching` | Business & Delivery | Developing people and teams through questions and reflection rather than instruction. Agile coaching, systemic questioning, solution-focused work. |

Both existed as leaks in v1.1 (`coaching` twice, `energy`/`knowledge`/`innovation` as cousins) and earned their place in the conflict review. The other fifteen strays (`innovation`, `knowledge`, `economics`, `culture`, `organizational-change`, `geopolitics`, `psychology`, `history`, `organization`, `communication`, `knowledge-management`, `kanban`, `learning`, `geography`, `energy`) remain rejected: each either echoes a category or had no discriminating power.

Themes are 30.

---

## Shelf rulings from the v1.2 conflict review

Binding precedent; the classifier prompt carries the full list.

- **Strategy** is the room of the classics of winning: Sun Tzu, Jomini, Clausewitz, Machiavelli, Greene, Rumelt. *Vom Kriege* is Strategy, not Leadership. Management fashion does not get in: Laloux and Robertson are **Organization** ("complexity, definitely NOT strategy").
- **History** is for historians: Durant, Graeber & Wengrow, Toynbee. Harari stays **Anthropology**. The canon/popular distinction is real but is not a column — it is a reading‑order annotation, owner tier, chambered.
- **Biography** stays a Story category. A Knowledge book "wrapped in a biography" (Isaacson's *Jobs*) is shelved by its ideas; the Type question already decides.
- Agile coaching books are **Agile & Lean** with `coaching`; "the psycon path" (behavior, persuasion) is **Psychology**.
- Reputation does not move a shelf; content does (*Accelerate* stays DevOps).

---

## Derived views — v1.2 wording

### Tetrahedron of Digitization (weighted)

Four faces: **Business · Delivery · Design · Chaos/Complexity/Systems Thinking**. Every book gets four weights that sum to 1 (Category match counts 2, each matching theme 1, then normalized). A face shows from 0.25. A book with two faces ≥ 0.25 sits on an **edge** (six edges); the edges are shelves in their own right (Design × Delivery: "how users experience it, shipped reliably").

| Face | Category match | Theme match |
|---|---|---|
| Business | Strategy, Startup, Economics, Business (Ref) | `business-value`, `strategy`, `numbers-rule` |
| Delivery | DevOps, Agile & Lean | `delivery`, `lean`, `flow`, `agile` |
| Design | Design, Product | `design-thinking`, `user-experience`, `customer-centricity`, `product-thinking` |
| Chaos/Complexity/Systems Thinking | Complexity, Systems Thinking | `complexity`, `emergence`, `chaos`, `systems-thinking` |

`leadership` carries no face and lands interior: Business, Delivery and Complexity, zero Design. That is the model working.

### Cynefin (single-valued, Category wins)

| Domain | Rule |
|---|---|
| Clear | Type = Reference, or Methodology ∈ {Scrum, Six‑Sigma} |
| Complicated | Category ∈ {Strategy, Science, **Math**, Computer Science}, or Methodology ∈ {Wardley, TOC} |
| Complex | Category ∈ {Complexity, Systems Thinking, Organization}, or `complexity`/`emergence` in themes |
| Chaotic | `chaos` in themes |
| Aporetic | Category ∈ {Philosophy, Consciousness, Eastern Philosophy} |
| **Confused** | Type = Knowledge and no rule above matches — the to‑classify queue, shown honestly at the center |
| N/A | Type = Story |

Precedence when several rules match: the Category rule wins over theme rules; among Category rules the table order wins.

---

## Build contract

`scripts/build-pinakes.mjs` v1.2 reads `library_enriched_v1_2.csv`, splits `Medium` on `|`, keeps `Type` and `Methodology`, derives Cynefin and the four tetrahedron weights, emits the definitions above as `taxonomy.json` for the pages, and **fails the build** on any value outside this document. Hondius (`classify-prompt.md`) classifies against the same enums; the validator is the referee for both.

---

## Version History

| Version | Date | Changes |
|---|---|---|
| 0.1 | Pre‑2023 | Original mental cathedral (Realm/Domain split) |
| 0.2 | 2023–2024 | Flattened to CSV, hierarchy lost, 163 values |
| 1.0 | 2025‑12‑10 | Phoenix rises: 3 Types, 37 Categories, 26 Themes |
| 1.1 | 2025‑12‑12 | Exploded Organization: 3/43/28 + Methodology + Derived Views |
| **1.2** | **2026‑11‑15** | **One row per work; Math; `numbers-rule`, `coaching`; tetrahedron renamed and weighted; Cynefin gains Confused; enums enforced; conflict‑review precedent** |

---

*"Simplify structure, enrich connections. Derive what you can, store what you must. And check the author before the title."*
