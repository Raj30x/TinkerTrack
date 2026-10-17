# TinkerTrack Database Architecture & Data Dictionary

## 1. Architectural Overview & Design Decisions

TinkerTrack's database is engineered on PostgreSQL 15+ hosted on the Supabase platform. It prioritizes **strict relational normalization**, **defense-in-depth zero-client-side trust**, **database-level invariant enforcement**, and **tamper-evident audit logging**.

### Key Architectural Decisions:
1. **Database-Level Invariant Enforcement (ACID)**:
   - Physical stock cannot drop below zero (`quantity_on_hand >= 0`).
   - Reserved stock cannot be negative (`quantity_reserved >= 0`).
   - Reserved stock cannot exceed physical stock (`quantity_reserved <= quantity_on_hand`).
   - Available stock is mathematically consistent: `available_quantity = quantity_on_hand - quantity_reserved`.
   - Borrow request item quantity flow is bounded: `returned <= issued <= approved <= requested`.
2. **Anti-Privilege Escalation Triggers**:
   - PostgreSQL `BEFORE INSERT OR UPDATE` trigger prevents non-administrators from assigning `admin`, `lab_assistant`, or `faculty` roles to themselves during self-registration or profile updates.
3. **Sequential Auditable Identifiers**:
   - Human-readable sequential numbers (`REQ-YYYY-XXXXX` for borrow requests and `TXN-YYYY-XXXXX` for inventory transactions) generated atomically server-side via triggers.
4. **Automated `updated_at` Maintenance**:
   - Reusable `BEFORE UPDATE` triggers maintain exact UTC update timestamps across all mutable tables without relying on client input.
5. **Row Level Security (RLS)**:
   - Every exposed table has RLS enabled with explicit least-privilege security policies.
6. **Search Path Hardening**:
   - All `SECURITY DEFINER` stored procedures use `SET search_path = ''` to protect against search path hijacking attacks.

---

## 2. Entity-Relationship (ER) Diagram

```mermaid
erDiagram
    PROFILES ||--o{ COMPONENTS : "created_by"
    PROFILES ||--o{ BORROW_REQUESTS : "requested_by (user_id)"
    PROFILES ||--o{ BORROW_REQUESTS : "reviewed_by"
    PROFILES ||--o{ INVENTORY_TRANSACTIONS : "performed_by (user_id)"
    CATEGORIES ||--o{ CATEGORIES : "parent_id"
    CATEGORIES ||--o{ COMPONENTS : "categorizes"
    STORAGE_LOCATIONS ||--o{ COMPONENTS : "stores_at"
    COMPONENTS ||--o{ BORROW_REQUEST_ITEMS : "requested_in"
    COMPONENTS ||--o{ INVENTORY_TRANSACTIONS : "transacted_for"
    BORROW_REQUESTS ||--|{ BORROW_REQUEST_ITEMS : "contains"
    BORROW_REQUESTS ||--o{ INVENTORY_TRANSACTIONS : "originates"

    PROFILES {
        uuid id PK
        text email UK
        text full_name
        text student_or_staff_id
        user_role role
        text department
        text phone
        timestamptz created_at
        timestamptz updated_at
    }

    CATEGORIES {
        uuid id PK
        text name UK
        text slug UK
        text description
        uuid parent_id FK
        timestamptz created_at
        timestamptz updated_at
    }

    STORAGE_LOCATIONS {
        uuid id PK
        text lab_name
        text cabinet
        text shelf
        text bin
        text description
        timestamptz created_at
        timestamptz updated_at
    }

    COMPONENTS {
        uuid id PK
        text sku UK
        text name
        uuid category_id FK
        text manufacturer
        text manufacturer_part_number
        text package_type
        text description
        text unit_of_measurement
        int quantity_on_hand
        int quantity_reserved
        int available_quantity
        int min_threshold
        text storage_location
        uuid storage_location_id FK
        text datasheet_url
        text image_url
        boolean is_active
        uuid created_by FK
        timestamptz created_at
        timestamptz updated_at
    }

    BORROW_REQUESTS {
        uuid id PK
        text request_number UK
        uuid user_id FK
        text purpose
        text project_name
        text course_code
        timestamptz required_date
        borrow_status status
        uuid reviewed_by FK
        timestamptz reviewed_at
        text review_notes
        timestamptz actual_return_date
        timestamptz created_at
        timestamptz updated_at
    }

    BORROW_REQUEST_ITEMS {
        uuid id PK
        uuid request_id FK
        uuid component_id FK
        int quantity_requested
        int quantity_approved
        int quantity_issued
        int quantity_returned
        borrow_status status
        text notes
        timestamptz created_at
        timestamptz updated_at
    }

    INVENTORY_TRANSACTIONS {
        uuid id PK
        text transaction_number UK
        uuid component_id FK
        uuid user_id FK
        transaction_type transaction_type
        int quantity_delta
        int quantity
        int previous_quantity
        int new_quantity
        uuid borrow_request_id FK
        text notes
        timestamptz created_at
    }
```

