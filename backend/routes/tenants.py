from flask import Blueprint, request, jsonify, g
import bcrypt
import mysql.connector
from config.db import get_db_connection, serialize_row, serialize_rows
from middleware.auth_middleware import landlord_required, tenant_or_landlord_required

tenants_bp = Blueprint("tenants", __name__, url_prefix="/api/tenants")


@tenants_bp.route("", methods=["GET"])
@landlord_required
def list_tenants():
    search = (request.args.get("search") or "").strip()
    status_filter = (request.args.get("status") or "all").strip().lower()
    property_id = request.args.get("property_id")

    conn = None
    cursor = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)

        conditions = []
        params = []
        if search:
            conditions.append("(t.name LIKE %s OR t.phone LIKE %s OR p.name LIKE %s)")
            like = f"%{search}%"
            params.extend([like, like, like])
        if status_filter == "active":
            conditions.append("t.unit_id IS NOT NULL")
        elif status_filter == "moved_out":
            conditions.append("t.unit_id IS NULL")
        if property_id:
            conditions.append("p.property_id = %s")
            params.append(int(property_id))

        where_clause = f"WHERE {' AND '.join(conditions)}" if conditions else ""

        query = f"""
            SELECT
                t.tenant_id,
                t.name,
                t.phone,
                t.unit_id,
                t.move_in_date,
                u.unit_type,
                u.monthly_rent,
                u.status AS unit_status,
                p.property_id,
                p.name AS property_name,
                p.city,
                COALESCE(SUM(CASE WHEN rp.status = 'Paid' THEN rp.amount ELSE 0 END), 0) AS total_paid,
                COALESCE(SUM(CASE WHEN rp.status IN ('Pending', 'Late') THEN rp.amount ELSE 0 END), 0) AS total_outstanding,
                COUNT(rp.payment_id) AS payment_count
            FROM Tenant t
            LEFT JOIN Unit u ON t.unit_id = u.unit_id
            LEFT JOIN Property p ON u.property_id = p.property_id
            LEFT JOIN RentPayment rp ON t.tenant_id = rp.tenant_id
            {where_clause}
            GROUP BY t.tenant_id, t.name, t.phone, t.unit_id, t.move_in_date,
                     u.unit_type, u.monthly_rent, u.status, p.property_id, p.name, p.city
            ORDER BY (t.unit_id IS NULL) ASC, t.tenant_id DESC
        """
        cursor.execute(query, tuple(params))
        rows = serialize_rows(cursor.fetchall())
        return jsonify({"tenants": rows, "count": len(rows)}), 200
    except ValueError:
        return jsonify({"error": "Invalid filter parameter."}), 400
    except Exception as e:
        return jsonify({"error": f"Failed to fetch tenants: {str(e)}"}), 500
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


@tenants_bp.route("/<int:tenant_id>", methods=["GET"])
@tenant_or_landlord_required
def get_tenant(tenant_id):
    if g.user.get("role") == "tenant" and g.user.get("tenant_id") != tenant_id:
        return jsonify({"error": "Forbidden. You can only access your own tenant profile."}), 403

    conn = None
    cursor = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)

        cursor.execute(
            """
            SELECT t.tenant_id, t.name, t.phone, t.unit_id, t.move_in_date,
                   u.unit_type, u.monthly_rent, u.status AS unit_status,
                   p.property_id, p.name AS property_name, p.city, p.owner_name
            FROM Tenant t
            LEFT JOIN Unit u ON t.unit_id = u.unit_id
            LEFT JOIN Property p ON u.property_id = p.property_id
            WHERE t.tenant_id = %s
            """,
            (tenant_id,),
        )
        tenant = serialize_row(cursor.fetchone())
        if not tenant:
            return jsonify({"error": "Tenant not found."}), 404

        cursor.execute(
            """
            SELECT payment_id, tenant_id, pay_month, amount, status
            FROM RentPayment
            WHERE tenant_id = %s
            ORDER BY pay_month DESC
            """,
            (tenant_id,),
        )
        tenant["payments"] = serialize_rows(cursor.fetchall())
        return jsonify({"tenant": tenant}), 200
    except Exception as e:
        return jsonify({"error": f"Failed to fetch tenant details: {str(e)}"}), 500
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


