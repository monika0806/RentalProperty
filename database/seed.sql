-- ============================================================================
-- RentEase - Seed Data Script
-- Realistic Karnataka Rental Property Dataset (Bengaluru, Mysuru, Mangaluru, Tumakuru)
-- ============================================================================
USE rental_management;

SET FOREIGN_KEY_CHECKS = 0;
TRUNCATE TABLE app_users;
TRUNCATE TABLE app_settings;
TRUNCATE TABLE RentPayment;
TRUNCATE TABLE Tenant;
TRUNCATE TABLE Unit;
TRUNCATE TABLE Property;
SET FOREIGN_KEY_CHECKS = 1;

-- ----------------------------------------------------------------------------
-- 1. Properties (9 properties; Property 9 has 0 income for RANK() zero-income demo)
-- ----------------------------------------------------------------------------
INSERT INTO Property (property_id, name, city, owner_name) VALUES
(1, 'Emerald Enclave',         'Bengaluru', 'Rajeshwari Rao'),
(2, 'Kaveri Residency',        'Mysuru',    'Rajeshwari Rao'),
(3, 'Nandi Heights',           'Bengaluru', 'Vikramaditya Hegde'),
(4, 'Coastal Breeze Suites',   'Mangaluru', 'Rajeshwari Rao'),
(5, 'Siddaganga Terrace',      'Tumakuru',  'Vikramaditya Hegde'),
(6, 'Malnad Gardens',          'Mysuru',    'Sunitha Gowda'),
(7, 'Deccan Plaza Apartments', 'Bengaluru', 'Rajeshwari Rao'),
(8, 'Chamundi View Homes',     'Mysuru',    'Sunitha Gowda'),
(9, 'Silver Oak Villa',        'Tumakuru',  'Vikramaditya Hegde');

-- ----------------------------------------------------------------------------
-- 2. Units (46 units across all 6 unit_type ENUMs and 3 status ENUMs)
-- ----------------------------------------------------------------------------
INSERT INTO Unit (unit_id, property_id, unit_type, monthly_rent, status) VALUES
-- Property 1: Emerald Enclave (Bengaluru)
(1,  1, '2BHK',   24000.00, 'Occupied'),
(2,  1, '3BHK',   32000.00, 'Occupied'),
(3,  1, '1BHK',   16500.00, 'Occupied'),
(4,  1, '2BHK',   21500.00, 'Vacant'),
(5,  1, 'Studio', 14000.00, 'Occupied'),
(6,  1, '4BHK',   45000.00, 'Occupied'),

-- Property 2: Kaveri Residency (Mysuru)
(7,  2, '2BHK',   17500.00, 'Occupied'),
(8,  2, '1BHK',   11500.00, 'Occupied'),
(9,  2, '3BHK',   23000.00, 'Occupied'),
(10, 2, '2BHK',   16000.00, 'Vacant'),
(11, 2, '1RK',     8500.00, 'Occupied'),
(12, 2, '2BHK',   18000.00, 'Maintenance'),

-- Property 3: Nandi Heights (Bengaluru) -> 4 Vacant units (> 2)
(13, 3, '2BHK',   22000.00, 'Occupied'),
(14, 3, '3BHK',   29000.00, 'Occupied'),
(15, 3, '2BHK',   19500.00, 'Vacant'),
(16, 3, '1BHK',   15000.00, 'Vacant'),
(17, 3, 'Studio', 13500.00, 'Vacant'),
(18, 3, '2BHK',   20500.00, 'Vacant'),
(19, 3, '1BHK',   15500.00, 'Occupied'),

-- Property 4: Coastal Breeze Suites (Mangaluru) -> 3 Vacant units (> 2)
(20, 4, '2BHK',   18500.00, 'Occupied'),
(21, 4, '3BHK',   26000.00, 'Occupied'),
(22, 4, '2BHK',   15800.00, 'Vacant'),
(23, 4, '1BHK',   12000.00, 'Vacant'),
(24, 4, 'Studio', 11000.00, 'Vacant'),
(25, 4, '1RK',     8000.00, 'Occupied'),

-- Property 5: Siddaganga Terrace (Tumakuru) -> 3 Vacant units (> 2)
(26, 5, '2BHK',   13500.00, 'Occupied'),
(27, 5, '1BHK',    9500.00, 'Occupied'),
(28, 5, '2BHK',   14200.00, 'Vacant'),
(29, 5, '1RK',     7000.00, 'Vacant'),
(30, 5, '1BHK',    9200.00, 'Vacant'),
(31, 5, '3BHK',   19000.00, 'Maintenance'),

