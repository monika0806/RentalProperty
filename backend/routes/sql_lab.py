from datetime import date
from flask import Blueprint, request, jsonify
from config.db import get_db_connection, serialize_rows
from middleware.auth_middleware import landlord_required
from utils.billing import normalize_pay_month, generate_missing_monthly_payments

sql_lab_bp = Blueprint("sql_lab", __name__, url_prefix="/api/sql")

QUERY_CATALOG = [
    {
        "id": "1",
        "number": "Query 1",
        "title": "Vacant 2BHK units under a given rent, sorted by rent",
        "concepts": ["WHERE", "AND", "INNER JOIN", "ORDER BY"],
        "explanation": "Finds all vacant 2BHK rental units whose monthly rent does not exceed the user-specified threshold, sorted from lowest to highest rent.",
        "sql": """SELECT u.unit_id, p.name AS property_name, p.city, u.unit_type, u.monthly_rent, u.status
FROM Unit u
INNER JOIN Property p ON u.property_id = p.property_id
WHERE u.unit_type = '2BHK'
  AND u.status = 'Vacant'
  AND u.monthly_rent <= %s
ORDER BY u.monthly_rent ASC;""",
        "params": [
            {"name": "max_rent", "label": "Maximum Monthly Rent (₹)", "type": "number", "default": 22000}
        ],
        "requires_confirmation": False,
    },
    {
        "id": "2",
        "number": "Query 2",
        "title": "Total rent collected per property per month",
        "concepts": ["SUM()", "COUNT()", "GROUP BY", "INNER JOIN"],
        "explanation": "Aggregates Paid rent payments per property for the chosen billing month.",
        "sql": """SELECT p.property_id, p.name AS property_name, p.city,
       COUNT(rp.payment_id) AS paid_count,
       SUM(rp.amount) AS total_rent_collected
FROM Property p
INNER JOIN Unit u ON p.property_id = u.property_id
INNER JOIN Tenant t ON u.unit_id = t.unit_id
INNER JOIN RentPayment rp ON t.tenant_id = rp.tenant_id
WHERE rp.status = 'Paid'
  AND rp.pay_month = %s
GROUP BY p.property_id, p.name, p.city
ORDER BY total_rent_collected DESC;""",
        "params": [
            {"name": "pay_month", "label": "Billing Month (YYYY-MM)", "type": "month", "default": date.today().strftime("%Y-%m")}
        ],
        "requires_confirmation": False,
    },
    {
        "id": "3",
        "number": "Query 3",
        "title": "Properties with more than two vacant units",
        "concepts": ["COUNT()", "GROUP BY", "HAVING", "INNER JOIN"],
        "explanation": "Identifies properties that currently have more than 2 vacant units using HAVING after grouping.",
        "sql": """SELECT p.property_id, p.name AS property_name, p.city,
       COUNT(u.unit_id) AS vacant_units_count
FROM Property p
INNER JOIN Unit u ON p.property_id = u.property_id
WHERE u.status = 'Vacant'
GROUP BY p.property_id, p.name, p.city
HAVING COUNT(u.unit_id) > 2
ORDER BY vacant_units_count DESC;""",
        "params": [],
        "requires_confirmation": False,
    },
    {
        "id": "4",
        "number": "Query 4",
        "title": "Tenant, unit and property details",
        "concepts": ["INNER JOIN", "Multi-table Join", "ORDER BY"],
        "explanation": "Joins Tenant, Unit, and Property to list every active tenant alongside their unit and property metadata.",
        "sql": """SELECT t.tenant_id, t.name AS tenant_name, t.phone,
       p.name AS property_name, p.city,
       u.unit_id, u.unit_type, u.monthly_rent, t.move_in_date
FROM Tenant t
INNER JOIN Unit u ON t.unit_id = u.unit_id
INNER JOIN Property p ON u.property_id = p.property_id
ORDER BY p.name ASC, u.unit_id ASC;""",
        "params": [],
        "requires_confirmation": False,
    },
    {
        "id": "5",
        "number": "Query 5",
        "title": "Units with no tenant",
        "concepts": ["LEFT JOIN", "IS NULL"],
        "explanation": "Uses LEFT JOIN to find all units (Vacant or Maintenance) that currently have no assigned tenant row.",
        "sql": """SELECT u.unit_id, p.name AS property_name, p.city,
       u.unit_type, u.monthly_rent, u.status
FROM Unit u
INNER JOIN Property p ON u.property_id = p.property_id
LEFT JOIN Tenant t ON u.unit_id = t.unit_id
WHERE t.tenant_id IS NULL
ORDER BY p.name ASC, u.monthly_rent ASC;""",
        "params": [],
        "requires_confirmation": False,
    },
    {
        "id": "6",
        "number": "Query 6",
        "title": "Pending and late rent payments for the current month",
        "concepts": ["WHERE", "IN", "DATE_FORMAT()", "CURDATE()", "Pre-generation Transaction"],
        "explanation": "Generates any missing current-month RentPayment records for active tenants first, then filters Pending and Late payments.",
        "sql": """SELECT rp.payment_id, t.tenant_id, t.name AS tenant_name, t.phone,
       p.name AS property_name, u.unit_type, rp.pay_month,
       rp.amount AS rent_amount, rp.status
FROM RentPayment rp
INNER JOIN Tenant t ON rp.tenant_id = t.tenant_id
LEFT JOIN Unit u ON t.unit_id = u.unit_id
LEFT JOIN Property p ON u.property_id = p.property_id
WHERE rp.status IN ('Pending', 'Late')
  AND rp.pay_month = DATE_FORMAT(CURDATE(), '%Y-%m-01')
ORDER BY FIELD(rp.status, 'Late', 'Pending'), t.name ASC;""",
        "params": [],
        "requires_confirmation": False,
    },
    {
        "id": "7",
        "number": "Query 7",
        "title": "Tenants paying rent above the average rent",
        "concepts": ["Subquery", "AVG()", "Scalar Subquery"],
        "explanation": "Compares each active tenant's unit rent against the average monthly rent across all rental units.",
        "sql": """SELECT t.tenant_id, t.name AS tenant_name, p.name AS property_name,
       u.unit_type, u.monthly_rent,
       ROUND((SELECT AVG(monthly_rent) FROM Unit), 2) AS average_rent
FROM Tenant t
INNER JOIN Unit u ON t.unit_id = u.unit_id
INNER JOIN Property p ON u.property_id = p.property_id
WHERE u.monthly_rent > (SELECT AVG(monthly_rent) FROM Unit)
ORDER BY u.monthly_rent DESC;""",
        "params": [],
        "requires_confirmation": False,
    },
    {
        "id": "8",
        "number": "Query 8",
        "title": "Tenants who never made a late payment",
        "concepts": ["Correlated Subquery", "NOT EXISTS", "HAVING"],
        "explanation": "Finds tenants who have at least one payment record and zero records marked Late.",
        "sql": """SELECT t.tenant_id, t.name AS tenant_name, t.phone,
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
ORDER BY total_payments DESC, t.name ASC;""",
        "params": [],
        "requires_confirmation": False,
    },
    {
        "id": "9",
        "number": "Query 9",
        "title": "Update unit status when a tenant moves in or out (Transaction)",
        "concepts": ["UPDATE", "START TRANSACTION", "COMMIT", "ROLLBACK"],
        "explanation": "Controlled demonstration of atomic tenant-unit status synchronization inside a MySQL transaction. If any step fails, the entire transaction rolls back.",
        "sql": """START TRANSACTION;
-- Assign / Move-out inside an atomic transaction:
UPDATE Unit SET status = %s WHERE unit_id = %s;
-- (Paired with Tenant unit_id assignment or NULL on move-out)
COMMIT; -- Or ROLLBACK on failure""",
        "params": [
            {
                "name": "action",
                "label": "Transaction Demo Action",
                "type": "select",
                "default": "verify_sync",
                "options": [
                    {"value": "verify_sync", "label": "Synchronize & Verify Unit Occupancy Transaction (Safe)"},
                    {"value": "simulate_rollback", "label": "Simulate Failure & Trigger ROLLBACK (No Data Changed)"},
                ],
            }
        ],
        "requires_confirmation": True,
    },
    {
        "id": "10",
        "number": "Query 10",
        "title": "Retrieve vacant units from SQL View (vw_vacant_units)",
        "concepts": ["CREATE VIEW", "SELECT from VIEW"],
        "explanation": "Queries the persistent database view vw_vacant_units created over Unit and Property.",
        "sql": """SELECT unit_id, property_id, property_name, city,
       unit_type, monthly_rent, status
FROM vw_vacant_units
ORDER BY city ASC, monthly_rent ASC;""",
        "params": [],
        "requires_confirmation": False,
    },
    {
        "id": "bonus",
        "number": "Bonus Query",
        "title": "Rank properties by total income using RANK()",
        "concepts": ["Window Function", "RANK() OVER", "LEFT JOIN", "COALESCE"],
        "explanation": "Ranks every property from highest to lowest total collected Paid income, including zero-income properties via LEFT JOIN.",
        "sql": """SELECT RANK() OVER (
           ORDER BY COALESCE(SUM(CASE WHEN rp.status = 'Paid' THEN rp.amount ELSE 0 END), 0) DESC
       ) AS income_rank,
       p.property_id, p.name AS property_name, p.city,
       COALESCE(SUM(CASE WHEN rp.status = 'Paid' THEN rp.amount ELSE 0 END), 0) AS total_income
FROM Property p
LEFT JOIN Unit u ON p.property_id = u.property_id
LEFT JOIN Tenant t ON u.unit_id = t.unit_id
LEFT JOIN RentPayment rp ON t.tenant_id = rp.tenant_id
GROUP BY p.property_id, p.name, p.city
ORDER BY income_rank ASC, p.name ASC;""",
        "params": [],
        "requires_confirmation": False,
    },
]

