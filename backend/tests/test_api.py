from fastapi.testclient import TestClient
from app.main import app


def test_api_end_to_end():
    with TestClient(app) as client:
        # 1. Health
        r = client.get("/api/v1/health")
        assert r.status_code == 200
        assert r.json()["status"] == "ok"

        # 2. Zones
        r = client.get("/api/v1/zones")
        assert r.status_code == 200
        data = r.json()
        assert data["count"] == 24
        assert "not official ward boundaries" in data["boundary_disclaimer"]

        # 3. Risk Map
        r = client.get("/api/v1/risk-map?hours_offset=0")
        assert r.status_code == 200
        rm = r.json()
        assert len(rm["zones"]) == 24
        assert rm["impact_summary"]["insufficient_data_zones"] >= 2
        ngp23 = next(z for z in rm["zones"] if z["id"] == "NGP-23")
        assert ngp23["risk_level"] == "Insufficient data"
        assert ngp23["risk_score"] is None

        # 4. Simulate
        r = client.post(
            "/api/v1/simulate",
            json={
                "zone_id": "NGP-16",
                "add_tree_cover_pct": 15,
                "add_cooling_centers": 1,
                "add_water_points": 2,
                "add_shade_structures": 2,
            },
        )
        assert r.status_code == 200
        sim = r.json()
        assert sim["delta_risk_score"] < 0
        assert "Scenario estimate" in sim["disclaimer"]

        # 5. Alert preview (EN / HI / MR)
        for lang in ("en", "hi", "mr"):
            r = client.get(f"/api/v1/alerts/preview?zone_id=NGP-16&language={lang}")
            assert r.status_code == 200
            assert r.json()["language"] == lang

        # 6. Auth & RBAC enforcement: unauthenticated -> 401, citizen -> 403
        r = client.post("/api/v1/admin/ingest/satellite")
        assert r.status_code == 401

        cit_tok = client.post("/api/v1/auth/demo-token", json={"role": "citizen"}).json()["access_token"]
        r = client.post(
            "/api/v1/admin/ingest/satellite",
            headers={"Authorization": f"Bearer {cit_tok}"},
        )
        assert r.status_code == 403

        auth_tok = client.post("/api/v1/auth/demo-token", json={"role": "authority"}).json()["access_token"]
        r = client.post(
            "/api/v1/admin/ingest/satellite",
            headers={"Authorization": f"Bearer {auth_tok}"},
        )
        assert r.status_code == 200

        # 7. Citizen submits report, authority moderates, audit log created, no user_id leaked
        r = client.post(
            "/api/v1/reports",
            data={
                "zone_id": "NGP-10",
                "report_type": "broken_water_point",
                "description": "Tap near Sitabuldi metro gate is not working.",
            },
            headers={"Authorization": f"Bearer {cit_tok}"},
        )
        assert r.status_code == 201
        rep_id = r.json()["id"]
        assert "user_id" not in r.json()

        r = client.patch(
            f"/api/v1/admin/reports/{rep_id}/status",
            data={"status": "verified", "moderator_note": "Confirmed by field team"},
            headers={"Authorization": f"Bearer {auth_tok}"},
        )
        assert r.status_code == 200
        assert r.json()["status"] == "verified"

        r = client.get("/api/v1/admin/audit-logs", headers={"Authorization": f"Bearer {auth_tok}"})
        assert r.status_code == 200
        assert r.json()["count"] >= 1
