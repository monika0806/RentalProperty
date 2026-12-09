# RentEase — Entity-Relationship (ER) Diagram

## Core 4-Table Rental Domain ER Diagram

```mermaid
erDiagram
    PROPERTY ||--o{ UNIT : "contains (1 to N)"
    UNIT ||--o| TENANT : "occupied by (1 to 0..1)"
    TENANT ||--o{ RENTPAYMENT : "makes (1 to N)"

    PROPERTY {
        INT property_id PK "AUTO_INCREMENT"
        VARCHAR(150) name "NOT NULL"
        VARCHAR(100) city "NOT NULL"
        VARCHAR(150) owner_name "NOT NULL"
    }

    UNIT {
        INT unit_id PK "AUTO_INCREMENT"
        INT property_id FK "NOT NULL, REFERENCES Property(property_id)"
        ENUM unit_type "1RK, 1BHK, 2BHK, 3BHK, 4BHK, Studio"
        DECIMAL(10_2) monthly_rent "NOT NULL, CHECK (monthly_rent > 0)"
        ENUM status "Vacant, Occupied, Maintenance (DEFAULT Vacant)"
    }

    TENANT {
        INT tenant_id PK "AUTO_INCREMENT"
        VARCHAR(150) name "NOT NULL"
        VARCHAR(15) phone "NOT NULL, UNIQUE"
        INT unit_id FK "NULLABLE, UNIQUE, REFERENCES Unit(unit_id)"
        DATE move_in_date "NOT NULL"
    }

    RENTPAYMENT {
        INT payment_id PK "AUTO_INCREMENT"
        INT tenant_id FK "NOT NULL, REFERENCES Tenant(tenant_id)"
        DATE pay_month "NOT NULL, 1st of month"
        DECIMAL(10_2) amount "NOT NULL, CHECK (amount > 0)"
        ENUM status "Paid, Pending, Late (DEFAULT Pending)"
    }
```

## Cardinalities & Key Constraints

| Relationship | Cardinality | Enforcement Mechanism |
|---|---|---|
| `Property` → `Unit` | **1 : N** (One property contains many units) | `Unit.property_id` `NOT NULL`, `FOREIGN KEY` referencing `Property(property_id)` with `ON DELETE RESTRICT` |
| `Unit` → `Tenant` | **1 : 0..1** (One unit has zero or one active tenant) | `Tenant.unit_id` `UNIQUE` & nullable `FOREIGN KEY` referencing `Unit(unit_id)` with `ON DELETE RESTRICT` |
| `Tenant` → `RentPayment` | **1 : N** (One tenant has many monthly payment records) | `RentPayment.tenant_id` `NOT NULL`, `FOREIGN KEY` referencing `Tenant(tenant_id)` with `ON DELETE RESTRICT`; `UNIQUE (tenant_id, pay_month)` |

## Optional Application-Support Tables (Outside Core 4)

- **`app_users`**: Stores JWT/bcrypt authentication credentials (`user_id`, `username`, `email`, `password_hash`, `role`, nullable `tenant_id` FK → `Tenant(tenant_id)`), keeping security credentials isolated from core rental entities.
- **`app_settings`**: Stores configurable system preferences (`rent_due_day` defaulting to `5`, and landlord contact info shown in the Tenant Portal).
