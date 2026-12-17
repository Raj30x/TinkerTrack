-- Run in the project's Supabase SQL Editor as postgres. Read only, no user details returned.
-- Schema differences appear as MISMATCH rows. An equivalent key with a different name
-- may appear twice. Review differences before applying the separate migration.
WITH expected(obj, item, value) AS (VALUES
('public.access_requests', 'columns', 'admin_notes text?, created_at timestamptz, department text?, email text, full_name text, id uuid, reason text, requested_role user_role, reviewed_at timestamptz?, reviewed_by uuid?, staff_or_employee_id text?, status text, updated_at timestamptz'),
('public.audit_logs', 'columns', 'action text, created_at timestamptz, id uuid, ip_address text?, new_data jsonb?, old_data jsonb?, performed_by uuid?, record_id text, table_name text'),
('app_private.bootstrap_authorizations', 'columns', 'consumed bool, created_at timestamptz, target_profile_id uuid, txid text'),
('public.borrow_request_items', 'columns', 'component_id uuid, created_at timestamptz, id uuid, notes text?, quantity_approved int4, quantity_consumed int4, quantity_issued int4, quantity_requested int4, quantity_returned int4, request_id uuid, status borrow_status, updated_at timestamptz'),
('public.borrow_requests', 'columns', 'actual_return_date timestamptz?, approved_at timestamptz?, approved_by uuid?, course_code text?, created_at timestamptz, expected_return_date timestamptz?, id uuid, notes text?, project_name text?, purpose text, removed_at timestamptz?, request_number text, requested_at timestamptz, required_date timestamptz?, review_notes text?, reviewed_at timestamptz?, reviewed_by uuid?, status borrow_status, student_id uuid?, updated_at timestamptz, user_id uuid?'),
('public.categories', 'columns', 'created_at timestamptz, description text?, id uuid, name text, parent_id uuid?, slug text, updated_at timestamptz'),
('public.components', 'columns', 'available_quantity int4, category_id uuid?, created_at timestamptz, created_by uuid?, datasheet_url text?, description text?, id uuid, image_url text?, is_active bool, is_consumable bool, manufacturer text?, manufacturer_part_number text?, min_threshold int4, name text, package_type text?, quantity_on_hand int4, quantity_reserved int4, reorder_revision int4, reorder_status text?, reserved_quantity int4, sku text, storage_location text?, storage_location_id uuid?, total_quantity int4, unit_of_measurement text, updated_at timestamptz'),
('app_private.document_counters', 'columns', 'last_number int8, prefix text, year text'),
('public.inventory_transactions', 'columns', 'borrow_request_id uuid?, component_id uuid, created_at timestamptz, id uuid, new_quantity int4, notes text?, performed_by uuid?, previous_quantity int4, quantity int4, quantity_delta int4?, reference_request_id uuid?, transaction_number text, transaction_type transaction_type, user_id uuid?'),
('public.profiles', 'columns', 'created_at timestamptz, department text?, email text, full_name text, id uuid, phone text?, role user_role, student_or_staff_id text?, updated_at timestamptz'),
('public.storage_locations', 'columns', 'bin text?, cabinet text, created_at timestamptz, description text?, id uuid, lab_name text, shelf text, updated_at timestamptz'),
('public.access_requests', 'access_requests_pkey', 'PRIMARY KEY (id)'),
('public.access_requests', 'access_requests_reviewed_by_fkey', 'FOREIGN KEY (reviewed_by) REFERENCES profiles(id) ON DELETE SET NULL'),
('public.audit_logs', 'audit_logs_performed_by_fkey', 'FOREIGN KEY (performed_by) REFERENCES profiles(id) ON DELETE SET NULL'),
('public.audit_logs', 'audit_logs_pkey', 'PRIMARY KEY (id)'),
('app_private.bootstrap_authorizations', 'bootstrap_authorizations_pkey', 'PRIMARY KEY (target_profile_id)'),
('app_private.bootstrap_authorizations', 'bootstrap_authorizations_target_profile_id_fkey', 'FOREIGN KEY (target_profile_id) REFERENCES profiles(id) ON DELETE CASCADE'),
('public.borrow_request_items', 'borrow_request_items_component_id_fkey', 'FOREIGN KEY (component_id) REFERENCES components(id) ON DELETE RESTRICT'),
('public.borrow_request_items', 'borrow_request_items_pkey', 'PRIMARY KEY (id)'),
('public.borrow_request_items', 'borrow_request_items_request_id_fkey', 'FOREIGN KEY (request_id) REFERENCES borrow_requests(id) ON DELETE CASCADE'),
('public.borrow_request_items', 'uq_request_component', 'UNIQUE (request_id, component_id)'),
('public.borrow_requests', 'borrow_requests_approved_by_fkey', 'FOREIGN KEY (approved_by) REFERENCES profiles(id) ON DELETE SET NULL'),
('public.borrow_requests', 'borrow_requests_pkey', 'PRIMARY KEY (id)'),
('public.borrow_requests', 'borrow_requests_request_number_key', 'UNIQUE (request_number)'),
('public.borrow_requests', 'borrow_requests_reviewed_by_fkey', 'FOREIGN KEY (reviewed_by) REFERENCES profiles(id) ON DELETE SET NULL'),
('public.borrow_requests', 'borrow_requests_student_id_fkey', 'FOREIGN KEY (student_id) REFERENCES profiles(id) ON DELETE RESTRICT'),
('public.borrow_requests', 'borrow_requests_user_id_fkey', 'FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE RESTRICT'),
('public.categories', 'categories_name_key', 'UNIQUE (name)'),
('public.categories', 'categories_parent_id_fkey', 'FOREIGN KEY (parent_id) REFERENCES categories(id) ON DELETE SET NULL'),
('public.categories', 'categories_pkey', 'PRIMARY KEY (id)'),
('public.categories', 'categories_slug_key', 'UNIQUE (slug)'),
('public.components', 'components_category_id_fkey', 'FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL'),
('public.components', 'components_created_by_fkey', 'FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE SET NULL'),
('public.components', 'components_pkey', 'PRIMARY KEY (id)'),
('public.components', 'components_sku_key', 'UNIQUE (sku)'),
('public.components', 'components_storage_location_id_fkey', 'FOREIGN KEY (storage_location_id) REFERENCES storage_locations(id) ON DELETE SET NULL'),
('app_private.document_counters', 'document_counters_pkey', 'PRIMARY KEY (prefix, year)'),
('public.inventory_transactions', 'inventory_transactions_borrow_request_id_fkey', 'FOREIGN KEY (borrow_request_id) REFERENCES borrow_requests(id) ON DELETE SET NULL'),
('public.inventory_transactions', 'inventory_transactions_component_id_fkey', 'FOREIGN KEY (component_id) REFERENCES components(id) ON DELETE RESTRICT'),
('public.inventory_transactions', 'inventory_transactions_performed_by_fkey', 'FOREIGN KEY (performed_by) REFERENCES profiles(id) ON DELETE RESTRICT'),
('public.inventory_transactions', 'inventory_transactions_pkey', 'PRIMARY KEY (id)'),
('public.inventory_transactions', 'inventory_transactions_reference_request_id_fkey', 'FOREIGN KEY (reference_request_id) REFERENCES borrow_requests(id) ON DELETE SET NULL'),
('public.inventory_transactions', 'inventory_transactions_transaction_number_key', 'UNIQUE (transaction_number)'),
('public.inventory_transactions', 'inventory_transactions_user_id_fkey', 'FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE RESTRICT'),
('public.profiles', 'profiles_email_key', 'UNIQUE (email)'),
('public.profiles', 'profiles_id_fkey', 'FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE'),
('public.profiles', 'profiles_pkey', 'PRIMARY KEY (id)'),
('public.storage_locations', 'storage_locations_pkey', 'PRIMARY KEY (id)'),
('public.storage_locations', 'uq_lab_storage', 'UNIQUE (lab_name, cabinet, shelf, bin)')
), actual AS (
 SELECT table_schema||'.'||table_name AS obj, 'columns' AS item,
        string_agg(column_name||' '||udt_name||CASE WHEN is_nullable='YES' THEN '?' ELSE '' END, ', ' ORDER BY column_name COLLATE "C") AS value
 FROM information_schema.columns JOIN information_schema.tables USING(table_catalog,table_schema,table_name)
 WHERE table_schema IN ('app_private','public') AND table_type='BASE TABLE'
 GROUP BY table_schema,table_name
 UNION ALL
 SELECT n.nspname||'.'||r.relname,c.conname::text,replace(pg_get_constraintdef(c.oid),'REFERENCES public.','REFERENCES ')
 FROM pg_constraint c JOIN pg_class r ON r.oid=c.conrelid JOIN pg_namespace n ON n.oid=r.relnamespace
 WHERE n.nspname IN ('app_private','public') AND c.contype IN ('p','u','f')
), differences AS (
 SELECT 'MISMATCH' AS result,obj,item,e.value AS expected,a.value AS observed
 FROM expected e FULL JOIN actual a USING(obj,item) WHERE e.value IS DISTINCT FROM a.value
)
SELECT * FROM differences
UNION ALL
SELECT 'CHECK','auth.users','signup trigger','AFTER INSERT enabled, security definer',
  (SELECT string_agg(pg_get_triggerdef(t.oid)||' / enabled='||t.tgenabled::text||' / definer='||p.prosecdef::text, ' | ')
   FROM pg_trigger t JOIN pg_proc p ON p.oid=t.tgfoid WHERE t.tgrelid='auth.users'::regclass AND NOT t.tgisinternal AND (t.tgtype & 4)<>0)
UNION ALL SELECT 'CHECK','auth.users','users missing profile','0',
  (SELECT count(*)::text FROM auth.users u LEFT JOIN public.profiles p ON u.id=p.id WHERE p.id IS NULL)
UNION ALL SELECT 'CHECK','public.profiles','profiles missing user','0',
  (SELECT count(*)::text FROM public.profiles p LEFT JOIN auth.users u ON u.id=p.id WHERE u.id IS NULL)
UNION ALL SELECT 'CHECK','public.profiles','authenticated INSERT','false after migration',
  has_table_privilege('authenticated','public.profiles','INSERT')::text
ORDER BY 1 DESC,2,3;
