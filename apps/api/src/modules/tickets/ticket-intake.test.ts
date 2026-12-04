import { eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../app'
import type { Db } from '../../db/client'
import { contracts, ticketEvents, tickets } from '../../db/schema'
import { seedReference, seedTickets } from '../../db/seed'
import { createTestDb, seedBasic, TEST_NOW } from '../../db/test-utils'
import { nextTicketCode } from './ticket-code'

const valid = {
  customerId: 'cus-vejthara',
  contractId: 'ma-2569-014',
  title: 'เครื่องพิมพ์ห้องจ่ายยาไม่พิมพ์',
  priority: 3,
  channel: 'email',
  requiresOnsite: true
}

let db: Db

beforeEach(async () => {
  db = createTestDb()
  await seedBasic(db)
})

const post = (body: unknown, now = TEST_NOW) =>
  createApp({ db, now: () => now }).request('/api/tickets', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body)
  })

const countTickets = async () => (await db.select().from(tickets)).length

describe('AC-1 POST /api/tickets รับข้อมูล', () => {
  it('ตอบ 201 และบันทึกค่าที่ส่งมา', async () => {
    const res = await post(valid)

    expect(res.status).toBe(201)
    const body = await res.json()
    expect(body).toMatchObject({ ...valid, contract: { tier: 'premium' } })
    const [saved] = await db.select().from(tickets).where(eq(tickets.code, body.code))
    expect(saved?.channel).toBe('email')
  })

  it.each(['phone', 'email', 'line', 'portal'])('รับช่องทาง %s', async (channel) => {
    expect((await post({ ...valid, channel })).status).toBe(201)
  })

  it.each([1, 4])('รับ priority %i', async (priority) => {
    expect((await post({ ...valid, priority })).status).toBe(201)
  })

  it('รับเรื่องยาว 200 ตัวอักษร', async () => {
    expect((await post({ ...valid, title: 'ก'.repeat(200) })).status).toBe(201)
  })

  it.each([
    ['ไม่ส่ง customerId', { customerId: undefined }, 'ต้องเลือกลูกค้า'],
    ['customerId ผิดชนิด', { customerId: 1 }, 'ต้องเลือกลูกค้า'],
    ['ไม่ส่ง contractId', { contractId: undefined }, 'ต้องเลือกสัญญา'],
    ['ไม่ส่ง title', { title: undefined }, 'ต้องระบุเรื่อง'],
    ['title มีแต่ช่องว่าง', { title: '   ' }, 'ต้องระบุเรื่อง'],
    ['title ยาว 201', { title: 'ก'.repeat(201) }, 'เรื่องยาวเกิน 200 ตัวอักษร'],
    ['ไม่ส่ง priority', { priority: undefined }, 'ต้องเลือกระดับความสำคัญ 1-4'],
    ['priority 0', { priority: 0 }, 'ต้องเลือกระดับความสำคัญ 1-4'],
    ['priority 5', { priority: 5 }, 'ต้องเลือกระดับความสำคัญ 1-4'],
    ['priority 1.5', { priority: 1.5 }, 'ต้องเลือกระดับความสำคัญ 1-4'],
    ['priority เป็นข้อความ', { priority: '2' }, 'ต้องเลือกระดับความสำคัญ 1-4'],
    ['ไม่ส่ง channel', { channel: undefined }, 'ต้องเลือกช่องทางที่แจ้ง'],
    ['channel นอกรายการ', { channel: 'fax' }, 'ต้องเลือกช่องทางที่แจ้ง'],
    ['requiresOnsite ผิดชนิด', { requiresOnsite: 'yes' }, 'ต้องระบุว่าต้องไปหน้างานหรือไม่']
  ])('ตอบ 400 ภาษาไทย: %s', async (_name, override, message) => {
    const res = await post({ ...valid, ...override })

    expect(res.status).toBe(400)
    const body = await res.json()
    expect(body.error.code).toBe('VALIDATION_ERROR')
    expect(body.error.message).toContain(message)
  })

  it('JSON เสียตอบ 400 INVALID_JSON', async () => {
    const res = await post('{ไม่ใช่ json')

    expect(res.status).toBe(400)
    expect((await res.json()).error.code).toBe('INVALID_JSON')
  })
})

