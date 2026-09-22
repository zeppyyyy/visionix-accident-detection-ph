import { useState } from 'react'
import {
  AddOutlined,
  SearchOutlined,
  TuneOutlined,
  CloseOutlined,
  ChatBubbleOutlineOutlined,
  MoreHorizOutlined,
  FormatListBulletedOutlined,
} from '@mui/icons-material'
import { CHAT_HISTORY, type ChatHistoryItem } from '../data'

interface ChatHistoryPanelProps {
  onNewChat: () => void
}

const GROUP_LABELS: Record<string, string> = {
  today:     'Today',
  yesterday: 'Yesterday',
  week:      'This Week',
}

export const ChatHistoryPanel = ({ onNewChat }: ChatHistoryPanelProps) => {
  const [query, setQuery]         = useState('')
  const [activeId, setActiveId]   = useState<string | null>('h1')
  const [hoverId, setHoverId]     = useState<string | null>(null)

  const filtered = query.trim()
    ? CHAT_HISTORY.filter((h) =>
        h.title.toLowerCase().includes(query.toLowerCase())
      )
    : CHAT_HISTORY

  const groups = (['today', 'yesterday', 'week'] as const).reduce<
    { key: string; label: string; items: ChatHistoryItem[] }[]
  >((acc, key) => {
    const items = filtered.filter((h) => h.group === key)
    if (items.length > 0) acc.push({ key, label: GROUP_LABELS[key], items })
    return acc
  }, [])

  return (
    <div className="flex flex-col h-full bg-white rounded-2xl overflow-hidden
      shadow-[0_2px_12px_rgba(0,0,0,0.06)]">

      {/* Header */}
      <div className="flex items-center justify-between px-4 pt-4 pb-3 shrink-0">
        <span className="text-sm font-semibold text-gray-900">Chat history</span>
        <div className="flex items-center gap-1">
          <button type="button" title="Search" className="w-7 h-7 flex items-center justify-center rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-50 transition-colors">
            <SearchOutlined style={{ fontSize: 16 }} />
          </button>
          <button type="button" title="Filter" className="w-7 h-7 flex items-center justify-center rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-50 transition-colors">
            <TuneOutlined style={{ fontSize: 16 }} />
          </button>
          <button type="button" title="Close" onClick={onNewChat} className="w-7 h-7 flex items-center justify-center rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-50 transition-colors">
            <CloseOutlined style={{ fontSize: 16 }} />
          </button>
        </div>
      </div>

      {/* New chat button */}
      <div className="px-4 pb-3 shrink-0">
        <button
          type="button"
          onClick={onNewChat}
          className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl
            bg-gray-900 hover:bg-gray-800 text-white text-xs font-medium
            transition-colors"
        >
          <AddOutlined style={{ fontSize: 15 }} />
          <span className="flex-1 text-left">New chat</span>
          <span className="text-[10px] text-gray-400 font-mono">⌘N</span>
        </button>
      </div>

      {/* Search field (inline, compact) */}
      <div className="px-4 pb-3 shrink-0">
        <div className="flex items-center gap-2 bg-gray-50 rounded-xl px-3 py-2">
          <SearchOutlined style={{ fontSize: 13 }} className="text-gray-300 shrink-0" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search…"
            aria-label="Search chat history"
            className="flex-1 bg-transparent text-xs text-gray-700 placeholder-gray-300 focus:outline-none"
          />
        </div>
      </div>

      {/* History list */}
      <div className="flex-1 overflow-y-auto scrollbar-thin-minimal px-2 pb-2 min-h-0">
        {groups.length === 0 ? (
          <p className="text-center text-[11px] text-gray-300 mt-8">No chats found</p>
        ) : (
          groups.map(({ key, label, items }) => (
            <div key={key} className="mb-3">
              <p className="text-[10px] font-semibold text-gray-400 px-2 mb-1">
                {label}
              </p>
              <div className="space-y-px">
                {items.map((item) => {
                  const isActive = item.id === activeId
                  const isHovered = item.id === hoverId
                  return (
                    <div
                      key={item.id}
                      className={`relative flex items-start gap-2.5 px-3 py-2.5 rounded-xl cursor-pointer
                        transition-colors group
                        ${isActive ? 'bg-gray-100' : 'hover:bg-gray-50'}`}
                      onClick={() => setActiveId(item.id)}
                      onMouseEnter={() => setHoverId(item.id)}
                      onMouseLeave={() => setHoverId(null)}
                    >
                      <ChatBubbleOutlineOutlined
                        style={{ fontSize: 13 }}
                        className="text-gray-400 shrink-0 mt-0.5"
                      />
                      <div className="flex-1 min-w-0 pr-4">
                        <p className="text-xs font-medium text-gray-800 truncate leading-tight">
                          {item.title}
                        </p>
                        <p className="text-[10px] text-gray-400 mt-0.5 leading-tight">
                          {item.timestamp}
                        </p>
                      </div>
                      <button
                        type="button"
                        title="More options"
                        onClick={(e) => e.stopPropagation()}
                        className={`absolute right-2 top-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center
                          rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-200 transition-all
                          ${isHovered || isActive ? 'opacity-100' : 'opacity-0'}`}
                      >
                        <MoreHorizOutlined style={{ fontSize: 14 }} />
                      </button>
                    </div>
                  )
                })}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100 shrink-0">
        <button
          type="button"
          className="text-xs text-gray-500 hover:text-gray-700 transition-colors font-medium"
        >
          View all chats
        </button>
        <FormatListBulletedOutlined style={{ fontSize: 16 }} className="text-gray-300" />
      </div>

    </div>
  )
}

export default ChatHistoryPanel
