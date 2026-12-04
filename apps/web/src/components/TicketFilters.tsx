import { Plus, Search } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { CONTRACT_TIERS, TIER_LABELS, type ContractTier, type Customer } from '../lib/api'

type TopBarProps = {
  query: string
  onQueryChange: (query: string) => void
  onNewTicket: () => void
}

const isTypingTarget = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))

/** แถบด้านบน: ช่องค้นหา (กด / เพื่อโฟกัส) และปุ่มรับแจ้งเหตุ */
export const TicketTopBar = ({ query, onQueryChange, onNewTicket }: TopBarProps) => {
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const focusSearch = (event: KeyboardEvent) => {
      // event.code รองรับแป้นไทย ซึ่งปุ่ม / พิมพ์เป็น ฝ
      const isSlash = event.key === '/' || (event.code === 'Slash' && !event.shiftKey)
      if (!isSlash || event.ctrlKey || event.metaKey || event.altKey) return
      if (isTypingTarget(event.target) || document.querySelector('dialog[open]')) return
      event.preventDefault()
      inputRef.current?.focus()
    }
    window.addEventListener('keydown', focusSearch)
    return () => window.removeEventListener('keydown', focusSearch)
  }, [])

  return (
    <header className="flex items-center gap-4 border-b border-line bg-surface px-8 py-3">
      <div
        role="search"
        className="flex max-w-[480px] flex-1 items-center gap-2 rounded-sm border border-line-strong bg-paper px-3 py-1.5 focus-within:ring-3 focus-within:ring-brand/35"
      >
        <Search aria-hidden="true" className="size-4 text-ink-2" />
        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          aria-label="ค้นหา Ticket"
          aria-keyshortcuts="/"
          placeholder="ค้นหาเลข Ticket, เรื่อง, ลูกค้า หรือเลขสัญญา"
          className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-ink-3 focus-visible:ring-0"
        />
        <kbd
          aria-hidden="true"
          className="rounded-sm border border-line-strong bg-surface px-1.5 font-sans text-xs text-ink-2"
        >
          /
        </kbd>
      </div>
      <button
        type="button"
        onClick={onNewTicket}
        className="inline-flex items-center gap-1.5 rounded-sm border border-brand bg-brand px-3.5 py-1.5 font-medium text-surface hover:bg-brand-hover"
      >
        <Plus aria-hidden="true" className="size-4" />
        รับแจ้งเหตุ
      </button>
    </header>
  )
}

type FiltersProps = {
  customers: Customer[]
  customerId: string
  tier: ContractTier | ''
  onCustomerChange: (customerId: string) => void
  onTierChange: (tier: ContractTier | '') => void
}

const selectClass =
  'rounded-sm border border-line-strong bg-surface px-2.5 py-1 text-sm hover:bg-paper'

export const TicketFilters = (props: FiltersProps) => (
  <div className="flex flex-wrap items-center gap-2">
    <select
      aria-label="กรองตามลูกค้า"
      className={selectClass}
      value={props.customerId}
      onChange={(event) => props.onCustomerChange(event.target.value)}
    >
      <option value="">ลูกค้า: ทั้งหมด</option>
      {props.customers.map((customer) => (
        <option key={customer.id} value={customer.id}>
          ลูกค้า: {customer.name}
        </option>
      ))}
    </select>
    <select
      aria-label="กรองตามระดับสัญญา"
      className={selectClass}
      value={props.tier}
      onChange={(event) =>
        props.onTierChange(CONTRACT_TIERS.find((tier) => tier === event.target.value) ?? '')
      }
    >
      <option value="">สัญญา: ทั้งหมด</option>
      {CONTRACT_TIERS.map((tier) => (
        <option key={tier} value={tier}>
          สัญญา: {TIER_LABELS[tier]}
        </option>
      ))}
    </select>
    <span className="ml-auto text-sm text-ink-2">เรียงตาม: เวลาที่เหลือของ SLA (น้อยไปมาก)</span>
  </div>
)
