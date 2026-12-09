-- ============================================================================
-- RentEase - SQL Views
-- Query 10: Database view for vacant units
-- ============================================================================

USE rental_management;

CREATE OR REPLACE VIEW vw_vacant_units AS
SELECT
    u.unit_id,
    p.property_id,
    p.name AS property_name,
    p.city,
    u.unit_type,
    u.monthly_rent,
    u.status
FROM Unit u
INNER JOIN Property p ON u.property_id = p.property_id
WHERE u.status = 'Vacant';
