# FinCalc — Financial Recovery Toolkit

This project restores the original FinCalc experience as a modern, client-side
Next.js application. It brings back the interactive debt and savings tools that
previously lived in the legacy build, while adding a refreshed interface and
real-time projections.

## Feature Highlights

- **Debt Payoff Planner:** Standard amortization side-by-side with accelerated
  schedules, interest savings, and a first-year snapshot table.
- **Growth & Savings Forecaster:** Compound-growth projections with adjustable
  cadence, milestone tracking, and six-figure checkpoint timing.
- **Integrated Cash-Flow Insight:** Synthesizes the loan and savings plans into
  a single panel for quick decision-making.

## Getting Started

Install dependencies (Yarn, npm, pnpm, or Bun all work):

```bash
yarn install
```

Run the development server:

```bash
yarn dev
```

Then open [http://localhost:3000](http://localhost:3000) to explore the UI.
Edits in `src/app/page.tsx` hot-reload instantly.

## Project Structure

- `src/app/page.tsx` — main FinCalc dashboard, calculators, and helper logic.
- `src/app/layout.tsx` — shared layout and metadata.
- `src/app/globals.css` — recovered dark theme, glassmorphism accents, and
  global resets.

## Notes

- All calculations run client-side; no external services are required.
- Tailwind CSS powers utility styling, while Geist fonts restore the original
  typographic feel.
- If you need to ship a static export, run `yarn build && yarn start` to test
  the production bundle locally.