-- Property 6: Malnad Gardens (Mysuru)
(32, 6, '2BHK',   16500.00, 'Occupied'),
(33, 6, '3BHK',   22500.00, 'Occupied'),
(34, 6, '1BHK',   11000.00, 'Occupied'),
(35, 6, '4BHK',   35000.00, 'Occupied'),
(36, 6, '1BHK',   11500.00, 'Maintenance'),

-- Property 7: Deccan Plaza Apartments (Bengaluru)
(37, 7, '2BHK',   25500.00, 'Occupied'),
(38, 7, '3BHK',   34000.00, 'Occupied'),
(39, 7, '4BHK',   48000.00, 'Occupied'),
(40, 7, 'Studio', 16000.00, 'Occupied'),
(41, 7, '2BHK',   23500.00, 'Vacant'),

-- Property 8: Chamundi View Homes (Mysuru)
(42, 8, '2BHK',   17000.00, 'Occupied'),
(43, 8, '1BHK',   12500.00, 'Vacant'),
(44, 8, '3BHK',   24000.00, 'Maintenance'),

-- Property 9: Silver Oak Villa (Tumakuru) -> 0 occupied / ₹0 collected income
(45, 9, '2BHK',   14800.00, 'Vacant'),
(46, 9, '3BHK',   21000.00, 'Maintenance');

-- ----------------------------------------------------------------------------
-- 3. Tenants (28 tenants: 26 active in Occupied units + 2 moved-out with NULL unit_id)
-- ----------------------------------------------------------------------------
INSERT INTO Tenant (tenant_id, name, phone, unit_id, move_in_date) VALUES
(1,  'Arjun Mehta',        '9845011201', 1,  DATE_SUB(CURDATE(), INTERVAL 14 MONTH)),
(2,  'Priya Nair',         '9845011202', 2,  DATE_SUB(CURDATE(), INTERVAL 11 MONTH)),
(3,  'Rohan Kulkarni',     '9845011203', 3,  DATE_SUB(CURDATE(), INTERVAL 9 MONTH)),
(4,  'Ananya Deshmukh',    '9845011204', 5,  DATE_SUB(CURDATE(), INTERVAL 8 MONTH)),
(5,  'Karthik Shetty',     '9845011205', 6,  DATE_SUB(CURDATE(), INTERVAL 18 MONTH)),
(6,  'Sneha Bhat',         '9845011206', 7,  DATE_SUB(CURDATE(), INTERVAL 10 MONTH)),
(7,  'Manoj Verma',        '9845011207', 8,  DATE_SUB(CURDATE(), INTERVAL 7 MONTH)),
(8,  'Divya Krishnamurthy','9845011208', 9,  DATE_SUB(CURDATE(), INTERVAL 15 MONTH)),
(9,  'Nikhil Joshi',       '9845011209', 11, DATE_SUB(CURDATE(), INTERVAL 6 MONTH)),
(10, 'Meera Subramanian',  '9845011210', 13, DATE_SUB(CURDATE(), INTERVAL 12 MONTH)),
(11, 'Siddharth Menon',    '9845011211', 14, DATE_SUB(CURDATE(), INTERVAL 16 MONTH)),
(12, 'Pooja Hegde',        '9845011212', 19, DATE_SUB(CURDATE(), INTERVAL 5 MONTH)),
(13, 'Aditya Kamath',      '9845011213', 20, DATE_SUB(CURDATE(), INTERVAL 10 MONTH)),
(14, 'Kavya Alva',         '9845011214', 21, DATE_SUB(CURDATE(), INTERVAL 13 MONTH)),
(15, 'Harish Pai',         '9845011215', 25, DATE_SUB(CURDATE(), INTERVAL 6 MONTH)),
(16, 'Lakshmi Narayanan',  '9845011216', 26, DATE_SUB(CURDATE(), INTERVAL 9 MONTH)),
(17, 'Varun Gowda',        '9845011217', 27, DATE_SUB(CURDATE(), INTERVAL 7 MONTH)),
(18, 'Shruthi Iyengar',    '9845011218', 32, DATE_SUB(CURDATE(), INTERVAL 11 MONTH)),
(19, 'Pranav Urs',         '9845011219', 33, DATE_SUB(CURDATE(), INTERVAL 14 MONTH)),
(20, 'Nandini Raj',        '9845011220', 34, DATE_SUB(CURDATE(), INTERVAL 8 MONTH)),
(21, 'Vikram Malhotra',    '9845011221', 35, DATE_SUB(CURDATE(), INTERVAL 20 MONTH)),
(22, 'Deepika Sharma',     '9845011222', 37, DATE_SUB(CURDATE(), INTERVAL 12 MONTH)),
(23, 'Suresh Babu',        '9845011223', 38, DATE_SUB(CURDATE(), INTERVAL 10 MONTH)),
(24, 'Aishwarya Iyer',     '9845011224', 39, DATE_SUB(CURDATE(), INTERVAL 17 MONTH)),
(25, 'Tarun Khanna',       '9845011225', 40, DATE_SUB(CURDATE(), INTERVAL 6 MONTH)),
(26, 'Bhavana Murthy',     '9845011226', 42, DATE_SUB(CURDATE(), INTERVAL 5 MONTH)),
-- Former tenants who moved out (unit_id = NULL, payment history preserved)
(27, 'Gaurav Chatterjee',  '9845011227', NULL, DATE_SUB(CURDATE(), INTERVAL 16 MONTH)),
(28, 'Rashmi Acharya',     '9845011228', NULL, DATE_SUB(CURDATE(), INTERVAL 13 MONTH));

