type SortableTicket = {
  code: string
  sla: { stage: string | null; state: string; remainingMinutes: number }
}

const codeNumber = (code: string) => Number(code.slice(code.indexOf('-') + 1))

const compareTickets = (a: SortableTicket, b: SortableTicket) => {
  // ใบที่ปิดแล้วไม่มีขั้น SLA ถัดไป จึงเรียงเลขใหม่ไปเก่า
  if (!a.sla.stage && !b.sla.stage) return codeNumber(b.code) - codeNumber(a.code)
  return (
    Number(a.sla.state === 'paused') - Number(b.sla.state === 'paused') ||
    a.sla.remainingMinutes - b.sla.remainingMinutes ||
    codeNumber(a.code) - codeNumber(b.code)
  )
}

/** เวลา SLA ที่เหลือน้อยไปมาก หยุดนับอยู่ท้าย เวลาเท่ากันเรียงตามเลข */
export const sortTickets = <T extends SortableTicket>(items: T[]) => [...items].sort(compareTickets)
