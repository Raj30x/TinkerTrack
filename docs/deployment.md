# TinkerTrack — Production Deployment & First-Administrator Bootstrap Guide

This document establishes the official pre-deployment, database migration, first-administrator provisioning, and production verification procedures for **TinkerTrack** (Institutional Electronics Laboratory Inventory and Component Tracking System).

---

## 1. System Architecture & Deployment Targets

- **Frontend Application**: React 18+ / TypeScript / Vite, deployed to **Cloudflare Workers static assets**.
- **Backend & Authentication**: **Hosted Supabase** (PostgreSQL 15+, Supabase Auth, Row Level Security, Stored Procedures).
- **Access Model**: Role-Based Access Control (RBAC) governing `admin`, `lab_assistant`, `faculty`, and `student` roles with strict view isolation.

---

## 2. Environment Configuration

### Required Environment Variables

Configure these variables in your deployment environment (e.g. Cloudflare build settings or local `.env.local`):

| Variable Name | Description | Environment | Client Safe? |
| :--- | :--- | :--- | :---: |
| `VITE_SUPABASE_URL` | Supabase Project URL (`https://<project-id>.supabase.co`) | Frontend / Build | **Yes** |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Supabase Public / Anon API Key (or `VITE_SUPABASE_ANON_KEY`) | Frontend / Build | **Yes** |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase Service Role Key | Infrastructure / CI only | **NEVER expose to frontend** |

> [!CAUTION]
> Never commit `.env`, `.env.local`, or secrets to version control. The repository `.gitignore` strictly prohibits committing secret files. Service role keys must never be packaged into client Vite bundles.

---

## 3. Database Migration Deployment Procedure

Use the migration files in timestamp order and track applied versions through the Supabase CLI. The December migrations add consumables, reorder tracking, and protected borrowing inputs.

For an existing project, inspect the remote migration history and back up its data before applying pending migrations. The November inventory reseed now refuses to run when borrowing or stock transaction history exists. If that guard fires, reconcile the seed migration with the existing inventory before continuing.

### Applying pending migrations

Initialize the local CLI configuration with `npx supabase init` if necessary, log in, and link to the intended project:

```bash
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase migration list
npx supabase db push --dry-run
npx supabase db push
```

Review the dry-run list before pushing. Apply and test migrations in staging first. Deploy the updated database before the frontend that uses it.

---

## 4. First-Administrator Provisioning Procedure (Bootstrap)

### The Bootstrap Model
TinkerTrack uses the following bootstrap rules:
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

- [ ] **RLS Activation:** Confirm all exposed tables have RLS enabled and helper functions are `SECURITY DEFINER`.
- [ ] **Auth Redirects:** In Supabase Dashboard under **Authentication -> URL Configuration**, set:
  - **Site URL**: `https://<your-domain>`
  - **Redirect URLs**: `https://<your-domain>/reset-password`, `http://localhost:5173/reset-password`
- [ ] **Student View Isolation:** Verify a standard user account:
  - Cannot see "User Management" or "Reports & Audit" in the sidebar navigation or dashboard.
  - Cannot see administrative stock receipt or adjustment buttons in the component catalog.
  - Sees only their personal borrowing requests, without staff review tabs or approval buttons.
- [ ] **Staff Capabilities:** Verify a lab assistant or admin account:
  - Can review, approve, reject, issue, and return hardware loans.
  - Can record stock receipts and justified adjustments.
- [ ] **Stock Movement Ledger:** Verify `public.inventory_transactions` records every stock receipt, issuance, and return with correct before/after quantities.

## GitHub Actions automatic deployments

The CI workflow tests and builds pull requests. On a push to `main`, or a manual run on `main`, it also deploys the resulting `dist` directory to the existing Cloudflare Worker named `tinkertrack`.

### One-time setup

1. Create a Cloudflare API token using the **Edit Cloudflare Workers** template. Scope it to the account containing TinkerTrack.
2. In GitHub, open **Settings → Secrets and variables → Actions → Secrets**. Add `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` as repository secrets. Obtain the account ID from Cloudflare. Keep the API token out of chat and source files.
3. Under **Variables**, configure `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` with the target project's public configuration. These values are compiled into the frontend.
4. If Cloudflare Workers Builds is already connected, have the account owner disable its automatic builds before activating this Actions deployment, so competing builds cannot replace the site with different configuration.
5. Merge the workflow into `main` to trigger the first deployment. To retry after configuring credentials, open **Actions → CI → Run workflow**, select `main`, and run it.

After setup, commit and push local changes to `main`, or merge a pull request into `main`. Lint, tests, the dependency audit, and the build must pass before publication. Missing production build values fail the workflow before publishing an unconfigured frontend.

The workflow deploys to the account selected by `CLOUDFLARE_ACCOUNT_ID` using the Worker name in `wrangler.jsonc`. Verify that these identify the existing live site before enabling publication.

[Cloudflare GitHub Actions setup](https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/)


Configure the final hosted URL as Supabase's Site URL and allow its exact `/reset-password` URL. Verify the password recovery flow on that domain.

Frontend deployment does not run Supabase migrations. For changes that add database columns or functions, apply reviewed pending migrations first, then merge the frontend update. A frontend rollback also leaves the database at its migrated version.

The `public/_headers` policy permits the standard hosted Supabase domain and Google Fonts. If using a custom Supabase domain, update `connect-src` for that domain before deploying. The theme initialization script is external so the script policy can exclude inline scripts.

After hosting, inspect response headers and test direct navigation to `/inventory`, login, password recovery, and role-specific actions.

[Cloudflare Git build configuration](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/)
