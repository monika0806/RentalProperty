# RentEase — Database Design & Normalization

## 1. Relational Schema (`rental_management`)

1. **Property**(`<u>property_id</u>`, `name`, `city`, `owner_name`)
2. **Unit**(`<u>unit_id</u>`, `property_id` [FK → Property], `unit_type`, `monthly_rent`, `status`)
   - `CHECK (monthly_rent > 0)`
   - `ON DELETE RESTRICT ON UPDATE CASCADE`
3. **Tenant**(`<u>tenant_id</u>`, `name`, `phone` [UNIQUE], `unit_id` [FK → Unit, UNIQUE, NULLABLE], `move_in_date`)
   - `ON DELETE RESTRICT ON UPDATE CASCADE`
4. **RentPayment**(`<u>payment_id</u>`, `tenant_id` [FK → Tenant], `pay_month`, `amount`, `status`)
   - `CHECK (amount > 0)`
   - `UNIQUE (tenant_id, pay_month)`
   - `ON DELETE RESTRICT ON UPDATE CASCADE`

### Persistent SQL View
- **`vw_vacant_units`**: Projects `unit_id`, `property_id`, `property_name`, `city`, `unit_type`, `monthly_rent`, `status` by joining `Unit` and `Property` where `u.status = 'Vacant'`.

---

## 2. Normalization Analysis (Up to 3NF)

### First Normal Form (1NF)
- Every column holds atomic scalar values (no repeating groups, arrays, or comma-separated lists).
- Each table has a single surrogate `AUTO_INCREMENT` primary key (`property_id`, `unit_id`, `tenant_id`, `payment_id`).

### Second Normal Form (2NF)
- All tables are in 1NF and use single-column primary keys (`property_id`, `unit_id`, `tenant_id`, `payment_id`). Therefore, no partial functional dependencies exist on any non-prime attribute.
- In `RentPayment`, the candidate key `(tenant_id, pay_month)` uniquely determines `amount` and `status` for that tenant-month pair.

### Third Normal Form (3NF)
- **No transitive dependencies**:
  - `Property` stores building metadata (`name`, `city`, `owner_name`) keyed only by `property_id`.
  - `Unit` references `property_id` instead of repeating `property_name` or `city`.
  - `Tenant` references `unit_id` instead of duplicating `monthly_rent` or `property_id`.
  - `RentPayment` stores the billed `amount` for that specific month (preserving historical rent amounts even if `Unit.monthly_rent` changes later) and references `tenant_id`.

### Key Modeling Assumptions
- A property has a single `owner_name` string attribute (as specified). If multi-owner co-ownership were needed, an `Owner` table would be extracted.
- `Tenant.unit_id` uses MySQL's `UNIQUE` index on a nullable column: MySQL permits multiple `NULL` values (for moved-out tenants) while strictly forbidding two active tenants from referencing the same `unit_id`.

---

## 3. Limitations of Strictly Using the Four Core Tables

Because the academic specification fixes the core rental domain to **exactly four tables** (`Property`, `Unit`, `Tenant`, `RentPayment`), two subtle historical edge cases exist and are documented here:

1. **Historical Property Income After Tenant Move-Out**:
   - `RentPayment` references `tenant_id`, and `Property`/`Unit` are reached via `Tenant.unit_id -> Unit.unit_id -> Property.property_id`.
   - When a tenant moves out, `Tenant.unit_id` is set to `NULL` to free the unit while keeping `RentPayment` records intact.
   - Consequently, once a tenant moves out, their past `RentPayment` rows remain intact in `RentPayment` (and appear in tenant payment history), but joins through `Tenant.unit_id` no longer attribute those past payments to their former `Unit`/`Property`.
   - *Production upgrade path*: Add a `Lease` (`lease_id`, `tenant_id`, `unit_id`, `start_date`, `end_date`) or store `unit_id` on `RentPayment`.
2. **Preserving `Late` Evidence When Settling Dues**:
   - `RentPayment.status` is an `ENUM('Paid', 'Pending', 'Late')`.
   - When a payment marked `'Late'` is later paid and updated to `'Paid'`, the `'Late'` value is overwritten in that row.
   - *Production upgrade path*: Add a `paid_date` or `was_late` boolean column to `RentPayment`.

---

## 4. Optional Schema Extensions (Isolated from Core 4 Tables)

- **`app_users`**: Holds `username`, `email`, bcrypt `password_hash`, `role` (`landlord` | `tenant`), and nullable `tenant_id` (`FK -> Tenant(tenant_id)`). Keeps authentication completely separate from `Tenant` and avoids insecure phone-only login.
- **`app_settings`**: Holds key-value configuration (`rent_due_day` defaulting to `5`, plus landlord contact info displayed in the Tenant Portal).

---

## 5. DBMS Concepts Demonstrated

| Concept | Where Demonstrated |
|---|---|
| DDL (`CREATE`, `ALTER`, `DROP`, `VIEW`) | `database/schema.sql`, `database/views.sql` |
| DML (`INSERT`, `UPDATE`, `DELETE`) | `database/seed.sql`, `routes/*.py`, SQL Lab Query 9 |
| `PRIMARY KEY`, `FOREIGN KEY`, `UNIQUE`, `CHECK`, `NOT NULL` | `database/schema.sql` |
| `WHERE`, `AND`, `OR`, `IN`, `ORDER BY` | Queries 1, 6, filter routes |
| `SUM()`, `COUNT()`, `AVG()`, `GROUP BY`, `HAVING` | Queries 2, 3, 7, 8 |
| `INNER JOIN`, `LEFT JOIN`, `IS NULL` | Queries 1–5, Bonus Query |
| Subqueries & Correlated Subquery (`NOT EXISTS`) | Queries 7 & 8 |
| SQL Views (`vw_vacant_units`) | `database/views.sql`, Query 10, `/api/units/vacant`, `/api/reports/vacancy` |
| Window Functions (`RANK() OVER`) | Bonus Query, Dashboard, Income Reports |
| ACID Transactions (`START TRANSACTION`, `COMMIT`, `ROLLBACK`) | Tenant registration, move-out, billing generation, SQL Lab Query 9 |
