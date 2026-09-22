import type { ReactNode } from 'react'

interface DashCardProps {
  title:      string
  badge?:     number
  action?:    string
  onAction?:  () => void
  className?: string
  children?:  ReactNode
}

export const DashCard = ({ title, badge, action, onAction, className = '', children }: DashCardProps) => (
  <div className={`bg-white rounded-xl flex flex-col border border-gray-100 shadow-[0_1px_3px_rgba(0,0,0,0.05),0_1px_2px_rgba(0,0,0,0.03)] min-h-0 overflow-hidden ${className}`}>
    <div className="flex items-center justify-between px-4 pt-3.5 pb-2.5 shrink-0 border-b border-gray-50">
      <div className="flex items-center gap-2">
        <span className="text-xs font-semibold text-gray-500 uppercase tracking-[0.05em]">{title}</span>
        {badge !== undefined && badge > 0 && (
          <span className="text-[10px] font-bold text-white bg-red-500 px-1.5 py-0.5 rounded-full leading-none">
            {badge}
          </span>
        )}
      </div>
      {action && (
        <button
          type="button"
          onClick={onAction}
          className="text-[10px] font-medium text-gray-400 hover:text-gray-600 transition-colors"
        >
          {action}
        </button>
      )}
    </div>
    <div className="flex-1 flex flex-col px-3 py-3 min-h-0 overflow-hidden">
      {children}
    </div>
  </div>
)

export default DashCard
