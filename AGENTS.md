# AGENTS.md — TinkerTrack Engineering & Architecture Guidelines

## Project Overview
**TinkerTrack** is an institutional-grade, cloud-native Electronics Laboratory Inventory and Component Tracking System designed to manage electronic components, stock levels, student borrowing requests, inventory transactions, user roles, and laboratory workflows.

---

## Role & Engineering Standard
Act as a senior full-stack software engineer, PostgreSQL database architect, application security engineer, and UI/UX designer. Adhere strictly to institutional software development standards.

---

## Technology Stack

### Frontend
- **Framework**: React 18+ with TypeScript (Strict Mode)
- **Bundler & Tooling**: Vite
- **Styling**: Tailwind CSS with custom institutional design tokens
- **Component Architecture**: shadcn/ui accessible component primitives (Radix UI)
- **Icons**: Lucide React
- **Routing**: React Router (Data Router / Browser Router)
- **Server State & Caching**: TanStack Query (React Query)
- **Form Management**: React Hook Form
- **Schema Validation**: Zod

### Backend & Database
- **Platform**: Supabase
- **Database Engine**: PostgreSQL 15+
- **Authentication**: Supabase Auth (Email / Magic Link / SSO)
- **Authorization & Security**: PostgreSQL Row Level Security (RLS) on all exposed tables
- **Database Migrations**: Version-controlled SQL migration scripts in `supabase/migrations/`
- **Transactions & Logic**: Stored functions with ACID transaction guarantees (`SECURITY DEFINER`)

### Testing & Verification
- **Unit & Integration Testing**: Vitest
- **Component DOM Testing**: React Testing Library & `@testing-library/jest-dom`
- **End-to-End Testing**: Playwright (when appropriate)

### Deployment Targets
- **Frontend**: Cloudflare Pages
- **Backend & Auth**: Hosted Supabase

---

## Core Engineering Requirements

1. **Incremental Phase-by-Phase Development**: Work strictly on the designated development phase. Do not implement unrequested features ahead of time.
2. **Preserve Existing Code**: Never recreate the entire project for every phase. Inspect the repository before changes and maintain existing working features.
3. **TypeScript Strict Mode**: Always enforce strict mode (`"strict": true`, `"noUnusedLocals": true`, `"noUnusedParameters": true`).
4. **Separation of Concerns**: Maintain a modular directory structure separating app configuration, layout, UI primitives, feature modules, hooks, services, schemas, types, and database migrations.
5. **Reusable Components**: Use shared UI primitives instead of duplicating presentation and layout code.
6. **Zero Client-Side Trust**: Never rely on frontend-only authorization. Every exposed table must have Row Level Security (RLS) enabled with explicit policies.
7. **Role-Based Access Control**:
   - Students cannot modify stock or approve loan requests.
   - Users cannot escalate their own roles or assign administrative privileges to themselves.
8. **Credential Security**: Never commit `.env`, `.env.local`, or secrets to version control. Never expose service role keys to browser code.
9. **Resilient User Experience**: Implement explicit loading states, accessible empty states, error boundaries, and success toasts across all interactive screens.
10. **Server-Side Data Integrity**:
    - Component reservation, loan approval, issuance, and return must be executed atomically.
    - Negative available stock is strictly prohibited by database-level constraints.
    - All stock movements must produce an auditable inventory transaction log.

---

## Professional Design Requirements

TinkerTrack must look and feel like an authentic institutional inventory product (e.g. university lab management), not a generic demo.

### Guidelines
- **Typography**: Clean, readable sans-serif (`Inter`) paired with monospace (`JetBrains Mono`) for SKUs and transaction IDs.
- **Color Palette**: High-contrast, restrained institutional slate, navy, and calibrated status badges (`available`, `low_stock`, `out_of_stock`, `pending`, `approved`, `issued`, `returned`).
- **Layout**: Clean sidebar navigation, top header with search and status indicators, responsive mobile/tablet layout.
- **Data Tables**: Dense, legible tabular layouts with clear headers, status badges, and actions.
- **Empty States**: Helpful descriptions with actionable next steps.

### Avoid
- Excessive gradients, gratuitous glassmorphism, or non-functional decorative cards.
- Fake or un-configured chart widgets.
- Placeholder buttons that trigger no action.
- Dummy production data or AI-generated nonsense text.

---

## Data Integrity & Transaction Guarantees

- **Stock Reservation**: Approving a borrow request moves units from `available_quantity` to `reserved_quantity` atomically.
- **Stock Issuance**: Handing hardware over converts `reserved_quantity` to active loan status and logs an `inventory_transactions` record.
- **Stock Return**: Returning hardware restores units back to `available_quantity` and updates the request status.
- **Negative Prevention**: Enforced via PostgreSQL `CHECK (available_quantity >= 0 AND total_quantity >= 0)`.

---

## Git & Quality Control Standards

- **Branching**: Develop features on dedicated branches (e.g. `feature/phase-01-foundation`).
- **Commits**: Follow conventional commits (`feat(...)`, `fix(...)`, `chore(...)`).
- **No Premature Merge/Push**: Never automatically merge branches into `main` or push to remote without explicit approval.
- **Mandatory Quality Checks**:
  ```bash
  npm run lint       # Must pass with 0 errors and 0 warnings
  npm run typecheck  # Must pass with 0 TypeScript errors
  npm run test       # Must pass all unit and integration test suites
  npm run build      # Must successfully create production dist bundle
  ```

---

## Phase Reporting Standard
At the conclusion of each phase, provide the standardized 8-point report:
1. Files created
2. Files modified
3. Features implemented
4. Commands executed
5. Tests completed and their results
6. Configuration still required
7. Known limitations
8. Recommended next phase
