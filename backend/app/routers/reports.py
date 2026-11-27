from typing import Optional
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy.orm import Session

from app.adapters.base import utcnow
from app.auth import CurrentUser, get_current_user, get_optional_user, require_role
from app.db import get_db
from app.models import AuditLog, CommunityReport, Zone

router = APIRouter(tags=["community-reports"])

ALLOWED_TYPES = {
    "broken_water_point",
    "extreme_indoor_heat",
    "no_shade_transit",
    "heat_exhaustion_observed",
    "transformer_outage",
    "other",
}
ALLOWED_MIME = {"image/jpeg", "image/png", "image/webp"}
MAX_PHOTO_BYTES = 5 * 1024 * 1024  # 5 MB


def _serialize_report(r: CommunityReport, include_moderator: bool = False) -> dict:
    # Never expose personal user_id on public map responses
    out = {
        "id": r.id,
        "zone_id": r.zone_id,
        "report_type": r.report_type,
        "description": r.description,
        "has_photo": bool(r.photo_path),
        "lat": r.lat,
        "lon": r.lon,
        "status": r.status,
        "created_at": r.created_at.isoformat(),
    }
    if include_moderator:
        out["moderator_note"] = r.moderator_note
        out["moderated_at"] = r.moderated_at.isoformat() if r.moderated_at else None
    return out


@router.get("/reports")
def list_reports(
    zone_id: Optional[str] = None,
    user: Optional[CurrentUser] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    q = db.query(CommunityReport)
    if zone_id:
        q = q.filter(CommunityReport.zone_id == zone_id)

    is_authority = user is not None and user.role in ("authority", "admin")
    if is_authority:
        rows = q.order_by(CommunityReport.created_at.desc()).all()
        return {"count": len(rows), "reports": [_serialize_report(r, True) for r in rows]}

    # Public / citizen: verified & resolved + own reports if logged in
    rows = q.order_by(CommunityReport.created_at.desc()).all()
    visible = [
        r
        for r in rows
        if r.status in ("verified", "resolved") or (user is not None and r.user_id == user.user_id)
    ]
    return {"count": len(visible), "reports": [_serialize_report(r, False) for r in visible]}


@router.post("/reports", status_code=201)
async def create_report(
    zone_id: str = Form(...),
    report_type: str = Form(...),
    description: str = Form(..., min_length=5, max_length=1000),
    lat: Optional[float] = Form(None),
    lon: Optional[float] = Form(None),
    photo: Optional[UploadFile] = File(None),
    user: CurrentUser = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    z = db.query(Zone).filter(Zone.id == zone_id).first()
    if not z:
        raise HTTPException(status_code=404, detail=f"Zone '{zone_id}' not found")
    if report_type not in ALLOWED_TYPES:
        raise HTTPException(status_code=400, detail=f"Invalid report_type. Allowed: {sorted(ALLOWED_TYPES)}")

    photo_path: Optional[str] = None
    if photo is not None:
        if photo.content_type not in ALLOWED_MIME:
            raise HTTPException(status_code=400, detail="Photo must be JPEG, PNG, or WebP")
        content = await photo.read()
        if len(content) > MAX_PHOTO_BYTES:
            raise HTTPException(status_code=400, detail="Photo exceeds 5 MB limit")
        photo_path = f"private/{zone_id}/{user.user_id}_{photo.filename}"

    report = CommunityReport(
        user_id=user.user_id,
        zone_id=zone_id,
        report_type=report_type,
        description=description.strip(),
        photo_path=photo_path,
        lat=lat or z.centroid_lat,
        lon=lon or z.centroid_lon,
        status="pending",
    )
    db.add(report)
    db.commit()
    db.refresh(report)
    return _serialize_report(report, include_moderator=False)


@router.patch("/admin/reports/{report_id}/status")
def moderate_report(
    report_id: str,
    status: str = Form(...),
    moderator_note: Optional[str] = Form(None),
    user: CurrentUser = Depends(require_role("authority", "admin")),
    db: Session = Depends(get_db),
):
    if status not in ("pending", "verified", "rejected", "resolved"):
        raise HTTPException(status_code=400, detail="Invalid status")

    report = db.query(CommunityReport).filter(CommunityReport.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")

    old_status = report.status
    report.status = status
    report.moderator_note = moderator_note
    report.moderated_by = user.user_id
    report.moderated_at = utcnow()
    report.updated_at = utcnow()

    db.add(
        AuditLog(
            actor_id=user.user_id,
            actor_role=user.role,
            action="moderate_report",
            target_table="community_reports",
            target_id=report.id,
            details={"old_status": old_status, "new_status": status, "note": moderator_note},
        )
    )
    db.commit()
    db.refresh(report)
    return _serialize_report(report, include_moderator=True)