-- ----------------------------------------------------------------------------
-- 4. RentPayment (134 records across last 5 months relative to CURDATE())
--    pay_month is always normalized to the 1st day of the month (YYYY-MM-01).
--    Tenants 25 & 26 intentionally omit the current month so Query 6 /
--    "Generate Monthly Rent Records" demonstrates creating missing rows.
-- ----------------------------------------------------------------------------

-- Month -4 (4 months ago)
INSERT INTO RentPayment (tenant_id, pay_month, amount, status) VALUES
(1,  DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 4 MONTH), '%Y-%m-01'), 24000.00, 'Paid'),
(2,  DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 4 MONTH), '%Y-%m-01'), 32000.00, 'Paid'),
(3,  DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 4 MONTH), '%Y-%m-01'), 16500.00, 'Late'),
(4,  DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 4 MONTH), '%Y-%m-01'), 14000.00, 'Paid'),
(5,  DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 4 MONTH), '%Y-%m-01'), 45000.00, 'Paid'),
(6,  DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 4 MONTH), '%Y-%m-01'), 17500.00, 'Paid'),
(7,  DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 4 MONTH), '%Y-%m-01'), 11500.00, 'Late'),
(8,  DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 4 MONTH), '%Y-%m-01'), 23000.00, 'Paid'),
(9,  DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 4 MONTH), '%Y-%m-01'),  8500.00, 'Paid'),
(10, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 4 MONTH), '%Y-%m-01'), 22000.00, 'Paid'),
(11, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 4 MONTH), '%Y-%m-01'), 29000.00, 'Paid'),
(12, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 4 MONTH), '%Y-%m-01'), 15500.00, 'Paid'),
(13, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 4 MONTH), '%Y-%m-01'), 18500.00, 'Late'),
(14, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 4 MONTH), '%Y-%m-01'), 26000.00, 'Paid'),
(15, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 4 MONTH), '%Y-%m-01'),  8000.00, 'Paid'),
(16, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 4 MONTH), '%Y-%m-01'), 13500.00, 'Paid'),
(17, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 4 MONTH), '%Y-%m-01'),  9500.00, 'Paid'),
(18, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 4 MONTH), '%Y-%m-01'), 16500.00, 'Paid'),
(19, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 4 MONTH), '%Y-%m-01'), 22500.00, 'Late'),
(20, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 4 MONTH), '%Y-%m-01'), 11000.00, 'Paid'),
(21, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 4 MONTH), '%Y-%m-01'), 35000.00, 'Paid'),
(22, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 4 MONTH), '%Y-%m-01'), 25500.00, 'Paid'),
(23, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 4 MONTH), '%Y-%m-01'), 34000.00, 'Paid'),
(24, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 4 MONTH), '%Y-%m-01'), 48000.00, 'Paid'),
(25, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 4 MONTH), '%Y-%m-01'), 16000.00, 'Paid'),
(26, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 4 MONTH), '%Y-%m-01'), 17000.00, 'Paid'),
(27, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 4 MONTH), '%Y-%m-01'), 19500.00, 'Paid'),
(28, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 4 MONTH), '%Y-%m-01'), 12000.00, 'Paid');

