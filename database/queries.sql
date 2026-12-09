-- ============================================================================
-- RentEase - Mandatory SQL Queries & Bonus Window Function Query
-- ============================================================================
USE rental_management;

-- ----------------------------------------------------------------------------
-- Query 1: Vacant 2BHK units under a given rent, sorted by rent
-- Concepts: WHERE, AND, INNER JOIN, ORDER BY
-- Example parameter: 22000.00
-- ----------------------------------------------------------------------------
SELECT
    u.unit_id,
    p.name AS property_name,
    p.city,
    u.unit_type,
    u.monthly_rent,
    u.status
FROM Unit u
INNER JOIN Property p ON u.property_id = p.property_id
WHERE u.unit_type = '2BHK'
  AND u.status = 'Vacant'
  AND u.monthly_rent <= 22000.00
ORDER BY u.monthly_rent ASC;

-- ----------------------------------------------------------------------------
-- Query 2: Total rent collected per property per month
-- Concepts: SUM(), COUNT(), GROUP BY, INNER JOIN
-- Example parameter: DATE_FORMAT(CURDATE(), '%Y-%m-01')
-- ----------------------------------------------------------------------------
SELECT
    p.property_id,
    p.name AS property_name,
    p.city,
    COUNT(rp.payment_id) AS paid_payments,
    SUM(rp.amount) AS total_rent_collected
FROM Property p
INNER JOIN Unit u ON p.property_id = u.property_id
INNER JOIN Tenant t ON u.unit_id = t.unit_id
INNER JOIN RentPayment rp ON t.tenant_id = rp.tenant_id
WHERE rp.status = 'Paid'
  AND rp.pay_month = DATE_FORMAT(CURDATE(), '%Y-%m-01')
GROUP BY p.property_id, p.name, p.city
ORDER BY total_rent_collected DESC;

-- ----------------------------------------------------------------------------
-- Query 3: Properties with more than two vacant units
-- Concepts: COUNT(), GROUP BY, HAVING, INNER JOIN
-- ----------------------------------------------------------------------------
SELECT
    p.property_id,
    p.name AS property_name,
    p.city,
    COUNT(u.unit_id) AS vacant_units_count
FROM Property p
INNER JOIN Unit u ON p.property_id = u.property_id
WHERE u.status = 'Vacant'
GROUP BY p.property_id, p.name, p.city
HAVING COUNT(u.unit_id) > 2
ORDER BY vacant_units_count DESC;

-- ----------------------------------------------------------------------------
-- Query 4: Tenant, unit and property details
-- Concepts: Multi-table INNER JOIN
-- ----------------------------------------------------------------------------
SELECT
    t.tenant_id,
    t.name AS tenant_name,
    t.phone,
    p.name AS property_name,
    p.city,
    u.unit_id,
    u.unit_type,
    u.monthly_rent,
    t.move_in_date
FROM Tenant t
INNER JOIN Unit u ON t.unit_id = u.unit_id
INNER JOIN Property p ON u.property_id = p.property_id
ORDER BY p.name ASC, u.unit_id ASC;

-- ----------------------------------------------------------------------------
-- Query 5: Units with no tenant
-- Concepts: LEFT JOIN, IS NULL
-- ----------------------------------------------------------------------------
SELECT
    u.unit_id,
    p.name AS property_name,
    p.city,
    u.unit_type,
    u.monthly_rent,
    u.status
FROM Unit u
INNER JOIN Property p ON u.property_id = p.property_id
LEFT JOIN Tenant t ON u.unit_id = t.unit_id
WHERE t.tenant_id IS NULL
ORDER BY p.name ASC, u.monthly_rent ASC;

-- ----------------------------------------------------------------------------
-- Query 6: Pending and late rent payments for the current month
-- Concepts: WHERE, IN, DATE_FORMAT / CURDATE() date filtering
-- Note: Backend generates missing current-month rows for active tenants first.
-- ----------------------------------------------------------------------------
SELECT
    rp.payment_id,
    t.tenant_id,
    t.name AS tenant_name,
    t.phone,
    p.name AS property_name,
    u.unit_type,
    rp.pay_month,
    rp.amount AS rent_amount,
    rp.status
