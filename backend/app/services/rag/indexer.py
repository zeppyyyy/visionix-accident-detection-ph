"""Indexes database records into ChromaDB for semantic search."""
from sqlalchemy.orm import Session

from app.models.device import AccidentEvent, Incident
from app.services.rag.embedder import embed
from app.services.rag.vector_store import upsert


def _accident_text(evt: AccidentEvent) -> str:
    parts = [
        f"Accident detected at {evt.detected_at.strftime('%Y-%m-%d %H:%M')}",
        f"Camera: {evt.camera_id or 'unknown'}",
        f"Zone: {evt.zone_name or 'unknown'}",
        f"Status: {evt.status}",
        f"Confidence: {evt.confidence:.0%}",
    ]
    return ". ".join(parts)


def _incident_text(inc: Incident) -> str:
    parts = [inc.title, f"Severity: {inc.severity}", f"Status: {inc.status}"]
    if inc.description:
        parts.append(inc.description)
    return ". ".join(parts)


async def index_accident(evt: AccidentEvent) -> None:
    text = _accident_text(evt)
    embedding = await embed(text)
    upsert(
        doc_id=f"accident:{evt.id}",
        embedding=embedding,
        text=text,
        metadata={
            "type": "accident",
            "camera_id": evt.camera_id or "",
            "status": evt.status,
        },
    )


async def index_incident(inc: Incident) -> None:
    text = _incident_text(inc)
    embedding = await embed(text)
    upsert(
        doc_id=f"incident:{inc.id}",
        embedding=embedding,
        text=text,
        metadata={
            "type": "incident",
            "severity": inc.severity,
            "status": inc.status,
        },
    )


async def full_reindex(db: Session) -> int:
    accidents = db.query(AccidentEvent).all()
    incidents = db.query(Incident).all()
    for evt in accidents:
        await index_accident(evt)
    for inc in incidents:
        await index_incident(inc)
    return len(accidents) + len(incidents)
