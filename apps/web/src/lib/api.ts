// ชนิดข้อมูลและตัวช่วยเรียก NovaDesk API (Vite ส่งต่อ /api ไปที่พอร์ต 3000)

export const CONTRACT_TIERS = ['premium', 'standard', 'basic'] as const
export type ContractTier = (typeof CONTRACT_TIERS)[number]
export const TIER_LABELS: Record<ContractTier, string> = {
  premium: 'Premium',
  standard: 'Standard',
  basic: 'Basic'
}
export const TICKET_CHANNELS = ['phone', 'email', 'line', 'portal'] as const
export type TicketChannel = (typeof TICKET_CHANNELS)[number]
export type Customer = { id: string; name: string }
export type Contract = { id: string; number: string; tier: ContractTier; endDate: string }
export type TicketStatus =
  'new' | 'acknowledged' | 'in_progress' | 'en_route' | 'waiting_customer' | 'resolved'
export type SlaState = 'ok' | 'risk' | 'breach' | 'paused'

export type TicketListItem = {
  id: number
  code: string
  title: string
  priority: 1 | 2 | 3 | 4
  status: TicketStatus
  statusLabel: string
  requiresOnsite: boolean
  customer: { id: string; name: string }
  contract: { id: string; number: string; tier: ContractTier; tierLabel: string }
  engineer: { id: string; name: string; initials: string } | null
  sla: { state: SlaState; label: string; target: string; usedPercent: number }
}

type ApiError = { error: { code: string; message: string } }

export const getJson = async <T>(path: string, signal?: AbortSignal): Promise<T> => {
  const res = await fetch(path, { signal })
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as ApiError | null
    throw new Error(body?.error.message ?? `เรียก ${path} ไม่สำเร็จ (${res.status})`)
  }
  return (await res.json()) as T
}

export const postJson = async <T>(path: string, body: unknown): Promise<T> => {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  }).catch(() => {
    throw new Error('เชื่อมต่อระบบไม่ได้ ตรวจเครือข่ายแล้วลองอีกครั้ง')
  })
  if (!res.ok) {
    const error = (await res.json().catch(() => null)) as ApiError | null
    throw new Error(error?.error.message ?? `บันทึกไม่สำเร็จ (${res.status}) ลองใหม่อีกครั้ง`)
  }
  return (await res.json()) as T
}
