# CompanyWise — LeetCode Interview Questions UI

A fast, zero-backend, auto-syncing UI for exploring company-wise LeetCode interview questions sourced from [`snehasishroy/leetcode-companywise-interview-questions`](https://github.com/snehasishroy/leetcode-companywise-interview-questions).

## Highlights

- **659+ Companies, 3,399+ Unique Problems** pre-indexed from the upstream repository into lightweight static JSON.
- **Always Up-to-Date (Hybrid Sync):**
  - **Daily GitHub Actions auto-sync** (`.github/workflows/sync-upstream.yml`) pulls new commits, rebuilds `public/data/`, and commits updates automatically.
  - **Live upstream freshness checker** compares the latest GitHub commit against the snapshot commit and shows exactly when the repo & each company list were last updated.
  - **Instant live CSV refresh** on any company page pulls straight from `raw.githubusercontent.com` (zero GitHub API rate limit!) and caches locally.
  - **Scan new companies** checks GitHub for newly added company folders beyond the snapshot.
- **LeetCode-style Frequency Bars:** Filled rounded capsule indicators with intensity coloring, subtle tick marks, and exact hover tooltips.
- **Direct LeetCode Links Only:** Clicking any problem opens it directly on `leetcode.com` — no problem statements are scraped or redistributed.
- **Cross-Company Explorer (`/problems`):** Search any problem across the entire repo and expand to see every company that asked it and how frequently.
- **Command Palette (`Ctrl+K` / `⌘K`):** Jump to any company or problem from anywhere.
- **Local Study Tracker:** Solved / Attempted / Unsolved status toggle, starred bookmarks, inline personal notes, Easy/Medium/Hard progress breakdown, Random Unsolved picker, and **Export/Import JSON** backup.
- **Dark & Light Modes** with responsive desktop table + mobile card layouts.

## Getting Started

```bash
npm install
npm run sync   # Clones/updates upstream repo and rebuilds public/data/
npm run dev    # Starts local dev server
```

## Scripts

| Command | Description |
|---|---|
| `npm run sync` | Pulls the latest upstream repo and regenerates `public/data/` |
| `npm run dev` | Runs Vite dev server with HMR |
| `npm run typecheck` | Type-checks with TypeScript |
| `npm run build` | Builds production bundle into `dist/` |
| `npm run preview` | Serves `dist/` locally |

## Deployment

Works on any static host with SPA rewrites included:
- **Vercel:** Connect repo (`vercel.json` included)
- **Netlify:** Connect repo (`netlify.toml` included)
- **Firebase Hosting / GitHub Pages:** Deploy `dist/` with fallback to `index.html`

## Credits

Data comes directly from [`snehasishroy/leetcode-companywise-interview-questions`](https://github.com/snehasishroy/leetcode-companywise-interview-questions). All problem links belong to LeetCode.
