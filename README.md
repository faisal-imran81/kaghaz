# Kaghaz

Kaghaz reads Pakistani utility bills and university notices and turns them into due
dates, amounts and tasks, and shows where on the page each one was found.

This is a 15-day portfolio build. So far: the project foundation (Day 1), the design
system (Day 2) and automated checks on every push (Day 3). Deployment happens at the end of the build.

## Stack

- Next.js 16 (App Router) with Turbopack
- TypeScript in strict mode
- Tailwind CSS 4
- ESLint (Next.js config) and Prettier (with the Tailwind class sorter)

## Getting started

Requires Node.js 24.15 or newer (`.nvmrc` pins it); the test tools need it.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000.

## Scripts

| Script                 | What it does                                            |
| ---------------------- | ------------------------------------------------------- |
| `npm run dev`          | Start the dev server                                    |
| `npm run build`        | Production build                                        |
| `npm run start`        | Serve the production build                              |
| `npm run lint`         | Run ESLint                                              |
| `npm run lint:fix`     | Run ESLint and fix what it can                          |
| `npm run typecheck`    | Generate route types and run `tsc`                      |
| `npm run format`       | Format every file with Prettier                         |
| `npm run format:check` | Check formatting without writing                        |
| `npm run test`         | Run the unit tests once                                 |
| `npm run test:watch`   | Run the unit tests on every save                        |
| `npm run test:e2e`     | Run the browser tests (starts the dev server if needed) |
| `npm run check`        | Lint, typecheck, format check and unit tests            |

## Testing

- **Unit tests** use Vitest and Testing Library. They sit next to the code they test
  as `*.test.ts(x)`. They run in the UTC+14 time zone on purpose, so any date that
  drifts away from Pakistan time fails.
- **Browser tests** use Playwright in `e2e/`, on a desktop and a mobile screen. They
  check each page, the 404 page, sideways scrolling, keyboard focus and WCAG 2.2 AA
  with axe.

The first time, install the browser with `npx playwright install chromium`.

## Continuous integration

Every push to `main` and every pull request runs `.github/workflows/ci.yml` on
GitHub Actions in two parallel jobs:

1. Lint, typecheck, format check, unit tests and a production build.
2. A production build tested end to end with Playwright. If it fails, the HTML report
   is uploaded to the run for seven days.

## Project structure

```
src/
  app/            Routes, layout, global styles and design tokens
  app/design/     Living reference for the design system
  components/ui/  Reusable components: buttons, fields, stamps, notices, sheets
  components/     Larger, Kaghaz-specific pieces
  config/         Site-wide settings (name, URLs)
  lib/            Helpers: class merging, rupee and date formatting
e2e/              Playwright browser tests
.github/          CI workflow
```

## Design system

Run the app and open `/design` to see every token and component.

- **Paper and ink.** A faintly green paper background, ballpoint-blue text.
- **Colour means something.** Red for money due, deadlines and errors; green for values
  found on the page; amber for values you should check; dashed grey for "not found".
- **Type.** Literata for headings, Public Sans for the interface and figures, Noto
  Nastaliq Urdu for the name. A 1.25 scale on a 16px base.
- **Accessible by default.** Every text colour passes WCAG AA, focus is always visible,
  and motion is turned off for people who ask for reduced motion.

## Environment variables

Copy `.env.example` to `.env.local`. Never commit real values; `.env*` files are
ignored by git except the example.

## Roadmap

| Day | Work                                           |
| --- | ---------------------------------------------- |
| 1   | Repo, Next.js, TypeScript, Tailwind, lint      |
| 2   | Design system                                  |
| 3   | CI, Vitest, Playwright                         |
| 4   | Supabase auth, schema, row level security      |
| 5   | Upload and private storage                     |
| 6   | Text extraction from PDFs and images           |
| 7   | AI extraction with a strict schema             |
| 8   | Source verification and an "unknown" state     |
| 9   | Review screen with highlighting                |
| 10  | Tasks, timeline, Roman Urdu explanations       |
| 11  | Landing page and animation                     |
| 12  | Loading, empty and error states, accessibility |
| 13  | Accuracy test on 20 to 30 sample documents     |
| 14  | Security review, analytics, user testing       |
| 15  | Fixes, demo video, final README                |
