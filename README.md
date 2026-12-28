# TinkerTrack

TinkerTrack manages inventory and borrowing for the [AICTE IDEA Lab](https://www.moderncoe.edu.in/aicte-idea-lab) at PES’s Modern College of Engineering, Shivajinagar, Pune 411005. It serves students from every department, faculty, lab assistants and administrators. Students find components, request loans, and follow return dates. Staff manage stock and borrowing requests. Administrators manage users and review audit reports.

## Screenshots

| Sign-in portals | Student dashboard |
| --- | --- |
| ![Role selection screen](docs/screenshots/portals.png) | ![Student dashboard](docs/screenshots/student-dashboard.png) |

![Administrator dashboard](docs/screenshots/admin-dashboard.png)

The dashboard screenshots use simulated accounts and empty data so no institutional records are exposed.

## Features

- Search the component catalog and view availability, storage location, and component information.
- Submit borrowing requests and track approval, issue, return, and overdue states.
- Manage stock receipts, adjustments, and low-stock items with the appropriate staff role.
- Review inventory, borrowing, transaction, and audit reports.
- Use role-specific navigation with Supabase Row Level Security authorization.
- Switch between light and dark themes on desktop and mobile.

## Stack

React 18, TypeScript, Vite, Tailwind CSS, Radix UI, TanStack Query, React Hook Form, Zod, and Supabase Auth and PostgreSQL. Tests use Vitest and React Testing Library.

## Run locally

You need Node.js and npm, plus a Supabase project with this repository's database migrations applied.

```bash
git clone https://github.com/Raj30x/TinkerTrack.git
cd TinkerTrack
npm ci
```

Copy `.env.example` to `.env.local` and fill in the project URL and a public client key. `VITE_SUPABASE_PUBLISHABLE_KEY` is preferred. `VITE_SUPABASE_ANON_KEY` is also supported.

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-public-key
```

Apply the SQL files in `supabase/migrations` in filename order. See [deployment.md](docs/deployment.md) for database setup and initial administrator provisioning. Then start the app.

```bash
npm run dev
```

Open the local URL printed by Vite. For a production build, run `npm run build` and serve the generated `dist` directory with SPA fallback to `index.html`.

## Checks

```bash
npm test
npm run lint
npm run build
```

Other scripts include `npm run typecheck`, `npm run test:watch`, and `npm run preview`.

## Project layout

- `src/pages` contains route screens, including dashboards and sign-in flows.
- `src/features` contains inventory, borrowing, authentication, reports, and dashboard UI.
- `src/services` contains Supabase-backed data access.
- `supabase/migrations` contains ordered database changes.
- `supabase/tests` contains database authorization checks.
- `docs` contains architecture, database, deployment, and testing references.

## Deployment

The frontend is a static Vite build. Configure `VITE_SUPABASE_URL` and a public Supabase key in your hosting provider's build environment, run `npm ci` and `npm run build`, and publish `dist`. Configure the host to route unknown paths to `index.html` so direct visits to app routes work. Add the deployed origin and required auth redirect URLs in Supabase before sign-in testing. Follow the [deployment guide](docs/deployment.md) for migration and administrator setup.

Never put a Supabase service-role key in a `VITE_` variable or commit local environment files. The browser key is public, so database access depends on Row Level Security policies.

## License

This repository does not currently include a license file. Contact the repository owner before reusing or redistributing the project.
