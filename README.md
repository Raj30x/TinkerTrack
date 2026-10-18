# TinkerTrack

> Cloud-Native Electronics Laboratory Inventory and Component Tracking System

TinkerTrack is an institutional-grade web application engineered to manage university and research electronics laboratory components, track real-time stock quantities across storage cabinets and bins, orchestrate student borrowing requests and approvals, and maintain an immutable audit trail of hardware transactions.

---

## Core Capabilities

- **Component Inventory Catalog**: Real-time hardware tracking with multi-column search (name, SKU, manufacturer, MPN, category), category filtering, availability states, low-stock threshold triggers, and technical datasheet links.
- **Stock Management & Integrity**: Atomic stock receipts (`record_stock_receipt`) and justified cycle adjustments (`adjust_stock`) backed by `SECURITY DEFINER` stored procedures. Physical and reserved stock invariants are strictly enforced at the database level.
- **Multi-Item Borrowing Lifecycle**: Students and researchers can submit multi-item hardware loan requests with project purpose and return dates. Staff review, approve, issue hardware, and process full or item-level partial returns.
- **Universal User Registration & Role Governance**: Clean equal registration for all users; administrative role elevation (`student`, `faculty`, `lab_assistant`, `admin`) governed via the User Management directory.
- **Strict Role-Based View Isolation**: Navigation items, dashboard operational panels, and sensitive action controls are dynamically filtered—unauthorized modules are completely hidden.

---

## Technology Stack

### Frontend
- **Framework**: React 18+ with TypeScript in strict mode
- **Build Tool**: Vite
- **Styling**: Tailwind CSS with custom institutional design tokens
- **Component Primitives**: shadcn/ui (Radix UI accessible primitives)
- **Icons**: Lucide React
- **Routing**: React Router (Data Router / Browser Router)
- **Server State**: TanStack Query (React Query)
- **Form Handling**: React Hook Form
- **Schema Validation**: Zod

### Backend & Database
- **Platform**: Supabase
- **Database Engine**: PostgreSQL 15+
- **Authentication**: Supabase Auth
- **Authorization & Security**: PostgreSQL Row Level Security (RLS) on all exposed tables
- **Transactions & Stored Procedures**: ACID transaction guarantees (`SECURITY DEFINER` with search path hardening)
- **Database Migrations**: Version-controlled SQL migration scripts in `supabase/migrations/`

### Testing & Verification
- **Test Runner**: Vitest (14 test files, 316 automated tests)
- **DOM Testing**: React Testing Library & `@testing-library/jest-dom`
- **Linting**: ESLint 9 (Flat Config) with TypeScript ESLint & React Hooks plugins

---

## Prerequisites

Before setting up the project locally, ensure you have:
- **Node.js**: v18.0.0 or later (v20+ recommended)
- **npm**: v9.0.0 or later
- **Git** installed on your system
- *(Optional for cloud sync)*: A free [Supabase](https://supabase.com) account and project

---

## Installation

1. **Clone the repository**:
   ```bash
   git clone https://github.com/Raj30x/TinkerTrack.git
   cd TinkerTrack
   ```

2. **Install project dependencies**:
   ```bash
   npm install
   ```

3. **Configure Environment Variables**:
   Copy the example environment file to `.env`:
   ```bash
   cp .env.example .env
   ```
   *Note: In Windows PowerShell, use:*
   ```powershell
   Copy-Item .env.example .env
   ```

---

## Environment Configuration

Open `.env` in your editor and configure your Supabase instance credentials:

```ini
# Supabase Project URL (e.g. https://your-project.supabase.co)
VITE_SUPABASE_URL=https://your-project.supabase.co

# Supabase Anonymous Public API Key (Client-safe with RLS enabled)
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key-here
```

> **Security Note**: Never commit `.env` or real API keys to version control. The client uses the anonymous public key (`anon`), and all authorization is enforced via PostgreSQL Row Level Security.

---

## Local Development Instructions

Start the Vite development server:
```bash
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser to view the application.

---

## Available Scripts

| Script | Command | Purpose |
|---|---|---|
| `dev` | `npm run dev` | Starts Vite local development server with HMR |
| `build` | `npm run build` | Compiles TypeScript and builds production bundle in `dist/` |
| `lint` | `npm run lint` | Runs ESLint across all TypeScript and React files |
| `typecheck` | `npm run typecheck` | Runs TypeScript compiler checks without emitting files |
| `test` | `npm run test` | Executes the Vitest automated test suite once |
| `test:watch` | `npm run test:watch` | Runs Vitest in interactive watch mode |
| `preview` | `npm run preview` | Locally previews the production build from `dist/` |

---

## Project Structure

```
TinkerTrack/
├── .env.example                 # Environment configuration template
├── AGENTS.md                    # Project engineering guidelines & rules
├── README.md                    # Project documentation
├── components.json              # shadcn/ui configuration
├── eslint.config.js             # ESLint 9 configuration
├── index.html                   # HTML entry point with typography
├── package.json                 # Project dependencies & scripts
├── postcss.config.js            # PostCSS configuration
├── tailwind.config.js           # Tailwind CSS theme & tokens
├── tsconfig.json                # TypeScript root configuration
├── tsconfig.app.json            # Client app TypeScript configuration
├── tsconfig.node.json           # Node/Vite TypeScript configuration
├── vite.config.ts               # Vite bundler configuration
├── vitest.config.ts             # Vitest test runner configuration
│
├── src/
│   ├── app/                     # Application entry point, router & providers
│   ├── components/
│   │   ├── auth/                # ProtectedRoute with role enforcement
│   │   ├── common/              # StatusBadge, MetricCard, PageHeader, EmptyState
│   │   ├── layout/              # Institutional AppLayout, Sidebar, Header
│   │   └── ui/                  # Accessible primitives (Button, Card, Dialog, Table...)
│   ├── features/                # Domain feature modules
│   │   ├── auth/                # Authentication & context
│   │   ├── inventory/           # Component catalog, stock receipts, adjustments
│   │   ├── borrowing/           # Student requests, staff review, issuance, returns
│   │   ├── users/               # Lab roles & permissions management
│   │   └── reports/             # Audit logs & inventory reporting
│   ├── hooks/                   # Custom React hooks (useAuth, etc.)
│   ├── lib/                     # Library wrappers (Supabase client, utilities)
│   ├── pages/                   # Top-level page views (Dashboard, Inventory, Borrowing, Users, Reports, Auth)
│   ├── schemas/                 # Zod validation schemas (auth, inventory, borrowing)
│   ├── services/                # API and service layer (auth, inventory, borrowing)
│   ├── types/                   # TypeScript interfaces & database types
│   └── utils/                   # Reusable utility functions (cn, formatters)
│
├── supabase/
│   ├── migrations/              # Version-controlled SQL migration scripts
│   │   ├── 20261015000000_initial_schema.sql
│   │   ├── 20261015010000_phase2_database_schema.sql
│   │   ├── 20261015020000_seed_components.sql
│   │   ├── 20261016000000_phase3_auth_and_authorization.sql
│   │   ├── 20261016010000_phase4_inventory_management.sql
│   │   └── 20261016020000_phase6_borrowing_workflow.sql
│   └── tests/                   # Database pgTAP / authorization SQL tests
│
└── docs/                        # Architecture, database schema & deployment guides
    ├── architecture.md          # System architecture and topology
    ├── database.md              # Database schema, ER diagram, and state machine
    └── deployment.md            # Production deployment and bootstrap guide
```

---

## License

Institutional Private Repository — TinkerTrack.
