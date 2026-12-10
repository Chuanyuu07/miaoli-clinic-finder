"""CSV cleanup and Taiwan local-time clinic-hours parsing."""
from __future__ import annotations

import csv
import re
from datetime import datetime, time
from pathlib import Path
from urllib.parse import quote
from zoneinfo import ZoneInfo

from app.models import Clinic, TimeSlot

ROOT = Path(__file__).resolve().parents[2]
CSV_PATH = ROOT / "data" / "苗栗市診所csv.csv"
TZ = ZoneInfo("Asia/Taipei")
DAY_NAMES = ["週一", "週二", "週三", "週四", "週五", "週六", "週日"]
DAY_INDEX = {name: i for i, name in enumerate(DAY_NAMES)}


def _expand_days(text: str) -> list[int]:
    text = text.replace("星期", "週")
    days: list[int] = []
    for group in re.split(r"[、,，和]", text):
        indices = [6 if m.group()[-1] == "天" else DAY_INDEX[m.group()] for m in re.finditer(r"週[一二三四五六日天]", group)]
        if "至" in group and len(indices) >= 2:
            a, b = indices[0], indices[1]
            days.extend(list(range(a, b + 1)) if a <= b else list(range(a, 7)) + list(range(0, b + 1)))
        else:
            days.extend(indices)
    return list(dict.fromkeys(days))


def parse_business_hours(value: str) -> dict[str, list[TimeSlot]]:
    """Parse common clinic schedule notation into a weekday-to-slots mapping."""
    result = {day: [] for day in DAY_NAMES}
    if not value:
        return result
    # Parse each semicolon-delimited group while preserving weekday ranges.
    for chunk in re.split(r"[；;]", value.replace("星期", "週")):
        if not re.search(r"[：:]", chunk):
            continue
        label, body = re.split(r"[：:]", chunk, maxsplit=1)
        days = _expand_days(label)
        if "休" in body:
            continue
        for start, end in re.findall(r"(?<!\d)(\d{1,2}:\d{2})\s*[–—－-]\s*(\d{1,2}:\d{2})(?!\d)", body):
            try:
                if time.fromisoformat(start) < time.fromisoformat(end):
                    slot = TimeSlot(start=start, end=end)
                    for i in days:
                        if slot not in result[DAY_NAMES[i]]:
                            result[DAY_NAMES[i]].append(slot)
            except ValueError:
                continue
    return result


def status_at(hours: dict[str, list[TimeSlot]], check_time: datetime | None = None) -> str:
    now = (check_time or datetime.now(TZ))
    if now.tzinfo is None:
        now = now.replace(tzinfo=TZ)
    else:
        now = now.astimezone(TZ)
    slots = hours[DAY_NAMES[now.weekday()]]
    current = now.time().replace(tzinfo=None)
    for index, slot in enumerate(slots):
        begin, end = time.fromisoformat(slot.start), time.fromisoformat(slot.end)
        if begin <= current < end:
            return "open"
        if current < begin and index > 0:
            return "break"
    return "closed"


def _map_target(name: str, address: str) -> tuple[str, bool]:
    match = re.search(r"（\s*Google地圖\s*[：:]\s*(.*?)\s*）", address)
    clean_address = re.sub(r"（\s*Google地圖\s*[：:].*?\s*）", "", address).strip()
    if match:
        return "苗栗市 " + match.group(1).strip(), True
    if name.startswith("德恩診所"):
        return "德恩眼科 苗栗市", True
    return f"苗栗市 {clean_address}", False


def load_clinics(check_time: datetime | None = None, path: Path | str = CSV_PATH) -> list[Clinic]:
    clinics: list[Clinic] = []
    with open(path, "r", encoding="utf-8-sig", newline="") as source:
        for row in csv.DictReader(source):
            hours_text = (row.get("營業時間") or "").strip()
            weekly = parse_business_hours(hours_text)
            target, corrected = _map_target(row.get("機構名稱", ""), row.get("地址", ""))
            raw_rating = (row.get("Google評分") or "").strip()
            try:
                rating = float(raw_rating) if raw_rating else None
            except ValueError:
                rating = None
            clinics.append(Clinic(
                specialty=(row.get("科別") or "不分科").strip(), name=(row.get("機構名稱") or "").strip(),
                display_address=(row.get("地址") or "").strip(), map_query=target,
                google_maps_url="https://www.google.com/maps/search/?api=1&query=" + quote(target, safe=""),
                map_corrected=corrected, phone=(row.get("電話") or "").strip(), rating=rating,
                business_hours=hours_text, weekly_hours=weekly, current_status=status_at(weekly, check_time),
                has_night_clinic=any(time.fromisoformat(s.start) >= time(18, 0) or time.fromisoformat(s.end) > time(18, 0) for d in DAY_NAMES for s in weekly[d]),
                open_saturday=bool(weekly["週六"]), open_sunday=bool(weekly["週日"]),
                has_senior_subsidy=(row.get("65歲以上長者掛號費補助") or "").strip() == "是",
            ))
    return clinics
