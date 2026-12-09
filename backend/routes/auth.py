import os
from datetime import datetime, timedelta, timezone, date
from flask import Blueprint, request, jsonify, g
import bcrypt
import jwt
from config.db import get_db_connection, serialize_row, serialize_rows
from middleware.auth_middleware import token_required
from utils.billing import get_due_day, due_date_for_month

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")
JWT_SECRET = os.getenv("JWT_SECRET", "rentease_dev_jwt_secret_9a8f2e4c1b7d6035")
JWT_EXPIRY_HOURS = int(os.getenv("JWT_EXPIRY_HOURS", "24"))


@auth_bp.route("/login", methods=["POST"])
def login():
    data = request.get_json(silent=True) or {}
    identifier = (data.get("identifier") or data.get("username") or data.get("email") or "").strip()
    password = data.get("password") or ""
    selected_role = (data.get("role") or "").strip().lower()

    if not identifier or not password:
        return jsonify({"error": "Email/username and password are required."}), 400
    if selected_role not in ("landlord", "tenant"):
        return jsonify({"error": "Please select a valid role (landlord or tenant)."}), 400

    conn = None
    cursor = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute(
            """
            SELECT user_id, username, email, password_hash, role, tenant_id, full_name, is_active
            FROM app_users
            WHERE username = %s OR email = %s
            LIMIT 1
            """,
            (identifier, identifier),
        )
        user = cursor.fetchone()
        if not user:
            return jsonify({"error": "Invalid username/email or password."}), 401
        if not user["is_active"]:
            return jsonify({"error": "Account is disabled. Contact the administrator."}), 403
        if user["role"] != selected_role:
            return jsonify({
                "error": f"This account is registered as '{user['role']}', not '{selected_role}'."
            }), 403

        if not bcrypt.checkpw(password.encode("utf-8"), user["password_hash"].encode("utf-8")):
            return jsonify({"error": "Invalid username/email or password."}), 401

        now = datetime.now(timezone.utc)
        payload = {
            "user_id": user["user_id"],
            "username": user["username"],
            "email": user["email"],
            "role": user["role"],
            "tenant_id": user["tenant_id"],
            "full_name": user["full_name"],
            "iat": now,
            "exp": now + timedelta(hours=JWT_EXPIRY_HOURS),
        }
        token = jwt.encode(payload, JWT_SECRET, algorithm="HS256")
        return jsonify({
            "message": "Login successful.",
            "token": token,
            "user": {
                "user_id": user["user_id"],
                "username": user["username"],
                "email": user["email"],
                "role": user["role"],
                "tenant_id": user["tenant_id"],
                "full_name": user["full_name"],
            },
        }), 200
    except Exception as e:
        return jsonify({"error": f"Login failed: {str(e)}"}), 500
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


@auth_bp.route("/logout", methods=["POST"])
@token_required
def logout():
    return jsonify({"message": "Logged out successfully."}), 200


@auth_bp.route("/profile", methods=["GET"])
@token_required
def profile():
    conn = None
    cursor = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute(
            """
            SELECT user_id, username, email, role, tenant_id, full_name, created_at
            FROM app_users
            WHERE user_id = %s
            """,
            (g.user["user_id"],),
        )
        user = serialize_row(cursor.fetchone())
        if not user:
            return jsonify({"error": "User not found."}), 404

        if user["role"] == "tenant" and user["tenant_id"]:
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
                (user["tenant_id"],),
            )
            tenant_details = serialize_row(cursor.fetchone())

            cursor.execute(
                """
                SELECT payment_id, tenant_id, pay_month, amount, status
                FROM RentPayment
                WHERE tenant_id = %s
                ORDER BY pay_month DESC
                """,
                (user["tenant_id"],),
            )
            payments = serialize_rows(cursor.fetchall())

            cursor.execute(
                """
                SELECT COALESCE(SUM(amount), 0) AS outstanding_rent
                FROM RentPayment
                WHERE tenant_id = %s AND status IN ('Pending', 'Late')
                """,
                (user["tenant_id"],),
            )
            outstanding = float(cursor.fetchone()["outstanding_rent"] or 0)

            due_day = get_due_day(cursor)
            today = date.today()
            curr_month = date(today.year, today.month, 1)
            next_due = due_date_for_month(curr_month, due_day)
            if today > next_due:
                if today.month == 12:
                    next_due = due_date_for_month(date(today.year + 1, 1, 1), due_day)
                else:
                    next_due = due_date_for_month(date(today.year, today.month + 1, 1), due_day)

            cursor.execute("SELECT setting_key, setting_value FROM app_settings")
            settings_map = {r["setting_key"]: r["setting_value"] for r in cursor.fetchall()}

            user["tenant_portal"] = {
                "tenant": tenant_details,
                "payments": payments,
                "outstanding_rent": outstanding,
                "next_due_date": next_due.strftime("%Y-%m-%d"),
                "due_day": due_day,
                "landlord_contact": {
                    "name": settings_map.get("landlord_contact_name", ""),
                    "email": settings_map.get("landlord_contact_email", ""),
                    "phone": settings_map.get("landlord_contact_phone", ""),
                    "office_address": settings_map.get("landlord_office_address", ""),
                },
            }

        return jsonify({"user": user}), 200
    except Exception as e:
        return jsonify({"error": f"Failed to fetch profile: {str(e)}"}), 500
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()