describe('AC-2 สัญญาต้องเป็นของลูกค้าและยังไม่สิ้นสุด', () => {
  const expectRejected = async (body: unknown, code: string, message: string) => {
    const before = await countTickets()
    const res = await post(body)

    expect(res.status).toBe(422)
    expect(await res.json()).toEqual({ error: { code, message } })
    expect(await countTickets()).toBe(before)
  }

  it('สัญญาสิ้นสุดแล้ว', async () => {
    await expectRejected(
      { ...valid, customerId: 'cus-pruksa-foods', contractId: 'ma-2568-031' },
      'CONTRACT_EXPIRED',
      'บันทึกไม่ได้ สัญญา MA-2568-031 สิ้นสุดแล้วเมื่อ 30 ก.ย. 2569 เลือกสัญญาที่ยังใช้งานอยู่ หรือแจ้งผู้ดูแลลูกค้า'
    )
  })

  it('สัญญาเป็นของลูกค้ารายอื่น', async () => {
    await expectRejected(
      { ...valid, contractId: 'ma-2569-003' },
      'CONTRACT_CUSTOMER_MISMATCH',
      'บันทึกไม่ได้ สัญญา MA-2569-003 ไม่ใช่ของลูกค้าที่เลือก เลือกสัญญาของลูกค้ารายนี้'
    )
  })

  it('ไม่มีสัญญานี้', async () => {
    await expectRejected(
      { ...valid, contractId: 'ma-none' },
      'CONTRACT_NOT_FOUND',
      'บันทึกไม่ได้ ไม่พบสัญญาที่เลือก เลือกสัญญาใหม่อีกครั้ง'
    )
  })

  it('สัญญายังไม่ถึงวันเริ่ม', async () => {
    await db
      .update(contracts)
      .set({ startDate: '2027-01-01' })
      .where(eq(contracts.id, 'ma-2569-014'))

    await expectRejected(
      valid,
      'CONTRACT_NOT_STARTED',
      'บันทึกไม่ได้ สัญญา MA-2569-014 จะเริ่มใช้ 1 ม.ค. 2570 เลือกสัญญาที่ใช้งานอยู่ หรือแจ้งผู้ดูแลลูกค้า'
    )
  })

  it('siteId เป็นของลูกค้ารายอื่น', async () => {
    await expectRejected(
      { ...valid, siteId: 'site-napalai-bangna' },
      'SITE_CUSTOMER_MISMATCH',
      'บันทึกไม่ได้ หน้างานไม่ใช่ของลูกค้าที่เลือก เลือกหน้างานใหม่'
    )
  })

  // ma-2569-003: 1 ม.ค. 2569 ถึง 31 ธ.ค. 2569 (เวลาไทย)
  it.each([
    ['วันสิ้นสุด 23:59 น.', '2026-12-31T16:59:00Z', 201],
    ['พ้นวันสิ้นสุด 00:00 น.', '2026-12-31T17:00:00Z', 422],
    ['วันเริ่ม 00:00 น.', '2025-12-31T17:00:00Z', 201],
    ['ก่อนวันเริ่ม 23:59 น.', '2025-12-31T16:59:00Z', 422]
  ])('ขอบวันที่เวลาไทย: %s', async (_name, now, status) => {
    const body = { ...valid, customerId: 'cus-napalai-logis', contractId: 'ma-2569-003' }

    expect((await post(body, new Date(now))).status).toBe(status)
  })
})

describe('AC-3 เลข Ticket สถานะ และเวลารับแจ้ง', () => {
  const dbWithCodes = async (codes: string[]) => {
    db = createTestDb()
    await seedReference(db)
    await seedTickets(
      db,
      codes.map((code) => ({
        code,
        customerId: 'cus-vejthara',
        contractId: 'ma-2569-014',
        title: code,
        priority: 3,
        reportedAgo: 10
      })),
      TEST_NOW
    )
  }

  it('เลข ND-<ตัวเลข> ต่อจากเลขล่าสุด สถานะ new บันทึก reportedAt และเหตุการณ์', async () => {
    const body = await (await post(valid)).json()

    expect(body).toMatchObject({
      code: 'ND-2045',
      status: 'new',
      reportedAt: TEST_NOW.toISOString()
    })
    const events = await db.select().from(ticketEvents).where(eq(ticketEvents.ticketId, body.id))
    expect(events.map((event) => event.body)).toEqual(['รับแจ้งเหตุ ND-2045'])
  })

  // docs/issues/001-duplicate-ticket-code.md
  it('มี ND-1 ถึง ND-1000 แล้วรับแจ้งได้ ND-1001', async () => {
    await dbWithCodes(Array.from({ length: 1000 }, (_, i) => `ND-${i + 1}`))

    expect(await nextTicketCode(db)).toBe('ND-1001')
    const res = await post(valid)
    expect(res.status).toBe(201)
    expect((await res.json()).code).toBe('ND-1001')
  })

  it.each([
    [['ND-9', 'ND-10'], 'ND-11'],
    [['ND-9999', 'ND-10000'], 'ND-10001']
  ])('เทียบเลขเป็นตัวเลข: %j ได้ %s', async (codes, expected) => {
    await dbWithCodes(codes)

    expect(await nextTicketCode(db)).toBe(expected)
  })

  it('สองคำขอพร้อมกันได้คนละเลข', async () => {
    const responses = await Promise.all([post(valid), post(valid)])

    expect(responses.map((res) => res.status)).toEqual([201, 201])
    const codes = await Promise.all(responses.map(async (res) => (await res.json()).code))
    expect(codes.sort()).toEqual(['ND-2045', 'ND-2046'])
  })
})
