import type { SlaState, TicketListItem } from '../lib/api'
import { EngineerCell } from './EngineerCell'
import { SlaFuse } from './SlaFuse'
import { PriorityBars, StatusLabel, TierBadge } from './TicketBadges'

// เส้นซ้าย 3px แสดงเฉพาะ Ticket ที่เกินหรือใกล้เกิน SLA
const ROW_MARKS: Partial<Record<SlaState, string>> = {
  breach: 'shadow-[inset_3px_0_0_var(--color-sla-breach)]',
  risk: 'shadow-[inset_3px_0_0_var(--color-sla-risk)]'
}

export const TicketTable = ({ items }: { items: TicketListItem[] }) => (
  <div className="overflow-x-auto rounded-md border border-line bg-surface">
    <table className="w-full border-collapse text-left">
      <thead className="border-b border-line text-sm text-ink-2">
        <tr>
          <th className="w-[84px] px-3 py-2 font-medium">Ticket</th>
          <th className="px-3 py-2 font-medium">เรื่องและลูกค้า</th>
          <th className="w-[86px] px-3 py-2 font-medium">สัญญา</th>
          <th className="w-[76px] px-3 py-2 font-medium">ระดับ</th>
          <th className="w-[150px] px-3 py-2 font-medium">สถานะ</th>
          <th className="w-[150px] px-3 py-2 font-medium">ช่าง</th>
          <th className="w-[226px] px-3 py-2 font-medium">SLA ขั้นถัดไป</th>
        </tr>
      </thead>
      <tbody>
        {items.map((ticket) => (
          <tr
            key={ticket.id}
            className={`border-b border-line last:border-b-0 hover:bg-row-hover ${ROW_MARKS[ticket.sla.state] ?? ''}`}
          >
            <td className="px-3 py-3 text-sm whitespace-nowrap text-ink-2">{ticket.code}</td>
            <td className="px-3 py-3">
              <div className="font-medium">{ticket.title}</div>
              <div className="text-sm text-ink-2">{ticket.customer.name}</div>
            </td>
            <td className="px-3 py-3">
              <TierBadge tier={ticket.contract.tier} label={ticket.contract.tierLabel} />
            </td>
            <td className="px-3 py-3">
              <PriorityBars level={ticket.priority} />
            </td>
            <td className="px-3 py-3 whitespace-nowrap">
              <StatusLabel status={ticket.status} label={ticket.statusLabel} />
            </td>
            <td className="px-3 py-3">
              <EngineerCell engineer={ticket.engineer} />
            </td>
            <td className="px-3 py-3">
              <SlaFuse {...ticket.sla} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
)
