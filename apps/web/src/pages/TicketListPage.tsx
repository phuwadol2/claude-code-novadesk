import { useEffect, useState } from 'react'
import { NewTicketDialog } from '../components/NewTicketDialog'
import { TicketFilters, TicketTopBar } from '../components/TicketFilters'
import { TicketTable } from '../components/TicketTable'
import { getJson, type ContractTier, type Customer, type TicketListItem } from '../lib/api'

type State =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; items: TicketListItem[] }

const SEARCH_DELAY_MS = 300
const TOAST_MS = 5000

export const TicketListPage = () => {
  const [state, setState] = useState<State>({ kind: 'loading' })
  const [query, setQuery] = useState('')
  const [search, setSearch] = useState('')
  const [customerId, setCustomerId] = useState('')
  const [tier, setTier] = useState<ContractTier | ''>('')
  const [customers, setCustomers] = useState<Customer[]>([])
  const [creating, setCreating] = useState(false)
  const [reloadCount, setReloadCount] = useState(0)
  const [toast, setToast] = useState<string | null>(null)
  // ใบที่เพิ่งรับแจ้ง ตรึงไว้บนสุดจนกว่าจะโหลดหน้าใหม่
  const [pinnedCode, setPinnedCode] = useState<string | null>(null)

  useEffect(() => {
    const timer = setTimeout(() => setSearch(query.trim()), SEARCH_DELAY_MS)
    return () => clearTimeout(timer)
  }, [query])

  useEffect(() => {
    const controller = new AbortController()
    getJson<{ items: Customer[] }>('/api/customers', controller.signal)
      .then((data) => setCustomers(data.items))
      // ถ้า API ล่ม รายการ Ticket จะแสดง Error ให้เห็นอยู่แล้ว
      .catch(() => undefined)
    return () => controller.abort()
  }, [reloadCount])

  useEffect(() => {
    const controller = new AbortController()
    const params = new URLSearchParams({ q: search, customerId, tier })
    getJson<{ items: TicketListItem[] }>(`/api/tickets?${params}`, controller.signal)
      .then((data) => setState({ kind: 'ready', items: data.items }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        const message = error instanceof Error ? error.message : 'โหลดรายการ Ticket ไม่สำเร็จ'
        setState({ kind: 'error', message })
      })
    return () => controller.abort()
  }, [search, customerId, tier, reloadCount])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), TOAST_MS)
    return () => clearTimeout(timer)
  }, [toast])

  const filtered = Boolean(search || customerId || tier)

  return (
    <>
      <TicketTopBar query={query} onQueryChange={setQuery} onNewTicket={() => setCreating(true)} />

      <section className="grid gap-3 px-8 pt-6 pb-8">
        <header>
          <h1 className="text-xl font-semibold">คิวงาน</h1>
          <p className="text-sm text-ink-2">
            Ticket ที่ยังไม่ปิด{state.kind === 'ready' && ` ${state.items.length} รายการ`}{' '}
            เรียงตามเวลาที่เหลือของ SLA ขั้นถัดไป
          </p>
        </header>

        <TicketFilters
          customers={customers}
          customerId={customerId}
          tier={tier}
          onCustomerChange={setCustomerId}
          onTierChange={setTier}
        />

        {state.kind === 'loading' && <p className="text-ink-2">กำลังโหลดรายการ Ticket...</p>}

        {state.kind === 'error' && (
          <p role="alert" className="rounded-md border border-line bg-surface px-4 py-3">
            {state.message} ตรวจว่า API ทำงานอยู่ (npm run dev) แล้วโหลดหน้านี้อีกครั้ง
          </p>
        )}

        {state.kind === 'ready' &&
          (state.items.length > 0 ? (
            // sort คงลำดับเดิมของแถวอื่นไว้ (เรียงตาม SLA จาก API)
            <TicketTable
              items={[...state.items].sort(
                (a, b) => Number(b.code === pinnedCode) - Number(a.code === pinnedCode)
              )}
            />
          ) : (
            <p className="rounded-md border border-line bg-surface px-4 py-3 text-ink-2">
              {filtered ? 'ไม่พบ Ticket ที่ตรงกับการค้นหา ลองคำค้นอื่นหรือล้างตัวกรอง' : 'ไม่มี Ticket ที่ยังไม่ปิด'}
            </p>
          ))}
      </section>

      {creating && (
        <NewTicketDialog
          customers={customers}
          onClose={() => setCreating(false)}
          onCreated={(code) => {
            setToast(`รับแจ้งเหตุแล้ว ${code}`)
            setPinnedCode(code)
            setReloadCount((count) => count + 1)
          }}
        />
      )}

      <div role="status" className="fixed right-6 bottom-6">
        {toast && <p className="rounded-md bg-ink px-4 py-2.5 text-surface">{toast}</p>}
      </div>
    </>
  )
}
