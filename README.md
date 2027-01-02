# Kaghaz

Kaghaz reads Pakistani utility bills and university notices and turns them into due
dates, amounts and tasks, and shows where on the page each one was found.

This is a 15-day portfolio build. So far: the project foundation (Day 1), the design
system (Day 2), automated checks on every push (Day 3), and accounts with private
data enforced by the database (Day 4). Deployment happens at the end of the build.

## Stack

- Next.js 16 (App Router) with Turbopack
- TypeScript in strict mode
- Tailwind CSS 4
- ESLint (Next.js config) and Prettier (with the Tailwind class sorter)
- Supabase: Postgres, Auth, Storage and row level security, via `@supabase/ssr`
- unpdf (PDF.js) for text inside PDFs, and Tesseract.js for OCR on photos and scans

## Getting started

Requires Node.js 24.15 or newer (`.nvmrc` pins it) and Docker for local Supabase.

```bash
npm install
npm run db:start          # local Postgres and Auth in Docker; prints the keys
cp .env.example .env.local
# paste API_URL and the publishable key from `npx supabase status` into .env.local
npm run dev
```

Open http://localhost:3000.

## Scripts

| Script                 | What it does                                        |
| ---------------------- | --------------------------------------------------- |
| `npm run dev`          | Start the dev server                                |
| `npm run build`        | Production build                                    |
| `npm run start`        | Serve the production build                          |
| `npm run lint`         | Run ESLint                                          |
| `npm run lint:fix`     | Run ESLint and fix what it can                      |
| `npm run typecheck`    | Generate route types and run `tsc`                  |
| `npm run format`       | Format every file with Prettier                     |
| `npm run format:check` | Check formatting without writing                    |
| `npm run test`         | Run the unit tests once                             |
| `npm run test:watch`   | Run the unit tests on every save                    |
| `npm run test:e2e`     | Build, start on port 3100 and run the browser tests |
| `npm run check`        | Lint, typecheck, format check and unit tests        |
| `npm run eval`         | Measure accuracy on sample documents, with Groq     |
| `npm run ios:sync`     | Point the iPhone app at the live site and sync it   |
| `npm run ios:dev`      | Point the iPhone app at `localhost:3000` and sync   |
| `npm run ios:open`     | Open the iPhone project in Xcode                    |

## Database and accounts

The schema lives in `supabase/migrations/`. Four tables, all owned by one user per row:

- `documents`: a bill or notice the user uploaded
- `document_pages`: the text read from each page, line by line
- `extracted_fields`: one value found on a document, with its status
  (`verified`, `review` or `unknown`) and the text it came from
- `tasks`: something to do, usually by a date on a document

**Privacy is enforced by Postgres, not by the app.** Row level security lets a signed-in
user read and change only their own rows, and gives signed-out visitors nothing. Two
more rules live in the database:

- A value or task can only point at a document owned by the same user.
- A value can never be marked `verified` without the text it was read from, and a value
  that was not found is stored as `unknown` with no guess.

`supabase/tests/database/rls.test.sql` proves this with 26 pgTAP checks, and a browser
test signs in as two people to confirm one never sees the other's documents.

### Uploaded files

Files go to a private Storage bucket called `documents`, at
`<user id>/<document id>/original.<ext>`. The bucket itself accepts only PDF, JPG, PNG
and WebP up to 10 MB, and its policies let a user touch only their own folder. The app
checks the same limits three times:

1. In the browser, before upload, by size and by the file's first bytes, so a text
   file renamed to `.pdf` is refused.
2. In Storage, by the bucket's type and size limits.
3. On the server, which reads the stored file's first bytes again before saving the
   document row, and deletes the file if anything is off.

Files are never public. Opening one goes through `/documents/<id>/file`, which checks
the row under row level security and redirects to a link that expires after 60
seconds. `supabase/tests/database/storage.test.sql` covers the bucket and its
policies, and browser tests confirm one person cannot upload into, open or delete
another person's files.

### Reading the text

After an upload, the server reads the file's text in the background (with Next.js
`after`) while the document page shows "Reading" and refreshes itself.

- **PDFs that carry text**, such as bills downloaded from a utility's website, give
  their text exactly. Runs of text are put back into reading order, line by line.
- **Photos and scanned pages** go through OCR with Tesseract.js. The English data
  ships inside the `@tesseract.js-data/eng` package, so nothing is downloaded at run
  time and no API key is needed. Photos are turned upright from their EXIF, put on
  white and scaled to a size OCR reads well first. Lines OCR was unsure about are
  marked "Check this".
- Each page is stored in `document_pages` with its lines and where each line sits on
  the page, so later steps can point at the exact place a value came from.
