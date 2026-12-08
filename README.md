# Kaghaz

Kaghaz reads Pakistani utility bills and university notices and turns them into due
dates, amounts and tasks, and shows where on the page each one was found.

This is a 15-day portfolio build. Day 1 sets up the foundation: Next.js, TypeScript,
Tailwind, linting, formatting and deployment.

## Stack

- Next.js 16 (App Router) with Turbopack
- TypeScript in strict mode
- Tailwind CSS 4
- ESLint (Next.js config) and Prettier (with the Tailwind class sorter)

## Getting started

Requires Node.js 20.9 or newer (see `.nvmrc`).

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000.

## Scripts

| Script                 | What it does                               |
| ---------------------- | ------------------------------------------ |
| `npm run dev`          | Start the dev server                       |
| `npm run build`        | Production build                           |
| `npm run start`        | Serve the production build                 |
| `npm run lint`         | Run ESLint                                 |
| `npm run lint:fix`     | Run ESLint and fix what it can             |
| `npm run typecheck`    | Generate route types and run `tsc`         |
| `npm run format`       | Format every file with Prettier            |
| `npm run format:check` | Check formatting without writing           |
| `npm run check`        | Lint, typecheck and format check in one go |

## Project structure

```
src/
  app/          Routes, layout, global styles and paper tokens
  components/   UI components
  config/       Site-wide settings (name, URLs)
```

## Environment variables

Copy `.env.example` to `.env.local`. Never commit real values; `.env*` files are
ignored by git except the example.

## Roadmap

| Day | Work                                              |
| --- | ------------------------------------------------- |
| 1   | Repo, Next.js, TypeScript, Tailwind, lint, deploy |
| 2   | Design system                                     |
| 3   | CI, Vitest, Playwright                            |
| 4   | Supabase auth, schema, row level security         |
| 5   | Upload and private storage                        |
| 6   | Text extraction from PDFs and images              |
| 7   | AI extraction with a strict schema                |
| 8   | Source verification and an "unknown" state        |
| 9   | Review screen with highlighting                   |
| 10  | Tasks, timeline, Roman Urdu explanations          |
| 11  | Landing page and animation                        |
| 12  | Loading, empty and error states, accessibility    |
| 13  | Accuracy test on 20 to 30 sample documents        |
| 14  | Security review, analytics, user testing          |
| 15  | Fixes, demo video, final README                   |