---

## 3. Data Dictionary & Table Schemas

### 3.1 `public.profiles`
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PK`, `REFERENCES auth.users(id) ON DELETE CASCADE` | Supabase Auth user ID |
| `email` | `TEXT` | `NOT NULL`, `UNIQUE` | User email address |
| `full_name` | `TEXT` | `NOT NULL` | Full institutional name |
| `student_or_staff_id`| `TEXT` | `NULLABLE` | Student roll number or staff ID |
| `role` | `user_role` | `NOT NULL`, `DEFAULT 'student'`, `CHECK (role IN ('admin', 'lab_assistant', 'faculty', 'student'))` | Access tier |
| `department` | `TEXT` | `NULLABLE` | Academic department (e.g. ECE, CSE) |
| `phone` | `TEXT` | `NULLABLE` | Contact telephone number |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, `DEFAULT utc(now())` | Registration timestamp |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL`, `DEFAULT utc(now())` | Last profile update timestamp |

### 3.2 `public.categories`
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PK`, `DEFAULT gen_random_uuid()` | Unique category identifier |
| `name` | `TEXT` | `NOT NULL`, Case-insensitive unique index | Canonical category name |
| `slug` | `TEXT` | `NOT NULL`, Unique index | URL-safe identifier slug |
| `description` | `TEXT` | `NULLABLE` | Technical scope description |
| `parent_id` | `UUID` | `NULLABLE`, `REFERENCES categories(id)` | Parent category for hierarchy |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, `DEFAULT utc(now())` | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL`, `DEFAULT utc(now())` | Modification timestamp |

### 3.3 `public.components`
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PK`, `DEFAULT gen_random_uuid()` | Unique component identifier |
| `sku` | `TEXT` | `NOT NULL`, Case-insensitive unique index | Institutional SKU (e.g., `RES-10K-0805`) |
| `name` | `TEXT` | `NOT NULL` | Component title |
| `category_id` | `UUID` | `NULLABLE`, `REFERENCES categories(id)` | Associated category reference |
| `manufacturer` | `TEXT` | `NULLABLE` | Original hardware manufacturer |
| `manufacturer_part_number` | `TEXT` | `NULLABLE` | Exact manufacturer part number (MPN) |
| `package_type` | `TEXT` | `NULLABLE` | Physical package footprint (e.g., DIP-8, 0805, TO-220) |
| `description` | `TEXT` | `NULLABLE` | Electrical and functional specifications |
| `unit_of_measurement` | `TEXT` | `NOT NULL`, `DEFAULT 'pcs'` | Counting unit (pcs, meters, grams) |
| `quantity_on_hand` | `INTEGER` | `NOT NULL`, `DEFAULT 0`, `CHECK (>= 0)` | Physical stock present in laboratory |
| `quantity_reserved`| `INTEGER` | `NOT NULL`, `DEFAULT 0`, `CHECK (>= 0)` | Stock allocated to approved borrow requests |
| `available_quantity`| `INTEGER` | `NOT NULL`, `DEFAULT 0`, `CHECK (>= 0)` | Computed: `quantity_on_hand - quantity_reserved` |
| `min_threshold` | `INTEGER` | `NOT NULL`, `DEFAULT 5` | Reorder alert trigger quantity |
| `storage_location` | `TEXT` | `NULLABLE` | Textual coordinates (Cabinet / Shelf / Bin) |
| `storage_location_id` | `UUID` | `NULLABLE`, `REFERENCES storage_locations(id)` | Normalized storage location reference |
| `datasheet_url` | `TEXT` | `NULLABLE` | Official PDF datasheet link |
| `image_url` | `TEXT` | `NULLABLE` | Component photograph URL |
| `is_active` | `BOOLEAN` | `NOT NULL`, `DEFAULT true` | Component active/discontinued state |
| `created_by` | `UUID` | `NULLABLE`, `REFERENCES profiles(id)` | Staff member who added the item |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, `DEFAULT utc(now())` | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL`, `DEFAULT utc(now())` | Last modified timestamp |

