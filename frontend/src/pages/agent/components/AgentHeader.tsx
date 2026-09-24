import { DeleteOutlineOutlined } from '@mui/icons-material'

interface AgentHeaderProps {
  onClear:      () => void
  messageCount: number
}

export const AgentHeader = ({ onClear, messageCount }: AgentHeaderProps) => (
  <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-100 shrink-0">

    <div className="flex items-center gap-3">
      <div className="relative shrink-0">
        <div className="w-8 h-8 rounded-xl bg-[#008080]/10 border border-[#008080]/15 flex items-center justify-center overflow-hidden">
          <img src="/rescute.png" alt="ResCute" className="w-6 h-6 object-contain" />
        </div>
        <span className="absolute -bottom-px -right-px w-2.5 h-2.5 rounded-full bg-emerald-400 border-2 border-white" />
      </div>
      <div>
        <span className="text-sm font-semibold text-gray-900 tracking-tight">ResCute</span>
        <p className="text-gray-400 text-[10px] mt-px">Visionix Intelligence Engine</p>
      </div>
    </div>

    {messageCount > 0 && (
      <button
        type="button"
        title="Clear conversation"
        onClick={onClear}
        className="flex items-center gap-1.5 text-gray-400 hover:text-gray-600 text-xs px-3 py-1.5 rounded-lg hover:bg-gray-50 border border-gray-100 transition-all"
      >
        <DeleteOutlineOutlined style={{ fontSize: 14 }} />
        Clear
      </button>
    )}
  </div>
)

export default AgentHeader
