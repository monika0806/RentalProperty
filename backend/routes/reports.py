from flask import Blueprint, request, jsonify
from config.db import get_db_connection, serialize_rows
from middleware.auth_middleware import landlord_required
from utils.billing import (
    normalize_pay_month,
    generate_missing_monthly_payments,
    sync_overdue_statuses,
)

reports_bp = Blueprint("reports", __name__, url_prefix="/api/reports")


@reports_bp.route("/dashboard", methods=["GET"])
@landlord_required
def dashboard_summary():
    conn = None
    cursor = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)

        sync_overdue_statuses(cursor)
        conn.commit()

        # Core unit & property counts
        cursor.execute(
            """
            SELECT
                (SELECT COUNT(*) FROM Property) AS total_properties,
                COUNT(*) AS total_units,
                COALESCE(SUM(CASE WHEN status = 'Occupied' THEN 1 ELSE 0 END), 0) AS occupied_units,
                COALESCE(SUM(CASE WHEN status = 'Vacant' THEN 1 ELSE 0 END), 0) AS vacant_units,
                COALESCE(SUM(CASE WHEN status = 'Maintenance' THEN 1 ELSE 0 END), 0) AS maintenance_units,
                COALESCE(SUM(CASE WHEN status = 'Occupied' THEN monthly_rent ELSE 0 END), 0) AS monthly_expected_rent
            FROM Unit
            """
        )
        unit_stats = cursor.fetchone()

        cursor.execute("SELECT COUNT(*) AS active_tenants FROM Tenant WHERE unit_id IS NOT NULL")
        active_tenants = cursor.fetchone()["active_tenants"]

        cursor.execute(
            """
            SELECT
                COALESCE(SUM(CASE WHEN status = 'Paid' THEN amount ELSE 0 END), 0) AS monthly_collected_rent,
                COALESCE(SUM(CASE WHEN status = 'Pending' THEN amount ELSE 0 END), 0) AS pending_rent,
                COALESCE(SUM(CASE WHEN status = 'Late' THEN amount ELSE 0 END), 0) AS late_rent,
                COALESCE(SUM(CASE WHEN status = 'Paid' THEN 1 ELSE 0 END), 0) AS paid_count,
                COALESCE(SUM(CASE WHEN status = 'Pending' THEN 1 ELSE 0 END), 0) AS pending_count,
                COALESCE(SUM(CASE WHEN status = 'Late' THEN 1 ELSE 0 END), 0) AS late_payments_count
            FROM RentPayment
            WHERE pay_month = DATE_FORMAT(CURDATE(), '%Y-%m-01')
            """
        )
        pay_stats = cursor.fetchone()

        total_units = int(unit_stats["total_units"] or 0)
        occupied_units = int(unit_stats["occupied_units"] or 0)
        occupancy_pct = round((occupied_units / total_units) * 100, 1) if total_units > 0 else 0.0

        summary = {
            "total_properties": int(unit_stats["total_properties"] or 0),
            "total_units": total_units,
            "occupied_units": occupied_units,
            "vacant_units": int(unit_stats["vacant_units"] or 0),
            "maintenance_units": int(unit_stats["maintenance_units"] or 0),
            "active_tenants": int(active_tenants or 0),
            "monthly_expected_rent": float(unit_stats["monthly_expected_rent"] or 0),
            "monthly_collected_rent": float(pay_stats["monthly_collected_rent"] or 0),
            "pending_rent": float(pay_stats["pending_rent"] or 0),
            "late_rent": float(pay_stats["late_rent"] or 0),
            "late_payments": int(pay_stats["late_payments_count"] or 0),
            "occupancy_percentage": occupancy_pct,
        }

        # Monthly rental income trend (last 6 months)
        cursor.execute(
            """
            SELECT
                DATE_FORMAT(pay_month, '%Y-%m') AS month_key,
                DATE_FORMAT(pay_month, '%b %Y') AS month_label,
                COALESCE(SUM(CASE WHEN status = 'Paid' THEN amount ELSE 0 END), 0) AS collected,
                COALESCE(SUM(CASE WHEN status = 'Pending' THEN amount ELSE 0 END), 0) AS pending,
                COALESCE(SUM(CASE WHEN status = 'Late' THEN amount ELSE 0 END), 0) AS late,
                COALESCE(SUM(amount), 0) AS total_billed
            FROM RentPayment
            GROUP BY pay_month
            ORDER BY pay_month ASC
            LIMIT 12
            """
        )
        monthly_trend = serialize_rows(cursor.fetchall())

        # Property-wise income (all collected & current month) + RANK()
        cursor.execute(
            """
            SELECT
                RANK() OVER (
                    ORDER BY COALESCE(SUM(CASE WHEN rp.status = 'Paid' THEN rp.amount ELSE 0 END), 0) DESC
                ) AS income_rank,
                p.property_id,
                p.name AS property_name,
                p.city,
                COALESCE(SUM(CASE WHEN rp.status = 'Paid' THEN rp.amount ELSE 0 END), 0) AS total_income,
                COALESCE(SUM(CASE
                    WHEN rp.status = 'Paid' AND rp.pay_month = DATE_FORMAT(CURDATE(), '%Y-%m-01')
                    THEN rp.amount ELSE 0
                END), 0) AS current_month_income
            FROM Property p
            LEFT JOIN Unit u ON p.property_id = u.property_id
            LEFT JOIN Tenant t ON u.unit_id = t.unit_id
            LEFT JOIN RentPayment rp ON t.tenant_id = rp.tenant_id
            GROUP BY p.property_id, p.name, p.city
            ORDER BY income_rank ASC, p.name ASC
            """
        )
        property_ranking = serialize_rows(cursor.fetchall())

        # Payment status breakdown for current month
        payment_breakdown = [
            {
                "status": "Paid",
                "count": int(pay_stats["paid_count"] or 0),
                "amount": float(pay_stats["monthly_collected_rent"] or 0),
            },
            {
                "status": "Pending",
                "count": int(pay_stats["pending_count"] or 0),
                "amount": float(pay_stats["pending_rent"] or 0),
            },
            {
                "status": "Late",
                "count": int(pay_stats["late_payments_count"] or 0),
                "amount": float(pay_stats["late_rent"] or 0),
            },
        ]

        # Recent activities (latest payments and tenant move-ins from DB)
        cursor.execute(
            """
            SELECT
                rp.payment_id,
                t.name AS tenant_name,
                p.name AS property_name,
                u.unit_type,
                rp.pay_month,
                rp.amount,
                rp.status
            FROM RentPayment rp
            INNER JOIN Tenant t ON rp.tenant_id = t.tenant_id
            LEFT JOIN Unit u ON t.unit_id = u.unit_id
            LEFT JOIN Property p ON u.property_id = p.property_id
            ORDER BY rp.payment_id DESC
            LIMIT 8
            """
        )
        recent_activities = serialize_rows(cursor.fetchall())

        # Outstanding rent alerts (Late & Pending ordered by Late first)
        cursor.execute(
            """
            SELECT
                rp.payment_id,
                t.tenant_id,
                t.name AS tenant_name,
                t.phone,
                p.name AS property_name,
                u.unit_type,
                rp.pay_month,
                rp.amount,
                rp.status
            FROM RentPayment rp
            INNER JOIN Tenant t ON rp.tenant_id = t.tenant_id
            LEFT JOIN Unit u ON t.unit_id = u.unit_id
            LEFT JOIN Property p ON u.property_id = p.property_id
            WHERE rp.status IN ('Late', 'Pending')
            ORDER BY FIELD(rp.status, 'Late', 'Pending'), rp.pay_month DESC
            LIMIT 8
            """
        )
        outstanding_alerts = serialize_rows(cursor.fetchall())

        return jsonify({
            "summary": summary,
            "charts": {
                "monthly_trend": monthly_trend,
                "unit_status": [
                    {"name": "Occupied", "value": int(unit_stats["occupied_units"] or 0)},
                    {"name": "Vacant", "value": int(unit_stats["vacant_units"] or 0)},
                    {"name": "Maintenance", "value": int(unit_stats["maintenance_units"] or 0)},
                ],
                "property_ranking": property_ranking,
                "payment_breakdown": payment_breakdown,
            },
            "recent_activities": recent_activities,
            "outstanding_alerts": outstanding_alerts,
        }), 200
    except Exception as e:
        return jsonify({"error": f"Failed to load dashboard report: {str(e)}"}), 500
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


