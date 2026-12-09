from flask import Blueprint, request, jsonify
import mysql.connector
from config.db import get_db_connection, serialize_row, serialize_rows
from middleware.auth_middleware import landlord_required

units_bp = Blueprint("units", __name__, url_prefix="/api/units")

VALID_UNIT_TYPES = {"1RK", "1BHK", "2BHK", "3BHK", "4BHK", "Studio"}
VALID_UNIT_STATUSES = {"Vacant", "Occupied", "Maintenance"}


@units_bp.route("", methods=["GET"])
@landlord_required
def list_units():
    property_id = request.args.get("property_id")
    city = (request.args.get("city") or "").strip()
    unit_type = (request.args.get("unit_type") or "").strip()
    status = (request.args.get("status") or "").strip()
    min_rent = request.args.get("min_rent")
    max_rent = request.args.get("max_rent")
    search = (request.args.get("search") or "").strip()
    sort_by = request.args.get("sort_by", "unit_id")
    sort_dir = request.args.get("sort_dir", "asc").lower()

    allowed_sorts = {
        "unit_id": "u.unit_id",
        "monthly_rent": "u.monthly_rent",
        "property_name": "p.name",
        "unit_type": "u.unit_type",
        "status": "u.status",
    }
    order_col = allowed_sorts.get(sort_by, "u.unit_id")
    order_dir = "DESC" if sort_dir == "desc" else "ASC"

    conn = None
    cursor = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)

        conditions = []
        params = []
        if property_id:
            conditions.append("u.property_id = %s")
            params.append(int(property_id))
        if city:
            conditions.append("p.city = %s")
            params.append(city)
        if unit_type:
            conditions.append("u.unit_type = %s")
            params.append(unit_type)
        if status:
            conditions.append("u.status = %s")
            params.append(status)
        if min_rent is not None and min_rent != "":
            conditions.append("u.monthly_rent >= %s")
            params.append(float(min_rent))
        if max_rent is not None and max_rent != "":
            conditions.append("u.monthly_rent <= %s")
            params.append(float(max_rent))
        if search:
            conditions.append("(p.name LIKE %s OR p.city LIKE %s OR t.name LIKE %s OR CAST(u.unit_id AS CHAR) LIKE %s)")
            like = f"%{search}%"
            params.extend([like, like, like, like])

        where_clause = f"WHERE {' AND '.join(conditions)}" if conditions else ""

        query = f"""
            SELECT
                u.unit_id,
                u.property_id,
                p.name AS property_name,
                p.city,
                u.unit_type,
                u.monthly_rent,
                u.status,
                t.tenant_id,
                t.name AS tenant_name,
                t.phone AS tenant_phone,
                t.move_in_date
            FROM Unit u
            INNER JOIN Property p ON u.property_id = p.property_id
            LEFT JOIN Tenant t ON u.unit_id = t.unit_id
            {where_clause}
            ORDER BY {order_col} {order_dir}
        """
        cursor.execute(query, tuple(params))
        rows = serialize_rows(cursor.fetchall())
        return jsonify({"units": rows, "count": len(rows)}), 200
    except ValueError:
        return jsonify({"error": "Invalid filter parameter value."}), 400
    except Exception as e:
        return jsonify({"error": f"Failed to fetch units: {str(e)}"}), 500
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