-- Month -3 (3 months ago)
INSERT INTO RentPayment (tenant_id, pay_month, amount, status) VALUES
(1,  DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 3 MONTH), '%Y-%m-01'), 24000.00, 'Paid'),
(2,  DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 3 MONTH), '%Y-%m-01'), 32000.00, 'Paid'),
(3,  DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 3 MONTH), '%Y-%m-01'), 16500.00, 'Paid'),
(4,  DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 3 MONTH), '%Y-%m-01'), 14000.00, 'Paid'),
(5,  DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 3 MONTH), '%Y-%m-01'), 45000.00, 'Paid'),
(6,  DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 3 MONTH), '%Y-%m-01'), 17500.00, 'Late'),
(7,  DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 3 MONTH), '%Y-%m-01'), 11500.00, 'Paid'),
(8,  DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 3 MONTH), '%Y-%m-01'), 23000.00, 'Paid'),
(9,  DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 3 MONTH), '%Y-%m-01'),  8500.00, 'Paid'),
(10, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 3 MONTH), '%Y-%m-01'), 22000.00, 'Paid'),
(11, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 3 MONTH), '%Y-%m-01'), 29000.00, 'Late'),
(12, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 3 MONTH), '%Y-%m-01'), 15500.00, 'Paid'),
(13, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 3 MONTH), '%Y-%m-01'), 18500.00, 'Paid'),
(14, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 3 MONTH), '%Y-%m-01'), 26000.00, 'Paid'),
(15, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 3 MONTH), '%Y-%m-01'),  8000.00, 'Paid'),
(16, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 3 MONTH), '%Y-%m-01'), 13500.00, 'Paid'),
(17, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 3 MONTH), '%Y-%m-01'),  9500.00, 'Late'),
(18, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 3 MONTH), '%Y-%m-01'), 16500.00, 'Paid'),
(19, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 3 MONTH), '%Y-%m-01'), 22500.00, 'Paid'),
(20, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 3 MONTH), '%Y-%m-01'), 11000.00, 'Paid'),
(21, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 3 MONTH), '%Y-%m-01'), 35000.00, 'Paid'),
(22, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 3 MONTH), '%Y-%m-01'), 25500.00, 'Paid'),
(23, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 3 MONTH), '%Y-%m-01'), 34000.00, 'Late'),
(24, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 3 MONTH), '%Y-%m-01'), 48000.00, 'Paid'),
(25, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 3 MONTH), '%Y-%m-01'), 16000.00, 'Paid'),
(26, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 3 MONTH), '%Y-%m-01'), 17000.00, 'Paid'),
(27, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 3 MONTH), '%Y-%m-01'), 19500.00, 'Paid'),
(28, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 3 MONTH), '%Y-%m-01'), 12000.00, 'Late');

-- Month -2 (2 months ago)
INSERT INTO RentPayment (tenant_id, pay_month, amount, status) VALUES
(1,  DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 2 MONTH), '%Y-%m-01'), 24000.00, 'Paid'),
(2,  DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 2 MONTH), '%Y-%m-01'), 32000.00, 'Paid'),
(3,  DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 2 MONTH), '%Y-%m-01'), 16500.00, 'Paid'),
(4,  DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 2 MONTH), '%Y-%m-01'), 14000.00, 'Paid'),
(5,  DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 2 MONTH), '%Y-%m-01'), 45000.00, 'Paid'),
(6,  DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 2 MONTH), '%Y-%m-01'), 17500.00, 'Paid'),
(7,  DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 2 MONTH), '%Y-%m-01'), 11500.00, 'Paid'),
(8,  DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 2 MONTH), '%Y-%m-01'), 23000.00, 'Paid'),
(9,  DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 2 MONTH), '%Y-%m-01'),  8500.00, 'Late'),
(10, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 2 MONTH), '%Y-%m-01'), 22000.00, 'Paid'),
(11, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 2 MONTH), '%Y-%m-01'), 29000.00, 'Paid'),
(12, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 2 MONTH), '%Y-%m-01'), 15500.00, 'Paid'),
(13, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 2 MONTH), '%Y-%m-01'), 18500.00, 'Paid'),
(14, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 2 MONTH), '%Y-%m-01'), 26000.00, 'Paid'),
(15, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 2 MONTH), '%Y-%m-01'),  8000.00, 'Late'),
(16, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 2 MONTH), '%Y-%m-01'), 13500.00, 'Paid'),
(17, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 2 MONTH), '%Y-%m-01'),  9500.00, 'Paid'),
(18, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 2 MONTH), '%Y-%m-01'), 16500.00, 'Paid'),
(19, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 2 MONTH), '%Y-%m-01'), 22500.00, 'Paid'),
(20, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 2 MONTH), '%Y-%m-01'), 11000.00, 'Paid'),
(21, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 2 MONTH), '%Y-%m-01'), 35000.00, 'Paid'),
(22, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 2 MONTH), '%Y-%m-01'), 25500.00, 'Paid'),
(23, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 2 MONTH), '%Y-%m-01'), 34000.00, 'Paid'),
(24, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 2 MONTH), '%Y-%m-01'), 48000.00, 'Paid'),
(25, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 2 MONTH), '%Y-%m-01'), 16000.00, 'Paid'),
(26, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 2 MONTH), '%Y-%m-01'), 17000.00, 'Paid'),
(27, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 2 MONTH), '%Y-%m-01'), 19500.00, 'Paid'),
(28, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 2 MONTH), '%Y-%m-01'), 12000.00, 'Paid');

