import { describe, expect, it } from 'vitest'
import { seedReference, seedTickets } from '../../db/seed'
import { createTestDb, TEST_NOW } from '../../db/test-utils'
import { nextTicketCode } from './ticket-code'
import { createTicket } from './ticket-service'

describe('เลข Ticket เมื่อเกิน 3 หลัก', () => {
  it('มี ND-1 ถึง ND-1000 แล้วสร้าง Ticket ใหม่ได้ ND-1001', async () => {
    const db = createTestDb()
    await seedReference(db)
    await seedTickets(
      db,
      Array.from({ length: 1000 }, (_, i) => ({
        code: `ND-${i + 1}`,
        customerId: 'cus-vejthara',
        contractId: 'ma-2569-014',
        title: `Ticket ${i + 1}`,
        priority: 3,
        reportedAgo: 10
      })),
      TEST_NOW
    )

    expect(await nextTicketCode(db)).toBe('ND-1001')

    const ticket = await createTicket(
      db,
      {
        customerId: 'cus-vejthara',
        contractId: 'ma-2569-014',
        title: 'เครื่องพิมพ์ห้องจ่ายยาไม่พิมพ์',
        priority: 3,
        channel: 'phone',
        requiresOnsite: false
      },
      TEST_NOW
    )

    expect(ticket.code).toBe('ND-1001')
  })
})