@units_bp.route("/vacant", methods=["GET"])
@landlord_required
def list_vacant_units():
    """Retrieve vacant units directly from the SQL view vw_vacant_units."""
    property_id = request.args.get("property_id")
    city = (request.args.get("city") or "").strip()
    unit_type = (request.args.get("unit_type") or "").strip()
    max_rent = request.args.get("max_rent")

    conn = None
    cursor = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)

        conditions = []
        params = []
        if property_id:
            conditions.append("property_id = %s")
            params.append(int(property_id))
        if city:
            conditions.append("city = %s")
            params.append(city)
        if unit_type:
            conditions.append("unit_type = %s")
            params.append(unit_type)
        if max_rent is not None and max_rent != "":
            conditions.append("monthly_rent <= %s")
            params.append(float(max_rent))

        where_clause = f"WHERE {' AND '.join(conditions)}" if conditions else ""
        cursor.execute(
            f"""
            SELECT unit_id, property_id, property_name, city, unit_type, monthly_rent, status
            FROM vw_vacant_units
            {where_clause}
            ORDER BY monthly_rent ASC, unit_id ASC
            """,
            tuple(params),
        )
        rows = serialize_rows(cursor.fetchall())
        return jsonify({"units": rows, "count": len(rows)}), 200
    except ValueError:
        return jsonify({"error": "Invalid numeric parameter."}), 400
    except Exception as e:
        return jsonify({"error": f"Failed to fetch vacant units: {str(e)}"}), 500
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


@units_bp.route("/<int:unit_id>", methods=["GET"])
@landlord_required
def get_unit(unit_id):
    conn = None
    cursor = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute(
            """
            SELECT u.unit_id, u.property_id, p.name AS property_name, p.city,
                   u.unit_type, u.monthly_rent, u.status,
                   t.tenant_id, t.name AS tenant_name, t.phone AS tenant_phone, t.move_in_date
            FROM Unit u
            INNER JOIN Property p ON u.property_id = p.property_id
            LEFT JOIN Tenant t ON u.unit_id = t.unit_id
            WHERE u.unit_id = %s
            """,
            (unit_id,),
        )
        unit = serialize_row(cursor.fetchone())
        if not unit:
            return jsonify({"error": "Rental unit not found."}), 404
        return jsonify({"unit": unit}), 200
    except Exception as e:
        return jsonify({"error": f"Failed to fetch unit: {str(e)}"}), 500
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


@units_bp.route("", methods=["POST"])
@landlord_required
def create_unit():
    data = request.get_json(silent=True) or {}
    property_id = data.get("property_id")
    unit_type = (data.get("unit_type") or "").strip()
    status = (data.get("status") or "Vacant").strip()

    try:
        property_id = int(property_id)
        monthly_rent = float(data.get("monthly_rent", 0))
    except (TypeError, ValueError):
        return jsonify({"error": "Valid property_id and numeric monthly_rent are required."}), 400

    if unit_type not in VALID_UNIT_TYPES:
        return jsonify({"error": f"unit_type must be one of {', '.join(sorted(VALID_UNIT_TYPES))}."}), 400
    if status not in VALID_UNIT_STATUSES:
        return jsonify({"error": f"status must be one of {', '.join(sorted(VALID_UNIT_STATUSES))}."}), 400
    if monthly_rent <= 0:
        return jsonify({"error": "Monthly rent must be greater than zero (CHECK monthly_rent > 0)."}), 400

    conn = None
    cursor = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT property_id FROM Property WHERE property_id = %s", (property_id,))
        if not cursor.fetchone():
            return jsonify({"error": "Associated property does not exist."}), 404

        cursor.execute(
            """
            INSERT INTO Unit (property_id, unit_type, monthly_rent, status)
            VALUES (%s, %s, %s, %s)
            """,
            (property_id, unit_type, monthly_rent, status),
        )
        conn.commit()
        new_id = cursor.lastrowid
        cursor.execute(
            """
            SELECT u.unit_id, u.property_id, p.name AS property_name, p.city,
                   u.unit_type, u.monthly_rent, u.status
            FROM Unit u
            INNER JOIN Property p ON u.property_id = p.property_id
            WHERE u.unit_id = %s
            """,
            (new_id,),
        )
        created = serialize_row(cursor.fetchone())
        return jsonify({"message": "Rental unit created successfully.", "unit": created}), 201
    except mysql.connector.Error as err:
        if conn:
            conn.rollback()
        return jsonify({"error": f"Database constraint error: {err.msg}"}), 400
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


