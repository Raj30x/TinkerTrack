# TinkerTrack — Production Deployment & First-Administrator Bootstrap Guide

This document establishes the official pre-deployment, database migration, first-administrator provisioning, and production verification procedures for **TinkerTrack** (Institutional Electronics Laboratory Inventory and Component Tracking System).

---

## 1. System Architecture & Deployment Targets

- **Frontend Application**: React 18+ / TypeScript / Vite, deployed to **Vercel**.
- **Backend & Authentication**: **Hosted Supabase** (PostgreSQL 15+, Supabase Auth, Row Level Security, Stored Procedures).
- **Access Model**: Role-Based Access Control (RBAC) governing `admin`, `lab_assistant`, `faculty`, and `student` roles with strict view isolation.

---

## 2. Environment Configuration

### Required Environment Variables

Configure these variables in your deployment environment (e.g. Vercel project settings or local `.env.local`):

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

## Vercel deployment and automatic updates

1. Import **Raj30x/TinkerTrack** at https://vercel.com/new using the GitHub account with access to the repository. Choose the existing repository to keep automatic updates connected to its commits.
2. Use **Vite** as the framework and the repository root as the root directory. `vercel.json` defines the build command, `dist` output, SPA routing and security headers. Use Node **24.x**.
3. Before the first deployment, add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` from the intended Supabase project to Vercel's Environment Variables. Enable them for Production and Preview as appropriate. A separate Supabase staging project is preferable for previews that will modify records.
4. Deploy. The build runs lint, tests, the dependency audit and the production build before Vercel publishes the site. The Vercel build fails clearly when its Supabase public configuration is missing or uses a private key.
5. Set `main` as the production branch under the project's Git settings. Pushes and merges into `main` then trigger automatic production builds. Other branches and pull requests create preview deployments.
6. Configure the final hosted URL as Supabase's Site URL and allow its exact `/reset-password` URL. Verify login and password recovery on that domain.

Local file edits go live after committing and pushing, or merging a pull request. The existing GitHub Actions workflows continue to check app and database changes. Vercel's Git integration publishes the frontend, so this setup uses the Vercel account connection instead of deployment tokens stored in GitHub.

After changing Vercel environment variables, redeploy so Vite compiles their values into the frontend. Use the Supabase publishable or anon key in the frontend. Keep service-role keys private.

Frontend deployment does not apply Supabase migrations. For features requiring new columns or functions, back up the database and apply reviewed migrations before deploying the corresponding frontend. A frontend rollback leaves the database at its migrated version.

Disconnect the retired Cloudflare Git build integration from its dashboard to stop its build notifications. Its existing deployed site can stay available during the move. Update bookmarks and Supabase redirects after confirming the Vercel site works.

The security policy in `vercel.json` allows standard hosted Supabase domains and Google Fonts. Update `connect-src` if the Supabase project uses a custom domain. Test direct navigation to `/inventory`, `/borrowing`, login, password recovery, and role-specific operations after deployment.

[Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite)
[Automatic Git deployments](https://vercel.com/docs/deployments/git)