-- Month -1 (last month)
INSERT INTO RentPayment (tenant_id, pay_month, amount, status) VALUES
(1,  DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 1 MONTH), '%Y-%m-01'), 24000.00, 'Paid'),
(2,  DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 1 MONTH), '%Y-%m-01'), 32000.00, 'Paid'),
(3,  DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 1 MONTH), '%Y-%m-01'), 16500.00, 'Paid'),
(4,  DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 1 MONTH), '%Y-%m-01'), 14000.00, 'Paid'),
(5,  DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 1 MONTH), '%Y-%m-01'), 45000.00, 'Paid'),
(6,  DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 1 MONTH), '%Y-%m-01'), 17500.00, 'Paid'),
(7,  DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 1 MONTH), '%Y-%m-01'), 11500.00, 'Paid'),
(8,  DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 1 MONTH), '%Y-%m-01'), 23000.00, 'Paid'),
(9,  DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 1 MONTH), '%Y-%m-01'),  8500.00, 'Paid'),
(10, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 1 MONTH), '%Y-%m-01'), 22000.00, 'Paid'),
(11, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 1 MONTH), '%Y-%m-01'), 29000.00, 'Paid'),
(12, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 1 MONTH), '%Y-%m-01'), 15500.00, 'Paid'),
(13, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 1 MONTH), '%Y-%m-01'), 18500.00, 'Paid'),
(14, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 1 MONTH), '%Y-%m-01'), 26000.00, 'Paid'),
(15, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 1 MONTH), '%Y-%m-01'),  8000.00, 'Paid'),
(16, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 1 MONTH), '%Y-%m-01'), 13500.00, 'Late'),
(17, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 1 MONTH), '%Y-%m-01'),  9500.00, 'Paid'),
(18, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 1 MONTH), '%Y-%m-01'), 16500.00, 'Paid'),
(19, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 1 MONTH), '%Y-%m-01'), 22500.00, 'Paid'),
(20, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 1 MONTH), '%Y-%m-01'), 11000.00, 'Late'),
(21, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 1 MONTH), '%Y-%m-01'), 35000.00, 'Paid'),
(22, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 1 MONTH), '%Y-%m-01'), 25500.00, 'Paid'),
(23, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 1 MONTH), '%Y-%m-01'), 34000.00, 'Paid'),
(24, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 1 MONTH), '%Y-%m-01'), 48000.00, 'Paid'),
(25, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 1 MONTH), '%Y-%m-01'), 16000.00, 'Paid'),
(26, DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 1 MONTH), '%Y-%m-01'), 17000.00, 'Paid');