SCHEMA_METADATA = {
    "database": "rental_management",
    "core_tables": [
        {
            "name": "Property",
            "description": "Stores residential buildings/complexes managed by landlords.",
            "columns": [
                {"name": "property_id", "type": "INT", "constraints": "PRIMARY KEY, AUTO_INCREMENT"},
                {"name": "name", "type": "VARCHAR(150)", "constraints": "NOT NULL"},
                {"name": "city", "type": "VARCHAR(100)", "constraints": "NOT NULL"},
                {"name": "owner_name", "type": "VARCHAR(150)", "constraints": "NOT NULL"},
            ],
        },
        {
            "name": "Unit",
            "description": "Individual rental apartments/studios belonging to a Property.",
            "columns": [
                {"name": "unit_id", "type": "INT", "constraints": "PRIMARY KEY, AUTO_INCREMENT"},
                {"name": "property_id", "type": "INT", "constraints": "NOT NULL, FK -> Property(property_id) ON DELETE RESTRICT"},
                {"name": "unit_type", "type": "ENUM('1RK','1BHK','2BHK','3BHK','4BHK','Studio')", "constraints": "NOT NULL"},
                {"name": "monthly_rent", "type": "DECIMAL(10,2)", "constraints": "NOT NULL, CHECK (monthly_rent > 0)"},
                {"name": "status", "type": "ENUM('Vacant','Occupied','Maintenance')", "constraints": "NOT NULL, DEFAULT 'Vacant'"},
            ],
        },
        {
            "name": "Tenant",
            "description": "Tenants with unique phone & unique nullable unit_id (NULL on move-out).",
            "columns": [
                {"name": "tenant_id", "type": "INT", "constraints": "PRIMARY KEY, AUTO_INCREMENT"},
                {"name": "name", "type": "VARCHAR(150)", "constraints": "NOT NULL"},
                {"name": "phone", "type": "VARCHAR(15)", "constraints": "NOT NULL, UNIQUE"},
                {"name": "unit_id", "type": "INT", "constraints": "NULL, UNIQUE, FK -> Unit(unit_id) ON DELETE RESTRICT"},
                {"name": "move_in_date", "type": "DATE", "constraints": "NOT NULL"},
            ],
        },
        {
            "name": "RentPayment",
            "description": "Monthly rent ledger per tenant; pay_month normalized to 1st of month.",
            "columns": [
                {"name": "payment_id", "type": "INT", "constraints": "PRIMARY KEY, AUTO_INCREMENT"},
                {"name": "tenant_id", "type": "INT", "constraints": "NOT NULL, FK -> Tenant(tenant_id) ON DELETE RESTRICT"},
                {"name": "pay_month", "type": "DATE", "constraints": "NOT NULL"},
                {"name": "amount", "type": "DECIMAL(10,2)", "constraints": "NOT NULL, CHECK (amount > 0)"},
                {"name": "status", "type": "ENUM('Paid','Pending','Late')", "constraints": "NOT NULL, DEFAULT 'Pending'"},
            ],
            "table_constraints": ["UNIQUE (tenant_id, pay_month)"],
        },
    ],
    "relationships": [
        "Property (1) ──── (N) Unit  [One property has many rental units]",
        "Unit (1) ──── (0..1) Tenant [One unit has at most one active tenant; Tenant.unit_id is UNIQUE & nullable]",
        "Tenant (1) ──── (N) RentPayment [One tenant has many monthly payment records]",
    ],
    "optional_extensions": [
        "app_users: Separate JWT/bcrypt authentication credentials (landlord & tenant roles).",
        "app_settings: Configurable monthly rent due day (default 5th) and landlord contact info.",
    ],
    "limitations_note": (
        "Using strictly the 4 core tables: (1) When a tenant moves out, Tenant.unit_id becomes NULL, so historical "
        "payments for moved-out tenants cannot be attributed back to their former Unit/Property without adding a "
        "unit_id/lease table; (2) Marking a 'Late' RentPayment as 'Paid' overwrites the status enum unless a "
        "separate payment_date or was_late flag is added."
    ),
}


