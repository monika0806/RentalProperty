from flask import Blueprint, request, jsonify, g
import mysql.connector
from config.db import get_db_connection, serialize_row, serialize_rows
from middleware.auth_middleware import landlord_required, tenant_or_landlord_required
from utils.billing import (
    normalize_pay_month,
    generate_missing_monthly_payments,
    sync_overdue_statuses,
)

payments_bp = Blueprint("payments", __name__, url_prefix="/api/payments")

VALID_PAYMENT_STATUSES = {"Paid", "Pending", "Late"}


@payments_bp.route("", methods=["GET"])
@landlord_required
def list_payments():
    property_id = request.args.get("property_id")
    tenant_id = request.args.get("tenant_id")
    month = (request.args.get("month") or "").strip()
    status = (request.args.get("status") or "").strip()
    search = (request.args.get("search") or "").strip()

    conn = None
    cursor = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)

        # Keep Pending vs Late synced with configured due day
        sync_overdue_statuses(cursor)
        conn.commit()

        conditions = []
        params = []
        if property_id:
            conditions.append("p.property_id = %s")
            params.append(int(property_id))
        if tenant_id:
            conditions.append("rp.tenant_id = %s")
            params.append(int(tenant_id))
        if month:
            norm = normalize_pay_month(month)
            conditions.append("rp.pay_month = %s")
            params.append(norm)
        if status:
            conditions.append("rp.status = %s")
            params.append(status)
        if search:
            conditions.append("(t.name LIKE %s OR t.phone LIKE %s OR p.name LIKE %s)")
            like = f"%{search}%"
            params.extend([like, like, like])

        where_clause = f"WHERE {' AND '.join(conditions)}" if conditions else ""

        query = f"""
            SELECT
                rp.payment_id,
                rp.tenant_id,
                t.name AS tenant_name,
                t.phone AS tenant_phone,
                t.unit_id,
                u.unit_type,
                u.monthly_rent,
                p.property_id,
                p.name AS property_name,
                p.city,
                rp.pay_month,
                rp.amount,
                rp.status
            FROM RentPayment rp
            INNER JOIN Tenant t ON rp.tenant_id = t.tenant_id
            LEFT JOIN Unit u ON t.unit_id = u.unit_id
            LEFT JOIN Property p ON u.property_id = p.property_id
            {where_clause}
            ORDER BY rp.pay_month DESC, rp.payment_id DESC
        """
        cursor.execute(query, tuple(params))
        rows = serialize_rows(cursor.fetchall())

        total_collected = sum(r["amount"] for r in rows if r["status"] == "Paid")
        total_pending = sum(r["amount"] for r in rows if r["status"] == "Pending")
        total_late = sum(r["amount"] for r in rows if r["status"] == "Late")

        return jsonify({
            "payments": rows,
            "count": len(rows),
            "summary": {
                "total_collected": total_collected,
                "total_pending": total_pending,
                "total_late": total_late,
                "total_outstanding": total_pending + total_late,
            },
        }), 200
    except ValueError as ve:
        return jsonify({"error": str(ve)}), 400
    except Exception as e:
        return jsonify({"error": f"Failed to fetch payments: {str(e)}"}), 500
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


