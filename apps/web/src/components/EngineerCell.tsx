import { User } from 'lucide-react'

type Props = { engineer: { name: string; initials: string } | null }

// Avatar ช่าง: อักษรย่อ 2 ตัว ถ้ายังไม่มีช่างใช้วงเส้นประกับไอคอน user
export const EngineerCell = ({ engineer }: Props) => (
  <span className="inline-flex items-center gap-2 whitespace-nowrap">
    {engineer ? (
      <>
        <span
          aria-hidden="true"
          className="inline-grid size-6.5 shrink-0 place-items-center rounded-full bg-avatar text-2xs font-semibold"
        >
          {engineer.initials}
        </span>
        {engineer.name}
      </>
    ) : (
      <>
        <span className="inline-grid size-6.5 shrink-0 place-items-center rounded-full border border-dashed border-line-strong text-ink-3">
          <User aria-hidden="true" className="size-3.5" />
        </span>
        <span className="text-ink-2">ยังไม่มีช่าง</span>
      </>
    )}
  </span>
)
