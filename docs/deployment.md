# TinkerTrack — Production Deployment & First-Administrator Bootstrap Guide

This document establishes the official pre-deployment, database migration, first-administrator provisioning, and production verification procedures for **TinkerTrack** (Institutional Electronics Laboratory Inventory and Component Tracking System).

---

## 1. System Architecture & Deployment Targets

- **Frontend Application**: React 18+ / TypeScript / Vite, deployed to **Cloudflare Pages**.
- **Backend & Authentication**: **Hosted Supabase** (PostgreSQL 15+, Supabase Auth, Row Level Security, Stored Procedures).
- **Access Model**: Role-Based Access Control (RBAC) governing `admin`, `lab_assistant`, `faculty`, and `student` roles with strict view isolation.

---

## 2. Environment Configuration

### Required Environment Variables

Configure these variables in your deployment environment (e.g. Cloudflare Pages dashboard or local `.env.local`):

| Variable Name | Description | Environment | Client Safe? |
| :--- | :--- | :--- | :---: |
| `VITE_SUPABASE_URL` | Supabase Project URL (`https://<project-id>.supabase.co`) | Frontend / Build | **Yes** |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Supabase Public / Anon API Key (or `VITE_SUPABASE_ANON_KEY`) | Frontend / Build | **Yes** |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase Service Role Key | Infrastructure / CI only | **NEVER expose to frontend** |

> [!CAUTION]
> Never commit `.env`, `.env.local`, or secrets to version control. The repository `.gitignore` strictly prohibits committing secret files. Service role keys must never be packaged into client Vite bundles.

---

## 3. Database Migration Deployment Procedure

TinkerTrack database migrations are version-controlled in `supabase/migrations/`:
1. `20261015000000_initial_schema.sql` (Initial core schema and transaction constraints)
2. `20261015010000_phase2_database_schema.sql` (Phase 2 schema foundation and RLS)
3. `20261015020000_seed_components.sql` (Curated institutional components seed data)
4. `20261016000000_phase3_auth_and_authorization.sql` (Phase 3 Auth integration, RBAC, and RLS)
5. `20261016010000_phase4_inventory_management.sql` (Stock receipt and adjustment stored procedures)
6. `20261016020000_phase6_borrowing_workflow.sql` (Borrowing lifecycle: approve, issue, return, reject, partial return RPCs)

### Applying Migrations via Supabase CLI
```bash
npx supabase db push
```

### Applying Migrations via Supabase Dashboard SQL Editor
1. Log in to the [Supabase Dashboard](https://supabase.com/dashboard).
2. Open your TinkerTrack project and navigate to **SQL Editor**.
3. Open each migration file from `supabase/migrations/` in sequential order.
4. Execute the SQL scripts and confirm `Success: No rows returned`.

---

## 4. First-Administrator Provisioning Procedure (Bootstrap)

### The Bootstrap Model
By institutional security policy:
- Self-registration on TinkerTrack assigns standard account privileges by default (`role = 'student'`).
- The registration UI and schema contain zero role selection inputs.
- An anti-privilege escalation trigger (`trg_prevent_profile_escalation`) intercepts all `UPDATE` queries on `public.profiles`, rejecting any role change with an exception unless the caller is already an `admin`.
- When the database is newly initialized, zero administrators exist in `public.profiles`.

TinkerTrack provides a controlled, audit-logged bootstrap mechanism executable only by database superusers or `service_role`.

### Step-by-Step First-Admin Setup

#### Step 1: Register the Initial Account via TinkerTrack UI
1. Navigate to the TinkerTrack registration screen (`/register`).
2. Register the institutional administrator account:
   - **Full Name**: e.g., `Dr. Sarah Connor`
   - **Institutional Email**: e.g., `lab.director@university.edu`
   - **Password**: 8+ characters (with at least 1 uppercase letter and 1 number).
3. The account will be created in Supabase Auth, and the `on_auth_user_created` trigger will provision their profile.

#### Step 2: Execute the Controlled Bootstrap Function
Log in to the **Supabase Dashboard -> SQL Editor**, and execute:

```sql
SELECT public.bootstrap_initial_admin('lab.director@university.edu');
```

#### Why This Is Secure:
1. **Zero-Admin Invariant:** `bootstrap_initial_admin` validates `SELECT count(*) FROM public.profiles WHERE role = 'admin'`. If even **one** administrator already exists, it aborts immediately.
2. **Access Control:** Execution is revoked from `PUBLIC`, `anon`, and `authenticated`. It can only be invoked by `service_role` or database administrators in the infrastructure console.
3. **Audit Trail:** Promotion is logged to `public.audit_logs` with the action `'BOOTSTRAP_FIRST_ADMIN'`.

#### Step 3: Verify Admin Access
1. Sign in to the TinkerTrack web application at `/login` with the newly promoted credentials.
2. The user profile badge in the header will display `ADMIN`.
3. Navigate to `/users` (User Directory & Role Authorization).
4. Verify the administrative roster is accessible and functional.

---

## 5. Ongoing Role Governance & User Management

Once the initial administrator is provisioned, **all subsequent role changes must be performed through the application UI by an administrator**:
1. Log in as an Administrator.
2. Navigate to `/users` (`User Management`).
3. Locate the member in the Active Member Roster.
4. Select the desired role (`student`, `lab_assistant`, `faculty`, `admin`) in the **Assign Role** selector.
5. The change is saved to `public.profiles` and enforced via `public.is_admin()` database policies.
6. **Anti-Lockout Protection:** Administrators cannot revoke their own admin role in the UI.

---

## 6. Post-Deployment Verification Checklist

After deploying frontend and database migrations, verify:

- [ ] **RLS Activation:** Confirm all 8 tables have RLS enabled and helper functions are `SECURITY DEFINER`.
- [ ] **Auth Redirects:** In Supabase Dashboard under **Authentication -> URL Configuration**, set:
  - **Site URL**: `https://<your-domain>.pages.dev`
  - **Redirect URLs**: `https://<your-domain>.pages.dev/reset-password`, `http://localhost:5173/reset-password`
- [ ] **Student View Isolation:** Verify a standard user account:
  - Cannot see "User Management" or "Reports & Audit" in the sidebar navigation or dashboard.
  - Cannot see administrative stock receipt or adjustment buttons in the component catalog.
  - Sees only their personal borrowing requests, without staff review tabs or approval buttons.
- [ ] **Staff Capabilities:** Verify a lab assistant or admin account:
  - Can review, approve, reject, issue, and return hardware loans.
  - Can record stock receipts and justified adjustments.
- [ ] **Stock Movement Ledger:** Verify `public.inventory_transactions` records every stock receipt, issuance, and return with correct before/after quantities.