@payments_bp.route("", methods=["POST"])
@landlord_required
def create_payment():
    data = request.get_json(silent=True) or {}
    tenant_id = data.get("tenant_id")
    pay_month_raw = data.get("pay_month")
    status = (data.get("status") or "Paid").strip()

    if not tenant_id or not pay_month_raw:
        return jsonify({"error": "Tenant and payment month are required."}), 400
    if status not in VALID_PAYMENT_STATUSES:
        return jsonify({"error": "Status must be Paid, Pending, or Late."}), 400

    try:
        tenant_id = int(tenant_id)
        pay_month = normalize_pay_month(pay_month_raw)
    except (TypeError, ValueError) as e:
        return jsonify({"error": str(e)}), 400

    conn = None
    cursor = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)

        cursor.execute(
            """
            SELECT t.tenant_id, t.name, u.monthly_rent
            FROM Tenant t
            LEFT JOIN Unit u ON t.unit_id = u.unit_id
            WHERE t.tenant_id = %s
            """,
            (tenant_id,),
        )
        tenant = cursor.fetchone()
        if not tenant:
            return jsonify({"error": "Tenant not found."}), 404

        raw_amount = data.get("amount")
        if raw_amount is None or raw_amount == "":
            if tenant["monthly_rent"] is None:
                return jsonify({"error": "Amount is required for moved-out tenants."}), 400
            amount = float(tenant["monthly_rent"])
        else:
            amount = float(raw_amount)

        if amount <= 0:
            return jsonify({"error": "Payment amount must be greater than zero (CHECK amount > 0)."}), 400

        cursor.execute(
            """
            SELECT payment_id FROM RentPayment
            WHERE tenant_id = %s AND pay_month = %s
            """,
            (tenant_id, pay_month),
        )
        if cursor.fetchone():
            return jsonify({
                "error": f"Duplicate payment record: a payment for {pay_month.strftime('%B %Y')} already exists for {tenant['name']}."
            }), 409

        cursor.execute(
            """
            INSERT INTO RentPayment (tenant_id, pay_month, amount, status)
            VALUES (%s, %s, %s, %s)
            """,
            (tenant_id, pay_month, amount, status),
        )
        conn.commit()
        new_id = cursor.lastrowid

        cursor.execute(
            """
            SELECT rp.payment_id, rp.tenant_id, t.name AS tenant_name, t.phone AS tenant_phone,
                   u.unit_type, p.name AS property_name, p.city,
                   rp.pay_month, rp.amount, rp.status
            FROM RentPayment rp
            INNER JOIN Tenant t ON rp.tenant_id = t.tenant_id
            LEFT JOIN Unit u ON t.unit_id = u.unit_id
            LEFT JOIN Property p ON u.property_id = p.property_id
            WHERE rp.payment_id = %s
            """,
            (new_id,),
        )
        created = serialize_row(cursor.fetchone())
        return jsonify({"message": "Rent payment recorded successfully.", "payment": created}), 201
    except ValueError:
        return jsonify({"error": "Invalid numeric amount."}), 400
    except mysql.connector.Error as err:
        if conn:
            conn.rollback()
        if err.errno == 1062:
            return jsonify({"error": "Duplicate monthly payment record for this tenant."}), 409
        return jsonify({"error": f"Database constraint error: {err.msg}"}), 400
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


@payments_bp.route("/<int:payment_id>", methods=["PUT"])
@landlord_required
def update_payment(payment_id):
    data = request.get_json(silent=True) or {}
    conn = None
    cursor = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)

        cursor.execute("SELECT * FROM RentPayment WHERE payment_id = %s", (payment_id,))
        existing = cursor.fetchone()
        if not existing:
            return jsonify({"error": "Payment record not found."}), 404

        status = (data.get("status") or existing["status"]).strip()
        amount = float(data.get("amount", existing["amount"]))

        if status not in VALID_PAYMENT_STATUSES:
            return jsonify({"error": "Status must be Paid, Pending, or Late."}), 400
        if amount <= 0:
            return jsonify({"error": "Amount must be greater than zero."}), 400

        cursor.execute(
            "UPDATE RentPayment SET amount = %s, status = %s WHERE payment_id = %s",
            (amount, status, payment_id),
        )
        conn.commit()

        cursor.execute(
            """
            SELECT rp.payment_id, rp.tenant_id, t.name AS tenant_name, t.phone AS tenant_phone,
                   u.unit_type, p.name AS property_name, p.city,
                   rp.pay_month, rp.amount, rp.status
            FROM RentPayment rp
            INNER JOIN Tenant t ON rp.tenant_id = t.tenant_id
            LEFT JOIN Unit u ON t.unit_id = u.unit_id
            LEFT JOIN Property p ON u.property_id = p.property_id
            WHERE rp.payment_id = %s
            """,
            (payment_id,),
        )
        updated = serialize_row(cursor.fetchone())
        return jsonify({"message": "Payment record updated.", "payment": updated}), 200
    except ValueError:
        return jsonify({"error": "Invalid amount provided."}), 400
    except Exception as e:
        if conn:
            conn.rollback()
        return jsonify({"error": f"Failed to update payment: {str(e)}"}), 500
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


