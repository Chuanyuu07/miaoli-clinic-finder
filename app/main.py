from datetime import datetime
import json
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, Query
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.services.clinic_parser import load_clinics

ROOT = Path(__file__).resolve().parents[1]
app = FastAPI(title="苗栗市市民診所搜尋系統", version="1.0.0")
app.mount("/static", StaticFiles(directory=ROOT / "static"), name="static")


@app.get("/", include_in_schema=False)
def home():
    return FileResponse(ROOT / "static" / "index.html")


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.get("/api/clinics")
def clinics(check_time: Optional[datetime] = Query(None), specialty: Optional[str] = None,
            keyword: Optional[str] = None, open_now: bool = False, night: bool = False,
            saturday: bool = False, sunday: bool = False, subsidy: bool = False,
            sort: str = "rating"):
    result = [c.model_dump() for c in load_clinics(check_time)]
    if specialty and specialty != "全部":
        result = [c for c in result if specialty in c["specialty"]]
    if keyword:
        q = keyword.casefold()
        result = [c for c in result if q in (c["name"] + c["specialty"] + c["display_address"]).casefold()]
    if open_now: result = [c for c in result if c["current_status"] == "open"]
    if night: result = [c for c in result if c["has_night_clinic"]]
    if saturday: result = [c for c in result if c["open_saturday"]]
    if sunday: result = [c for c in result if c["open_sunday"]]
    if subsidy: result = [c for c in result if c["has_senior_subsidy"]]
    if sort == "rating":
        result.sort(key=lambda c: (c["rating"] is None, -(c["rating"] or 0)))
    elif sort == "open":
        result.sort(key=lambda c: (c["current_status"] != "open", c["rating"] is None, -(c["rating"] or 0)))
    return {"total": len(result), "clinics": result}


@app.get("/api/vaccines")
def vaccines(name: Optional[str] = None, exclude_senior_restrictions: bool = False):
    with open(ROOT / "data" / "vaccines.json", encoding="utf-8") as f:
        data = json.load(f)
    if exclude_senior_restrictions:
        data["contract_providers"] = [p for p in data["contract_providers"] if not p.get("fee_exemption_restriction")]
    if name:
        query = "".join(ch for ch in name.casefold() if ch.isalnum() or "\u4e00" <= ch <= "\u9fff")

        def matches(item: str) -> bool:
            term = "".join(ch for ch in item.casefold() if ch.isalnum() or "\u4e00" <= ch <= "\u9fff")
            if query in term:
                return True
            if any(alias in query for alias in ("肺炎鏈球菌", "肺鏈", "pcv")) and "肺炎鏈球菌" in term:
                variants = [v for v in ("13", "15", "20", "21") if v + "價" in query]
                return not variants or any(v + "價" in term for v in variants)
            if any(alias in query for alias in ("hpv", "人類乳突", "子宮頸")) and any(alias in term for alias in ("hpv", "人類乳突")):
                return True
            if "b肝" in query and "b型肝炎" in term: return True
            if "a肝" in query and "a型肝炎" in term: return True
            if "輪狀" in query and "輪狀" in term: return True
            if "腸病毒" in query and "腸病毒" in term: return True
            if "流感" in query and "流感" in term: return True
            if "rsv" in query and "rsv" in term: return True
            return False

        filtered = []
        for provider in data["self_paid_providers"]:
            offered = [item for item in provider["vaccines"] if matches(item)]
            if offered:
                filtered.append(provider | {"matched_vaccines": offered})
        data["self_paid_providers"] = filtered
    return data