### 3.4 `public.borrow_requests`
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PK`, `DEFAULT gen_random_uuid()` | Unique request identifier |
| `request_number` | `TEXT` | `NOT NULL`, `UNIQUE` | Sequential identifier (`REQ-YYYY-XXXXX`) |
| `user_id` | `UUID` | `NOT NULL`, `REFERENCES profiles(id)` | User requesting loan |
| `purpose` | `TEXT` | `NOT NULL` | Project or academic experimentation justification |
| `project_name` | `TEXT` | `NULLABLE` | Academic or research project name |
| `course_code` | `TEXT` | `NULLABLE` | Academic course identifier (e.g., ELEC-4902) |
| `required_date` | `TIMESTAMPTZ` | `NOT NULL` | Date by which hardware must be returned |
| `status` | `borrow_status` | `NOT NULL`, `DEFAULT 'pending'` | Workflow state |
| `reviewed_by` | `UUID` | `NULLABLE`, `REFERENCES profiles(id)` | Staff member who reviewed request |
| `reviewed_at` | `TIMESTAMPTZ` | `NULLABLE` | Timestamp of approval/rejection |
| `review_notes` | `TEXT` | `NULLABLE` | Staff justification or conditions |
| `actual_return_date` | `TIMESTAMPTZ` | `NULLABLE` | Timestamp when hardware was returned |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, `DEFAULT utc(now())` | Submission timestamp |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL`, `DEFAULT utc(now())` | Status change timestamp |

### 3.5 `public.borrow_request_items`
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PK`, `DEFAULT gen_random_uuid()` | Item line identifier |
| `request_id` | `UUID` | `NOT NULL`, `REFERENCES borrow_requests(id) ON DELETE CASCADE` | Parent borrow request |
| `component_id` | `UUID` | `NOT NULL`, `REFERENCES components(id) ON DELETE RESTRICT` | Requested electronic component |
| `quantity_requested` | `INTEGER` | `NOT NULL`, `CHECK (> 0)` | Quantity submitted by user |
| `quantity_approved` | `INTEGER` | `NOT NULL`, `DEFAULT 0`, `CHECK (approved <= requested)` | Authorized quantity |
| `quantity_issued` | `INTEGER` | `NOT NULL`, `DEFAULT 0`, `CHECK (issued <= approved)` | Physically dispensed quantity |
| `quantity_returned` | `INTEGER` | `NOT NULL`, `DEFAULT 0`, `CHECK (returned <= issued)` | Physically checked-in quantity |
| `status` | `borrow_status` | `NOT NULL`, `DEFAULT 'pending'` | Line item lifecycle status |
| `notes` | `TEXT` | `NULLABLE` | Line item specific remarks |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, `DEFAULT utc(now())` | Record timestamp |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL`, `DEFAULT utc(now())` | Update timestamp |

### 3.6 `public.inventory_transactions`
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PK`, `DEFAULT gen_random_uuid()` | Immutable transaction identifier |
| `transaction_number` | `TEXT` | `NOT NULL`, `UNIQUE` | Sequential identifier (`TXN-YYYY-XXXXX`) |
| `component_id` | `UUID` | `NOT NULL`, `REFERENCES components(id)` | Subject component |
| `user_id` | `UUID` | `NOT NULL`, `REFERENCES profiles(id)` | Acting operator / staff member |
| `transaction_type` | `transaction_type` | `NOT NULL` | Movement classification (`stock_in`, `borrow_issued`, `borrow_returned`, `audit_adjustment`, etc.) |
| `quantity_delta` | `INTEGER` | `NOT NULL`, `CHECK (quantity_delta != 0)` | Signed quantity change (+ or -) |
| `quantity` | `INTEGER` | `NOT NULL`, `CHECK (> 0)` | Absolute quantity moved |
| `previous_quantity` | `INTEGER` | `NOT NULL`, `CHECK (>= 0)` | Stock level before transaction |
| `new_quantity` | `INTEGER` | `NOT NULL`, `CHECK (>= 0)` | Stock level after transaction |
| `borrow_request_id` | `UUID` | `NULLABLE`, `REFERENCES borrow_requests(id)` | Associated request linkage |
| `notes` | `TEXT` | `NULLABLE` | Audit explanation or supplier PO reference |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, `DEFAULT utc(now())` | Immutable audit timestamp |

---

## 4. Borrowing Lifecycle State Machine

```
              ┌─────────────┐
              │   pending   │ (User submits request)
              └──────┬──────┘
                     │
          ┌──────────┼──────────┐
          ▼          ▼          ▼
   ┌─────────────┐   │   ┌─────────────┐
   │  approved   │   │   │  cancelled  │ (User cancels before review)
   └──────┬──────┘   │   └─────────────┘
          │          ▼
          │   ┌─────────────┐
          │   │  rejected   │ (Staff rejects pending request)
          │   └─────────────┘
          │
          ├─────────────────────┐
          ▼                     ▼
   ┌─────────────┐       ┌─────────────┐
   │   issued    │       │  rejected   │ (Staff rejects approved request:
   └──────┬──────┘       └─────────────┘  releases reserved stock)
          │
          ├─────────────────────┐
          ▼                     ▼
   ┌────────────────────┐┌─────────────┐
   │ partially_returned ││  returned   │ (All items returned to active stock)
   └──────────┬─────────┘└─────────────┘
              │
              ▼
       ┌─────────────┐
       │  returned   │ (Final item returned)
       └─────────────┘