- Only the first 5 pages are read. A photo whose header claims more than 50 million
  pixels is refused before it is decoded, so a small file cannot exhaust memory.
- When nothing can be read, the document is marked failed with a reason (`no_text`,
  `too_large` or `unreadable`) and the page says what to do, with a button to try
  again. A read that never finishes can be restarted after five minutes.

The background read uses the user's own access token and never refreshes it, so row
level security applies to it exactly as to the user. `supabase/tests/database/pages.test.sql`
checks that the text stays private and cannot be edited, only replaced.

### Finding the values

Once the text is saved, the same background job sends it to `openai/gpt-oss-120b` on
Groq to find six values: the amount due, the due date, the amount after the due date, who
issued it, the reference number and the period it covers. It also names the document
type, such as an electricity bill or an exam notice.

- **Strict schema.** The Zod schema goes to Groq as a strict JSON schema, so the model
  can only answer in that shape, and the server checks it again with Zod. So
  every field is either found, with its value, page, line and the exact line it came
  from, or not found with everything empty.
- **No guessing.** The prompt tells the model to leave a value out rather than infer it,
  and treats the document's text as data, never as instructions.
- If Groq cannot be reached or answers outside the schema, the page says so and
  offers "Look for the values again". The text is kept either way.

`supabase/tests/database/fields.test.sql` checks that values can only be saved for a
document whose text is ready, by the job that holds the current ticket.

### Checking every value against the page

The model's answer is never shown as it is. `src/lib/fields/normalize.ts` and
`src/lib/fields/verify.ts` check each value against the line it points at, in code,
without asking the model again. Each value ends in one of three states:

| State                       | When                                                                                                                                                                                        |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `verified`, "Found on page" | Kaghaz can see the value written on its line: the same amount (`Rs. 3,796/-` is 3796), the same date (`18-DEC-26` is 2026-12-18), the same text                                             |
| `review`, "Check this"      | The line says something else, the line holds more than one amount, OCR was unsure of the line, the late amount is below the amount due, or the due date is more than a year away from today |
| `unknown`, "Unknown"        | Not on the document, not a clear amount or date, or pointing at a line that does not exist. Nothing is guessed in its place                                                                 |

Every value to check or not found keeps its reason in `extracted_fields.check_reason`,
and the page says it in plain words under the value. When the amount or the due
date is missing, a notice at the top says so. The database refuses a `verified`
value with a reason, or a reason that does not fit the state
(`supabase/tests/database/checks.test.sql`).

### The review screen

`/documents/<id>/review` puts a picture of the page next to the values. Each value's
line is marked on the picture like a highlighter: green where Kaghaz saw the value,
amber where it needs a check. Picking a value marks its line heavily and turns to its
page. On a phone the picture is zoomed in so the small print is readable.

- **Pictures.** When a document is read, each page is also drawn as a JPEG
  (`src/lib/extraction/preview.ts`): PDFs page by page, photos turned upright from their
  EXIF exactly as for OCR, so the stored line boxes land on the right words. They are
  stored next to the file under `<user id>/<document id>/pages/<read>/`, in a folder per
  read so an older read can never overwrite a newer one, and shown through links that
  expire after 15 minutes. If no picture can be made, the page's text is shown instead.
- **Answers.** For each value the person says it is right, corrects it, or says it is
  not on their copy. A value Kaghaz did not find can be typed in from the paper copy.
  Corrections are checked on the server in the same format as found values. Every
  answer is saved at once and can be undone.
- **What was found is never overwritten.** The answer is stored beside it
  (`person_choice`, `person_value`, `confirmed_at`), so the record always shows both.
  Nobody can insert, change or delete a value directly: values are written only by
  `save_document_fields` and `decide_field`, which check that the document belongs to
  the caller. `decide_field` saves an answer and marks the document "Checked by you"
  once every value has one, or sends it back for review when one is undone. The
  database also checks that a typed amount is whole rupees and a typed date is a date
  (`supabase/tests/database/review.test.sql`).

### Tasks and the timeline

Once every value on a document is checked, `decide_field` makes one task for it in the
same transaction: "Pay the electricity bill", with the amount and due date as the
person confirmed them. Kaghaz never makes a task from values nobody has checked.

- **One task per document.** Checking it again updates the same task and keeps it
  ticked off if it was. While the person changes their answers, the task stays off the
  timeline. Deleting the document deletes its task.
- **Tasks typed by hand.** People can add their own with a title and a date. The
  database lets them write only those two columns and `done_at`, so a typed task can
  never pass for one made from a document (`supabase/tests/database/tasks.test.sql`).