@tenants_bp.route("", methods=["POST"])
@landlord_required
def create_tenant():
    data = request.get_json(silent=True) or {}
    name = (data.get("name") or "").strip()
    phone = (data.get("phone") or "").strip()
    unit_id = data.get("unit_id")
    move_in_date = (data.get("move_in_date") or "").strip()
    portal_username = (data.get("portal_username") or "").strip()
    portal_email = (data.get("portal_email") or "").strip()
    portal_password = data.get("portal_password") or ""

    if not name or not phone or not unit_id or not move_in_date:
        return jsonify({
            "error": "Tenant name, phone number, rental unit, and move-in date are required."
        }), 400

    try:
        unit_id = int(unit_id)
    except (TypeError, ValueError):
        return jsonify({"error": "Valid numeric unit_id is required."}), 400

    if portal_email or portal_username or portal_password:
        if not (portal_email and portal_username and len(portal_password) >= 6):
            return jsonify({
                "error": "To create a Tenant Portal login, provide username, email, and a password of at least 6 characters."
            }), 400

    conn = None
    cursor = None
    try:
        conn = get_db_connection()
        conn.start_transaction()
        cursor = conn.cursor(dictionary=True)

        # Lock unit row to prevent concurrent double-assignment
        cursor.execute(
            "SELECT unit_id, status FROM Unit WHERE unit_id = %s FOR UPDATE",
            (unit_id,),
        )
        unit = cursor.fetchone()
        if not unit:
            conn.rollback()
            return jsonify({"error": "Selected rental unit does not exist."}), 404
        if unit["status"] != "Vacant":
            conn.rollback()
            return jsonify({
                "error": f"Unit #{unit_id} is currently '{unit['status']}'. Only Vacant units can be assigned."
            }), 409

        cursor.execute("SELECT tenant_id FROM Tenant WHERE phone = %s", (phone,))
        if cursor.fetchone():
            conn.rollback()
            return jsonify({"error": f"Phone number '{phone}' is already registered to another tenant."}), 409

        cursor.execute("SELECT tenant_id FROM Tenant WHERE unit_id = %s", (unit_id,))
        if cursor.fetchone():
            conn.rollback()
            return jsonify({"error": f"Unit #{unit_id} already has an active tenant assigned."}), 409

        cursor.execute(
            """
            INSERT INTO Tenant (name, phone, unit_id, move_in_date)
            VALUES (%s, %s, %s, %s)
            """,
            (name, phone, unit_id, move_in_date),
        )
        new_tenant_id = cursor.lastrowid

        # Query 9: Automatically update unit status to Occupied inside the transaction
        cursor.execute(
            "UPDATE Unit SET status = 'Occupied' WHERE unit_id = %s",
            (unit_id,),
        )

        # Optional separate auth record if portal credentials were supplied
        if portal_email and portal_username and portal_password:
            pw_hash = bcrypt.hashpw(portal_password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")
            cursor.execute(
                """
                INSERT INTO app_users (username, email, password_hash, role, tenant_id, full_name)
                VALUES (%s, %s, %s, 'tenant', %s, %s)
                """,
                (portal_username, portal_email, pw_hash, new_tenant_id, name),
            )

        conn.commit()

        cursor.execute(
            """
            SELECT t.tenant_id, t.name, t.phone, t.unit_id, t.move_in_date,
                   u.unit_type, u.monthly_rent, u.status AS unit_status,
                   p.property_id, p.name AS property_name, p.city
            FROM Tenant t
            INNER JOIN Unit u ON t.unit_id = u.unit_id
            INNER JOIN Property p ON u.property_id = p.property_id
            WHERE t.tenant_id = %s
            """,
            (new_tenant_id,),
        )
        created = serialize_row(cursor.fetchone())
        return jsonify({
            "message": "Tenant registered and unit status updated to Occupied.",
            "tenant": created,
        }), 201
    except mysql.connector.Error as err:
        if conn:
            conn.rollback()
        if err.errno == 1062:
            return jsonify({"error": "Duplicate phone number, unit assignment, or portal username/email."}), 409
        return jsonify({"error": f"Database error: {err.msg}"}), 400
    except Exception as e:
        if conn:
            conn.rollback()
        return jsonify({"error": f"Failed to register tenant: {str(e)}"}), 500
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


@tenants_bp.route("/<int:tenant_id>", methods=["PUT"])
@landlord_required
def update_tenant(tenant_id):
    data = request.get_json(silent=True) or {}
    conn = None
    cursor = None
    try:
        conn = get_db_connection()
        conn.start_transaction()
        cursor = conn.cursor(dictionary=True)

        cursor.execute("SELECT * FROM Tenant WHERE tenant_id = %s FOR UPDATE", (tenant_id,))
        existing = cursor.fetchone()
        if not existing:
            conn.rollback()
            return jsonify({"error": "Tenant not found."}), 404

        name = (data.get("name") or existing["name"]).strip()
        phone = (data.get("phone") or existing["phone"]).strip()
        move_in_date = (data.get("move_in_date") or str(existing["move_in_date"])).strip()
        new_unit_id = data.get("unit_id", existing["unit_id"])
        if new_unit_id == "" or new_unit_id is None:
            new_unit_id = existing["unit_id"]
        else:
            new_unit_id = int(new_unit_id)

        if not name or not phone:
            conn.rollback()
            return jsonify({"error": "Tenant name and phone number are required."}), 400

        # Check phone uniqueness
        cursor.execute(
            "SELECT tenant_id FROM Tenant WHERE phone = %s AND tenant_id != %s",
            (phone, tenant_id),
        )
        if cursor.fetchone():
            conn.rollback()
            return jsonify({"error": f"Phone number '{phone}' belongs to another tenant."}), 409

        # Handle unit transfer / re-assignment if unit_id changed
        old_unit_id = existing["unit_id"]
        if new_unit_id != old_unit_id and new_unit_id is not None:
            cursor.execute(
                "SELECT unit_id, status FROM Unit WHERE unit_id = %s FOR UPDATE",
                (new_unit_id,),
            )
            target_unit = cursor.fetchone()
            if not target_unit:
                conn.rollback()
                return jsonify({"error": "Target unit not found."}), 404
            if target_unit["status"] != "Vacant":
                conn.rollback()
                return jsonify({"error": f"Target unit #{new_unit_id} is not Vacant."}), 409

            if old_unit_id is not None:
                cursor.execute("UPDATE Unit SET status = 'Vacant' WHERE unit_id = %s", (old_unit_id,))
            cursor.execute("UPDATE Unit SET status = 'Occupied' WHERE unit_id = %s", (new_unit_id,))

        cursor.execute(
            """
            UPDATE Tenant
            SET name = %s, phone = %s, unit_id = %s, move_in_date = %s
            WHERE tenant_id = %s
            """,
            (name, phone, new_unit_id, move_in_date, tenant_id),
        )
        conn.commit()

        cursor.execute(
            """
            SELECT t.tenant_id, t.name, t.phone, t.unit_id, t.move_in_date,
                   u.unit_type, u.monthly_rent, u.status AS unit_status,
                   p.property_id, p.name AS property_name, p.city
            FROM Tenant t
            LEFT JOIN Unit u ON t.unit_id = u.unit_id
            LEFT JOIN Property p ON u.property_id = p.property_id
            WHERE t.tenant_id = %s
            """,
            (tenant_id,),
        )
        updated = serialize_row(cursor.fetchone())
        return jsonify({"message": "Tenant updated successfully.", "tenant": updated}), 200
    except mysql.connector.Error as err:
        if conn:
            conn.rollback()
        return jsonify({"error": f"Database error: {err.msg}"}), 400
    except Exception as e:
        if conn:
            conn.rollback()
        return jsonify({"error": f"Failed to update tenant: {str(e)}"}), 500
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


@tenants_bp.route("/<int:tenant_id>/move-out", methods=["PUT"])
@landlord_required
def move_out_tenant(tenant_id):
    """
    Move tenant out of their unit inside a transaction:
      1. Set Tenant.unit_id = NULL (retains RentPayment history).
      2. Set Unit.status = 'Vacant'.
    """
    conn = None
    cursor = None
    try:
        conn = get_db_connection()
        conn.start_transaction()
        cursor = conn.cursor(dictionary=True)

        cursor.execute(
            "SELECT tenant_id, name, unit_id FROM Tenant WHERE tenant_id = %s FOR UPDATE",
            (tenant_id,),
        )
        tenant = cursor.fetchone()
        if not tenant:
            conn.rollback()
            return jsonify({"error": "Tenant not found."}), 404
        if tenant["unit_id"] is None:
            conn.rollback()
            return jsonify({"error": "Tenant has already moved out (no assigned unit)."}), 400

        unit_id = tenant["unit_id"]
        cursor.execute("UPDATE Tenant SET unit_id = NULL WHERE tenant_id = %s", (tenant_id,))
        cursor.execute("UPDATE Unit SET status = 'Vacant' WHERE unit_id = %s", (unit_id,))
        conn.commit()

        return jsonify({
            "message": f"Tenant '{tenant['name']}' moved out. Unit #{unit_id} is now Vacant and payment history is preserved.",
            "tenant_id": tenant_id,
            "freed_unit_id": unit_id,
        }), 200
    except Exception as e:
        if conn:
            conn.rollback()
        return jsonify({"error": f"Move-out failed: {str(e)}"}), 500
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()
