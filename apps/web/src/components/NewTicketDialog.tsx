import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import {
  getJson,
  postJson,
  TICKET_CHANNELS,
  TIER_LABELS,
  type Contract,
  type Customer,
  type TicketChannel
} from '../lib/api'

type Props = {
  customers: Customer[]
  onClose: () => void
  onCreated: (code: string) => void
}

const CHANNEL_LABELS: Record<TicketChannel, string> = {
  phone: 'โทรศัพท์',
  email: 'อีเมล',
  line: 'LINE',
  portal: 'พอร์ทัลลูกค้า'
}

const PRIORITIES = [
  { value: '1', label: 'P1 วิกฤต' },
  { value: '2', label: 'P2 สูง' },
  { value: '3', label: 'P3 ปานกลาง' },
  { value: '4', label: 'P4 คำขอบริการ' }
]

const thaiDate = new Intl.DateTimeFormat('th-TH', {
  timeZone: 'Asia/Bangkok',
  year: 'numeric',
  month: 'short',
  day: 'numeric'
})

const formatDate = (date: string) => thaiDate.format(new Date(`${date}T00:00:00+07:00`))

const EMPTY_FORM = {
  customerId: '',
  contractId: '',
  title: '',
  priority: '',
  channel: '',
  requiresOnsite: false
}

/** ข้อความของช่องแรกที่ยังไม่ได้กรอก */
const missingField = (form: typeof EMPTY_FORM) => {
  if (!form.customerId) return 'ต้องเลือกลูกค้า'
  if (!form.contractId) return 'ต้องเลือกสัญญา'
  if (!form.title.trim()) return 'ต้องระบุเรื่อง'
  if (!form.priority) return 'ต้องเลือกระดับความสำคัญ'
  if (!form.channel) return 'ต้องเลือกช่องทางที่แจ้ง'
  return null
}

const fieldClass =
  'w-full rounded-sm border border-line-strong bg-surface px-3 py-1.5 disabled:bg-paper disabled:text-ink-2'

const Field = ({ label, children }: { label: string; children: ReactNode }) => (
  <label className="grid gap-1">
    <span className="text-sm text-ink-2">{label}</span>
    {children}
  </label>
)

export const NewTicketDialog = ({ customers, onClose, onCreated }: Props) => {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [loaded, setLoaded] = useState<{ customerId: string; items: Contract[] } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!dialogRef.current?.open) dialogRef.current?.showModal()
  }, [])

  // แสดงเฉพาะสัญญาของลูกค้าที่เลือกอยู่ ระหว่างรอโหลดของรายใหม่จะว่าง
  const contracts = loaded?.customerId === form.customerId ? loaded.items : []

  useEffect(() => {
    const customerId = form.customerId
    if (!customerId) return
    const controller = new AbortController()
    const params = new URLSearchParams({ customerId })
    getJson<{ items: Contract[] }>(`/api/contracts?${params}`, controller.signal)
      .then((data) => setLoaded({ customerId, items: data.items }))
      .catch(() => {
        if (!controller.signal.aborted) setError('โหลดสัญญาไม่สำเร็จ เลือกลูกค้าอีกครั้ง')
      })
    return () => controller.abort()
  }, [form.customerId])

  const update = (changes: Partial<typeof EMPTY_FORM>) => {
    setError(null)
    setForm((current) => ({ ...current, ...changes }))
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const missing = missingField(form)
    if (missing) {
      setError(missing)
      return
    }
    setSaving(true)
    setError(null)
    try {
      const ticket = await postJson<{ code: string }>('/api/tickets', {
        ...form,
        priority: Number(form.priority)
      })
      onCreated(ticket.code)
      dialogRef.current?.close()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง')
      setSaving(false)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onCancel={(event) => {
        if (saving) event.preventDefault()
      }}
      aria-labelledby="new-ticket-title"
      className="m-auto w-[480px] rounded-md border border-line bg-surface p-0 text-ink backdrop:bg-ink/40"
    >
      <form noValidate onSubmit={submit} className="grid gap-3 p-5">
        <h2 id="new-ticket-title" className="text-lg font-semibold">
          รับแจ้งเหตุ
        </h2>

        <Field label="ลูกค้า">
          <select
            required
            className={fieldClass}
            value={form.customerId}
            onChange={(event) => update({ customerId: event.target.value, contractId: '' })}
          >
            <option value="">เลือกลูกค้า</option>
            {customers.map((customer) => (
              <option key={customer.id} value={customer.id}>
                {customer.name}
              </option>
            ))}
          </select>
        </Field>

        <Field label="สัญญา">
          <select
            required
            className={fieldClass}
            value={form.contractId}
            disabled={!form.customerId}
            onChange={(event) => update({ contractId: event.target.value })}
          >
            <option value="">{form.customerId ? 'เลือกสัญญา' : 'เลือกลูกค้าก่อน'}</option>
            {contracts.map((contract) => (
              <option key={contract.id} value={contract.id}>
                {`${contract.number} ${TIER_LABELS[contract.tier]} สิ้นสุด ${formatDate(contract.endDate)}`}
              </option>
            ))}
          </select>
        </Field>

        <Field label="เรื่อง">
          <input
            required
            maxLength={200}
            className={fieldClass}
            value={form.title}
            onChange={(event) => update({ title: event.target.value })}
          />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="ระดับความสำคัญ">
            <select
              required
              className={fieldClass}
              value={form.priority}
              onChange={(event) => update({ priority: event.target.value })}
            >
              <option value="">เลือกระดับ</option>
              {PRIORITIES.map((priority) => (
                <option key={priority.value} value={priority.value}>
                  {priority.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="ช่องทางแจ้ง">
            <select
              required
              className={fieldClass}
              value={form.channel}
              onChange={(event) => update({ channel: event.target.value })}
            >
              <option value="">เลือกช่องทาง</option>
              {TICKET_CHANNELS.map((channel) => (
                <option key={channel} value={channel}>
                  {CHANNEL_LABELS[channel]}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            className="size-4 accent-brand"
            checked={form.requiresOnsite}
            onChange={(event) => update({ requiresOnsite: event.target.checked })}
          />
          ต้องไปหน้างาน
        </label>

        {error && (
          <p role="alert" className="rounded-sm border border-line-strong bg-paper px-3 py-2">
            {error}
          </p>
        )}

        <div className="mt-2 flex justify-end gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={() => dialogRef.current?.close()}
            className="rounded-sm border border-line-strong bg-surface px-3.5 py-1.5 hover:bg-paper"
          >
            ยกเลิก
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-sm border border-brand bg-brand px-3.5 py-1.5 font-medium text-surface hover:bg-brand-hover disabled:opacity-60"
          >
            {saving ? 'กำลังบันทึก...' : 'รับแจ้งเหตุ'}
          </button>
        </div>
      </form>
    </dialog>
  )
}