@reports_bp.route("/vacancy", methods=["GET"])
@landlord_required
def vacancy_report():
    max_rent_raw = request.args.get("max_rent", "25000")
    city = (request.args.get("city") or "").strip()
    unit_type = (request.args.get("unit_type") or "").strip()

    try:
        max_rent = float(max_rent_raw) if max_rent_raw != "" else 25000.0
    except ValueError:
        return jsonify({"error": "Invalid max_rent value."}), 400

    conn = None
    cursor = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)

        # Query 10: Retrieve vacant units directly from vw_vacant_units
        view_conditions = []
        view_params = []
        if city:
            view_conditions.append("city = %s")
            view_params.append(city)
        if unit_type:
            view_conditions.append("unit_type = %s")
            view_params.append(unit_type)
        where_view = f"WHERE {' AND '.join(view_conditions)}" if view_conditions else ""

        cursor.execute(
            f"""
            SELECT unit_id, property_id, property_name, city, unit_type, monthly_rent, status
            FROM vw_vacant_units
            {where_view}
            ORDER BY monthly_rent ASC, unit_id ASC
            """,
            tuple(view_params),
        )
        vacant_units = serialize_rows(cursor.fetchall())

        # Query 3: Properties with more than two vacant units
        cursor.execute(
            """
            SELECT p.property_id, p.name AS property_name, p.city,
                   COUNT(u.unit_id) AS vacant_units_count
            FROM Property p
            INNER JOIN Unit u ON p.property_id = u.property_id
            WHERE u.status = 'Vacant'
            GROUP BY p.property_id, p.name, p.city
            HAVING COUNT(u.unit_id) > 2
            ORDER BY vacant_units_count DESC
            """
        )
        properties_over_two_vacant = serialize_rows(cursor.fetchall())

        # Query 5: Units with no assigned tenant (LEFT JOIN + IS NULL)
        cursor.execute(
            """
            SELECT u.unit_id, p.name AS property_name, p.city,
                   u.unit_type, u.monthly_rent, u.status
            FROM Unit u
            INNER JOIN Property p ON u.property_id = p.property_id
            LEFT JOIN Tenant t ON u.unit_id = t.unit_id
            WHERE t.tenant_id IS NULL
            ORDER BY p.name ASC, u.monthly_rent ASC
            """
        )
        unassigned_units = serialize_rows(cursor.fetchall())

        # Query 1: Vacant 2BHK units under user-defined rent
        cursor.execute(
            """
            SELECT u.unit_id, p.name AS property_name, p.city,
                   u.unit_type, u.monthly_rent, u.status
            FROM Unit u
            INNER JOIN Property p ON u.property_id = p.property_id
            WHERE u.unit_type = '2BHK'
              AND u.status = 'Vacant'
              AND u.monthly_rent <= %s
            ORDER BY u.monthly_rent ASC
            """,
            (max_rent,),
        )
        vacant_2bhk = serialize_rows(cursor.fetchall())

        # Property-wise occupancy rates
        cursor.execute(
            """
            SELECT p.property_id, p.name AS property_name, p.city,
                   COUNT(u.unit_id) AS total_units,
                   COALESCE(SUM(CASE WHEN u.status = 'Occupied' THEN 1 ELSE 0 END), 0) AS occupied_units,
                   COALESCE(SUM(CASE WHEN u.status = 'Vacant' THEN 1 ELSE 0 END), 0) AS vacant_units,
                   COALESCE(SUM(CASE WHEN u.status = 'Maintenance' THEN 1 ELSE 0 END), 0) AS maintenance_units,
                   ROUND(
                       CASE WHEN COUNT(u.unit_id) = 0 THEN 0
                            ELSE (SUM(CASE WHEN u.status = 'Occupied' THEN 1 ELSE 0 END) / COUNT(u.unit_id)) * 100
                       END, 1
                   ) AS occupancy_rate
            FROM Property p
            LEFT JOIN Unit u ON p.property_id = u.property_id
            GROUP BY p.property_id, p.name, p.city
            ORDER BY occupancy_rate DESC, p.name ASC
            """
        )
        property_occupancy = serialize_rows(cursor.fetchall())

        return jsonify({
            "vacant_units": vacant_units,
            "properties_over_two_vacant": properties_over_two_vacant,
            "unassigned_units": unassigned_units,
            "vacant_2bhk_under_rent": vacant_2bhk,
            "max_rent": max_rent,
            "property_occupancy": property_occupancy,
        }), 200
    except Exception as e:
        return jsonify({"error": f"Failed to generate vacancy report: {str(e)}"}), 500
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


