from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.adapters.base import utcnow
from app.auth import CurrentUser, create_demo_token, require_role
from app.db import get_db
from app.models import AuditLog, DataSource, Intervention, Zone
from app.services.ingestion import (
    ingest_facilities_live,
    ingest_population_live,
    ingest_weather_live,
    recompute_all_risks,
    seed_satellite,
    seed_weather,
)

router = APIRouter(tags=["admin-and-sources"])


class DemoTokenRequest(BaseModel):
    role: str = Field("citizen", pattern="^(citizen|authority|admin)$")


class InterventionCreate(BaseModel):
    zone_id: str
    action_type: str = Field(
        ...,
        pattern="^(open_cooling_centre|water_distribution|outdoor_work_advisory|school_timing_advisory|shade_structure|tree_plantation)$",
    )
    title: str = Field(..., min_length=3, max_length=200)
    description: Optional[str] = None
    priority_rank: int = Field(1, ge=1, le=50)
    assigned_to: Optional[str] = None


class InterventionUpdate(BaseModel):
    status: str = Field(..., pattern="^(planned|in_progress|done)$")
    assigned_to: Optional[str] = None


@router.get("/sources/health")
def get_sources_health(db: Session = Depends(get_db)):
    sources = db.query(DataSource).order_by(DataSource.category).all()
    return {
        "count": len(sources),
        "sources": [
            {
                "id": s.id,
                "name": s.name,
                "category": s.category,
                "provider": s.provider,
                "status": s.status,
                "last_sync_at": s.last_sync_at.isoformat() if s.last_sync_at else None,
                "last_success_at": s.last_success_at.isoformat() if s.last_success_at else None,
                "freshness_hours": s.freshness_hours,
                "retry_count": s.retry_count,
                "last_error": s.last_error,
                "attribution": s.attribution,
            }
            for s in sources
        ],
    }


@router.post("/admin/ingest/{provider_type}")
async def trigger_ingest(
    provider_type: str,
    user: CurrentUser = Depends(require_role("authority", "admin")),
    db: Session = Depends(get_db),
):
    if provider_type == "weather":
        result = await ingest_weather_live(db)
    elif provider_type == "population":
        result = await ingest_population_live(db)
    elif provider_type == "satellite":
        count = seed_satellite(db)
        recompute_all_risks(db)
        result = {"status": "SAMPLE", "records": count}
    elif provider_type == "facilities":
        result = await ingest_facilities_live(db)
    else:
        raise HTTPException(status_code=400, detail="Unsupported ingest type")

    db.add(
        AuditLog(
            actor_id=user.user_id,
            actor_role=user.role,
            action=f"ingest_{provider_type}",
            target_table="data_sources",
            target_id=provider_type,
            details=result,
        )
    )
    db.commit()
    return {"ingested": provider_type, "result": result}


@router.get("/interventions")
def list_interventions(zone_id: Optional[str] = None, db: Session = Depends(get_db)):
    q = db.query(Intervention)
    if zone_id:
        q = q.filter(Intervention.zone_id == zone_id)
    rows = q.order_by(Intervention.priority_rank.asc(), Intervention.created_at.desc()).all()
    return {
        "count": len(rows),
        "interventions": [
            {
                "id": r.id,
                "zone_id": r.zone_id,
                "action_type": r.action_type,
                "title": r.title,
                "description": r.description,
                "priority_rank": r.priority_rank,
                "status": r.status,
                "assigned_to": r.assigned_to,
                "created_at": r.created_at.isoformat(),
                "updated_at": r.updated_at.isoformat(),
            }
            for r in rows
        ],
    }


@router.post("/interventions", status_code=201)
def create_intervention(
    payload: InterventionCreate,
    user: CurrentUser = Depends(require_role("authority", "admin")),
    db: Session = Depends(get_db),
):
    z = db.query(Zone).filter(Zone.id == payload.zone_id).first()
    if not z:
        raise HTTPException(status_code=404, detail="Zone not found")
    item = Intervention(
        zone_id=payload.zone_id,
        action_type=payload.action_type,
        title=payload.title,
        description=payload.description,
        priority_rank=payload.priority_rank,
        status="planned",
        assigned_to=payload.assigned_to,
        created_by=user.user_id,
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    db.add(
        AuditLog(
            actor_id=user.user_id,
            actor_role=user.role,
            action="create_intervention",
            target_table="interventions",
            target_id=item.id,
            details={"zone_id": item.zone_id, "title": item.title},
        )
    )
    db.commit()
    return {"id": item.id, "status": item.status, "title": item.title}


@router.patch("/interventions/{intervention_id}")
def update_intervention(
    intervention_id: str,
    payload: InterventionUpdate,
    user: CurrentUser = Depends(require_role("authority", "admin")),
    db: Session = Depends(get_db),
):
    item = db.query(Intervention).filter(Intervention.id == intervention_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Intervention not found")
    old_status = item.status
    item.status = payload.status
    if payload.assigned_to is not None:
        item.assigned_to = payload.assigned_to
    item.updated_at = utcnow()
    db.add(
        AuditLog(
            actor_id=user.user_id,
            actor_role=user.role,
            action="update_intervention",
            target_table="interventions",
            target_id=item.id,
            details={"old_status": old_status, "new_status": item.status},
        )
    )
    db.commit()
    return {"id": item.id, "status": item.status, "assigned_to": item.assigned_to}


@router.get("/admin/audit-logs")
def get_audit_logs(
    limit: int = Query(50, ge=1, le=200),
    user: CurrentUser = Depends(require_role("authority", "admin")),
    db: Session = Depends(get_db),
):
    rows = db.query(AuditLog).order_by(AuditLog.created_at.desc()).limit(limit).all()
    return {
        "count": len(rows),
        "logs": [
            {
                "id": l.id,
                "actor_id": l.actor_id,
                "actor_role": l.actor_role,
                "action": l.action,
                "target_table": l.target_table,
                "target_id": l.target_id,
                "details": l.details,
                "created_at": l.created_at.isoformat(),
            }
            for l in rows
        ],
    }


@router.post("/demo/heatwave")
def toggle_heatwave_demo(enable: bool = Query(True), db: Session = Depends(get_db)):
    """Pitch Mode helper: boosts SAMPLE air temperature by +4.5°C or resets to baseline."""
    boost = 4.5 if enable else 0.0
    seed_weather(db, heatwave_boost_c=boost)
    recompute_all_risks(db)
    return {"heatwave_simulated": enable, "temp_boost_c": boost}


@router.post("/demo/reset")
def reset_demo(db: Session = Depends(get_db)):
    seed_weather(db, heatwave_boost_c=0.0)
    recompute_all_risks(db)
    return {"status": "reset_to_baseline_sample"}


@router.post("/auth/demo-token")
def issue_demo_token(req: DemoTokenRequest):
    """Issues a local demo JWT for citizen/authority/admin role testing."""
    uid_map = {
        "citizen": ("11111111-1111-1111-1111-111111111111", "citizen@heatshield.nagpur.in"),
        "authority": ("22222222-2222-2222-2222-222222222222", "authority@heatshield.nagpur.in"),
        "admin": ("33333333-3333-3333-3333-333333333333", "admin@heatshield.nagpur.in"),
    }
    uid, email = uid_map[req.role]
    token = create_demo_token(uid, email, req.role)
    return {"access_token": token, "token_type": "bearer", "role": req.role, "email": email}
