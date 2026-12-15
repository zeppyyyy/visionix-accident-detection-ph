// frontend/src/components/ui/Card.tsx
import type { CSSProperties, ReactNode } from 'react'

interface CardProps {
  children:  ReactNode
  padded?:   boolean
  className?: string
  style?:    CSSProperties
}

export const Card = ({ children, padded = true, className = '', style }: CardProps) => (
  <div
    className={`bg-white rounded-2xl border border-gray-100 shadow-sm ${
      padded ? 'p-4 sm:p-5' : ''
    } ${className}`}
    style={style}
  >
    {children}
  </div>
)

export default Card