@reports_bp.route("/monthly-income", methods=["GET"])
@landlord_required
def monthly_income_report():
    month_raw = (request.args.get("month") or "").strip()
    property_id = request.args.get("property_id")

    try:
        target_month = normalize_pay_month(month_raw)
    except ValueError as ve:
        return jsonify({"error": str(ve)}), 400

    conn = None
    cursor = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)

        sync_overdue_statuses(cursor, target_month)
        conn.commit()

        prop_filter = ""
        prop_params = [target_month]
        if property_id:
            prop_filter = "AND p.property_id = %s"
            prop_params.append(int(property_id))

        # Query 2: Total rent collected per property for selected month (Paid only)
        cursor.execute(
            f"""
            SELECT p.property_id, p.name AS property_name, p.city,
                   COUNT(rp.payment_id) AS paid_count,
                   SUM(rp.amount) AS total_rent_collected
            FROM Property p
            INNER JOIN Unit u ON p.property_id = u.property_id
            INNER JOIN Tenant t ON u.unit_id = t.unit_id
            INNER JOIN RentPayment rp ON t.tenant_id = rp.tenant_id
            WHERE rp.status = 'Paid'
              AND rp.pay_month = %s
              {prop_filter}
            GROUP BY p.property_id, p.name, p.city
            ORDER BY total_rent_collected DESC
            """,
            tuple(prop_params),
        )
        property_income = serialize_rows(cursor.fetchall())

        # Summary figures for selected month
        summary_filter = ""
        summary_params = [target_month]
        if property_id:
            summary_filter = "AND p.property_id = %s"
            summary_params.append(int(property_id))

        cursor.execute(
            f"""
            SELECT
                COALESCE(SUM(CASE WHEN rp.status = 'Paid' THEN rp.amount ELSE 0 END), 0) AS collected_rent,
                COALESCE(SUM(CASE WHEN rp.status = 'Pending' THEN rp.amount ELSE 0 END), 0) AS pending_rent,
                COALESCE(SUM(CASE WHEN rp.status = 'Late' THEN rp.amount ELSE 0 END), 0) AS late_rent,
                COALESCE(SUM(rp.amount), 0) AS billed_total
            FROM RentPayment rp
            INNER JOIN Tenant t ON rp.tenant_id = t.tenant_id
            LEFT JOIN Unit u ON t.unit_id = u.unit_id
            LEFT JOIN Property p ON u.property_id = p.property_id
            WHERE rp.pay_month = %s
              {summary_filter}
            """,
            tuple(summary_params),
        )
        month_totals = cursor.fetchone()

        expected_query = "SELECT COALESCE(SUM(monthly_rent), 0) AS expected_rent FROM Unit WHERE status = 'Occupied'"
        expected_params = ()
        if property_id:
            expected_query += " AND property_id = %s"
            expected_params = (int(property_id),)
        cursor.execute(expected_query, expected_params)
        expected_rent = float(cursor.fetchone()["expected_rent"] or 0)

        # Bonus Query: Property income ranking using RANK()
        cursor.execute(
            """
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
            ORDER BY income_rank ASC, p.name ASC
            """
        )
        property_ranking = serialize_rows(cursor.fetchall())

        # Monthly income trends across months
        cursor.execute(
            """
            SELECT
                DATE_FORMAT(pay_month, '%Y-%m') AS month_key,
                DATE_FORMAT(pay_month, '%b %Y') AS month_label,
                COALESCE(SUM(CASE WHEN status = 'Paid' THEN amount ELSE 0 END), 0) AS collected,
                COALESCE(SUM(CASE WHEN status = 'Pending' THEN amount ELSE 0 END), 0) AS pending,
                COALESCE(SUM(CASE WHEN status = 'Late' THEN amount ELSE 0 END), 0) AS late
            FROM RentPayment
            GROUP BY pay_month
            ORDER BY pay_month ASC
            """
        )
        monthly_trends = serialize_rows(cursor.fetchall())

        return jsonify({
            "selected_month": target_month.strftime("%Y-%m-%d"),
            "summary": {
                "collected_rent": float(month_totals["collected_rent"] or 0),
                "expected_rent": expected_rent,
                "pending_rent": float(month_totals["pending_rent"] or 0),
                "late_rent": float(month_totals["late_rent"] or 0),
                "billed_total": float(month_totals["billed_total"] or 0),
            },
            "property_income": property_income,
            "property_ranking": property_ranking,
            "monthly_trends": monthly_trends,
        }), 200
    except ValueError:
        return jsonify({"error": "Invalid property_id parameter."}), 400
    except Exception as e:
        return jsonify({"error": f"Failed to generate income report: {str(e)}"}), 500
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


