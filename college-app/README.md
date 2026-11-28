# Admit — college application organizer

One place for every application: colleges, programs, ED/EA/RD plans, deadlines, a calendar,
essays, and an advisor you can ask about any school.

```bash
cd college-app
node server.js          # http://localhost:3000  (Node 18+, no npm install needed)
```

## Features

- **Sign in with Google**, or continue as a guest (data stays in the browser).
- **Add colleges** from a built-in list of ~60 schools (or add your own): choose your **program/major** and **plan** (ED, ED II, EA, REA, RD, Rolling). A checklist is generated per school.
- **College page**: photo (from Wikipedia, gradient fallback), location + map link, overall acceptance rate, **estimated program acceptance rate**, deadline, test policy / SAT range vs. your scores, tasks, essays, notes, and an **Ask** chat about that school.
- **Overview** (like a Notion table): sortable, inline-editable status, plan, essay progress, priority, supplementals, test-range fit and progress, with a summary footer. Also *By status* (board) and *Checklist* tabs.
- **Calendar**: deadlines, task due dates, typical decision dates, and your own events. Warns if you list more than one binding ED school.
- **Essays**: drafts with word counts, Common App prompts, supplements per college, and **topic ideas generated from your Profile**.
- **Do this next** (Home): missed/imminent deadlines with one-click switch to a later plan, aid forms, and upcoming tasks.
- **List balance**: automatic Reach/Target/Likely tiers with nudges.
- **Aid**: FAFSA/CSS checklist, per-school aid deadlines and net-price links, and a net-cost offer comparison.
- **Export**: calendar `.ics` with reminders; copy a progress summary for a parent or counselor.
- **Profile**: GPA, scores, majors, activities and story; used for score comparisons and essay ideas.

See [RESEARCH.md](RESEARCH.md) for the market research behind these features.

## Configuration (environment variables)

| Variable | Purpose |
| --- | --- |
| `GOOGLE_CLIENT_ID` | Enables Google sign-in + account sync. Create an OAuth *Web* client at console.cloud.google.com and add your site origin (e.g. `http://localhost:3000`) as an authorized JavaScript origin. |
| `ANTHROPIC_API_KEY` | Enables real AI answers in **Ask** and AI essay topic ideas. Without it the app uses an offline advisor built from the data in the app. |
| `PORT`, `DATA_DIR`, `SESSION_SECRET`, `ANTHROPIC_MODEL` | Optional. Signed-in users' data is stored as JSON files in `DATA_DIR` (default `./data`). |

## Honest caveats

- **Common App**: Common App has no public API for student accounts, so essays can't be pulled in automatically. The Essays page makes it quick to paste/upload them instead.
- **Data accuracy**: acceptance rates, SAT ranges, test policies and deadlines in `public/data.js` are approximate and *typical*. Program acceptance rates are heuristic estimates (most colleges don't publish by major). Always confirm on the college's admissions site and update `data.js` each cycle.
- Guest mode and signed-in mode both keep a local copy; signed-in users also sync to the server.
