# HANDOFF: 4 ธ.ค. 2569 (branch `feature/ticket-intake`, **ยังไม่ได้ Commit**)

## ทำเสร็จวันนี้

- API: `POST /api/tickets` รับ `channel`, ตรวจสัญญา (422 ภาษาไทย), ค้นหาและกรอง `q`, `status`, `tier`, `customerId`, เรียงตาม SLA ที่เหลือ
- แก้เลข Ticket ซ้ำ (`docs/issues/001-duplicate-ticket-code.md`)
- UI `/tickets`: ค้นหา (กด `/`), ตัวกรองลูกค้าและระดับสัญญา, Dialog รับแจ้งเหตุ, SLA Fuse, ใบที่เพิ่งรับแจ้งตรึงบนสุด
- ตรวจแล้ว: เทสต์ API 80/80, `typecheck`, `lint` ผ่าน และตรวจ UI ด้วยสคริปต์ชั่วคราวในเบราว์เซอร์

## ไฟล์สำคัญ

- แผนและขอบเขต: `docs/plans/day1-ticket-intake.md`
- API: `apps/api/src/modules/tickets/` (`ticket-service.ts`, `ticket-schema.ts`, `ticket-code.ts`, `ticket-sort.ts`) เทสต์ใหม่ `ticket-intake.test.ts`, `ticket-search.test.ts`
- Migration: `apps/api/drizzle/0002_ticket_channel.sql` (`channel` เป็น nullable)
- UI: `apps/web/src/pages/TicketListPage.tsx`, `apps/web/src/components/` (`NewTicketDialog.tsx`, `TicketFilters.tsx` มีแถบค้นหาด้วย)

## ยังค้าง

- Commit, รีวิวโค้ดโดยคนอื่น, เปิด PR (แนบภาพหน้าจอ)
- เทสต์ SLA ของ AC-6 ตามตารางในแผน และลองกด `/` บนแป้นไทยจริง (ทดสอบด้วยการจำลองเท่านั้น)
- ให้ทีมตรวจข้อความ Error และข้อความบนจอที่แต่งเพิ่ม, บันทึกการตรึงใบใหม่ลง `docs/design/design.md`
- นอกขอบเขต: แท็บกรอง, ตัวกรองทีมและช่าง, แบ่งหน้า, ส่งช่าง, หน้ารายละเอียด, SLA Engine

## ข้อควรระวังพรุ่งนี้

- SLA ของ Standard และ Basic **ยังผิด** (`legacy/sla.ts` ไม่คิดเวลาทำการ) ลำดับคิวอาจคลาดตาม
- ข้อมูลตัวอย่างจะขึ้น "เกิน SLA" เกือบหมด ต้องการเวลาใหม่ให้หยุด `npm run dev` แล้ว `npm run db:reset` (**ลบข้อมูลเดิม**)
- ฐานข้อมูลเครื่องอื่นต้องรัน Migration ก่อน ไม่เช่นนั้น `/api/tickets` ตอบ 500 (`npm run dev` ไม่รันให้)
- `npm run dev` ซ้อนกันจะชนพอร์ต 3000/5173, ถ้าจอขาวให้เริ่ม dev server ใหม่ (Vite อาจค้างแคช)
- สร้าง Ticket พร้อมกันตั้งแต่ 4 คำขออาจได้ 500 และ Ticket กับเหตุการณ์ยังไม่อยู่ใน Transaction เดียวกัน