@reports_bp.route("/overdue", methods=["GET"])
@landlord_required
def overdue_report():
    status_filter = (request.args.get("status") or "all").strip()
    current_month_only = request.args.get("current_month", "false").lower() == "true"

    conn = None
    cursor = None
    try:
        conn = get_db_connection()
        conn.start_transaction()
        cursor = conn.cursor(dictionary=True)

        # Query 6 requirement: Generate missing monthly rent records for active tenants before producing report
        gen_info = generate_missing_monthly_payments(cursor)
        conn.commit()

        conditions = []
        params = []
        if status_filter in ("Pending", "Late"):
            conditions.append("rp.status = %s")
            params.append(status_filter)
        else:
            conditions.append("rp.status IN ('Pending', 'Late')")

        if current_month_only:
            conditions.append("rp.pay_month = DATE_FORMAT(CURDATE(), '%Y-%m-01')")

        where_clause = f"WHERE {' AND '.join(conditions)}"

        cursor.execute(
            f"""
            SELECT
                rp.payment_id,
                t.tenant_id,
                t.name AS tenant_name,
                t.phone,
                COALESCE(p.name, 'Moved Out') AS property_name,
                COALESCE(u.unit_type, 'N/A') AS unit_type,
                rp.pay_month,
                rp.amount AS outstanding_amount,
                rp.status
            FROM RentPayment rp
            INNER JOIN Tenant t ON rp.tenant_id = t.tenant_id
            LEFT JOIN Unit u ON t.unit_id = u.unit_id
            LEFT JOIN Property p ON u.property_id = p.property_id
            {where_clause}
            ORDER BY FIELD(rp.status, 'Late', 'Pending'), rp.pay_month DESC, t.name ASC
            """,
            tuple(params),
        )
        rows = serialize_rows(cursor.fetchall())
        total_overdue = sum(r["outstanding_amount"] for r in rows)
        late_total = sum(r["outstanding_amount"] for r in rows if r["status"] == "Late")
        pending_total = sum(r["outstanding_amount"] for r in rows if r["status"] == "Pending")

        return jsonify({
            "overdue_payments": rows,
            "count": len(rows),
            "generated_records": gen_info["created_count"],
            "summary": {
                "total_outstanding": total_overdue,
                "late_amount": late_total,
                "pending_amount": pending_total,
            },
        }), 200
    except Exception as e:
        if conn:
            conn.rollback()
        return jsonify({"error": f"Failed to generate overdue report: {str(e)}"}), 500
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


