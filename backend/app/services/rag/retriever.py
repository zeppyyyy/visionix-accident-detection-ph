"""Retrieves context for a user query using both vector search and structured DB queries."""
from sqlalchemy import desc
from sqlalchemy.orm import Session

from app.models.device import AccidentEvent, Alert, Camera, Incident
from app.services.rag.embedder import embed
from app.services.rag.vector_store import similarity_search


async def retrieve_context(user_message: str, db: Session) -> str:
    # 1. Semantic similarity search over indexed records
    query_embedding = await embed(user_message)
    semantic_hits = similarity_search(query_embedding, n_results=5)

    # 2. Recent accident events (last 5)
    recent_accidents = (
        db.query(AccidentEvent)
        .order_by(desc(AccidentEvent.detected_at))
        .limit(5)
        .all()
    )

    # 3. Camera fleet summary
    cameras = db.query(Camera).all()
    online = [c for c in cameras if c.status == "online"]

    # 4. Active alerts (last 5)
    active_alerts = (
        db.query(Alert)
        .filter(Alert.status == "active")
        .order_by(desc(Alert.created_at))
        .limit(5)
        .all()
    )

    # 5. Open incidents (last 5)
    open_incidents = (
        db.query(Incident)
        .filter(Incident.status == "open")
        .order_by(desc(Incident.occurred_at))
        .limit(5)
        .all()
    )

    sections: list[str] = []

    # Only include semantic hits that are meaningfully similar (cosine distance < 1.2)
    relevant = [h for h in semantic_hits if h["distance"] < 1.2]
    if relevant:
        lines = "\n".join(f"- {h['text']}" for h in relevant)
        sections.append(f"## Semantically Relevant Records\n{lines}")

    if recent_accidents:
        lines = "\n".join(
            f"- [{a.status.upper()}] Camera {a.camera_id or 'N/A'} | "
            f"Zone: {a.zone_name or 'N/A'} | "
            f"Confidence: {a.confidence:.0%} | "
            f"Time: {a.detected_at.strftime('%Y-%m-%d %H:%M')}"
            for a in recent_accidents
        )
        sections.append(f"## Recent Accident Events\n{lines}")

    sections.append(
        f"## Camera Fleet\n"
        f"- Total: {len(cameras)}\n"
        f"- Online: {len(online)}\n"
        f"- Offline/degraded: {len(cameras) - len(online)}"
    )

    if active_alerts:
        lines = "\n".join(
            f"- [{a.severity.upper()}] {a.message} (Camera: {a.camera_id or 'N/A'})"
            for a in active_alerts
        )
        sections.append(f"## Active Alerts\n{lines}")

    if open_incidents:
        lines = "\n".join(
            f"- [{i.severity.upper()}] {i.title} | Status: {i.status}"
            for i in open_incidents
        )
        sections.append(f"## Open Incidents\n{lines}")

    if not sections:
        return "No data available in the system yet."

    return "\n\n".join(sections)
