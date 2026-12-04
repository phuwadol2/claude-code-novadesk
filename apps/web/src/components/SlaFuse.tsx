import type { CSSProperties } from 'react'
import type { SlaState } from '../lib/api'

type Props = { state: SlaState; usedPercent: number; label: string; target: string }

// SLA Fuse: สัดส่วนเวลาที่ใช้ไปของขั้นถัดไป ต้องมีข้อความกำกับเสมอ (design.md หัวข้อ 4)
export const SlaFuse = ({ state, usedPercent, label, target }: Props) => (
  <div className="fuse" data-state={state} style={{ '--used': usedPercent } as CSSProperties}>
    <div aria-hidden="true" className="fuse-track">
      <div className="fuse-fill" />
    </div>
    <div className="fuse-label">
      <strong>{label}</strong>
      <span>{target}</span>
    </div>
  </div>
)