- **The timeline.** `/timeline` sorts open tasks into late, today, the next 7 days,
  later and no date, counted in Pakistan time, with the last ten done at the bottom.

### Plain explanations

Under the values, **In simple words** explains the document in a few sentences:

> This is an electricity bill from LESCO. Pay Rs 8,450 by 24 December 2026. 10 days
> are left. After that it is Rs 9,295, which is Rs 845 more.

It is built from the values alone (`src/lib/explain/plain-words.ts`), not by the AI, so
it can only say what the values say, and it says plainly when the amount or date is
missing.

**Also on this document** holds up to three short notes the AI writes about anything
else on the page, such as where to pay or what happens if two bills go unpaid. Each
note names its line and is shown with that line's text. Kaghaz drops a note whose line
does not exist, whose amounts or dates are not on that line, or that is not written in
Latin letters (`src/lib/fields/notes.ts`).

| Script             | What it does                                  |
| ------------------ | --------------------------------------------- |
| `npm run db:start` | Start local Supabase                          |
| `npm run db:stop`  | Stop it                                       |
| `npm run db:reset` | Rebuild the local database from migrations    |
| `npm run db:test`  | Run the database privacy and integrity tests  |
| `npm run db:types` | Regenerate TypeScript types from the database |

### The landing page

The home page tells the story of one bill. When it opens, a fee challan, a date sheet
and an electricity bill land on the desk, and a marker strokes the due date and the
amount. That entrance is plain CSS, so it plays before any JavaScript loads.

**How Kaghaz reads a bill** is scroll-driven, with GSAP and ScrollTrigger
(`src/components/landing/reading-story.tsx`). The section pins while you scroll and the
scroll position plays the story, so scrolling back plays it backwards: the bill is
framed and scanned, each value is marked, flies to its row on a slip and gets its
stamp, then the due date becomes a task with the bill explained in plain words.

The stage is laid out in its finished state and the animation starts from there, so
people who ask for reduced motion, short screens and browsers without JavaScript see
the whole picture at once, with no pinning.

### Hosted project settings

Migrations reach the hosted project through the Supabase GitHub integration. Auth
settings do not, so set these once in the dashboard:

- **Authentication > URL Configuration:** site URL and the redirect URL
  `<site>/auth/confirm`
- **Authentication > Providers > Email:** minimum password length 8, letters and digits

A free Supabase project is paused after a week without use, which takes the app down.
Vercel Cron calls `/api/keep-awake` once a day (`vercel.json`) to ask the database one
cheap question. It answers only requests that carry `CRON_SECRET`, set in the Vercel
project's production environment.

## iPhone app