FROM RentPayment rp
INNER JOIN Tenant t ON rp.tenant_id = t.tenant_id
LEFT JOIN Unit u ON t.unit_id = u.unit_id
LEFT JOIN Property p ON u.property_id = p.property_id
WHERE rp.status IN ('Pending', 'Late')
  AND rp.pay_month = DATE_FORMAT(CURDATE(), '%Y-%m-01')
ORDER BY FIELD(rp.status, 'Late', 'Pending'), t.name ASC;

-- ----------------------------------------------------------------------------
-- Query 7: Tenants paying rent above the average rent
-- Concepts: Scalar Subquery with AVG()
-- ----------------------------------------------------------------------------
SELECT
    t.tenant_id,
    t.name AS tenant_name,
    p.name AS property_name,
    u.unit_type,
    u.monthly_rent,
    ROUND((SELECT AVG(monthly_rent) FROM Unit), 2) AS average_rent
FROM Tenant t
INNER JOIN Unit u ON t.unit_id = u.unit_id
INNER JOIN Property p ON u.property_id = p.property_id
WHERE u.monthly_rent > (SELECT AVG(monthly_rent) FROM Unit)
ORDER BY u.monthly_rent DESC;

-- ----------------------------------------------------------------------------
-- Query 8: Tenants who never made a late payment
-- Concepts: Correlated Subquery with NOT EXISTS
-- ----------------------------------------------------------------------------
SELECT
    t.tenant_id,
    t.name AS tenant_name,
    t.phone,
    COUNT(rp.payment_id) AS total_payments
FROM Tenant t
INNER JOIN RentPayment rp ON t.tenant_id = rp.tenant_id
WHERE NOT EXISTS (
    SELECT 1
    FROM RentPayment rp2
    WHERE rp2.tenant_id = t.tenant_id
      AND rp2.status = 'Late'
)
GROUP BY t.tenant_id, t.name, t.phone
HAVING COUNT(rp.payment_id) >= 1
ORDER BY total_payments DESC, t.name ASC;

-- ----------------------------------------------------------------------------
-- Query 9: Update unit status when a tenant moves in / moves out
-- Concepts: UPDATE inside a Database Transaction (START TRANSACTION / COMMIT)
-- ----------------------------------------------------------------------------
-- Move-in transaction example:
START TRANSACTION;
INSERT INTO Tenant (name, phone, unit_id, move_in_date)
VALUES ('Demo Tenant', '9999900000', 4, CURDATE());
UPDATE Unit SET status = 'Occupied' WHERE unit_id = 4 AND status = 'Vacant';
COMMIT; -- Or ROLLBACK on failure

-- Move-out transaction example:
START TRANSACTION;
UPDATE Unit u
INNER JOIN Tenant t ON u.unit_id = t.unit_id
SET u.status = 'Vacant'
WHERE t.tenant_id = 1;
UPDATE Tenant SET unit_id = NULL WHERE tenant_id = 1;
COMMIT;

-- ----------------------------------------------------------------------------
-- Query 10: Retrieve vacant units directly from the SQL view vw_vacant_units
-- Concepts: CREATE VIEW, SELECT from VIEW
-- ----------------------------------------------------------------------------
SELECT
    unit_id,
    property_id,
    property_name,
    city,
    unit_type,
    monthly_rent,
    status
FROM vw_vacant_units
ORDER BY city ASC, monthly_rent ASC;

-- ----------------------------------------------------------------------------
-- Bonus Query: Rank properties by total income using RANK()
-- Concepts: Window Function RANK() OVER (...), LEFT JOIN, COALESCE, SUM(CASE)
-- Includes properties with zero income.
-- ----------------------------------------------------------------------------
SELECT
    RANK() OVER (
        ORDER BY COALESCE(SUM(CASE WHEN rp.status = 'Paid' THEN rp.amount ELSE 0 END), 0) DESC
    ) AS income_rank,
    p.property_id,
    p.name AS property_name,
    p.city,
    COALESCE(SUM(CASE WHEN rp.status = 'Paid' THEN rp.amount ELSE 0 END), 0) AS total_income
FROM Property p
LEFT JOIN Unit u ON p.property_id = u.property_id
LEFT JOIN Tenant t ON u.unit_id = t.unit_id
LEFT JOIN RentPayment rp ON t.tenant_id = rp.tenant_id
GROUP BY p.property_id, p.name, p.city
ORDER BY income_rank ASC, p.name ASC;
