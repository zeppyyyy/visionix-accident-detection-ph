import {
  ReportProblemOutlined,
  VideocamOutlined,
  MapOutlined,
  AssessmentOutlined,
  ArrowForwardOutlined,
} from '@mui/icons-material'
import type { SvgIconComponent } from '@mui/icons-material'
import { SUGGESTED_PROMPTS } from '../data'
import { ChatInput } from './ChatInput'

const PRIMARY_IDS = ['1', '2', '4', '5']

const ICON_MAP: Record<string, SvgIconComponent> = {
  '1': ReportProblemOutlined,
  '2': VideocamOutlined,
  '4': MapOutlined,
  '5': AssessmentOutlined,
}

interface SuggestedPromptsProps {
  onSend: (query: string) => void
}

export const SuggestedPrompts = ({ onSend }: SuggestedPromptsProps) => {
  const primary = SUGGESTED_PROMPTS.filter((p) => PRIMARY_IDS.includes(p.id))

  return (
    <div className="flex-1 flex flex-col items-center justify-center overflow-y-auto scrollbar-thin-minimal px-6 pb-8">

      {/* Greeting */}
      <div className="w-full max-w-2xl text-center mb-6">
        <h1 className="text-4xl font-bold text-gray-900 tracking-tight mb-2">
          Hello, Visionix User
        </h1>
        <p className="text-2xl text-gray-400 italic mb-2">
          Let's make your work easier.
        </p>
        <p className="text-sm text-gray-400">
          Your AI assistant for cameras, incidents, zones, reports, and system insights.
        </p>
      </div>

      {/* Input */}
      <div className="w-full max-w-2xl mb-5">
        <ChatInput onSend={onSend} disabled={false} />
      </div>

      {/* Suggestion cards — 4 in a row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 w-full max-w-2xl">
        {primary.map((prompt) => {
          const Icon = ICON_MAP[prompt.id]
          return (
            <button
              key={prompt.id}
              type="button"
              onClick={() => onSend(prompt.query)}
              className="flex flex-col items-start gap-2 p-4 text-left bg-white rounded-2xl
                border border-white/60
                shadow-[0_1px_4px_rgba(0,0,0,0.06)]
                hover:shadow-[0_6px_20px_rgba(0,0,0,0.10)] hover:-translate-y-0.5
                transition-all duration-200 group"
            >
              {/* Lime-green icon box */}
              <div className="w-9 h-9 rounded-xl bg-[#008080] flex items-center justify-center shrink-0
                group-hover:scale-105 transition-transform duration-200">
                <Icon style={{ fontSize: 18 }} className="text-white" />
              </div>

              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-gray-900 leading-tight">{prompt.label}</p>
                <p className="text-xs text-gray-400 mt-1 leading-snug">{prompt.description}</p>
              </div>

              <ArrowForwardOutlined style={{ fontSize: 16 }} className="text-gray-400 mt-1 self-end" />
            </button>
          )
        })}
      </div>

    </div>
  )
}

export default SuggestedPrompts
