import { useState, useCallback, useRef } from 'react'
import type { Message } from '../data'

const makeId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
const API_BASE = 'http://localhost:8000/api/v1/chat'

export const useAgentChat = () => {
  const [messages, setMessages] = useState<Message[]>([])
  const [isTyping, setIsTyping]  = useState(false)
  const sessionIdRef = useRef<string | null>(null)

  const _getOrCreateSession = async (): Promise<string> => {
    if (sessionIdRef.current) return sessionIdRef.current
    const res  = await fetch(`${API_BASE}/sessions`, { method: 'POST' })
    const data = await res.json()
    sessionIdRef.current = data.id
    return data.id
  }

  const sendMessage = useCallback(async (text: string) => {
    const trimmed = text.trim()
    if (!trimmed || isTyping) return

    // Add user bubble immediately
    const userMsg: Message = { id: makeId(), role: 'user', content: trimmed, timestamp: new Date() }
    setMessages((prev) => [...prev, userMsg])
    setIsTyping(true)

    // Placeholder agent bubble that we'll fill token-by-token
    const agentId = makeId()
    setMessages((prev) => [...prev, { id: agentId, role: 'agent', content: '', timestamp: new Date() }])

    try {
      const sessionId = await _getOrCreateSession()

      const res = await fetch(`${API_BASE}/sessions/${sessionId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: trimmed }),
      })

      if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`)

      const reader  = res.body.getReader()
      const decoder = new TextDecoder()
      let   buffer  = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() ?? ''

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          try {
            const data = JSON.parse(line.slice(6))
            if (data.token) {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === agentId ? { ...m, content: m.content + data.token } : m,
                ),
              )
            }
            if (data.done) setIsTyping(false)
            if (data.error) {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === agentId ? { ...m, content: `Error: ${data.error}` } : m,
                ),
              )
              setIsTyping(false)
            }
          } catch {
            // ignore malformed SSE lines
          }
        }
      }
      // Fallback: stream ended without a done event
      setIsTyping(false)
    } catch (err) {
      console.error('[ResCute AI] chat error:', err)
      setMessages((prev) =>
        prev.map((m) =>
          m.id === agentId
            ? { ...m, content: 'Sorry, I could not reach the AI backend. Make sure Ollama is running.' }
            : m,
        ),
      )
      setIsTyping(false)
    }
  }, [isTyping])

  const clearChat = useCallback(async () => {
    if (sessionIdRef.current) {
      try {
        await fetch(`${API_BASE}/sessions/${sessionIdRef.current}`, { method: 'DELETE' })
      } catch { /* ignore */ }
      sessionIdRef.current = null
    }
    setMessages([])
    setIsTyping(false)
  }, [])

  return { messages, isTyping, sendMessage, clearChat }
}