@sql_lab_bp.route("/queries", methods=["GET"])
@landlord_required
def get_queries():
    return jsonify({"queries": QUERY_CATALOG, "schema": SCHEMA_METADATA}), 200


@sql_lab_bp.route("/execute/<query_id>", methods=["POST"])
@landlord_required
def execute_query(query_id):
    body = request.get_json(silent=True) or {}
    entry = next((q for q in QUERY_CATALOG if q["id"] == str(query_id)), None)
    if not entry:
        return jsonify({"error": f"Unknown predefined query id '{query_id}'."}), 404

    conn = None
    cursor = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)

        if query_id == "1":
            max_rent = float(body.get("max_rent", 22000))
            if max_rent <= 0:
                return jsonify({"error": "Maximum monthly rent must be greater than zero."}), 400
            cursor.execute(entry["sql"], (max_rent,))
            rows = serialize_rows(cursor.fetchall())
            msg = f"Executed Query 1 with max_rent = ₹{max_rent:,.2f}. Returned {len(rows)} row(s)."

        elif query_id == "2":
            pay_month = normalize_pay_month(body.get("pay_month"))
            cursor.execute(entry["sql"], (pay_month,))
            rows = serialize_rows(cursor.fetchall())
            msg = f"Executed Query 2 for {pay_month.strftime('%B %Y')}. Returned {len(rows)} property row(s)."

        elif query_id in ("3", "4", "5", "7", "8", "10", "bonus"):
            cursor.execute(entry["sql"])
            rows = serialize_rows(cursor.fetchall())
            msg = f"Executed {entry['number']}. Returned {len(rows)} row(s)."

        elif query_id == "6":
            conn.start_transaction()
            gen_info = generate_missing_monthly_payments(cursor)
            conn.commit()
            cursor.execute(entry["sql"])
            rows = serialize_rows(cursor.fetchall())
            msg = (
                f"Generated {gen_info['created_count']} missing record(s) for active tenants, "
                f"then returned {len(rows)} Pending/Late payment(s) for current month."
            )

        elif query_id == "9":
            if not body.get("confirmed"):
                return jsonify({"error": "Confirmation required to execute transaction demonstration."}), 400
            action = body.get("action", "verify_sync")
            if action == "simulate_rollback":
                conn.start_transaction()
                try:
                    # Step 1 succeeds: update a unit temporarily
                    cursor.execute("SELECT unit_id, status FROM Unit ORDER BY unit_id ASC LIMIT 1")
                    sample_unit = cursor.fetchone()
                    cursor.execute("UPDATE Unit SET status = 'Vacant' WHERE unit_id = %s", (sample_unit["unit_id"],))
                    # Step 2 violates CHECK (monthly_rent > 0) intentionally to force ROLLBACK
                    cursor.execute("UPDATE Unit SET monthly_rent = -500 WHERE unit_id = %s", (sample_unit["unit_id"],))
                    conn.commit()
                except Exception as tx_err:
                    conn.rollback()
                    cursor.execute(
                        "SELECT unit_id, unit_type, monthly_rent, status FROM Unit WHERE unit_id = %s",
                        (sample_unit["unit_id"],),
                    )
                    rows = serialize_rows(cursor.fetchall())
                    return jsonify({
                        "query_id": query_id,
                        "rows": rows,
                        "count": len(rows),
                        "message": f"Transaction ROLLED BACK cleanly after constraint failure ({str(tx_err)}). Original unit state preserved!",
                    }), 200
            else:
                conn.start_transaction()
                cursor.execute(
                    """
                    UPDATE Unit u
                    INNER JOIN Tenant t ON u.unit_id = t.unit_id
                    SET u.status = 'Occupied'
                    WHERE t.unit_id IS NOT NULL
                    """
                )
                occ_updated = cursor.rowcount
                cursor.execute(
                    """
                    UPDATE Unit u
                    LEFT JOIN Tenant t ON u.unit_id = t.unit_id
                    SET u.status = 'Vacant'
                    WHERE t.tenant_id IS NULL AND u.status = 'Occupied'
                    """
                )
                vac_updated = cursor.rowcount
                conn.commit()
                cursor.execute(
                    """
                    SELECT u.unit_id, p.name AS property_name, u.unit_type, u.status,
                           t.tenant_id, t.name AS assigned_tenant
                    FROM Unit u
                    INNER JOIN Property p ON u.property_id = p.property_id
                    LEFT JOIN Tenant t ON u.unit_id = t.unit_id
                    ORDER BY u.unit_id ASC
                    LIMIT 15
                    """
                )
                rows = serialize_rows(cursor.fetchall())
                msg = (
                    f"Transaction COMMITTED. Synchronized unit statuses "
                    f"(Occupied verified: {occ_updated}, Freed: {vac_updated}). Showing sample rows."
                )

        else:
            return jsonify({"error": "Unsupported query id."}), 400

        return jsonify({
            "query_id": query_id,
            "rows": rows,
            "count": len(rows),
            "message": msg,
        }), 200
    except ValueError as ve:
        if conn:
            conn.rollback()
        return jsonify({"error": str(ve)}), 400
    except Exception as e:
        if conn:
            conn.rollback()
        return jsonify({"error": f"Query execution error: {str(e)}"}), 500
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()
