# TinkerTrack System Architecture

## Architectural Philosophy
TinkerTrack is architected as a modular, cloud-native laboratory inventory system prioritizing:
- **Strict Data Integrity**: Server-side and database-enforced invariants preventing negative quantities, unverified loans, or privilege escalation.
- **Defense in Depth**: Zero client-side authorization trust. Every PostgreSQL table is shielded with Row Level Security (RLS).
- **Separation of Concerns**: Feature-based organization where pages, layout, feature logic, reusable primitives, and schemas reside in distinct layers.
- **Strict Role-Based View Isolation**: Navigation items, dashboard operational panels, and sensitive action controls are dynamically filtered—unauthorized modules are completely hidden rather than disabled.

## High-Level Topology

```
┌────────────────────────────────────────────────────────┐
│                   Client Frontend                      │
│   React 18 + Vite + TypeScript + Tailwind CSS          │
│   React Router (Data Router) + TanStack Query          │
│   Role-Gated Sidebar, Dashboard & Contextual Modals    │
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
│   • Tables: profiles, components, borrow_requests...   │
│   • Constraints: Positive stock, bounded quantities    │
│   • RLS Policies: Multi-tenant role security           │
│   • Procedures: Atomic stock receipt & adjustment      │
│   • Procedures: Atomic borrow approval, issue & return │
│   • Triggers: Sequential IDs & anti-role-escalation    │
└────────────────────────────────────────────────────────┘
```

## Security & Authorization Model

### Role Hierarchy & Capabilities

| Capability | `student` | `faculty` | `lab_assistant` | `admin` |
|---|:---:|:---:|:---:|:---:|
| Browse Component Catalog & Datasheets | Yes | Yes | Yes | Yes |
| Submit Borrowing Requests | Yes | Yes | Yes | Yes |
| View Own Borrowing History | Yes | Yes | Yes | Yes |
| Review & Approve Borrowing Requests | No | No | Yes | Yes |
| Physically Issue Hardware Loans | No | No | Yes | Yes |
| Record Hardware Returns (Full & Partial) | No | No | Yes | Yes |
| Record Stock Receipts (`stock_in`) | No | No | Yes | Yes |
| Perform Stock Adjustments (`audit_adjustment`, etc.) | No | No | Yes | Yes |
| Add / Edit / Deactivate Catalog Components | No | No | Yes | Yes |
| View Reports & Transaction Audit Ledger | No | Yes | Yes | Yes |
| Manage User Accounts & Assign Roles | No | No | No | Yes |

### Equal Universal Registration
All new users register via `/register` with equal, standard credentials. By institutional policy, the registration form contains zero role selection inputs. The database auto-assigns the baseline role, and elevated privileges (`lab_assistant`, `faculty`, `admin`) are granted exclusively by authorized administrators through the User Management console (`/users`).

### View Isolation Architecture
1. **Sidebar Navigation**: Filtered dynamically using `useAuth()`. Non-admins cannot see "User Management"; non-staff cannot see "Reports & Audit".
2. **Dashboard**: Role-aware layout presenting borrowing guidelines to regular users, while exposing review queues and operational shortcuts to staff.
3. **Borrowing Module**: Regular users see only their personal requests and submission controls; staff see review queue tabs (`Pending`, `Approved`, `On Loan`, `All`) and action buttons (`Approve`, `Reject`, `Issue`, `Return`).
4. **Inventory Module**: Management actions (`Add Component`, `Receive Stock`, `Adjust Stock`, `Deactivate`) are conditionally rendered only for staff.

## Directory Structure Design

```
src/
├── app/                  # Application bootstrap, router (Data Router), and query providers
├── components/
│   ├── auth/             # ProtectedRoute with role enforcement
│   ├── common/           # StatusBadge, MetricCard, PageHeader, EmptyState
│   ├── layout/           # AppLayout, Sidebar, Header
│   └── ui/               # Reusable accessible primitives (shadcn/ui style)
├── features/             # Business capability modules
│   ├── auth/             # AuthContext, AuthProvider, context types
│   ├── dashboard/        # Dashboard widgets and overview panels
│   ├── inventory/        # ComponentCatalog, ComponentTable, dialogs (Form, Detail, Receipt, Adjustment, Deactivate)
│   ├── borrowing/        # BorrowingModule, BorrowRequestTable, dialogs (New, Detail, ApproveReject, Issue, Return)
│   ├── users/            # User roster, role assignment controls
│   └── reports/          # Audit logs & transaction history
├── hooks/                # Cross-cutting React hooks (useAuth, etc.)
├── lib/                  # External service clients (Supabase client, utils)
├── pages/                # Top-level route pages (Dashboard, Inventory, Borrowing, Users, Reports, Auth)
├── schemas/              # Zod validation schemas (auth, inventory, borrowing)
├── services/             # Core service and API abstraction layer (auth, inventory, borrowing)
├── types/                # TypeScript types & database schemas
└── utils/                # Pure formatting and className utilities
```