`ios/` is an Xcode project made with [Capacitor](https://capacitorjs.com). It is a
native shell around the web app: reading bills, signing in and saving all happen on
the server, so the shell opens the server's pages (on the timeline) and adds what a
phone app needs:

- the launch screen and app icon, in light, dark and tinted versions, drawn by
  `node scripts/ios-assets.mjs`
- swipe from the left edge to go back, and paper-coloured edges behind the page
  (`ios/App/App/CapacitorView.swift`)
- pages kept clear of the notch and home indicator with `env(safe-area-inset-*)`, a
  frosted strip under the status bar, and a refresh when the app comes back to the
  front (`src/components/app/native-shell.tsx`, which loads no app code in a browser)
- a calm page inside the app when the server cannot be reached (`native/www/offline.html`)
- the camera and photo prompts in plain words, and a privacy manifest that declares
  the email address, photos and documents it keeps, with no tracking

The project is ready for the App Store (bundle id `app.kaghaz`, encryption answer,
privacy manifest, opaque 1024 px icon), but it is not submitted.

To run it in the Simulator, with Xcode installed and the dev server running:

```bash
npm run ios:dev     # point the app at http://localhost:3000
npm run ios:open    # then press Run (the play button) in Xcode
```

Run `npm run ios:sync` before building for a real phone or for release, so the app
opens the live site again.

## Testing

- **Unit tests** use Vitest and Testing Library. They sit next to the code they test
  as `*.test.ts(x)`. They run in the UTC+14 time zone on purpose, so any date that
  drifts away from Pakistan time fails.
- **Browser tests** use Playwright in `tests/e2e/`, on a desktop and a mobile screen. They
  check each page, the 404 page, sideways scrolling, keyboard focus, uploads and the
  files they refuse, reading text from PDFs, scans and sideways photos, and WCAG 2.2
  AA with axe. Test files are built in memory in
  `tests/fixtures/files.ts`, so no real bill is kept in the repo.
- They run against a production build on port 3100, next to a small fake Groq API
  (`tests/e2e/support/fake-groq.mts`) on port 4599. It answers in the same schema
  from the test bills, so the tests need no key and spend nothing.

The first time, install the browser with `npx playwright install chromium`.

### Accuracy

`npm run eval` measures how well Kaghaz reads, with the real model on Groq. It runs
24 sample documents (`eval/corpus.ts`) through the same steps as an upload: reading
the text (OCR for scans and photos), asking the model, and checking each value
against its line. The samples cover electricity, gas, water and internet bills, fee
challans, a date sheet and admission, scholarship and class notices, as PDFs with
text, scans and phone photos that are turned, blurred, grainy or faded. Every name
and number in them is made up.

Each value is scored as right, rightly not found, missed, wrong or invented. The
number that matters most is how many wrong or invented values were still stamped
"Found on page", because those are the ones the person is not asked to check. The
latest results are in [`eval/REPORT.md`](eval/REPORT.md).

```bash
GROQ_API_KEY=... npm run eval   # about 15 minutes on Groq's free tier
```

It makes real API calls, so it is not part of `npm test` or CI. The scoring itself
is unit tested and runs with the other tests.

## Continuous integration

Every push to `main` and every pull request runs `.github/workflows/ci.yml` on
GitHub Actions in two parallel jobs:

1. Lint, typecheck, format check, unit tests and a production build.
2. Local Supabase in Docker, the row level security tests, a check that the generated
   database types match the schema, then a production build tested end to end with
   Playwright. If it fails, the HTML report is uploaded to the run for seven days.

## Project structure

```
src/
  app/                    Routes (pages, server actions, route handlers) and global styles
    (auth)/               Sign in and sign up
    auth/confirm/         Email link landing
    documents/            Document list, upload, document page and file links
    timeline/             Tasks by due date, and adding your own
    design/               Living reference for the design system
    page.tsx              The landing page
  components/
    ui/                   Reusable pieces: buttons, fields, stamps, notices, sheets
    app/                  App chrome: the signed-in header
    auth/                 The sign-in and sign-up form
    documents/            Upload form, document slip, reading status, found values
      review/             The review screen: page picture with marks, one row per value
    tasks/                The timeline, task buttons and the add-a-task form
    landing/              The landing page: paper stack, reading story, sections
  lib/
    documents/            Upload rules, storage paths, reading a document, labels
    fields/               The values schema, the prompt, the Groq call and its checks
    explain/              The plain explanation of a document
    tasks/                Sorting tasks into the timeline's groups
    extraction/           Reading text from PDFs and images (PDF text, OCR, layout)
    supabase/             Supabase clients, session proxy and generated types
    auth/                 Safe redirects and sign-in messages
    cn.ts, format.ts      Class merging; rupee and date formatting
  config/                 Site-wide settings (name, URLs)
  types/                  Type declarations for packages that ship none
  proxy.ts                Refreshes the session and guards private pages
supabase/
  migrations/             Database schema, one file per change
  tests/database/         pgTAP tests for privacy and integrity
eval/                     The accuracy eval: sample documents, scoring and the report
tests/
  e2e/                    Playwright browser tests, with sign-in, Supabase and fake Groq helpers
  fixtures/               Bills, scans and photos built in memory for tests
  setup.ts                Vitest setup
.github/workflows/        CI
```

## Design system

Run the app and open `/design` to see every token and component.

- **Paper and ink.** A faintly green paper background, ballpoint-blue text.
- **Colour means something.** Red for money due, deadlines and errors; green for values
  found on the page; amber for values you should check; dashed grey for "not found".
- **Type.** Literata for headings, Public Sans for the interface and figures, Noto
  Nastaliq Urdu for the name, IBM Plex Mono for the print on pictures of bills. A 1.25
  scale on a 16px base.
- **Accessible by default.** Every text colour passes WCAG AA, focus is always visible,
  and motion is turned off for people who ask for reduced motion.
- **Motion answers people.** Inside the app, motion only follows something you did.
  The landing page is the one exception, and it still stops for reduced motion.

## Environment variables

Copy `.env.example` to `.env.local`. Never commit real values; `.env*` files are
ignored by git except the example.

`GROQ_API_KEY` is read only on the server. Create one at console.groq.com, put it in
`.env.local` for local work, and in the project settings on Vercel.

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
| 10  | Tasks, timeline, plain explanations            |
| 11  | Landing page and animation                     |
| 12  | Loading, empty and error states, accessibility |
| 13  | Accuracy test on 20 to 30 sample documents     |
| 14  | Security review, analytics, user testing       |
| 15  | Fixes, demo video, final README                |
