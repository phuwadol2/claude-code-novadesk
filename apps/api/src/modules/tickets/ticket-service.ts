import { and, asc, eq, ne, or, sql, type AnyColumn } from 'drizzle-orm'
import type { Db } from '../../db/client'
import {
  contracts,
  customers,
  engineers,
  sites,
  ticketEvents,
  tickets,
  type NewTicket
} from '../../db/schema'
import { notFound, unprocessable } from '../../lib/errors'
import { calcSla } from '../../legacy/sla'
import { formatThaiDate, toTicketRow } from '../../legacy/ticket-utils'
import { isContractActive, thaiDateOf } from '../contracts/contract-service'
import { nextTicketCode } from './ticket-code'
import type { CreateTicketInput, ListTicketsQuery } from './ticket-schema'
import { sortTickets } from './ticket-sort'

const ticketRows = (db: Db) =>
  db
    .select({ ticket: tickets, customer: customers, contract: contracts, engineer: engineers })
    .from(tickets)
    .innerJoin(customers, eq(tickets.customerId, customers.id))
    .innerJoin(contracts, eq(tickets.contractId, contracts.id))
    .leftJoin(engineers, eq(tickets.engineerId, engineers.id))

/** ค้นข้อความบางส่วนด้วย instr เพื่อให้ % และ _ เป็นตัวอักษรธรรมดา */
const contains = (column: AnyColumn, text: string) =>
  sql`instr(lower(${column}), lower(${text})) > 0`

/** รายการ Ticket ตามตัวกรอง ไม่ระบุ status คือเฉพาะที่ยังไม่ปิด (ยังใช้ legacy/ticket-utils ประกอบแถว) */
export const listTickets = async (db: Db, filter: ListTicketsQuery, now: Date) => {
  const { q, status, tier, customerId } = filter
  const rows = await ticketRows(db).where(
    and(
      status ? eq(tickets.status, status) : ne(tickets.status, 'resolved'),
      tier ? eq(contracts.tier, tier) : undefined,
      customerId ? eq(tickets.customerId, customerId) : undefined,
      q
        ? or(
            contains(tickets.code, q),
            contains(tickets.title, q),
            contains(customers.name, q),
            contains(contracts.number, q)
          )
        : undefined
    )
  )
  return sortTickets(rows.map((row) => toTicketRow(row, now)))
}

const rejected = (code: string, reason: string) => unprocessable(code, `บันทึกไม่ได้ ${reason}`)

/** สัญญาต้องมีอยู่ เป็นของลูกค้า และใช้งานได้ในวันนี้ตามเวลาไทย */
const findUsableContract = async (db: Db, input: CreateTicketInput, now: Date) => {
  const [contract] = await db.select().from(contracts).where(eq(contracts.id, input.contractId))
  if (!contract) {
    throw rejected('CONTRACT_NOT_FOUND', 'ไม่พบสัญญาที่เลือก เลือกสัญญาใหม่อีกครั้ง')
  }
  if (contract.customerId !== input.customerId) {
    throw rejected(
      'CONTRACT_CUSTOMER_MISMATCH',
      `สัญญา ${contract.number} ไม่ใช่ของลูกค้าที่เลือก เลือกสัญญาของลูกค้ารายนี้`
    )
  }

  const today = thaiDateOf(now)
  if (isContractActive(contract, today)) return contract

  if (today > contract.endDate) {
    const ended = formatThaiDate(contract.endDate)
    throw rejected(
      'CONTRACT_EXPIRED',
      `สัญญา ${contract.number} สิ้นสุดแล้วเมื่อ ${ended} เลือกสัญญาที่ยังใช้งานอยู่ หรือแจ้งผู้ดูแลลูกค้า`
    )
  }
  const starts = formatThaiDate(contract.startDate)
  throw rejected(
    'CONTRACT_NOT_STARTED',
    `สัญญา ${contract.number} จะเริ่มใช้ ${starts} เลือกสัญญาที่ใช้งานอยู่ หรือแจ้งผู้ดูแลลูกค้า`
  )
}

const assertSiteOfCustomer = async (db: Db, siteId: string, customerId: string) => {
  const [site] = await db.select().from(sites).where(eq(sites.id, siteId))
  if (site?.customerId !== customerId) {
    throw rejected('SITE_CUSTOMER_MISMATCH', 'หน้างานไม่ใช่ของลูกค้าที่เลือก เลือกหน้างานใหม่')
  }
}

const MAX_CODE_ATTEMPTS = 3

const isDuplicateCode = (error: unknown) =>
  error instanceof Error &&
  error.cause instanceof Error &&
  error.cause.message.includes('UNIQUE constraint failed: tickets.code')

/** บันทึก Ticket ด้วยเลขถัดไป ถ้าคำขออื่นใช้เลขนั้นไปก่อนจะออกเลขใหม่ */
const insertWithNextCode = async (db: Db, values: Omit<NewTicket, 'code'>) => {
  for (let attempt = 1; ; attempt++) {
    const code = await nextTicketCode(db)
    try {
      const [ticket] = await db
        .insert(tickets)
        .values({ ...values, code })
        .returning()
      if (!ticket) throw new Error('บันทึก Ticket ไม่สำเร็จ')
      return ticket
    } catch (error) {
      if (attempt >= MAX_CODE_ATTEMPTS || !isDuplicateCode(error)) throw error
    }
  }
}

/**
 * สร้าง Ticket ใหม่พร้อมบันทึกเหตุการณ์ "รับแจ้งเหตุ"
 *
 * ขั้นตอน
 * 1. ตรวจสัญญาและหน้างาน
 * 2. ออกเลขและบันทึก Ticket สถานะ new พร้อมเวลารับแจ้ง
 * 3. บันทึกเหตุการณ์ของระบบใน ticket_events
 */
export const createTicket = async (db: Db, input: CreateTicketInput, now: Date) => {
  const contract = await findUsableContract(db, input, now)
  if (input.siteId) await assertSiteOfCustomer(db, input.siteId, input.customerId)

  const reportedAt = now.toISOString()
  const ticket = await insertWithNextCode(db, {
    customerId: input.customerId,
    contractId: input.contractId,
    siteId: input.siteId ?? null,
    title: input.title,
    description: input.description ?? '',
    priority: input.priority,
    channel: input.channel,
    requiresOnsite: input.requiresOnsite,
    status: 'new',
    reportedAt
  })

  await db.insert(ticketEvents).values({
    ticketId: ticket.id,
    kind: 'system',
    author: 'ระบบ',
    body: `รับแจ้งเหตุ ${ticket.code}`,
    createdAt: reportedAt
  })

  return { ...ticket, contract }
}

/** รายละเอียด Ticket พร้อมลูกค้า สัญญา หน้างาน ช่าง SLA และประวัติ */
export const getTicketByCode = async (db: Db, code: string, now: Date) => {
  const [row] = await ticketRows(db).where(eq(tickets.code, code))
  if (!row) throw notFound(`ไม่พบ Ticket ${code} ตรวจเลข Ticket อีกครั้ง`)

  const [site] = row.ticket.siteId
    ? await db.select().from(sites).where(eq(sites.id, row.ticket.siteId))
    : []
  const events = await db
    .select()
    .from(ticketEvents)
    .where(eq(ticketEvents.ticketId, row.ticket.id))
    .orderBy(asc(ticketEvents.createdAt), asc(ticketEvents.id))

  return {
    ...row.ticket,
    customer: row.customer,
    contract: row.contract,
    site: site ?? null,
    engineer: row.engineer,
    sla: calcSla(row.ticket, row.contract.tier, now),
    events
  }
}