@payments_bp.route("/generate-monthly", methods=["POST"])
@landlord_required
def generate_monthly():
    data = request.get_json(silent=True) or {}
    pay_month_raw = data.get("pay_month")
    conn = None
    cursor = None
    try:
        conn = get_db_connection()
        conn.start_transaction()
        cursor = conn.cursor(dictionary=True)
        result = generate_missing_monthly_payments(cursor, pay_month_raw)
        conn.commit()
        return jsonify({
            "message": f"Generated {result['created_count']} monthly rent record(s) for {result['pay_month']}.",
            **result,
        }), 200
    except ValueError as ve:
        if conn:
            conn.rollback()
        return jsonify({"error": str(ve)}), 400
    except Exception as e:
        if conn:
            conn.rollback()
        return jsonify({"error": f"Failed to generate monthly records: {str(e)}"}), 500
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


@payments_bp.route("/pending", methods=["GET"])
@landlord_required
def get_pending_payments():
    conn = None
    cursor = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        sync_overdue_statuses(cursor)
        conn.commit()
        cursor.execute(
            """
            SELECT rp.payment_id, rp.tenant_id, t.name AS tenant_name, t.phone AS tenant_phone,
                   p.name AS property_name, u.unit_type, rp.pay_month, rp.amount, rp.status
            FROM RentPayment rp
            INNER JOIN Tenant t ON rp.tenant_id = t.tenant_id
            LEFT JOIN Unit u ON t.unit_id = u.unit_id
            LEFT JOIN Property p ON u.property_id = p.property_id
            WHERE rp.status = 'Pending'
            ORDER BY rp.pay_month DESC, t.name ASC
            """
        )
        rows = serialize_rows(cursor.fetchall())
        return jsonify({"payments": rows, "count": len(rows)}), 200
    except Exception as e:
        return jsonify({"error": f"Failed to fetch pending payments: {str(e)}"}), 500
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


@payments_bp.route("/late", methods=["GET"])
@landlord_required
def get_late_payments():
    conn = None
    cursor = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        sync_overdue_statuses(cursor)
        conn.commit()
        cursor.execute(
            """
            SELECT rp.payment_id, rp.tenant_id, t.name AS tenant_name, t.phone AS tenant_phone,
                   p.name AS property_name, u.unit_type, rp.pay_month, rp.amount, rp.status
            FROM RentPayment rp
            INNER JOIN Tenant t ON rp.tenant_id = t.tenant_id
            LEFT JOIN Unit u ON t.unit_id = u.unit_id
            LEFT JOIN Property p ON u.property_id = p.property_id
            WHERE rp.status = 'Late'
            ORDER BY rp.pay_month DESC, t.name ASC
            """
        )
        rows = serialize_rows(cursor.fetchall())
        return jsonify({"payments": rows, "count": len(rows)}), 200
    except Exception as e:
        return jsonify({"error": f"Failed to fetch late payments: {str(e)}"}), 500
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


@payments_bp.route("/tenant/<int:tenant_id>", methods=["GET"])
@tenant_or_landlord_required
def get_tenant_payments(tenant_id):
    if g.user.get("role") == "tenant" and g.user.get("tenant_id") != tenant_id:
        return jsonify({"error": "Forbidden. You can only view your own payment records."}), 403

    conn = None
    cursor = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)

        cursor.execute(
            """
            SELECT t.tenant_id, t.name AS tenant_name, t.phone, t.unit_id,
                   u.unit_type, u.monthly_rent, p.name AS property_name, p.city, p.owner_name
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
        rows = serialize_rows(cursor.fetchall())
        return jsonify({"tenant": tenant, "payments": rows, "count": len(rows)}), 200
    except Exception as e:
        return jsonify({"error": f"Failed to fetch tenant payments: {str(e)}"}), 500
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()
