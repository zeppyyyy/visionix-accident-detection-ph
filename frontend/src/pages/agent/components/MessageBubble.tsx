import type { Message } from '../data'

interface MessageBubbleProps {
  message: Message
}

const formatTime = (d: Date) =>
  d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

const renderContent = (text: string) =>
  text.split('\n').map((line, i) => {
    if (line === '') return <span key={i} className="block h-3" />
    const parts = line.split(/(\*\*[^*]+\*\*)/)
    return (
      <span key={i} className="block">
        {parts.map((part, j) =>
          part.startsWith('**') && part.endsWith('**')
            ? <strong key={j} className="font-semibold text-gray-900">{part.slice(2, -2)}</strong>
            : part
        )}
      </span>
    )
  })

export const MessageBubble = ({ message }: MessageBubbleProps) => {
  if (message.role === 'user') {
    return (
      <div className="flex justify-end message-enter">
        <div className="max-w-[72%]">
          <div className="bg-gray-900 text-white rounded-2xl rounded-tr-sm px-5 py-3.5">
            <p className="text-sm leading-7">{message.content}</p>
          </div>
          <p className="text-[10px] text-gray-400 mt-1.5 text-right">{formatTime(message.timestamp)}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-1 message-enter">
      <div className="flex items-baseline gap-2">
        <span className="text-xs font-semibold text-gray-800">ResCute</span>
        <span className="text-[10px] text-gray-400">{formatTime(message.timestamp)}</span>
      </div>
      <div className="text-sm text-gray-700 leading-7 space-y-0.5 max-w-[85%]">
        {renderContent(message.content)}
      </div>
    </div>
  )
}

export default MessageBubble
