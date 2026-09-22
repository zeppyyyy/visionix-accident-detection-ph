import { useState } from 'react'

export type Layout = 'grid' | 'single' | 'wide'

export const COLS: Record<Layout, number> = {
  grid: 2,
  single: 1,
  wide: 3,
}

export const useMonitoringLayout = () => {
  const [layout, setLayout] = useState<Layout>('grid')
  return { layout, setLayout, cols: COLS[layout] }
}
