# RentEase — REST API Documentation

Base URL: `http://localhost:5001/api`  
Authentication: Bearer JWT in `Authorization: Bearer <token>` header.

---

## 1. Authentication (`/api/auth`)

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/api/auth/login` | Public | Authenticates `identifier` (email/username), `password`, and `role` (`landlord` \| `tenant`); returns JWT & user object. |
| `POST` | `/api/auth/logout` | Any Authenticated | Confirms logout (client discards JWT). |
| `GET` | `/api/auth/profile` | Any Authenticated | Returns current user profile; for `tenant`, includes assigned unit, property, due date, outstanding rent, payment history & landlord contact info. |

## 2. Properties (`/api/properties`) — Landlord Only

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/properties` | Lists properties with unit counts & income; supports `?search=` and `?city=`. |
| `GET` | `/api/properties/:id` | Returns property metadata and all associated units with tenant details. |
| `POST` | `/api/properties` | Creates a property (`name`, `city`, `owner_name`). Returns `201`. |
| `PUT` | `/api/properties/:id` | Updates property details. |
| `DELETE` | `/api/properties/:id` | Deletes property; returns `409 Conflict` if associated units exist. |

## 3. Rental Units (`/api/units`) — Landlord Only

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/units` | Lists units with filters (`property_id`, `city`, `unit_type`, `status`, `min_rent`, `max_rent`, `search`, `sort_by`, `sort_dir`). |
| `GET` | `/api/units/vacant` | Queries `vw_vacant_units` directly; supports `property_id`, `city`, `unit_type`, `max_rent`. |
| `GET` | `/api/units/:id` | Returns unit details and assigned tenant (if any). |
| `POST` | `/api/units` | Creates unit; enforces `monthly_rent > 0` (`400` if invalid). |
| `PUT` | `/api/units/:id` | Updates unit; blocks changing status away from `Occupied` while a tenant is assigned (`409`). |
| `DELETE` | `/api/units/:id` | Deletes unassigned unit; returns `409 Conflict` if occupied. |

## 4. Tenants (`/api/tenants`)

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/tenants` | Landlord | Lists tenants with property/unit & payment totals (`?search=`, `?status=active\|moved_out\|all`, `?property_id=`). |
| `GET` | `/api/tenants/:id` | Landlord or Self Tenant | Returns tenant profile & payment history (`403` if tenant accesses another tenant's ID). |
| `POST` | `/api/tenants` | Landlord | Transactional registration: locks vacant unit, inserts `Tenant`, updates `Unit.status = 'Occupied'`. Rejects duplicate phone or non-vacant unit (`409`). |
| `PUT` | `/api/tenants/:id` | Landlord | Updates tenant metadata and handles safe unit transfers in a transaction. |
| `PUT` | `/api/tenants/:id/move-out` | Landlord | Transactional move-out: sets `Tenant.unit_id = NULL` (preserving `RentPayment` history) and sets `Unit.status = 'Vacant'`. |

## 5. Rent Payments (`/api/payments`)

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/payments` | Landlord | Lists payments with filters (`property_id`, `tenant_id`, `month`, `status`, `search`) + filtered totals. |
| `POST` | `/api/payments` | Landlord | Records payment (`amount > 0`); rejects duplicate `(tenant_id, pay_month)` with `409 Conflict`. |
| `PUT` | `/api/payments/:id` | Landlord | Updates payment `status` (`Paid`, `Pending`, `Late`) or `amount`. |
| `POST` | `/api/payments/generate-monthly` | Landlord | Generates missing monthly `RentPayment` rows for all active tenants in a transaction. |
| `GET` | `/api/payments/pending` | Landlord | Lists all `Pending` payments after syncing overdue due dates. |
| `GET` | `/api/payments/late` | Landlord | Lists all `Late` payments after syncing overdue due dates. |
| `GET` | `/api/payments/tenant/:id` | Landlord or Self Tenant | Returns payment history for a tenant (`403` if another tenant requests it). |

## 6. Reports (`/api/reports`) — Landlord Only

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/reports/dashboard` | Returns all 10 KPI metrics, 5 chart datasets, recent activities & overdue alerts. |
| `GET` | `/api/reports/vacancy` | Returns `vw_vacant_units` (Query 10), `>2` vacant properties (Query 3), unassigned units (Query 5), vacant 2BHK under `max_rent` (Query 1), and occupancy rates. |
| `GET` | `/api/reports/monthly-income` | Returns Query 2 monthly income per property, expected vs collected, `RANK()` ranking, and trends. |
| `GET` | `/api/reports/overdue` | Generates missing current-month dues first, then returns Query 6 `Pending`/`Late` rows. |
| `GET` | `/api/reports/property-ranking` | Executes Bonus `RANK()` window query including zero-income properties. |
| `GET` | `/api/reports/above-average-rent` | Executes Query 7 (`AVG()` scalar subquery). |
| `GET` | `/api/reports/no-late-payments` | Executes Query 8 (`NOT EXISTS` correlated subquery). |

## 7. SQL Lab & Settings (`/api/sql`, `/api/settings`)

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/sql/queries` | Landlord | Returns metadata & SQL text for Queries 1–10 + Bonus + Database Schema metadata. |
| `POST` | `/api/sql/execute/:query_id` | Landlord | Executes predefined, parameterized SQL queries safely (`query_id` = `1`..`10` or `bonus`). |
| `GET` | `/api/settings` | Any Authenticated | Returns `app_settings` (`rent_due_day`, landlord contact info). |
| `PUT` | `/api/settings` | Landlord | Updates `rent_due_day` (1–28) and landlord contact fields. |
