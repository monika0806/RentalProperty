-- ============================================================================
-- RentEase - Rental Property Management System
-- Database Schema (MySQL 8.0+)
-- ============================================================================
-- Core Requirement:
--   The rental domain consists of EXACTLY FOUR core tables:
--     1. Property
--     2. Unit
--     3. Tenant
--     4. RentPayment
--
-- Optional Application-Support Extensions (kept strictly separate):
--   - app_users: Authentication credentials (JWT/bcrypt) & role mapping.
--     Kept separate from Tenant/Property so authentication never relies on
--     phone numbers alone or pollutes core domain tables.
--   - app_settings: Configurable system preferences (e.g. default rent due day
--     and landlord contact details shown in the Tenant Portal).
-- ============================================================================

CREATE DATABASE IF NOT EXISTS rental_management
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE rental_management;

-- Drop dependent view and tables cleanly in reverse foreign-key order
DROP VIEW IF EXISTS vw_vacant_units;
DROP TABLE IF EXISTS app_users;
DROP TABLE IF EXISTS app_settings;
DROP TABLE IF EXISTS RentPayment;
DROP TABLE IF EXISTS Tenant;
DROP TABLE IF EXISTS Unit;
DROP TABLE IF EXISTS Property;

-- ----------------------------------------------------------------------------
-- Table 1: Property
-- ----------------------------------------------------------------------------
CREATE TABLE Property (
    property_id INT AUTO_INCREMENT PRIMARY KEY,
    name        VARCHAR(150) NOT NULL,
    city        VARCHAR(100) NOT NULL,
    owner_name  VARCHAR(150) NOT NULL
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- Table 2: Unit
-- ----------------------------------------------------------------------------
CREATE TABLE Unit (
    unit_id      INT AUTO_INCREMENT PRIMARY KEY,
    property_id  INT NOT NULL,
    unit_type    ENUM('1RK', '1BHK', '2BHK', '3BHK', '4BHK', 'Studio') NOT NULL,
    monthly_rent DECIMAL(10, 2) NOT NULL,
    status       ENUM('Vacant', 'Occupied', 'Maintenance') NOT NULL DEFAULT 'Vacant',
    CONSTRAINT chk_unit_monthly_rent CHECK (monthly_rent > 0),
    CONSTRAINT fk_unit_property
        FOREIGN KEY (property_id) REFERENCES Property(property_id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- Table 3: Tenant
-- ----------------------------------------------------------------------------
-- unit_id is UNIQUE and nullable:
--   * UNIQUE ensures at most one active tenant can occupy a given unit.
--   * NULL is permitted when a tenant moves out so historical RentPayment
--     records are retained without breaking referential integrity.
-- ----------------------------------------------------------------------------
CREATE TABLE Tenant (
    tenant_id    INT AUTO_INCREMENT PRIMARY KEY,
    name         VARCHAR(150) NOT NULL,
    phone        VARCHAR(15)  NOT NULL,
    unit_id      INT NULL,
    move_in_date DATE NOT NULL,
    CONSTRAINT uq_tenant_phone UNIQUE (phone),
    CONSTRAINT uq_tenant_unit  UNIQUE (unit_id),
    CONSTRAINT fk_tenant_unit
        FOREIGN KEY (unit_id) REFERENCES Unit(unit_id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- Table 4: RentPayment
-- ----------------------------------------------------------------------------
-- pay_month always stores the first day of the billing month (YYYY-MM-01).
-- UNIQUE (tenant_id, pay_month) prevents duplicate monthly payment records.
-- ----------------------------------------------------------------------------
CREATE TABLE RentPayment (
    payment_id INT AUTO_INCREMENT PRIMARY KEY,
    tenant_id  INT NOT NULL,
    pay_month  DATE NOT NULL,
    amount     DECIMAL(10, 2) NOT NULL,
    status     ENUM('Paid', 'Pending', 'Late') NOT NULL DEFAULT 'Pending',
    CONSTRAINT chk_payment_amount CHECK (amount > 0),
    CONSTRAINT uq_tenant_pay_month UNIQUE (tenant_id, pay_month),
    CONSTRAINT fk_payment_tenant
        FOREIGN KEY (tenant_id) REFERENCES Tenant(tenant_id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ============================================================================
-- Optional Schema Extensions (Authentication & App Settings)
-- ============================================================================

-- Separate authentication table (never mixed into the 4 core domain tables)
CREATE TABLE app_users (
    user_id       INT AUTO_INCREMENT PRIMARY KEY,
    username      VARCHAR(80)  NOT NULL,
    email         VARCHAR(150) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role          ENUM('landlord', 'tenant') NOT NULL,
    tenant_id     INT NULL,
    full_name     VARCHAR(150) NOT NULL,
    is_active     BOOLEAN NOT NULL DEFAULT TRUE,
    created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_app_users_username UNIQUE (username),
    CONSTRAINT uq_app_users_email    UNIQUE (email),
    CONSTRAINT uq_app_users_tenant   UNIQUE (tenant_id),
    CONSTRAINT fk_app_users_tenant
        FOREIGN KEY (tenant_id) REFERENCES Tenant(tenant_id)
        ON DELETE SET NULL
        ON UPDATE CASCADE
) ENGINE=InnoDB;

-- Configurable application settings (monthly due day & landlord contact info)
CREATE TABLE app_settings (
    setting_key   VARCHAR(80) PRIMARY KEY,
    setting_value VARCHAR(255) NOT NULL,
    updated_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;