-- Current Month (Month 0) - Mix of Paid, Pending, and Late (Tenants 25 & 26 left ungenerated)
INSERT INTO RentPayment (tenant_id, pay_month, amount, status) VALUES
(1,  DATE_FORMAT(CURDATE(), '%Y-%m-01'), 24000.00, 'Paid'),
(2,  DATE_FORMAT(CURDATE(), '%Y-%m-01'), 32000.00, 'Paid'),
(3,  DATE_FORMAT(CURDATE(), '%Y-%m-01'), 16500.00, 'Late'),
(4,  DATE_FORMAT(CURDATE(), '%Y-%m-01'), 14000.00, 'Paid'),
(5,  DATE_FORMAT(CURDATE(), '%Y-%m-01'), 45000.00, 'Paid'),
(6,  DATE_FORMAT(CURDATE(), '%Y-%m-01'), 17500.00, 'Pending'),
(7,  DATE_FORMAT(CURDATE(), '%Y-%m-01'), 11500.00, 'Late'),
(8,  DATE_FORMAT(CURDATE(), '%Y-%m-01'), 23000.00, 'Paid'),
(9,  DATE_FORMAT(CURDATE(), '%Y-%m-01'),  8500.00, 'Pending'),
(10, DATE_FORMAT(CURDATE(), '%Y-%m-01'), 22000.00, 'Paid'),
(11, DATE_FORMAT(CURDATE(), '%Y-%m-01'), 29000.00, 'Late'),
(12, DATE_FORMAT(CURDATE(), '%Y-%m-01'), 15500.00, 'Paid'),
(13, DATE_FORMAT(CURDATE(), '%Y-%m-01'), 18500.00, 'Pending'),
(14, DATE_FORMAT(CURDATE(), '%Y-%m-01'), 26000.00, 'Paid'),
(15, DATE_FORMAT(CURDATE(), '%Y-%m-01'),  8000.00, 'Paid'),
(16, DATE_FORMAT(CURDATE(), '%Y-%m-01'), 13500.00, 'Late'),
(17, DATE_FORMAT(CURDATE(), '%Y-%m-01'),  9500.00, 'Pending'),
(18, DATE_FORMAT(CURDATE(), '%Y-%m-01'), 16500.00, 'Paid'),
(19, DATE_FORMAT(CURDATE(), '%Y-%m-01'), 22500.00, 'Late'),
(20, DATE_FORMAT(CURDATE(), '%Y-%m-01'), 11000.00, 'Pending'),
(21, DATE_FORMAT(CURDATE(), '%Y-%m-01'), 35000.00, 'Paid'),
(22, DATE_FORMAT(CURDATE(), '%Y-%m-01'), 25500.00, 'Paid'),
(23, DATE_FORMAT(CURDATE(), '%Y-%m-01'), 34000.00, 'Pending'),
(24, DATE_FORMAT(CURDATE(), '%Y-%m-01'), 48000.00, 'Paid');

-- ----------------------------------------------------------------------------
-- 5. Optional Extension: Separate Authentication & Application Settings
--    Demo Credentials:
--      Landlord: landlord / landlord@rentease.in  | Password: Landlord@123
--      Tenants:  arjun.mehta / arjun@rentease.in  | Password: Tenant@123 (tenant_id=1)
--                priya.nair / priya@rentease.in   | Password: Tenant@123 (tenant_id=2)
--                rohan.kulkarni / rohan@rentease.in | Password: Tenant@123 (tenant_id=3)
-- ----------------------------------------------------------------------------
INSERT INTO app_users (username, email, password_hash, role, tenant_id, full_name) VALUES
('landlord',       'landlord@rentease.in', '$2b$12$gsWE9txE0kjLThB6uNX.AeyQ47WHNzYlTonhhog0jBiLwsyxc7QSa', 'landlord', NULL, 'Rajeshwari Rao (Admin)'),
('arjun.mehta',    'arjun@rentease.in',    '$2b$12$Ag1N6wz5XxFw2A.nQLWLa.ptFu/zRR40.tv02efMWNleB9w0bRK6u', 'tenant',   1,    'Arjun Mehta'),
('priya.nair',     'priya@rentease.in',    '$2b$12$Ag1N6wz5XxFw2A.nQLWLa.ptFu/zRR40.tv02efMWNleB9w0bRK6u', 'tenant',   2,    'Priya Nair'),
('rohan.kulkarni', 'rohan@rentease.in',    '$2b$12$Ag1N6wz5XxFw2A.nQLWLa.ptFu/zRR40.tv02efMWNleB9w0bRK6u', 'tenant',   3,    'Rohan Kulkarni');

INSERT INTO app_settings (setting_key, setting_value) VALUES
('rent_due_day',            '5'),
('landlord_contact_name',   'Rajeshwari Rao'),
('landlord_contact_email',  'support@rentease.in'),
('landlord_contact_phone',  '+91 80 4123 9800'),
('landlord_office_address', '42 Indiranagar 100 Feet Road, Bengaluru 560038');
