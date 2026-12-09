from calendar import monthrange
from datetime import date, datetime


def normalize_pay_month(month_input):
    """
    Normalize a month string ('YYYY-MM' or 'YYYY-MM-DD') to the first day
    of that month as a date object (YYYY-MM-01).
    """
    if isinstance(month_input, date):
        return date(month_input.year, month_input.month, 1)
    if not month_input:
        today = date.today()
        return date(today.year, today.month, 1)
    text = str(month_input).strip()
    for fmt in ("%Y-%m-%d", "%Y-%m"):
        try:
            parsed = datetime.strptime(text, fmt).date()
            return date(parsed.year, parsed.month, 1)
        except ValueError:
            continue
    raise ValueError("Invalid month format. Expected YYYY-MM or YYYY-MM-DD.")


def get_due_day(cursor):
    """Fetch configurable monthly due day from app_settings (default 5)."""
    cursor.execute(
        "SELECT setting_value FROM app_settings WHERE setting_key = 'rent_due_day'"
    )
    row = cursor.fetchone()
    if not row:
        return 5
    try:
        day = int(row["setting_value"])
        return max(1, min(28, day))
    except (ValueError, TypeError):
        return 5


def due_date_for_month(pay_month_date, due_day):
    """Compute the exact due date in the given billing month."""
    _, last_day = monthrange(pay_month_date.year, pay_month_date.month)
    clamped_day = min(due_day, last_day)
    return date(pay_month_date.year, pay_month_date.month, clamped_day)


def sync_overdue_statuses(cursor, target_month=None):
    """
    Mark unpaid ('Pending') rent records whose due date has passed as 'Late'.
    """
    due_day = get_due_day(cursor)
    today = date.today()

    if target_month is not None:
        due_dt = due_date_for_month(target_month, due_day)
        if today > due_dt:
            cursor.execute(
                """
                UPDATE RentPayment
                SET status = 'Late'
                WHERE pay_month = %s AND status = 'Pending'
                """,
                (target_month,),
            )
            return cursor.rowcount
        return 0

    # Check all pending rows across months
    cursor.execute("SELECT DISTINCT pay_month FROM RentPayment WHERE status = 'Pending'")
    months = [r["pay_month"] for r in cursor.fetchall()]
    updated = 0
    for m in months:
        m_date = m if isinstance(m, date) else normalize_pay_month(m)
        if today > due_date_for_month(m_date, due_day):
            cursor.execute(
                "UPDATE RentPayment SET status = 'Late' WHERE pay_month = %s AND status = 'Pending'",
                (m_date,),
            )
            updated += cursor.rowcount
    return updated


def generate_missing_monthly_payments(cursor, target_month=None):
    """
    Generate missing RentPayment records for all active tenants (unit_id IS NOT NULL)
    for the target month (defaults to current month). Sets status to 'Late' if the
    month's due date has already passed, otherwise 'Pending'.
    Returns dict with created_count, marked_late_count, pay_month, due_date.
    """
    month_date = normalize_pay_month(target_month)
    due_day = get_due_day(cursor)
    due_dt = due_date_for_month(month_date, due_day)
    default_status = "Late" if date.today() > due_dt else "Pending"

    cursor.execute(
        """
        SELECT t.tenant_id, u.monthly_rent
        FROM Tenant t
        INNER JOIN Unit u ON t.unit_id = u.unit_id
        WHERE t.unit_id IS NOT NULL
          AND NOT EXISTS (
              SELECT 1 FROM RentPayment rp
              WHERE rp.tenant_id = t.tenant_id AND rp.pay_month = %s
          )
        """,
        (month_date,),
    )
    missing = cursor.fetchall()
    created = 0
    for row in missing:
        cursor.execute(
            """
            INSERT INTO RentPayment (tenant_id, pay_month, amount, status)
            VALUES (%s, %s, %s, %s)
            """,
            (row["tenant_id"], month_date, row["monthly_rent"], default_status),
        )
        created += 1

    marked_late = sync_overdue_statuses(cursor, month_date)
    return {
        "pay_month": month_date.strftime("%Y-%m-%d"),
        "due_date": due_dt.strftime("%Y-%m-%d"),
        "created_count": created,
        "marked_late_count": marked_late,
    }
