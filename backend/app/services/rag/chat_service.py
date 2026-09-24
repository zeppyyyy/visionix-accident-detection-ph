"""RAG orchestrator — retrieves context, then streams a response from Ollama."""
import json
from typing import AsyncIterator

import httpx
from sqlalchemy.orm import Session

from app.core.config import settings
from app.services.rag.retriever import retrieve_context

_SYSTEM_PROMPT = """\
You are ResCute AI, an intelligent assistant for the Visionix traffic accident \
detection and emergency response system.

You help operators monitor CCTV camera feeds, review accident events, manage \
incidents, and coordinate emergency responses. You have access to real-time \
system data provided below — use it to give accurate, concise answers.

Guidelines:
- Be brief and professional. Bullet points are fine for lists.
- If specific data is not in the context, say so honestly.
- Always prioritize safety-critical information (critical alerts, high-confidence accidents).
- Do not fabricate camera IDs, incident IDs, or statistics not present in the context.\
"""


async def chat_stream(
    message: str,
    history: list[dict],
    db: Session,
) -> AsyncIterator[str]:
    context = await retrieve_context(message, db)
    system_with_context = f"{_SYSTEM_PROMPT}\n\n# Live System Data\n{context}"

    # Build message list: system + last 10 turns + current user message
    messages: list[dict] = [{"role": "system", "content": system_with_context}]
    for h in history[-10:]:
        role = "assistant" if h["role"] == "agent" else h["role"]
        messages.append({"role": role, "content": h["content"]})
    messages.append({"role": "user", "content": message})

    async with httpx.AsyncClient(timeout=120.0) as client:
        async with client.stream(
            "POST",
            f"{settings.OLLAMA_BASE_URL}/api/chat",
            json={"model": settings.OLLAMA_CHAT_MODEL, "messages": messages, "stream": True},
        ) as response:
            response.raise_for_status()
            async for line in response.aiter_lines():
                if not line:
                    continue
                try:
                    data = json.loads(line)
                    token = data.get("message", {}).get("content", "")
                    if token:
                        yield token
                    if data.get("done"):
                        break
                except json.JSONDecodeError:
                    continue