@reports_bp.route("/property-ranking", methods=["GET"])
@landlord_required
def property_ranking():
    """Bonus Query: Rank properties by total collected income using RANK()."""
    conn = None
    cursor = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute(
            """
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
            ORDER BY income_rank ASC, p.name ASC
            """
        )
        rows = serialize_rows(cursor.fetchall())
        return jsonify({"ranking": rows, "count": len(rows)}), 200
    except Exception as e:
        return jsonify({"error": f"Failed to rank properties: {str(e)}"}), 500
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


@reports_bp.route("/above-average-rent", methods=["GET"])
@landlord_required
def above_average_rent():
    """Query 7: Tenants paying rent above the average unit rent."""
    conn = None
    cursor = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute(
            """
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
            ORDER BY u.monthly_rent DESC
            """
        )
        rows = serialize_rows(cursor.fetchall())
        return jsonify({"tenants": rows, "count": len(rows)}), 200
    except Exception as e:
        return jsonify({"error": f"Failed to run above-average rent report: {str(e)}"}), 500
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


@reports_bp.route("/no-late-payments", methods=["GET"])
@landlord_required
def no_late_payments():
    """Query 8: Tenants who never made a late payment (NOT EXISTS)."""
    conn = None
    cursor = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute(
            """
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
            ORDER BY total_payments DESC, t.name ASC
            """
        )
        rows = serialize_rows(cursor.fetchall())
        return jsonify({"tenants": rows, "count": len(rows)}), 200
    except Exception as e:
        return jsonify({"error": f"Failed to run no-late-payments report: {str(e)}"}), 500
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()
