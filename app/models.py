from typing import Literal, Optional
from pydantic import BaseModel


class TimeSlot(BaseModel):
    start: str
    end: str


class Clinic(BaseModel):
    specialty: str
    name: str
    display_address: str
    map_query: str
    google_maps_url: str
    map_corrected: bool
    phone: str
    rating: Optional[float] = None
    business_hours: str
    weekly_hours: dict[str, list[TimeSlot]]
    current_status: Literal["open", "break", "closed"]
    has_night_clinic: bool
    open_saturday: bool
    open_sunday: bool
    has_senior_subsidy: bool