@units_bp.route("/<int:unit_id>", methods=["PUT"])
@landlord_required
def update_unit(unit_id):
    data = request.get_json(silent=True) or {}
    conn = None
    cursor = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)

        cursor.execute(
            """
            SELECT u.*, t.tenant_id
            FROM Unit u
            LEFT JOIN Tenant t ON u.unit_id = t.unit_id
            WHERE u.unit_id = %s
            """,
            (unit_id,),
        )
        existing = cursor.fetchone()
        if not existing:
            return jsonify({"error": "Rental unit not found."}), 404

        property_id = int(data.get("property_id", existing["property_id"]))
        unit_type = (data.get("unit_type") or existing["unit_type"]).strip()
        status = (data.get("status") or existing["status"]).strip()
        monthly_rent = float(data.get("monthly_rent", existing["monthly_rent"]))

        if unit_type not in VALID_UNIT_TYPES:
            return jsonify({"error": f"Invalid unit_type."}), 400
        if status not in VALID_UNIT_STATUSES:
            return jsonify({"error": f"Invalid status."}), 400
        if monthly_rent <= 0:
            return jsonify({"error": "Monthly rent must be greater than zero."}), 400

        if existing["tenant_id"] is not None and status != "Occupied":
            return jsonify({
                "error": "Cannot change unit status while an active tenant is assigned. Move the tenant out first."
            }), 409
        if existing["tenant_id"] is None and status == "Occupied":
            return jsonify({
                "error": "Cannot manually mark an unassigned unit as Occupied. Register or assign a tenant instead."
            }), 400

        cursor.execute(
            """
            UPDATE Unit
            SET property_id = %s, unit_type = %s, monthly_rent = %s, status = %s
            WHERE unit_id = %s
            """,
            (property_id, unit_type, monthly_rent, status, unit_id),
        )
        conn.commit()
        cursor.execute(
            """
            SELECT u.unit_id, u.property_id, p.name AS property_name, p.city,
                   u.unit_type, u.monthly_rent, u.status
            FROM Unit u
            INNER JOIN Property p ON u.property_id = p.property_id
            WHERE u.unit_id = %s
            """,
            (unit_id,),
        )
        updated = serialize_row(cursor.fetchone())
        return jsonify({"message": "Rental unit updated successfully.", "unit": updated}), 200
    except (TypeError, ValueError):
        return jsonify({"error": "Invalid numeric input for property_id or monthly_rent."}), 400
    except mysql.connector.Error as err:
        if conn:
            conn.rollback()
        return jsonify({"error": f"Database error: {err.msg}"}), 400
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


@units_bp.route("/<int:unit_id>", methods=["DELETE"])
@landlord_required
def delete_unit(unit_id):
    conn = None
    cursor = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)

        cursor.execute(
            """
            SELECT u.unit_id, u.status, t.tenant_id, t.name AS tenant_name
            FROM Unit u
            LEFT JOIN Tenant t ON u.unit_id = t.unit_id
            WHERE u.unit_id = %s
            """,
            (unit_id,),
        )
        unit = cursor.fetchone()
        if not unit:
            return jsonify({"error": "Rental unit not found."}), 404

        if unit["tenant_id"] is not None:
            return jsonify({
                "error": f"Cannot delete unit #{unit_id} because tenant '{unit['tenant_name']}' is currently assigned."
            }), 409

        cursor.execute("DELETE FROM Unit WHERE unit_id = %s", (unit_id,))
        conn.commit()
        return jsonify({"message": "Rental unit deleted successfully."}), 200
    except mysql.connector.Error as err:
        if conn:
            conn.rollback()
        if err.errno == 1451:
            return jsonify({"error": "Cannot delete unit with assigned tenant."}), 409
        return jsonify({"error": f"Database error: {err.msg}"}), 500
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()
