from datetime import datetime
from zoneinfo import ZoneInfo

from fastapi.testclient import TestClient

from app.main import app
from app.services.clinic_parser import load_clinics, parse_business_hours, status_at

client = TestClient(app)


def test_load_all_clinics_and_missing_rating():
    records = load_clinics()
    assert len(records) == 84
    zhao = next(c for c in records if c.name == "趙耳鼻喉專科診所")
    assert zhao.rating is None


def test_hours_parse_and_status():
    hours = parse_business_hours("週一至週五：09:00–12:00、14:30–17:30、18:00–21:00；週六：09:00-12:00；週日：休息")
    assert len(hours["週三"]) == 3
    assert status_at(hours, datetime(2026, 12, 7, 10, 0, tzinfo=ZoneInfo("Asia/Taipei"))) == "open"
    assert status_at(hours, datetime(2026, 12, 7, 13, 0, tzinfo=ZoneInfo("Asia/Taipei"))) == "break"
    assert status_at(hours, datetime(2026, 12, 7, 22, 0, tzinfo=ZoneInfo("Asia/Taipei"))) == "closed"


def test_api_endpoints():
    assert client.get("/api/health").status_code == 200
    clinics = client.get("/api/clinics").json()
    assert clinics["total"] == 84
    assert client.get("/api/vaccines").status_code == 200
    vaccines = client.get("/api/vaccines").json()
    assert len(vaccines["contract_providers"]) == 12
    assert len(vaccines["self_paid_providers"]) == 10
    full_variant = client.get("/api/vaccines", params={"name": "肺炎鏈球菌疫苗（13價/15價/20價）"}).json()
    pcv_clinics = {p["name"] for p in full_variant["self_paid_providers"]}
    assert "詹求孚診所" in pcv_clinics and "天恩診所" in pcv_clinics
    variant_only = client.get("/api/vaccines", params={"name": "20價"}).json()
    assert all(any("20價" in v for v in p["matched_vaccines"]) for p in variant_only["self_paid_providers"])
    unrestricted = client.get("/api/vaccines", params={"exclude_senior_restrictions": "true"}).json()["contract_providers"]
    assert len(unrestricted) == 10
    restriction = next(p for p in vaccines["contract_providers"] if p["name"] == "詹求孚診所")
    assert restriction["fee_exemption_restriction"] == "流感與肺炎鏈球菌疫苗掛號費減免限65歲以上"
    assert client.get("/").status_code == 200