```

### Valid Transition Matrix

| From Status | Allowed Next Statuses | Operation | Stock Effect |
|---|---|---|---|
| `pending` | `approved` | `approve_borrow_request` | `available -= qty`, `reserved += qty` |
| `pending` | `rejected` | `reject_borrow_request` | None |
| `pending` | `cancelled` | Client update (owner) | None |
| `approved` | `issued` | `issue_borrow_request` | `on_hand -= qty`, `reserved -= qty` |
| `approved` | `rejected` | `reject_borrow_request` | `available += qty`, `reserved -= qty` (released) |
| `issued` | `returned` | `return_borrow_request` | `on_hand += qty`, `available += qty` |
| `issued` | `partially_returned` | `partial_return_borrow_request` | `on_hand += return_qty`, `available += return_qty` |
| `partially_returned` | `returned` | `return_borrow_request` / `partial_return` | Restores remaining items |
| `returned` | *None* (Terminal) | — | — |
| `rejected` | *None* (Terminal) | — | — |
| `cancelled` | *None* (Terminal) | — | — |

---

## 5. Row Level Security (RLS) Policy Matrix

| Table | `SELECT` | `INSERT` | `UPDATE` | `DELETE` |
| :--- | :--- | :--- | :--- | :--- |
| `profiles` | Authenticated users | Self (student forced) | Self (excluding role) / Admin | Admin |
| `categories` | Authenticated users | Staff (`admin`, `lab_assistant`) | Staff | Staff |
| `storage_locations` | Authenticated users | Staff | Staff | Staff |
| `components` | Authenticated users | Staff | Staff | Staff |
| `borrow_requests` | Own records / Staff | Authenticated (own `user_id`, pending only) | Staff (review) / Owner (cancel pending) | Denied |
| `borrow_request_items`| Own records / Staff | Authenticated (own request, pending only) | Staff | Denied |
| `inventory_transactions` | Staff (`admin`, `lab_assistant`) | Staff (`admin`, `lab_assistant`) | Denied (Immutable) | Denied (Immutable) |
| `audit_logs` | Admin only | System / Trigger only | Denied (Immutable) | Denied (Immutable) |

---

## 6. Migration Sequence & Reproduction Commands

The schema is 100% reproducible through version-controlled SQL migrations:

1. `supabase/migrations/20261015000000_initial_schema.sql` (Initial core tables & procedures)
2. `supabase/migrations/20261015010000_phase2_database_schema.sql` (Normalized profiles, strict constraints, updated_at triggers, anti-escalation security, RLS)
3. `supabase/migrations/20261015020000_seed_components.sql` (Authentic development inventory across 7 electronic categories)
4. `supabase/migrations/20261016000000_phase3_auth_and_authorization.sql` (Auth triggers, RBAC hardening, bootstrap admin)
5. `supabase/migrations/20261016010000_phase4_inventory_management.sql` (Stock receipt & adjustment stored procedures, search indexes)
6. `supabase/migrations/20261016020000_phase6_borrowing_workflow.sql` (Borrowing lifecycle: approve, issue, return, reject, partial return RPCs)

### Validation Commands:
```bash
# Verify TypeScript type compilation against updated schema
npm run typecheck

# Execute unit and integration test suites
npm run test

# Verify code formatting and linting standards
npm run lint

# Verify production build compilation
npm run build
```
