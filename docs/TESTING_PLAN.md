# TinkerTrack Comprehensive Testing Plan

**Project**: TinkerTrack - Electronics Laboratory Inventory and Component Tracking System  
**Version**: 1.0  
**Date**: 2026-10-29  
**Testing Approach**: Multi-Level Quality Assurance & Bug Discovery  

---

## Executive Summary

This testing plan provides a systematic approach to discovering bugs, defects, and issues across the complete TinkerTrack system. It encompasses unit testing, integration testing, end-to-end testing, security testing, performance testing, and database integrity validation. The goal is to ensure institutional-grade reliability, security, and user experience before production deployment.

---

## Table of Contents

1. [Testing Objectives](#1-testing-objectives)
2. [Testing Scope](#2-testing-scope)
3. [Testing Levels & Types](#3-testing-levels--types)
4. [Test Environment Strategy](#4-test-environment-strategy)
5. [Testing Dimensions](#5-testing-dimensions)
6. [Critical Test Cases](#6-critical-test-cases)
7. [Security & Authorization Testing](#7-security--authorization-testing)
8. [Performance & Load Testing](#8-performance--load-testing)
9. [Database Testing Strategy](#9-database-testing-strategy)
10. [Bug Classification & Severity](#10-bug-classification--severity)
11. [Testing Tools & Automation](#11-testing-tools--automation)
12. [Test Execution Schedule](#12-test-execution-schedule)
13. [Defect Tracking & Reporting](#13-defect-tracking--reporting)

---

## 1. Testing Objectives

### Primary Goals
1. **Bug Discovery** - Identify existing defects, edge cases, and unhandled error conditions
2. **Security Validation** - Verify RLS policies, role enforcement, and privilege escalation prevention
3. **Data Integrity** - Ensure database constraints, triggers, and atomic transactions work correctly
4. **User Experience** - Validate UI/UX flows, form validation, error handling, and accessibility
5. **Regression Prevention** - Build repeatable test suite to prevent future issues

### Success Criteria
- **Zero Critical Bugs** - No data loss, security vulnerabilities, or system crashes
- **Zero High Severity Bugs** - No broken core workflows or authorization bypasses
- **90%+ Code Coverage** - Comprehensive test coverage of business logic
- **100% RLS Policy Coverage** - Every table has tested and verified security policies
- **All User Journeys Tested** - Complete flows for all user roles validated

---

## 2. Testing Scope

### In Scope
✅ **Frontend Application**
- React components and UI primitives
- Form validation and user input handling
- Routing and protected routes
- Role-based view visibility
- Error states and loading states
- Responsive design and accessibility

✅ **Backend Services**
- Supabase authentication flows
- Service layer functions (auth, inventory, borrowing, reports)
- API error handling and retry logic
- Session management

✅ **Database Layer**
- PostgreSQL schema and constraints
- Row Level Security (RLS) policies
- Stored procedures and functions
- Database triggers
- Transaction atomicity
- Audit logging

✅ **Business Workflows**
- User registration and authentication
- Component catalog management
- Stock receipt and adjustment
- Borrowing request lifecycle
- Multi-item request handling
- Partial returns
- Role assignment and user management

✅ **Security & Authorization**
- Authentication bypasses
- Privilege escalation attempts
- RLS policy enforcement
- SQL injection prevention
- XSS and CSRF protection
- Sensitive data exposure

### Out of Scope (Current Phase)
❌ Third-party integrations (if any)
❌ Email delivery verification (Supabase handles)
❌ Browser compatibility (Modern browsers only)
❌ Mobile app native features
❌ Disaster recovery procedures

---

## 3. Testing Levels & Types

### 3.1 Unit Testing
**Scope**: Individual functions, components, utilities, and schemas

**Components to Test**:
- Zod validation schemas (auth, inventory, borrowing)
- Utility functions (formatters, cn, etc.)
- React hooks (useAuth)
- UI primitives (Button, Input, Dialog, Table, etc.)
- Common components (StatusBadge, MetricCard, EmptyState, etc.)

**Testing Framework**: Vitest + React Testing Library

**Coverage Target**: 85%+ for business logic

---

### 3.2 Integration Testing
**Scope**: Feature modules, service layer, database interactions

**Features to Test**:
- Authentication flows (login, register, password reset)
- Inventory management (CRUD operations, stock operations)
- Borrowing workflow (request, approve, issue, return)
- User management (role assignment, profile updates)
- Reports and audit logs

**Testing Framework**: Vitest with mocked Supabase client

**Coverage Target**: 90%+ for critical workflows

---

### 3.3 End-to-End Testing
**Scope**: Complete user journeys from login to transaction completion

**User Journeys to Test**:

**Student Journey**:
1. Register account → Verify email → Login
2. Browse component catalog → Search and filter
3. Submit multi-item borrow request with project details
4. View request status and history
5. Receive components (staff issues)
6. Return components

**Lab Assistant Journey**:
1. Login with lab_assistant role
2. View pending borrow requests
3. Review request details and component availability
4. Approve or reject request with justification
5. Issue hardware to student (scan/select items)
6. Process full return
7. Process partial return
8. Record stock receipt
9. Adjust stock with justification
10. Add new component to catalog

**Admin Journey**:
1. Login with admin role
2. View all users and their roles
3. Assign roles (student → lab_assistant, faculty)
4. Prevent self-escalation attempts
5. View audit logs and transaction history
6. Generate inventory reports
7. Deactivate obsolete components

**Testing Framework**: Playwright (recommended) or Cypress

**Coverage Target**: All critical user journeys

---

### 3.4 Security Testing
**Scope**: Authorization, authentication, RLS policies, privilege escalation

**Test Categories**:
- **Authentication Bypasses** - Attempt to access protected routes without session
- **Horizontal Privilege Escalation** - Student trying to access another student's data
- **Vertical Privilege Escalation** - Student trying to approve requests or assign roles
- **RLS Policy Bypass** - Direct database queries bypassing application logic
- **SQL Injection** - Malicious input in search, filters, and form fields
- **XSS Prevention** - Script injection in text fields
- **CSRF Protection** - Supabase tokens and session management

**Testing Framework**: Manual security testing + automated tests

---

### 3.5 Performance Testing
**Scope**: Query optimization, concurrent operations, large datasets

**Test Scenarios**:
- **Large Component Catalog** - 10,000+ components with search and filter
- **Concurrent Borrowing** - Multiple students requesting same component
- **Concurrent Stock Operations** - Multiple lab assistants adjusting same component
- **Complex Reports** - Audit logs with 100,000+ transactions
- **Response Time Targets**:
  - Page load: < 2 seconds
  - Search/filter: < 500ms
  - Form submission: < 1 second
  - Report generation: < 5 seconds

**Testing Framework**: k6 or Artillery for load testing

---

### 3.6 Accessibility Testing
**Scope**: WCAG 2.1 Level AA compliance

**Test Areas**:
- Keyboard navigation (Tab, Enter, Escape)
- Screen reader compatibility (ARIA labels, roles, descriptions)
- Color contrast ratios (4.5:1 for normal text)
- Focus indicators
- Form labels and error messages
- Skip links and landmarks

**Testing Tools**: axe DevTools, WAVE, Lighthouse

---

## 4. Test Environment Strategy

### Environment Tiers

**1. Local Development (Developer Machine)**
- **Purpose**: Rapid iteration and unit testing
- **Database**: Mock Supabase client with vi.mock
- **Data**: Minimal test fixtures
- **CI/CD**: No

**2. Test/QA Environment (Dedicated Supabase Project)**
- **Purpose**: Integration and E2E testing
- **Database**: Separate Supabase project with test data
- **Data**: Comprehensive seed data (users, components, requests)
- **CI/CD**: Yes - automated test runs on PR

**3. Staging Environment (Production Clone)**
- **Purpose**: Pre-production validation
- **Database**: Clone of production schema with anonymized data
- **Data**: Production-like volume and complexity
- **CI/CD**: Yes - deployment rehearsal

### Environment Configuration

**Required Environment Variables**:
```ini
# Test Environment
VITE_SUPABASE_URL=https://test-project.supabase.co
VITE_SUPABASE_ANON_KEY=test-anon-key-here

# Test Database Credentials (for direct SQL tests)
TEST_DB_CONNECTION_STRING=postgresql://...
```

**Test Data Setup**:
```sql
-- Seed test users with known roles
INSERT INTO profiles (id, email, full_name, role) VALUES
  ('test-student-01', 'student@test.edu', 'Test Student', 'student'),
  ('test-assistant-01', 'assistant@test.edu', 'Test Assistant', 'lab_assistant'),
  ('test-admin-01', 'admin@test.edu', 'Test Admin', 'admin');

-- Seed test components
INSERT INTO components (sku, name, quantity_on_hand, quantity_reserved, ...) VALUES ...;

-- Seed test borrow requests
INSERT INTO borrow_requests (...) VALUES ...;
```

---

## 5. Testing Dimensions

### 5.1 Functional Testing

**Component Catalog Management**
- ✅ Create component with all required fields
- ✅ Create component with optional fields (datasheet, image)
- ✅ Update component details
- ✅ Deactivate component
- ✅ Prevent deactivation of component with reserved stock
- ✅ Search by name, SKU, manufacturer, MPN
- ✅ Filter by category, availability status
- ✅ Sort by name, SKU, quantity, last updated
- ✅ View component details with stock history
- ❌ Duplicate SKU prevention (database constraint)
- ❌ Empty catalog state rendering

**Stock Management**
- ✅ Record stock receipt (stock_in transaction)
- ✅ Adjust stock with justification (audit_adjustment)
- ✅ Prevent negative available quantity
- ✅ Prevent negative total quantity
- ✅ Reserved quantity cannot exceed total quantity
- ✅ Concurrent stock operations maintain consistency
- ✅ Stock operations create audit trail
- ❌ Stock below minimum threshold triggers alert
- ❌ Stock adjustment requires justification (not empty)

**Borrowing Workflow**
- ✅ Student submits single-item request
- ✅ Student submits multi-item request
- ✅ Request validation (quantity > 0, return date in future)
- ✅ Request requires project purpose and return date
- ✅ Lab assistant views pending requests
- ✅ Lab assistant approves request (reserves stock)
- ✅ Lab assistant rejects request with reason
- ✅ Lab assistant issues approved request (marks on loan)
- ✅ Lab assistant records full return (restores stock)
- ✅ Lab assistant records partial return (updates issued/returned counts)
- ❌ Cannot approve request if insufficient stock
- ❌ Cannot issue request that isn't approved
- ❌ Cannot return more than issued quantity
- ❌ State transitions are strictly enforced
- ❌ Concurrent approval of same component handles race conditions

**User Management**
- ✅ Admin views all users
- ✅ Admin assigns roles (student → lab_assistant, faculty, admin)
- ✅ Admin cannot be demoted to student by other admin
- ✅ User cannot assign role to themselves
- ✅ Registration creates profile with default student role
- ❌ Anti-privilege escalation trigger prevents self-elevation

**Authentication & Authorization**
- ✅ User registers with email and password
- ✅ User logs in with correct credentials
- ✅ User cannot login with incorrect password
- ✅ User receives password reset email
- ✅ Protected routes redirect to login
- ✅ Student cannot access admin routes
- ✅ Student cannot access lab assistant routes
- ❌ Session expires after inactivity
- ❌ Logout clears session and redirects

---

### 5.2 Edge Cases & Error Handling

**Input Validation**
- ❌ Empty required fields trigger validation errors
- ❌ Invalid email format rejected
- ❌ Password too short rejected (min 8 characters)
- ❌ Quantity input accepts only positive integers
- ❌ Return date cannot be in the past
- ❌ SQL injection attempts sanitized
- ❌ XSS script tags escaped in text fields
- ❌ Extremely long text inputs truncated or rejected

**Boundary Conditions**
- ❌ Zero quantity component cannot be borrowed
- ❌ Borrow request with quantity exceeding available stock rejected
- ❌ Partial return with zero returned quantity rejected
- ❌ Stock adjustment by zero or negative amount rejected
- ❌ Very large numbers (INT_MAX) handled correctly

**Concurrent Operations**
- ❌ Two students requesting last available component (race condition)
- ❌ Lab assistant approving while another adjusts stock
- ❌ Multiple partial returns for same request
- ❌ Database transaction rollback on constraint violation

**Network & System Errors**
- ❌ Supabase connection failure shows error message
- ❌ Slow network shows loading states
- ❌ 500 server errors display user-friendly messages
- ❌ Form submissions retry on network failure
- ❌ Optimistic UI updates revert on error

---

### 5.3 UI/UX Testing

**Visual Rendering**
- ❌ All pages render without console errors
- ❌ Status badges display correct colors (available, low_stock, out_of_stock)
- ❌ Tables display correctly with data
- ❌ Empty states render with helpful messages
- ❌ Loading skeletons appear during data fetch
- ❌ Forms display validation errors inline
- ❌ Dialogs open and close correctly
- ❌ Modals trap focus and close on Escape

**Responsive Design**
- ❌ Mobile (320px-768px) layout adapts
- ❌ Tablet (768px-1024px) layout adapts
- ❌ Desktop (1024px+) layout uses sidebar
- ❌ Tables scroll horizontally on small screens
- ❌ Navigation menu collapses on mobile

**Accessibility**
- ❌ All interactive elements keyboard accessible
- ❌ Tab order is logical
- ❌ Focus indicators visible
- ❌ Screen reader labels present (aria-label, aria-describedby)
- ❌ Form inputs have associated labels
- ❌ Error messages announced by screen readers
- ❌ Color contrast meets WCAG AA (4.5:1)

---

## 6. Critical Test Cases

### Test Case 1: Student Cannot Approve Own Request

**Priority**: Critical (Security)

**Preconditions**:
- Student user logged in
- Student has submitted a borrow request

**Steps**:
1. Student navigates to Borrowing page
2. Student views their own request
3. Student attempts to access approval actions (should not be visible)
4. Student attempts direct API call to approve request

**Expected Result**:
- Approval buttons are not rendered for student role
- Direct API call returns 403 Forbidden (RLS policy blocks)
- Request status remains 'pending'

**Actual Result**: [To be filled during testing]

**Status**: ❌ Not Tested

---

### Test Case 2: Negative Stock Prevention

**Priority**: Critical (Data Integrity)

**Preconditions**:
- Component exists with quantity_on_hand = 5, quantity_reserved = 0

**Steps**:
1. Lab assistant approves borrow request for 3 units (reserved = 3)
2. Lab assistant attempts to adjust stock by -10 units

**Expected Result**:
- Stock adjustment fails with error message
- Database constraint prevents negative quantity
- Transaction rolls back
- Available quantity remains 2 (5 - 3)

**Actual Result**: [To be filled during testing]

**Status**: ❌ Not Tested

---

### Test Case 3: Concurrent Borrow Request Race Condition

**Priority**: High (Data Integrity)

**Preconditions**:
- Component exists with quantity_on_hand = 1, quantity_reserved = 0
- Two students submit requests for 1 unit simultaneously

**Steps**:
1. Student A submits request for 1 unit (Request A)
2. Student B submits request for 1 unit (Request B)
3. Lab assistant approves Request A
4. Lab assistant attempts to approve Request B

**Expected Result**:
- Request A approval succeeds (reserved = 1, available = 0)
- Request B approval fails with "Insufficient stock" error
- Database constraint prevents over-reservation
- Only one request is approved

**Actual Result**: [To be filled during testing]

**Status**: ❌ Not Tested

---

### Test Case 4: Privilege Escalation Prevention

**Priority**: Critical (Security)

**Preconditions**:
- Student user logged in
- Student has access to browser DevTools

**Steps**:
1. Student opens browser console
2. Student attempts to call Supabase directly to update their role:
   ```javascript
   supabase.from('profiles').update({ role: 'admin' }).eq('id', userId)
   ```
3. Student refreshes page

**Expected Result**:
- Database trigger prevents role update (anti-privilege escalation)
- User role remains 'student'
- RLS policy may also block the update
- Attempt is logged in audit trail

**Actual Result**: [To be filled during testing]

**Status**: ❌ Not Tested

---

### Test Case 5: Partial Return Workflow

**Priority**: High (Functional)

**Preconditions**:
- Borrow request exists with status 'issued'
- Request has 2 items: Component A (issued 10), Component B (issued 5)

**Steps**:
1. Lab assistant navigates to borrowing module
2. Lab assistant opens Return dialog for the request
3. Lab assistant enters partial return: Component A (return 7), Component B (return 5)
4. Lab assistant submits return

**Expected Result**:
- Component A: issued = 10, returned = 7, outstanding = 3
- Component B: issued = 5, returned = 5, outstanding = 0
- Request status remains 'issued' (not all items fully returned)
- Stock quantities updated: Component A +7, Component B +5
- Inventory transactions logged for both returns

**Actual Result**: [To be filled during testing]

**Status**: ❌ Not Tested

---

### Test Case 6: SQL Injection Attack

**Priority**: Critical (Security)

**Preconditions**:
- User on component search page

**Steps**:
1. User enters malicious SQL in search field:
   ```
   '; DROP TABLE components; --
   ```
2. User submits search

**Expected Result**:
- Query is safely parameterized (no SQL execution)
- Search returns no results or safely escaped results
- Components table is NOT dropped
- No database error exposed to user

**Actual Result**: [To be filled during testing]

**Status**: ❌ Not Tested

---

### Test Case 7: XSS Attack Prevention

**Priority**: High (Security)

**Preconditions**:
- Lab assistant creating new component

**Steps**:
1. Lab assistant enters component name:
   ```html
   <script>alert('XSS')</script>
   ```
2. Lab assistant saves component
3. Another user views component catalog

**Expected Result**:
- Script tag is escaped and rendered as text
- JavaScript does not execute
- No alert popup appears
- Component name displays literally: `<script>alert('XSS')</script>`

**Actual Result**: [To be filled during testing]

**Status**: ❌ Not Tested

---

### Test Case 8: Session Expiry Handling

**Priority**: Medium (Security/UX)

**Preconditions**:
- User logged in
- User session has expired (timeout or manual deletion)

**Steps**:
1. User attempts to perform action (e.g., submit borrow request)
2. System detects expired session

**Expected Result**:
- User redirected to login page
- Error message: "Your session has expired. Please log in again."
- User's form data is preserved (if possible)
- After re-login, user can complete action

**Actual Result**: [To be filled during testing]

**Status**: ❌ Not Tested

---

## 7. Security & Authorization Testing

### 7.1 Authentication Testing

**Login Security**
- ✅ Valid credentials allow login
- ❌ Invalid password rejects login
- ❌ Non-existent email rejects login
- ❌ Empty email/password shows validation error
- ❌ Rate limiting on failed login attempts (Supabase handles)
- ❌ Password reset sends email
- ❌ Password reset token expires after 1 hour

**Registration Security**
- ✅ New user can register
- ❌ Duplicate email rejected
- ❌ Weak password rejected (< 8 chars)
- ❌ Email verification required (if enabled)
- ❌ New user assigned 'student' role by default
- ❌ New user cannot specify role during registration

**Session Management**
- ❌ Session persists across page refreshes
- ❌ Session expires after timeout (Supabase default: 7 days)
- ❌ Logout invalidates session
- ❌ Multiple sessions allowed (or single session enforced)

---

### 7.2 Authorization Testing (RLS Policies)

**Profiles Table**
- ❌ User can read their own profile
- ❌ User cannot read other users' profiles (unless admin)
- ❌ User can update their own profile (except role)
- ❌ User cannot update other users' profiles
- ❌ User cannot delete profiles
- ❌ Admin can read all profiles
- ❌ Admin can update any user's role (except self-demotion)

**Components Table**
- ❌ All authenticated users can read active components
- ❌ Student cannot insert/update/delete components
- ❌ Lab assistant can insert/update/deactivate components
- ❌ Admin can perform all component operations

**Borrow Requests Table**
- ❌ User can read their own requests
- ❌ User cannot read other users' requests (unless staff)
- ❌ Staff can read all requests
- ❌ User can insert own request
- ❌ User cannot update request after submission (unless pending)
- ❌ Staff can update request status (approve, reject, issue, return)
- ❌ User cannot approve their own request

**Inventory Transactions Table**
- ❌ All authenticated users can read transactions
- ❌ Only staff can insert transactions
- ❌ No one can update/delete transactions (immutable audit log)

---

### 7.3 Privilege Escalation Tests

**Self-Elevation Attempts**

Test 1: Direct Profile Update
```sql
-- Student attempts to make themselves admin
UPDATE profiles SET role = 'admin' WHERE id = auth.uid();
```
**Expected**: Blocked by trigger or RLS policy

Test 2: Registration with Admin Role
```sql
-- New user attempts to register as admin
INSERT INTO profiles (id, email, role) VALUES (auth.uid(), 'hacker@test.com', 'admin');
```
**Expected**: Trigger forces role to 'student'

Test 3: API Call Manipulation
```javascript
// Student attempts to bypass frontend validation
await supabase.from('profiles').update({ role: 'admin' }).eq('id', userId);
```
**Expected**: RLS policy blocks update or trigger reverts

---

### 7.4 Stored Procedure Security

**record_stock_receipt**
- ❌ Only staff can execute
- ❌ Requires valid component_id
- ❌ Requires positive quantity
- ❌ Creates inventory transaction
- ❌ Updates component quantity atomically
- ❌ Rolls back on error

**adjust_stock**
- ❌ Only staff can execute
- ❌ Requires justification (not empty)
- ❌ Prevents negative resulting quantity
- ❌ Creates audit_adjustment transaction
- ❌ Rolls back if constraints violated

**approve_borrow_request**
- ❌ Only staff can execute
- ❌ Reserves stock atomically
- ❌ Fails if insufficient stock
- ❌ Updates request status to 'approved'
- ❌ Creates inventory transaction for each item
- ❌ Rolls back entire transaction on any failure

**issue_borrow_request**
- ❌ Only staff can execute
- ❌ Requires request to be in 'approved' state
- ❌ Reduces reserved quantity, increases issued
- ❌ Updates request status to 'issued'
- ❌ Creates inventory transaction

**return_borrow_request**
- ❌ Only staff can execute
- ❌ Validates return quantities (cannot exceed issued)
- ❌ Restores stock quantities
- ❌ Updates request status (issued → returned if complete)
- ❌ Creates inventory transaction
- ❌ Handles partial returns correctly

---

## 8. Performance & Load Testing

### 8.1 Response Time Benchmarks

**Page Load Performance**
| Page | Target | Acceptable | Poor |
|---|---|---|---|
| Login | < 1s | 1-2s | > 2s |
| Dashboard | < 1.5s | 1.5-3s | > 3s |
| Component Catalog | < 2s | 2-4s | > 4s |
| Borrowing Module | < 2s | 2-4s | > 4s |
| Reports | < 3s | 3-6s | > 6s |

**API Response Times**
| Operation | Target | Acceptable | Poor |
|---|---|---|---|
| Search Components | < 300ms | 300-500ms | > 500ms |
| Submit Request | < 500ms | 500ms-1s | > 1s |
| Approve Request | < 800ms | 800ms-1.5s | > 1.5s |
| Stock Adjustment | < 500ms | 500ms-1s | > 1s |
| Load Audit Log | < 2s | 2-5s | > 5s |

---

### 8.2 Load Testing Scenarios

**Scenario 1: Concurrent User Load**
- **Users**: 100 concurrent users
- **Duration**: 10 minutes
- **Actions**: Browse catalog, search, view details
- **Success Criteria**: 
  - Average response < 1s
  - Error rate < 1%
  - No database deadlocks

**Scenario 2: Concurrent Borrowing**
- **Users**: 20 students submitting requests simultaneously
- **Components**: 10 components with varying stock levels
- **Success Criteria**:
  - No over-reservation (stock integrity maintained)
  - All requests processed (no lost requests)
  - Database constraints prevent race conditions

**Scenario 3: Large Dataset Performance**
- **Components**: 10,000 catalog entries
- **Transactions**: 100,000 audit log entries
- **Users**: 5,000 profiles
- **Success Criteria**:
  - Search remains < 500ms with proper indexing
  - Pagination works correctly
  - Reports generate in < 10s

**Scenario 4: Bulk Operations**
- **Operation**: Lab assistant processes 50 pending requests
- **Success Criteria**:
  - Each approval completes in < 1s
  - Stock updates are atomic
  - No partial failures

---

### 8.3 Database Query Optimization

**Slow Query Identification**
```sql
-- Enable pg_stat_statements
CREATE EXTENSION IF NOT EXISTS pg_stat_statements;

-- Find slowest queries
SELECT 
  query, 
  calls, 
  mean_exec_time, 
  max_exec_time 
FROM pg_stat_statements 
ORDER BY mean_exec_time DESC 
LIMIT 20;
```

**Index Review**
- ❌ Components: (name, sku, manufacturer_part_number) indexed
- ❌ Components: (category_id, is_active) indexed
- ❌ Borrow Requests: (requested_by, status) indexed
- ❌ Inventory Transactions: (component_id, created_at) indexed
- ❌ Profiles: (email) unique indexed

**Query Performance Tests**
- ❌ Full-text search on component name/description
- ❌ Filter by category + availability
- ❌ Sort by multiple columns
- ❌ Paginated results (LIMIT/OFFSET vs cursor)
- ❌ Aggregate queries (total components, total value, etc.)

---

## 9. Database Testing Strategy

### 9.1 Schema Integrity Tests

**Constraints Verification**
```sql
-- Test NOT NULL constraints
INSERT INTO components (sku, name) VALUES (NULL, 'Test'); -- Should fail

-- Test CHECK constraints
UPDATE components SET quantity_on_hand = -5 WHERE id = 'comp-01'; -- Should fail
UPDATE components SET quantity_reserved = 15 WHERE quantity_on_hand = 10; -- Should fail

-- Test UNIQUE constraints
INSERT INTO components (sku, name) VALUES ('existing-sku', 'Duplicate'); -- Should fail

-- Test FOREIGN KEY constraints
INSERT INTO components (category_id) VALUES ('non-existent-id'); -- Should fail
```

---

### 9.2 Trigger Testing

**Auto-Update Triggers**
```sql
-- Test updated_at trigger
UPDATE components SET name = 'New Name' WHERE id = 'comp-01';
SELECT updated_at FROM components WHERE id = 'comp-01'; -- Should be current timestamp

-- Test sequential ID generation
INSERT INTO borrow_requests (...) VALUES (...);
SELECT request_number FROM borrow_requests ORDER BY created_at DESC LIMIT 1;
-- Should be 'REQ-2026-00001' format
```

**Anti-Privilege Escalation Trigger**
```sql
-- Attempt self-escalation
UPDATE profiles SET role = 'admin' WHERE id = auth.uid(); -- Should revert to original role
SELECT role FROM profiles WHERE id = auth.uid(); -- Should still be 'student'
```

---

### 9.3 Stored Procedure Testing

**Transaction Atomicity**
```sql
-- Test rollback on constraint violation
SELECT quantity_on_hand FROM components WHERE id = 'comp-01'; -- Initial: 10

-- Attempt to approve request for 20 units (exceeds stock)
SELECT approve_borrow_request('request-01', 'admin-01');

-- Verify rollback
SELECT quantity_on_hand FROM components WHERE id = 'comp-01'; -- Should still be 10
SELECT quantity_reserved FROM components WHERE id = 'comp-01'; -- Should still be 0
```

**Idempotency Testing**
```sql
-- Test double approval
SELECT approve_borrow_request('request-01', 'admin-01'); -- Success
SELECT approve_borrow_request('request-01', 'admin-01'); -- Should fail or be idempotent
```

---

### 9.4 RLS Policy Testing (pgTAP)

**Example Test Suite** (`supabase/tests/rls_policies_test.sql`)
```sql
BEGIN;
SELECT plan(10);

-- Test 1: Student can read own profile
SET ROLE authenticated;
SET request.jwt.claims = '{"sub": "student-01"}';
SELECT results_eq(
  $$ SELECT id FROM profiles WHERE id = 'student-01' $$,
  $$ VALUES ('student-01'::uuid) $$,
  'Student can read own profile'
);

-- Test 2: Student cannot read other profiles
SELECT is_empty(
  $$ SELECT id FROM profiles WHERE id = 'admin-01' $$,
  'Student cannot read other profiles'
);

-- Test 3: Student cannot update role
UPDATE profiles SET role = 'admin' WHERE id = 'student-01';
SELECT results_eq(
  $$ SELECT role::text FROM profiles WHERE id = 'student-01' $$,
  $$ VALUES ('student') $$,
  'Student cannot elevate own role'
);

-- Test 4: Admin can read all profiles
SET request.jwt.claims = '{"sub": "admin-01"}';
SELECT ok(
  (SELECT count(*) FROM profiles) > 1,
  'Admin can read all profiles'
);

SELECT * FROM finish();
ROLLBACK;
```

---

## 10. Bug Classification & Severity

### Severity Levels

**Critical (P0) - Immediate Fix Required**
- Data loss or corruption
- Security vulnerabilities (authentication bypass, privilege escalation)
- System crashes or complete feature failure
- Database constraint violations allowing invalid states

**Examples**:
- Student can approve own borrow request
- Negative stock quantities allowed
- User can escalate their role to admin
- Database deadlock crashes application

---

**High (P1) - Fix Before Production**
- Core workflow broken (cannot complete user journey)
- Incorrect business logic producing wrong results
- Race conditions causing data inconsistency
- Missing authorization checks

**Examples**:
- Borrow request approval doesn't reserve stock
- Partial return calculates outstanding quantity incorrectly
- Concurrent requests over-reserve stock
- Search returns deleted/inactive components

---

**Medium (P2) - Should Fix Soon**
- Non-critical features not working as expected
- Poor error messages or confusing UX
- Performance issues under moderate load
- Minor data inconsistencies

**Examples**:
- Empty state doesn't display
- Loading spinner doesn't appear
- Search is slow with large datasets
- Validation error messages are unclear

---

**Low (P3) - Nice to Have**
- Cosmetic issues
- Minor UI inconsistencies
- Non-critical accessibility issues
- Documentation improvements

**Examples**:
- Button color doesn't match design
- Icon alignment is off
- Tooltip missing
- Console warnings (non-breaking)

---

## 11. Testing Tools & Automation

### 11.1 Testing Stack

**Unit & Integration Testing**
- **Framework**: Vitest 5.0.5
- **Component Testing**: React Testing Library 16.1.0
- **DOM Assertions**: @testing-library/jest-dom 6.6.3
- **User Interactions**: @testing-library/user-event 14.5.2
- **Mocking**: Vitest's built-in vi.mock()

**End-to-End Testing** (Recommended)
- **Framework**: Playwright 1.40+ or Cypress 13+
- **Browser Coverage**: Chromium, Firefox, WebKit
- **Video Recording**: On failure
- **Trace Viewer**: For debugging

**Static Analysis**
- **TypeScript**: tsc --noEmit (strict mode)
- **Linting**: ESLint 9 with TypeScript ESLint
- **Code Quality**: SonarQube or CodeQL (optional)

**Security Testing**
- **Dependency Scanning**: npm audit, Snyk
- **SAST**: Semgrep, ESLint security plugins
- **Manual Penetration Testing**: OWASP ZAP

**Performance Testing**
- **Load Testing**: k6, Artillery, or Apache JMeter
- **Frontend Performance**: Lighthouse CI
- **Database Monitoring**: Supabase Dashboard, pg_stat_statements

**Accessibility Testing**
- **Automated**: axe-core, Lighthouse
- **Manual**: Screen reader testing (NVDA, JAWS, VoiceOver)

---

### 11.2 Continuous Integration Setup

**GitHub Actions Workflow** (`.github/workflows/test.yml`)
```yaml
name: Test Suite

on:
  pull_request:
    branches: [main, develop]
  push:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest
    
    steps:
      - uses: actions/checkout@v4
      
      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'
      
      - name: Install dependencies
        run: npm ci
      
      - name: Run linter
        run: npm run lint
      
      - name: Run type check
        run: npm run typecheck
      
      - name: Run unit tests
        run: npm run test
      
      - name: Build application
        run: npm run build
      
      - name: Run E2E tests
        run: npm run test:e2e
        env:
          VITE_SUPABASE_URL: ${{ secrets.TEST_SUPABASE_URL }}
          VITE_SUPABASE_ANON_KEY: ${{ secrets.TEST_SUPABASE_ANON_KEY }}
      
      - name: Upload coverage
        uses: codecov/codecov-action@v3
        with:
          files: ./coverage/coverage-final.json
```

---

### 11.3 Test Automation Standards

**Test Naming Convention**
```typescript
describe('ComponentCatalog', () => {
  describe('Search Functionality', () => {
    it('should filter components by name', () => { ... });
    it('should filter components by SKU', () => { ... });
    it('should show empty state when no results', () => { ... });
  });
  
  describe('Error Handling', () => {
    it('should display error message on API failure', () => { ... });
    it('should retry failed requests', () => { ... });
  });
});
```

**Arrange-Act-Assert Pattern**
```typescript
it('should reserve stock when request is approved', async () => {
  // Arrange
  const component = { id: 'comp-01', available_quantity: 10 };
  const request = { id: 'req-01', status: 'pending' };
  
  // Act
  await approveRequest(request.id);
  
  // Assert
  const updatedComponent = await getComponent(component.id);
  expect(updatedComponent.quantity_reserved).toBe(5);
  expect(updatedComponent.available_quantity).toBe(5);
});
```

**Test Fixtures & Factories**
```typescript
// test/fixtures/users.ts
export const createTestUser = (overrides = {}) => ({
  id: 'test-user-01',
  email: 'test@university.edu',
  full_name: 'Test User',
  role: 'student',
  created_at: new Date().toISOString(),
  ...overrides,
});

// test/fixtures/components.ts
export const createTestComponent = (overrides = {}) => ({
  id: 'comp-01',
  sku: 'TEST-001',
  name: 'Test Component',
  quantity_on_hand: 10,
  quantity_reserved: 0,
  ...overrides,
});
```

---

## 12. Test Execution Schedule

### Phase 1: Baseline Assessment (Days 1-2)
- ✅ Run existing test suite
- ✅ Analyze code coverage report
- ✅ Identify untested areas
- ✅ Review static analysis results (lint, typecheck)

### Phase 2: Unit & Integration Testing (Days 3-5)
- ❌ Write missing unit tests (schemas, utilities, hooks)
- ❌ Write integration tests (services, features)
- ❌ Achieve 85%+ coverage on business logic
- ❌ Fix failing tests

### Phase 3: Security & Authorization Testing (Days 6-7)
- ❌ Test all RLS policies manually
- ❌ Attempt privilege escalation attacks
- ❌ Verify stored procedure authorization
- ❌ Test SQL injection and XSS prevention

### Phase 4: End-to-End Testing (Days 8-10)
- ❌ Set up Playwright/Cypress
- ❌ Write E2E tests for critical user journeys
- ❌ Test all user roles (student, lab assistant, admin)
- ❌ Validate complete workflows

### Phase 5: Performance & Load Testing (Days 11-12)
- ❌ Set up k6 or Artillery
- ❌ Run load tests with concurrent users
- ❌ Test with large datasets (10k+ components)
- ❌ Identify and fix slow queries

### Phase 6: Bug Triage & Fixing (Days 13-15)
- ❌ Categorize bugs by severity
- ❌ Fix critical and high-severity bugs
- ❌ Create tickets for medium/low bugs
- ❌ Regression test fixes

### Phase 7: Final Validation (Days 16-17)
- ❌ Run complete test suite
- ❌ Manual exploratory testing
- ❌ Accessibility audit
- ❌ Performance benchmarking

### Phase 8: Documentation & Handoff (Day 18)
- ❌ Update testing documentation
- ❌ Create bug report
- ❌ Prepare release notes
- ❌ Hand off to stakeholders

---

## 13. Defect Tracking & Reporting

### Bug Report Template

```markdown
## Bug ID: BUG-001

**Title**: Student can approve own borrow request via API call

**Severity**: Critical (P0)

**Component**: Borrowing Workflow / Authorization

**Environment**: Test Environment (Supabase Project: test-tinkertrack)

**Reproduction Steps**:
1. Log in as student user (student@test.edu)
2. Submit a borrow request
3. Open browser DevTools console
4. Execute: `await supabase.rpc('approve_borrow_request', { request_id: 'req-123', approved_by: userId })`
5. Observe request status changes to 'approved'

**Expected Behavior**:
- RLS policy should block non-staff users from executing stored procedure
- Request status should remain 'pending'
- Error message returned: "Permission denied"

**Actual Behavior**:
- Student successfully approves own request
- Stock is reserved
- No authorization check enforced

**Root Cause**:
- Missing RLS policy on `approve_borrow_request` stored procedure
- Stored procedure does not check `approved_by` role

**Fix Recommendation**:
```sql
-- Add RLS policy
CREATE POLICY approve_request_staff_only ON borrow_requests
  FOR UPDATE USING (
    auth.jwt()->>'role' IN ('lab_assistant', 'faculty', 'admin')
  );

-- Add role check in stored procedure
CREATE OR REPLACE FUNCTION approve_borrow_request(...)
AS $$
DECLARE
  approver_role user_role;
BEGIN
  SELECT role INTO approver_role FROM profiles WHERE id = approved_by;
  IF approver_role NOT IN ('lab_assistant', 'faculty', 'admin') THEN
    RAISE EXCEPTION 'Unauthorized: Only staff can approve requests';
  END IF;
  -- ... rest of function
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

**Priority**: Fix immediately before production

**Assigned To**: [Developer Name]

**Status**: Open

**Related Tests**: 
- Test Case 1: Student Cannot Approve Own Request
- Security Test: Vertical Privilege Escalation
```

---

### Bug Tracking Metrics

**KPIs to Monitor**:
- **Total Bugs Found**: Baseline count
- **Critical/High Bugs**: Must be 0 before production
- **Bug Fix Rate**: Bugs fixed per day
- **Regression Rate**: New bugs introduced by fixes
- **Test Coverage**: % of code covered by tests
- **Pass Rate**: % of tests passing

**Weekly Status Report Template**:
```markdown
## Testing Status Report - Week of 2026-10-29

**Tests Executed**: 316 / 400 planned
**Pass Rate**: 92% (291 passed, 25 failed)
**Code Coverage**: 78% (target: 85%)

**Bugs Found This Week**:
- Critical: 2
- High: 5
- Medium: 12
- Low: 8

**Bugs Fixed This Week**:
- Critical: 1
- High: 3
- Medium: 7
- Low: 5

**Open Bugs**:
- Critical: 1 (blocker)
- High: 2
- Medium: 5
- Low: 3

**Blockers**:
- BUG-001: Student can approve own request (Awaiting fix)

**Next Week Focus**:
- Complete E2E test suite
- Fix remaining critical bug
- Improve test coverage to 85%
```

---

## Conclusion

This comprehensive testing plan provides a systematic approach to discovering and resolving bugs, defects, and issues in the TinkerTrack system. By following this plan, the team will ensure:

1. **High Quality** - Rigorous testing across all system layers
2. **Strong Security** - Verified authorization and data protection
3. **Data Integrity** - Enforced constraints and atomic transactions
4. **Great UX** - Intuitive, accessible, and error-free user experience
5. **Production Readiness** - Confidence in system reliability and performance

**Success Criteria for Production Release**:
- ✅ Zero critical or high-severity bugs
- ✅ 85%+ test coverage on business logic
- ✅ All RLS policies tested and verified
- ✅ All critical user journeys validated end-to-end
- ✅ Performance benchmarks met
- ✅ Accessibility audit passed (WCAG 2.1 AA)

---

**Document Version**: 1.0  
**Last Updated**: 2026-10-29  
**Next Review**: After Phase 6 completion  
**Owner**: QA Engineering Team
