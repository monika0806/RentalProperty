"""
End-to-end integration test suite for RentEase covering all 16 required scenarios
directly against the live MySQL rental_management database via Flask test_client().
"""
from datetime import date
import app as flask_module

client = flask_module.app.test_client()


def login(identifier, password, role):
    res = client.post(
        "/api/auth/login",
        json={"identifier": identifier, "password": password, "role": role},
    )
    assert res.status_code == 200, f"Login failed: {res.get_json()}"
    return res.get_json()["token"]


def auth_headers(token):
    return {"Authorization": f"Bearer {token}"}


def run_all_tests():
    landlord_token = login("landlord@rentease.in", "Landlord@123", "landlord")
    tenant_token = login("arjun@rentease.in", "Tenant@123", "tenant")

    # 15. Unauthorized API access prevention
    r_unauth = client.get("/api/properties")
    assert r_unauth.status_code == 401, f"Expected 401, got {r_unauth.status_code}"

    r_tenant_admin = client.get("/api/properties", headers=auth_headers(tenant_token))
    assert r_tenant_admin.status_code == 403, f"Expected 403, got {r_tenant_admin.status_code}"

    r_other_tenant = client.get("/api/tenants/2", headers=auth_headers(tenant_token))
    assert r_other_tenant.status_code == 403, f"Expected 403, got {r_other_tenant.status_code}"

    r_self_tenant = client.get("/api/payments/tenant/1", headers=auth_headers(tenant_token))
    assert r_self_tenant.status_code == 200, f"Expected 200, got {r_self_tenant.status_code}"
    print("[PASS] Test 15: Unauthorized & cross-tenant access prevention")

    # 1. Successful property creation
    r_prop = client.post(
        "/api/properties",
        headers=auth_headers(landlord_token),
        json={"name": "Test Lotus Residency", "city": "Bengaluru", "owner_name": "Test Owner"},
    )
    assert r_prop.status_code == 201, r_prop.get_json()
    prop_id = r_prop.get_json()["property"]["property_id"]
    print(f"[PASS] Test 1: Property created (id={prop_id})")

    # 2. Rental unit creation with valid rent
    r_unit = client.post(
        "/api/units",
        headers=auth_headers(landlord_token),
        json={"property_id": prop_id, "unit_type": "2BHK", "monthly_rent": 19000, "status": "Vacant"},
    )
    assert r_unit.status_code == 201, r_unit.get_json()
    unit_id = r_unit.get_json()["unit"]["unit_id"]
    print(f"[PASS] Test 2: Rental unit created with valid rent (id={unit_id})")

    # 3. Rejection of negative / zero rent
    r_neg = client.post(
        "/api/units",
        headers=auth_headers(landlord_token),
        json={"property_id": prop_id, "unit_type": "1BHK", "monthly_rent": -5000, "status": "Vacant"},
    )
    assert r_neg.status_code == 400, f"Expected 400 for negative rent, got {r_neg.status_code}"
    print("[PASS] Test 3: Negative rent rejected")

    # 4 & 7. Successful tenant registration + automatic update of unit status
    r_ten = client.post(
        "/api/tenants",
        headers=auth_headers(landlord_token),
        json={
            "name": "Test Resident",
            "phone": "9900011223",
            "unit_id": unit_id,
            "move_in_date": date.today().strftime("%Y-%m-%d"),
        },
    )
    assert r_ten.status_code == 201, r_ten.get_json()
    tenant_id = r_ten.get_json()["tenant"]["tenant_id"]
    r_u_check = client.get(f"/api/units/{unit_id}", headers=auth_headers(landlord_token))
    assert r_u_check.get_json()["unit"]["status"] == "Occupied"
    print(f"[PASS] Tests 4 & 7: Tenant registered (id={tenant_id}) and unit automatically marked Occupied")

    # 5. Rejection of duplicate tenant phone number
    r_dup_phone = client.post(
        "/api/tenants",
        headers=auth_headers(landlord_token),
        json={
            "name": "Duplicate Phone Person",
            "phone": "9900011223",
            "unit_id": 4,
            "move_in_date": date.today().strftime("%Y-%m-%d"),
        },
    )
    assert r_dup_phone.status_code == 409, f"Expected 409, got {r_dup_phone.status_code}"
    print("[PASS] Test 5: Duplicate tenant phone rejected")

    # 6. Rejection of occupied unit assignment
    r_occ = client.post(
        "/api/tenants",
        headers=auth_headers(landlord_token),
        json={
            "name": "Conflict Tenant",
            "phone": "9900099999",
            "unit_id": unit_id,
            "move_in_date": date.today().strftime("%Y-%m-%d"),
        },
    )
    assert r_occ.status_code == 409, f"Expected 409, got {r_occ.status_code}"
    print("[PASS] Test 6: Occupied unit assignment rejected")

    # 8. Successful monthly rent recording
    curr_month = date.today().strftime("%Y-%m")
    r_pay = client.post(
        "/api/payments",
        headers=auth_headers(landlord_token),
        json={"tenant_id": tenant_id, "pay_month": curr_month, "amount": 19000, "status": "Paid"},
    )
    assert r_pay.status_code == 201, r_pay.get_json()
    print("[PASS] Test 8: Monthly rent payment recorded")

    # 9. Rejection of duplicate monthly payment records
    r_dup_pay = client.post(
        "/api/payments",
        headers=auth_headers(landlord_token),
        json={"tenant_id": tenant_id, "pay_month": curr_month, "amount": 19000, "status": "Paid"},
    )
    assert r_dup_pay.status_code == 409, f"Expected 409, got {r_dup_pay.status_code}"
    print("[PASS] Test 9: Duplicate monthly payment rejected")

    # 10. Pending and late payment report generation
    r_overdue = client.get("/api/reports/overdue", headers=auth_headers(landlord_token))
    assert r_overdue.status_code == 200
    assert r_overdue.get_json()["count"] > 0
    print(f"[PASS] Test 10: Overdue report returned {r_overdue.get_json()['count']} Pending/Late records")

    # 11. Successful tenant move-out (unit becomes Vacant & payment history retained)
    r_mo = client.put(f"/api/tenants/{tenant_id}/move-out", headers=auth_headers(landlord_token))
    assert r_mo.status_code == 200, r_mo.get_json()
    r_u_after = client.get(f"/api/units/{unit_id}", headers=auth_headers(landlord_token))
    assert r_u_after.get_json()["unit"]["status"] == "Vacant"
    r_hist = client.get(f"/api/payments/tenant/{tenant_id}", headers=auth_headers(landlord_token))
    assert r_hist.get_json()["count"] == 1
    print("[PASS] Test 11: Tenant moved out, unit Vacant, payment history retained")

    # 12. Vacancy view retrieval
    r_vac = client.get("/api/units/vacant", headers=auth_headers(landlord_token))
    assert r_vac.status_code == 200
    assert any(u["unit_id"] == unit_id for u in r_vac.get_json()["units"])
    print(f"[PASS] Test 12: Vacancy view vw_vacant_units returned {r_vac.get_json()['count']} vacant units")

    # 13. Monthly income calculation
    r_inc = client.get(f"/api/reports/monthly-income?month={curr_month}", headers=auth_headers(landlord_token))
    assert r_inc.status_code == 200
    assert r_inc.get_json()["summary"]["collected_rent"] > 0
    print("[PASS] Test 13: Monthly income calculated from Paid payments")

    # 14. Property ranking using RANK()
    r_rank = client.get("/api/reports/property-ranking", headers=auth_headers(landlord_token))
    assert r_rank.status_code == 200
    ranking = r_rank.get_json()["ranking"]
    assert any(r["total_income"] == 0 for r in ranking), "Expected at least one zero-income property in ranking"
    print(f"[PASS] Test 14: RANK() property leaderboard returned {len(ranking)} properties including ₹0 income")

    # 16. Execution of all 11 SQL Lab queries (1-10 + bonus)
    for qid in ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "bonus"]:
        payload = {"confirmed": True, "action": "verify_sync"} if qid == "9" else {}
        if qid == "1":
            payload = {"max_rent": 22000}
        elif qid == "2":
            payload = {"pay_month": curr_month}
        rq = client.post(f"/api/sql/execute/{qid}", headers=auth_headers(landlord_token), json=payload)
        assert rq.status_code == 200, f"SQL Lab query {qid} failed: {rq.get_json()}"
        assert rq.get_json()["count"] >= 0
    # Also verify Query 9 rollback demonstration
    r_rb = client.post(
        "/api/sql/execute/9",
        headers=auth_headers(landlord_token),
        json={"confirmed": True, "action": "simulate_rollback"},
    )
    assert r_rb.status_code == 200
    assert "ROLLED BACK" in r_rb.get_json()["message"]
    print("[PASS] Test 16: All 10 mandatory SQL queries + Bonus RANK() + Rollback demo executed cleanly")

    # Dashboard check
    r_dash = client.get("/api/reports/dashboard", headers=auth_headers(landlord_token))
    assert r_dash.status_code == 200
    assert r_dash.get_json()["summary"]["total_properties"] >= 9
    print("[PASS] Dashboard summary & charts verified")
    print("\nALL 16 INTEGRATION TEST SCENARIOS PASSED!")


if __name__ == "__main__":
    run_all_tests()
