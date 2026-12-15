import { CameraCard } from './CameraCard'

const DELAY_CLASSES = [
  'anim-delay-0', 'anim-delay-1', 'anim-delay-2',
  'anim-delay-3', 'anim-delay-4', 'anim-delay-5',
]

const delayClass = (i: number) => DELAY_CLASSES[Math.min(i, DELAY_CLASSES.length - 1)]

const COLS_CLASS: Record<number, string> = {
  1: 'grid-cols-1',
  2: 'grid-cols-2',
  3: 'grid-cols-3',
}

interface CameraGridProps {
  cameras:       string[]
  cols:          number
  onSelect?:     (name: string) => void
  streamUrlMap?: Record<string, string>
  labelMap?:     Record<string, string>
  statusMap?:    Record<string, string>
}

export const CameraGrid = ({ cameras, cols, onSelect, streamUrlMap, labelMap, statusMap }: CameraGridProps) => (
  <div className="flex-1 overflow-y-auto min-h-0 scrollbar-thin-minimal">
    <div
      key={`${cols}-${cameras.join(',')}`}
      className={`grid ${COLS_CLASS[cols] ?? 'grid-cols-2'} gap-2.5 pb-2`}
    >
      {cameras.map((name, i) => (
        <CameraCard
          key={name}
          name={name}
          delayClass={delayClass(i)}
          onSelect={onSelect}
          streamUrl={streamUrlMap?.[name]}
          label={labelMap?.[name]}
          isOnline={statusMap?.[name] !== 'offline'}
        />
      ))}
    </div>
  </div>
)

export default CameraGrid
