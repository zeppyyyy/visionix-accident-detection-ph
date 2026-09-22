import json
from typing import AsyncIterator

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.db.session import get_db, SessionLocal
from app.models.chat import ChatMessage, ChatSession
from app.schemas.chat import MessageCreate, MessageResponse, SessionResponse
from app.services.rag.chat_service import chat_stream
from app.services.rag.indexer import full_reindex
from app.services.rag.vector_store import collection_count

router = APIRouter(prefix="/chat", tags=["chat"])


@router.post("/sessions", response_model=SessionResponse, status_code=201)
def create_session(db: Session = Depends(get_db)):
    session = ChatSession()
    db.add(session)
    db.commit()
    db.refresh(session)
    return session


@router.get("/sessions/{session_id}/messages", response_model=list[MessageResponse])
def get_messages(session_id: str, db: Session = Depends(get_db)):
    session = db.query(ChatSession).filter(ChatSession.id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    return session.messages


@router.post("/sessions/{session_id}/messages")
async def send_message(
    session_id: str,
    body: MessageCreate,
    db: Session = Depends(get_db),
):
    session = db.query(ChatSession).filter(ChatSession.id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    # Persist user message while the DI db session is still open
    user_msg = ChatMessage(session_id=session_id, role="user", content=body.content)
    db.add(user_msg)
    db.commit()

    # Snapshot history NOW — the DI db session closes when this function returns,
    # before the streaming generator has a chance to run a single line.
    history = [
        {"role": m.role, "content": m.content}
        for m in db.query(ChatMessage)
        .filter(ChatMessage.session_id == session_id, ChatMessage.id != user_msg.id)
        .order_by(ChatMessage.created_at)
        .all()
    ]
    message_content = body.content  # capture for closure

    async def _generate() -> AsyncIterator[bytes]:
        # Open a dedicated session that lives for the full streaming lifecycle.
        # We cannot use the DI `db` here — it is closed the moment send_message returns.
        db_stream = SessionLocal()
        try:
            tokens: list[str] = []
            async for token in chat_stream(message_content, history, db_stream):
                tokens.append(token)
                yield f"data: {json.dumps({'token': token})}\n\n".encode()

            agent_msg = ChatMessage(
                session_id=session_id,
                role="agent",
                content="".join(tokens),
            )
            db_stream.add(agent_msg)
            db_stream.commit()
            yield f"data: {json.dumps({'done': True})}\n\n".encode()
        except Exception as exc:
            yield f"data: {json.dumps({'error': str(exc)})}\n\n".encode()
        finally:
            db_stream.close()

    return StreamingResponse(
        _generate(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",   # prevent nginx from buffering the stream
            "Connection": "keep-alive",
        },
    )


@router.delete("/sessions/{session_id}", status_code=204)
def delete_session(session_id: str, db: Session = Depends(get_db)):
    session = db.query(ChatSession).filter(ChatSession.id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    db.delete(session)
    db.commit()


@router.post("/index")
async def reindex(db: Session = Depends(get_db)):
    """Re-index all accident events and incidents into ChromaDB."""
    count = await full_reindex(db)
    return {"indexed": count, "total_vectors": collection_count()}


@router.get("/index/status")
def index_status():
    return {"total_vectors": collection_count()}
