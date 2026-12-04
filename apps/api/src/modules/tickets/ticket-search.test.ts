import { beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../app'
import type { Db } from '../../db/client'
import { seedTickets } from '../../db/seed'
import { createTestDb, seedBasic, TEST_NOW } from '../../db/test-utils'

const allOpen = ['ND-2038', 'ND-2040', 'ND-2042', 'ND-2044', 'ND-2027']

describe('AC-4 GET /api/tickets ค้นหาและกรอง', () => {
  let db: Db

  beforeEach(async () => {
    db = createTestDb()
    await seedBasic(db)
  })

  const get = (query: string) =>
    createApp({ db, now: () => TEST_NOW }).request(`/api/tickets?${query}`)

  const codes = async (params: Record<string, string> = {}) => {
    const res = await get(new URLSearchParams(params).toString())
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.total).toBe(body.items.length)
    return body.items.map((item: { code: string }) => item.code)
  }

  const addTicket = (code: string, extra: { title?: string; status?: 'new' | 'resolved' }) =>
    seedTickets(
      db,
      [
        {
          code,
          customerId: 'cus-sriaksorn',
          contractId: 'ma-2569-021',
          title: extra.title ?? code,
          status: extra.status ?? 'new',
          priority: 3,
          reportedAgo: 24
        }
      ],
      TEST_NOW
    )

  it.each<[string, Record<string, string>, string[]]>([
    ['เลข Ticket', { q: 'ND-2042' }, ['ND-2042']],
    ['ตัวพิมพ์เล็ก', { q: 'nd-2042' }, ['ND-2042']],
    ['เรื่อง', { q: 'raid' }, ['ND-2038']],
    ['ชื่อลูกค้า', { q: 'เวชธารา' }, ['ND-2038', 'ND-2042']],
    ['เลขสัญญา', { q: 'ma-2569-014' }, ['ND-2038', 'ND-2042']],
    ['ช่องว่างหัวท้าย', { q: '  RAID  ' }, ['ND-2038']],
    ['ค่าว่างถือว่าไม่ส่ง', { q: ' ', status: '', tier: '', customerId: '' }, allOpen],
    ['ไม่พบ', { q: 'ไม่มีแน่นอน' }, []],
    ['status', { status: 'new' }, ['ND-2040']],
    ['tier', { tier: 'premium' }, ['ND-2038', 'ND-2042', 'ND-2044']],
    ['customerId', { customerId: 'cus-vejthara' }, ['ND-2038', 'ND-2042']],
    ['หลายตัวกรองพร้อมกัน', { q: 'VPN', tier: 'premium', status: 'in_progress' }, ['ND-2044']],
    ['ตัวกรองขัดกัน', { customerId: 'cus-vejthara', tier: 'basic' }, []],
    ['q ไม่ค้นใบที่ปิดแล้ว', { q: 'ND-2001' }, []],
    ['status=resolved', { status: 'resolved' }, ['ND-2001']]
  ])('%s', async (_name, params, expected) => {
    expect(await codes(params)).toEqual(expected)
  })

  it.each(['%', '_'])('%s เป็นตัวอักษรธรรมดา', async (symbol) => {
    expect(await codes({ q: symbol })).toEqual([])

    await addTicket('ND-3000', { title: `ดิสก์ ${symbol} เต็ม` })
    expect(await codes({ q: symbol })).toEqual(['ND-3000'])
  })

  it.each(['status=closed', 'tier=gold'])('ตอบ 400 เมื่อ %s', async (query) => {
    const res = await get(query)

    expect(res.status).toBe(400)
    expect((await res.json()).error.code).toBe('VALIDATION_ERROR')
  })

  it('เรียงเวลาที่เหลือน้อยไปมาก เกินเวลาอยู่บนสุด หยุดนับอยู่ท้าย', async () => {
    const body = await (await get('')).json()

    expect(body.items.map((item: { code: string }) => item.code)).toEqual(allOpen)
    expect(body.items[0].sla.remainingMinutes).toBeLessThan(0)
    expect(body.items.at(-1).sla.state).toBe('paused')
  })

  it('เวลาที่เหลือเท่ากันเรียงตามเลขแบบตัวเลข', async () => {
    // ทั้งสามใบเหมือน ND-2040 คือรับแจ้ง 24 นาทีก่อน สัญญา Standard
    await addTicket('ND-10000', {})
    await addTicket('ND-999', {})

    expect(await codes({ customerId: 'cus-sriaksorn' })).toEqual(['ND-999', 'ND-2040', 'ND-10000'])
  })

  it('ใบที่ปิดแล้วเรียงเลขใหม่ไปเก่า', async () => {
    await addTicket('ND-999', { status: 'resolved' })
    await addTicket('ND-10000', { status: 'resolved' })

    expect(await codes({ status: 'resolved' })).toEqual(['ND-10000', 'ND-2001', 'ND-999'])
  })
})
