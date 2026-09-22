import { useEffect, useRef } from 'react'
import { MessageBubble }   from './MessageBubble'
import { TypingIndicator } from './TypingIndicator'
import type { Message } from '../data'

interface ChatWindowProps {
  messages: Message[]
  isTyping: boolean
}

export const ChatWindow = ({ messages, isTyping }: ChatWindowProps) => {
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length, isTyping])

  return (
    <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin-minimal">
      <div className="max-w-2xl mx-auto px-6 py-8 flex flex-col gap-7">
        {messages.map((msg) => (
          <MessageBubble key={msg.id} message={msg} />
        ))}
        {isTyping && <TypingIndicator />}
        <div ref={bottomRef} />
      </div>
    </div>
  )
}

export default ChatWindow
