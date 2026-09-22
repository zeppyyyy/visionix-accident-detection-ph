import { ExpandMoreOutlined } from '@mui/icons-material'
import { useAgentChat }      from './hooks/useAgentChat'
import { ChatWindow }        from './components/ChatWindow'
import { ChatInput }         from './components/ChatInput'
import { SuggestedPrompts }  from './components/SuggestedPrompts'
import { ChatHistoryPanel }  from './components/ChatHistoryPanel'

export const AgentPage = () => {
  const { messages, isTyping, sendMessage, clearChat } = useAgentChat()
  const isEmpty = messages.length === 0 && !isTyping

  return (
    <div className="
      fixed top-16 left-0 right-0 bottom-14
      lg:top-[6rem] lg:left-[5rem] lg:right-[1rem] lg:bottom-[1rem]
      flex bg-[#EFEFEF] card-enter anim-delay-0 rounded-lg
    ">

      {/* ── Main area ─────────────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col min-h-0 min-w-0">

        {/* Brand label */}
        <div className="px-8 pt-5 pb-1 shrink-0">
          <button
            type="button"
            className="flex items-center gap-1 text-sm font-semibold text-gray-900 hover:text-gray-700 transition-colors"
          >
            ResCute AI 1.0
            <ExpandMoreOutlined style={{ fontSize: 18 }} className="text-gray-400" />
          </button>
        </div>

        {/* Content — empty hero or active chat */}
        {isEmpty ? (
          <SuggestedPrompts onSend={sendMessage} />
        ) : (
          <>
            <ChatWindow messages={messages} isTyping={isTyping} />
            <ChatInput onSend={sendMessage} disabled={isTyping} />
          </>
        )}
      </div>

      {/* ── Chat history panel (desktop only) ───────────────────────────── */}
      <div className="hidden lg:flex w-72 xl:w-80 flex-col min-h-0 py-3 pr-3">
        <ChatHistoryPanel onNewChat={clearChat} />
      </div>

    </div>
  )
}

export default AgentPage
