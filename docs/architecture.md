# TinkerTrack System Architecture

## Architectural Philosophy
TinkerTrack is architected as a modular, cloud-native laboratory inventory system prioritizing:
- **Strict Data Integrity**: Server-side and database-enforced invariants preventing negative quantities, unverified loans, or privilege escalation.
- **Defense in Depth**: Zero client-side authorization trust. Every PostgreSQL table is shielded with Row Level Security (RLS).
- **Separation of Concerns**: Feature-based organization where pages, layout, feature logic, reusable primitives, and schemas reside in distinct layers.

## High-Level Topology

```
┌────────────────────────────────────────────────────────┐
│                   Client Frontend                      │
│   React 18 + Vite + TypeScript + Tailwind CSS          │
│   React Router (Data Router) + TanStack Query          │
└───────────────────────────┬────────────────────────────┘
                            │ HTTPS / WSS
                            ▼
┌────────────────────────────────────────────────────────┐
│                   Supabase Platform                    │
│   • GoTrue Auth (Session Management)                   │
│   • PostgREST (REST API protected by RLS)              │
│   • Storage (Datasheets & hardware photos)             │
└───────────────────────────┬────────────────────────────┘
                            │ SQL & Function RPC
                            ▼
┌────────────────────────────────────────────────────────┐
│                   PostgreSQL 15+                       │
│   • Enums: user_role, borrow_status, transaction_type  │
│   • Tables: user_profiles, components, requests...     │
│   • Constraints: Positive stock, uniqueness            │
│   • RLS Policies: Multi-tenant role security           │
│   • Procedures: Atomic borrow, issue & return          │
│   • Triggers: Sequential IDs & anti-role-escalation    │
└────────────────────────────────────────────────────────┘
```

## Directory Structure Design

```
src/
├── app/                  # Application bootstrap, router, and query providers
├── components/
│   ├── layout/           # AppLayout, Sidebar, Header
│   └── ui/               # Reusable accessible primitives (shadcn/ui style)
├── features/             # Business capability modules (auth, dashboard, inventory, borrowing, users, reports)
├── hooks/                # Cross-cutting React hooks (useAuth, etc.)
├── lib/                  # External service clients (Supabase)
├── pages/                # Top-level route pages
├── schemas/              # Zod validation schemas
├── services/             # Core service and API abstraction layer
├── types/                # TypeScript types & database schemas
└── utils/                # Pure formatting and className utilities
```
