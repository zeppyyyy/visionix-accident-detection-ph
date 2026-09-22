import { useRef, useState } from 'react'
import { AddOutlined, GraphicEqOutlined } from '@mui/icons-material'
import { ArrowUpwardOutlined } from '@mui/icons-material'

interface ChatInputProps {
  onSend:   (text: string) => void
  disabled: boolean
}

export const ChatInput = ({ onSend, disabled }: ChatInputProps) => {
  const [value, setValue] = useState('')
  const taRef = useRef<HTMLTextAreaElement>(null)

  const submit = () => {
    const trimmed = value.trim()
    if (!trimmed || disabled) return
    onSend(trimmed)
    setValue('')
    if (taRef.current) taRef.current.style.height = 'auto'
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit() }
  }

  const handleInput = (e: React.FormEvent<HTMLTextAreaElement>) => {
    const ta = e.currentTarget
    ta.style.height = 'auto'
    ta.style.height = `${Math.min(ta.scrollHeight, 160)}px`
  }

  const canSend = !disabled && !!value.trim()

  return (
    <div className="px-4 pb-4 pt-2 shrink-0">
      <div className={`bg-white rounded-2xl border transition-all duration-200 overflow-hidden
        shadow-[0_2px_12px_rgba(0,0,0,0.08),0_1px_3px_rgba(0,0,0,0.04)]
        ${disabled
          ? 'border-gray-100'
          : 'border-gray-200/60 focus-within:border-gray-300 focus-within:shadow-[0_4px_20px_rgba(0,0,0,0.10)]'
        }`}>

        <div className="px-4 pt-4 pb-2">
          <textarea
            ref={taRef}
            rows={2}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={handleKeyDown}
            onInput={handleInput}
            placeholder={disabled ? 'ResCute is thinking…' : 'Ask anything about your system…'}
            disabled={disabled}
            className="w-full bg-transparent text-sm text-gray-800 placeholder-gray-400
              outline-none resize-none leading-7 min-h-[48px]
              disabled:opacity-50"
          />
        </div>

        <div className="flex items-center justify-between px-3 pb-3">
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              title="Attach file"
              disabled={disabled}
              className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-400
                hover:text-gray-600 hover:bg-gray-50 transition-all disabled:opacity-40"
            >
              <AddOutlined style={{ fontSize: 18 }} />
            </button>
            <button
              type="button"
              title="Voice input"
              disabled={disabled}
              className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-400
                hover:text-gray-600 hover:bg-gray-50 transition-all disabled:opacity-40"
            >
              <GraphicEqOutlined style={{ fontSize: 18 }} />
            </button>
          </div>

          <button
            type="button"
            title="Send message"
            onClick={submit}
            disabled={!canSend}
            className={`w-8 h-8 rounded-xl flex items-center justify-center transition-all duration-200 ${
              canSend
                ? 'bg-gray-900 text-white hover:bg-gray-700 shadow-sm'
                : 'bg-gray-100 text-gray-300 cursor-not-allowed'
            }`}
          >
            <ArrowUpwardOutlined style={{ fontSize: 16 }} />
          </button>
        </div>
      </div>
    </div>
  )
}

export default ChatInput
