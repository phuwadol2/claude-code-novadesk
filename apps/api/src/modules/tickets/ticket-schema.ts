import { z } from 'zod'
import { CONTRACT_TIERS, TICKET_CHANNELS, TICKET_STATUSES } from '../../db/schema'

export const ticketCodeParam = z.object({
  code: z.string().regex(/^ND-\d+$/, 'เลข Ticket ต้องอยู่ในรูปแบบ ND-1234')
})

/** ค่าว่างจาก Query String ถือว่าไม่ได้ส่ง */
const blankAsMissing = <T extends z.ZodType>(schema: T) =>
  z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    schema.optional()
  )

export const listTicketsQuery = z.object({
  q: blankAsMissing(z.string().trim()),
  status: blankAsMissing(z.enum(TICKET_STATUSES, { error: 'ไม่รู้จักสถานะนี้ เลือกสถานะใหม่' })),
  tier: blankAsMissing(z.enum(CONTRACT_TIERS, { error: 'ไม่รู้จักระดับสัญญานี้ เลือกระดับใหม่' })),
  customerId: blankAsMissing(z.string())
})

export type ListTicketsQuery = z.infer<typeof listTicketsQuery>

const priorityMessage = 'ต้องเลือกระดับความสำคัญ 1-4'

export const createTicketInput = z.object(
  {
    customerId: z.string({ error: 'ต้องเลือกลูกค้า' }).min(1, 'ต้องเลือกลูกค้า'),
    contractId: z.string({ error: 'ต้องเลือกสัญญา' }).min(1, 'ต้องเลือกสัญญา'),
    siteId: z.string({ error: 'ต้องเลือกหน้างาน' }).min(1, 'ต้องเลือกหน้างาน').optional(),
    title: z
      .string({ error: 'ต้องระบุเรื่อง' })
      .trim()
      .min(1, 'ต้องระบุเรื่อง')
      .max(200, 'เรื่องยาวเกิน 200 ตัวอักษร'),
    description: z
      .string({ error: 'รายละเอียดต้องเป็นข้อความ' })
      .max(5000, 'รายละเอียดยาวเกิน 5000 ตัวอักษร')
      .optional(),
    priority: z
      .number({ error: priorityMessage })
      .int(priorityMessage)
      .min(1, priorityMessage)
      .max(4, priorityMessage),
    channel: z.enum(TICKET_CHANNELS, { error: 'ต้องเลือกช่องทางที่แจ้ง' }),
    requiresOnsite: z.boolean({ error: 'ต้องระบุว่าต้องไปหน้างานหรือไม่' }).default(false)
  },
  { error: 'ต้องส่งข้อมูล Ticket เป็น JSON Object' }
)

export type CreateTicketInput = z.infer<typeof createTicketInput>
