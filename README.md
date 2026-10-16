# TinkerTrack

> Cloud-Native Electronics Laboratory Inventory and Component Tracking System

TinkerTrack is an institutional-grade web application engineered to manage university and research electronics laboratory components, track real-time stock quantities across storage cabinets and bins, orchestrate student borrowing requests and approvals, and maintain an immutable audit trail of hardware transactions.

---

## Technology Stack

### Frontend
- **Framework**: React 18 with TypeScript in strict mode
- **Build Tool**: Vite
- **Styling**: Tailwind CSS with institutional color variables
- **Component Primitives**: shadcn/ui (Radix UI accessible primitives)
- **Icons**: Lucide React
- **Routing**: React Router v6
- **Server State**: TanStack Query (React Query)
- **Form Handling**: React Hook Form
- **Validation**: Zod

### Backend & Database
- **BaaS**: Supabase
- **Database Engine**: PostgreSQL 15+
- **Authentication**: Supabase Auth
- **Security**: PostgreSQL Row Level Security (RLS) on all exposed tables
- **Database Logic**: SQL Migrations & Stored Procedures (`SECURITY DEFINER`)

### Testing & Quality
- **Unit & Component Testing**: Vitest, React Testing Library, `@testing-library/jest-dom`
- **Linting**: ESLint 9 (Flat Config) with TypeScript ESLint & React Hooks plugins

---

## Prerequisites

Before setting up the project locally, ensure you have:
- **Node.js**: v18.0.0 or later (v20+ or v24+ recommended)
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
│   │   ├── layout/              # Institutional AppLayout, Sidebar, Header
│   │   └── ui/                  # Accessible primitives (Button, Card, Dialog, Table...)
│   ├── features/                # Domain feature modules
│   │   ├── auth/                # Authentication & identity
│   │   ├── dashboard/           # Laboratory metrics & summary
│   │   ├── inventory/           # Component catalog & storage locations
│   │   ├── borrowing/           # Student requests & loan lifecycle
│   │   ├── users/               # Lab roles & permissions
│   │   └── reports/             # Audit logs & inventory reporting
│   ├── hooks/                   # Custom React hooks (useAuth, etc.)
│   ├── lib/                     # Library wrappers (Supabase client, etc.)
│   ├── pages/                   # Top-level page views
│   ├── schemas/                 # Zod validation schemas
│   ├── services/                # API and service layer
│   ├── types/                   # TypeScript interfaces & database types
│   └── utils/                   # Reusable utility functions (cn, formatters)
│
├── supabase/
│   ├── migrations/              # Version-controlled SQL migration scripts
│   └── tests/                   # Database pgTAP / integration tests
│
└── docs/                        # Architecture & design documentation
```

---

## License

Institutional Private Repository — TinkerTrack.
