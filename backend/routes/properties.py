from flask import Blueprint, request, jsonify
import mysql.connector
from config.db import get_db_connection, serialize_row, serialize_rows
from middleware.auth_middleware import landlord_required

properties_bp = Blueprint("properties", __name__, url_prefix="/api/properties")


@properties_bp.route("", methods=["GET"])
@landlord_required
def list_properties():
    search = (request.args.get("search") or "").strip()
    city = (request.args.get("city") or "").strip()

    conn = None
    cursor = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)

        conditions = []
        params = []
        if search:
            conditions.append("(p.name LIKE %s OR p.owner_name LIKE %s OR p.city LIKE %s)")
            like = f"%{search}%"
            params.extend([like, like, like])
        if city:
            conditions.append("p.city = %s")
            params.append(city)

        where_clause = f"WHERE {' AND '.join(conditions)}" if conditions else ""

        query = f"""
            SELECT
                p.property_id,
                p.name,
                p.city,
                p.owner_name,
                COUNT(DISTINCT u.unit_id) AS total_units,
                COUNT(DISTINCT CASE WHEN u.status = 'Occupied' THEN u.unit_id END) AS occupied_units,
                COUNT(DISTINCT CASE WHEN u.status = 'Vacant' THEN u.unit_id END) AS vacant_units,
                COUNT(DISTINCT CASE WHEN u.status = 'Maintenance' THEN u.unit_id END) AS maintenance_units,
                COALESCE(SUM(CASE
                    WHEN rp.status = 'Paid' AND rp.pay_month = DATE_FORMAT(CURDATE(), '%Y-%m-01')
                    THEN rp.amount ELSE 0
                END), 0) AS current_month_income,
                COALESCE(SUM(CASE WHEN rp.status = 'Paid' THEN rp.amount ELSE 0 END), 0) AS total_collected_income
            FROM Property p
            LEFT JOIN Unit u ON p.property_id = u.property_id
            LEFT JOIN Tenant t ON u.unit_id = t.unit_id
            LEFT JOIN RentPayment rp ON t.tenant_id = rp.tenant_id
            {where_clause}
            GROUP BY p.property_id, p.name, p.city, p.owner_name
            ORDER BY p.property_id ASC
        """
        cursor.execute(query, tuple(params))
        rows = serialize_rows(cursor.fetchall())

        cursor.execute("SELECT DISTINCT city FROM Property ORDER BY city ASC")
        cities = [r["city"] for r in cursor.fetchall()]

        return jsonify({"properties": rows, "cities": cities, "count": len(rows)}), 200
    except Exception as e:
        return jsonify({"error": f"Failed to fetch properties: {str(e)}"}), 500
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


@properties_bp.route("/<int:property_id>", methods=["GET"])
@landlord_required
def get_property(property_id):
    conn = None
    cursor = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)

        cursor.execute(
            "SELECT property_id, name, city, owner_name FROM Property WHERE property_id = %s",
            (property_id,),
        )
        prop = serialize_row(cursor.fetchone())
        if not prop:
            return jsonify({"error": "Property not found."}), 404

        cursor.execute(
            """
            SELECT u.unit_id, u.property_id, u.unit_type, u.monthly_rent, u.status,
                   t.tenant_id, t.name AS tenant_name, t.phone AS tenant_phone, t.move_in_date
            FROM Unit u
            LEFT JOIN Tenant t ON u.unit_id = t.unit_id
            WHERE u.property_id = %s
            ORDER BY u.unit_id ASC
            """,
            (property_id,),
        )
        units = serialize_rows(cursor.fetchall())
        prop["units"] = units
        return jsonify({"property": prop}), 200
    except Exception as e:
        return jsonify({"error": f"Failed to fetch property: {str(e)}"}), 500
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


@properties_bp.route("", methods=["POST"])
@landlord_required
def create_property():
    data = request.get_json(silent=True) or {}
    name = (data.get("name") or "").strip()
    city = (data.get("city") or "").strip()
    owner_name = (data.get("owner_name") or "").strip()

    if not name or not city or not owner_name:
        return jsonify({"error": "Property name, city, and owner name are required."}), 400

    conn = None
    cursor = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute(
            "INSERT INTO Property (name, city, owner_name) VALUES (%s, %s, %s)",
            (name, city, owner_name),
        )
        conn.commit()
        new_id = cursor.lastrowid
        cursor.execute(
            "SELECT property_id, name, city, owner_name FROM Property WHERE property_id = %s",
            (new_id,),
        )
        created = serialize_row(cursor.fetchone())
        return jsonify({"message": "Property created successfully.", "property": created}), 201
    except Exception as e:
        if conn:
            conn.rollback()
        return jsonify({"error": f"Failed to create property: {str(e)}"}), 500
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


@properties_bp.route("/<int:property_id>", methods=["PUT"])
@landlord_required
def update_property(property_id):
    data = request.get_json(silent=True) or {}
    name = (data.get("name") or "").strip()
    city = (data.get("city") or "").strip()
    owner_name = (data.get("owner_name") or "").strip()

    if not name or not city or not owner_name:
        return jsonify({"error": "Property name, city, and owner name are required."}), 400

    conn = None
    cursor = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT property_id FROM Property WHERE property_id = %s", (property_id,))
        if not cursor.fetchone():
            return jsonify({"error": "Property not found."}), 404

        cursor.execute(
            "UPDATE Property SET name = %s, city = %s, owner_name = %s WHERE property_id = %s",
            (name, city, owner_name, property_id),
        )
        conn.commit()
        cursor.execute(
            "SELECT property_id, name, city, owner_name FROM Property WHERE property_id = %s",
            (property_id,),
        )
        updated = serialize_row(cursor.fetchone())
        return jsonify({"message": "Property updated successfully.", "property": updated}), 200
    except Exception as e:
        if conn:
            conn.rollback()
        return jsonify({"error": f"Failed to update property: {str(e)}"}), 500
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


@properties_bp.route("/<int:property_id>", methods=["DELETE"])
@landlord_required
def delete_property(property_id):
    conn = None
    cursor = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)

        cursor.execute("SELECT property_id, name FROM Property WHERE property_id = %s", (property_id,))
        prop = cursor.fetchone()
        if not prop:
            return jsonify({"error": "Property not found."}), 404

        cursor.execute("SELECT COUNT(*) AS cnt FROM Unit WHERE property_id = %s", (property_id,))
        unit_count = cursor.fetchone()["cnt"]
        if unit_count > 0:
            return jsonify({
                "error": f"Cannot delete '{prop['name']}' because it has {unit_count} associated rental unit(s). Delete or reassign those units first."
            }), 409

        cursor.execute("DELETE FROM Property WHERE property_id = %s", (property_id,))
        conn.commit()
        return jsonify({"message": "Property deleted successfully."}), 200
    except mysql.connector.Error as err:
        if conn:
            conn.rollback()
        if err.errno == 1451:
            return jsonify({"error": "Cannot delete property with associated rental units."}), 409
        return jsonify({"error": f"Database error: {err.msg}"}), 500
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()
