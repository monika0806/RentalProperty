from flask import Blueprint, request, jsonify
from config.db import get_db_connection
from middleware.auth_middleware import landlord_required, token_required

settings_bp = Blueprint("settings", __name__, url_prefix="/api/settings")


@settings_bp.route("", methods=["GET"])
@token_required
def get_settings():
    conn = None
    cursor = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT setting_key, setting_value FROM app_settings")
        rows = {r["setting_key"]: r["setting_value"] for r in cursor.fetchall()}
        return jsonify({"settings": rows}), 200
    except Exception as e:
        return jsonify({"error": f"Failed to load settings: {str(e)}"}), 500
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


@settings_bp.route("", methods=["PUT"])
@landlord_required
def update_settings():
    data = request.get_json(silent=True) or {}
    allowed_keys = {
        "rent_due_day",
        "landlord_contact_name",
        "landlord_contact_email",
        "landlord_contact_phone",
        "landlord_office_address",
    }

    if "rent_due_day" in data:
        try:
            day = int(data["rent_due_day"])
            if day < 1 or day > 28:
                return jsonify({"error": "Monthly rent due day must be between 1 and 28."}), 400
        except (TypeError, ValueError):
            return jsonify({"error": "rent_due_day must be an integer between 1 and 28."}), 400

    conn = None
    cursor = None
    try:
        conn = get_db_connection()
        conn.start_transaction()
        cursor = conn.cursor(dictionary=True)
        for key in allowed_keys:
            if key in data and data[key] is not None:
                cursor.execute(
                    """
                    INSERT INTO app_settings (setting_key, setting_value)
                    VALUES (%s, %s)
                    ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)
                    """,
                    (key, str(data[key]).strip()),
                )
        conn.commit()
        cursor.execute("SELECT setting_key, setting_value FROM app_settings")
        rows = {r["setting_key"]: r["setting_value"] for r in cursor.fetchall()}
        return jsonify({"message": "Settings updated successfully.", "settings": rows}), 200
    except Exception as e:
        if conn:
            conn.rollback()
        return jsonify({"error": f"Failed to update settings: {str(e)}"}), 500
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()
