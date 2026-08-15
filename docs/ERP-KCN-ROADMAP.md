# Lộ trình ERP Quản lý Kinh doanh Kết cấu hạ tầng Khu công nghiệp (KCN)

> Tài liệu này là kế hoạch kỹ thuật cho việc mở rộng nền tảng **FTZ-ERP** (bộ khung Phase 0/1 hiện có trong repo này) thành một ERP đầy đủ phục vụ doanh nghiệp kinh doanh kết cấu hạ tầng khu công nghiệp / khu chế xuất / khu đô thị. Xem lịch sử thảo luận và bối cảnh đầy đủ trong phiên lập kế hoạch; tài liệu này lưu lại kết quả để các phiên làm việc sau tiếp tục đúng hướng.

## Bối cảnh nền tảng hiện có

- Turborepo + pnpm (`apps/*`, `packages/*`, `services/*`), Next.js 15 App Router, Prisma 6 (schema đa file tại `packages/db/prisma/schema/`), Postgres 16 + TimescaleDB, Auth.js v5, RBAC tại `packages/auth`.
- Model nghiệp vụ KCN cốt lõi đã có sẵn trước khi thực hiện lộ trình này: `OpsZoneTenant`, `OpsWorkOrder` (`business.prisma`), `Contract` (`projects.prisma`, hỗ trợ `contractType: 'lease'`), `FinInvoiceReceivable`/`FinInvoicePayable` (`finance.prisma`), `Asset`/`IotDevice`/`IotReading` (`assets.prisma`).
- Nguyên tắc tái sử dụng xuyên suốt lộ trình: **không tạo model song song** với AR/AP, hợp đồng, hay time-series IoT đã có — chỉ mở rộng bằng FK/field mới khi thật sự cần dữ liệu gốc chưa tồn tại (ví dụ Zone/Plot).

## Trạng thái các pha

| Pha | Nội dung | Trạng thái |
|---|---|---|
| 0–1 | Bộ khung nền tảng (monorepo, auth, RBAC, CDE, các module generic) | ✅ Đã có sẵn trước lộ trình này |
| **2** | **Dữ liệu gốc Zone/Plot + gắn DN thuê vào lô đất** | ✅ **Đã triển khai trong lộ trình này** |
| 3 | Vòng đời hợp đồng thuê + hoá đơn (rent/service/utility billing) | ⏳ Chưa làm |
| 4 | Đo tiện ích + tích hợp IoT (điện/nước/nước thải theo đồng hồ đo) | ⏳ Chưa làm |
| 5 | Cổng tự phục vụ doanh nghiệp thuê (tenant self-service portal) | ⏳ Chưa làm |
| 6 | Tuân thủ pháp lý đặc thù KCN (đất đai, môi trường, xây dựng) | ⏳ Chưa làm |
| 7 | Xúc tiến đầu tư / CRM thu hút NĐT + báo cáo cấp KCN | ⏳ Chưa làm |

Pha 2 → 3 → 4 phụ thuộc tuần tự vào schema của pha trước, nên triển khai theo đúng thứ tự này. Pha 5–7 có thể làm song song sau khi Pha 4 hoàn tất.

---

## Pha 2 — Zone/Plot master data (✅ đã triển khai)

**Schema:**
- File mới `packages/db/prisma/schema/zone.prisma`: model `Zone` (phân khu, mã, loại, diện tích, ranh GeoJSON, trạng thái PLANNING/UNDER_CONSTRUCTION/OPERATING) và `Plot` (lô đất, số lô, diện tích, loại sử dụng đất, trạng thái AVAILABLE/RESERVED/LEASED/UNDER_DEVELOPMENT, đơn giá thuê, hạn Giấy chứng nhận QSDĐ).
- `business.prisma`: `OpsZoneTenant` có thêm `plotId` (FK → `Plot`) là nguồn sự thật mới; `zoneSection`/`plotNumber` giữ lại làm cột hiển thị dự phòng (deprecated) cho tới khi backfill xong.
- `assets.prisma`: `Asset` nối dây field `zoneId` vốn đã tồn tại nhưng chưa có FK, thêm `plotId` — cho phép gắn tài sản hạ tầng (đường, trạm biến áp, trạm XLNT...) vào đúng phân khu/lô.

**Giao diện:**
- `/operations/zones` — danh sách phân khu, tỷ lệ lấp đầy theo diện tích, occupancy từng lô.
- `/operations/tenants` — danh sách doanh nghiệp thuê, liên kết tới lô đất chuẩn hoá.
- `/operations/tenants/[id]` — chi tiết DN thuê: thông tin thuê, lô đất, lịch sử work order.
- `/operations/workorders` — danh sách yêu cầu dịch vụ hạ tầng (dùng model `OpsWorkOrder` có sẵn, không đổi schema).
- Sidebar (`apps/web/src/components/layout/sidebar.tsx`) thêm mục "Phân khu & Lô đất" trong nhóm "Vận hành KCN".

**Chưa làm trong Pha 2 (cố ý để dành cho Pha 3+):** `leaseContractId`/`renewalOfId` trên `OpsZoneTenant`, `OpsBillingItem`, `FinInvoiceReceivable.zoneTenantId`, mọi thao tác ghi dữ liệu (Server Actions) — tất cả trang Pha 2 hiện là read-only, đúng với pattern hiện có của toàn bộ ứng dụng.

**Cách chạy thử:** `pnpm --filter @ftz-erp/db db:push` (cần Postgres đang chạy — xem `infra/docker`), sau đó seed dữ liệu Zone/Plot mẫu, rồi `pnpm --filter @ftz-erp/web dev` và vào `/operations/zones`.

---

## Pha 3 — Vòng đời hợp đồng thuê + hoá đơn

**Schema:**
- `business.prisma`: thêm `OpsZoneTenant.leaseContractId` (FK → `Contract`, `contractType='lease'`) và `renewalOfId` (self-FK cho gia hạn).
- Model mới `OpsBillingItem` (bảng nháp phí: rent/management_fee/water/electricity/wastewater, theo kỳ, trước khi gộp vào hoá đơn AR).
- `finance.prisma`: thêm `FinInvoiceReceivable.zoneTenantId` để truy vấn hoá đơn KCN trực tiếp.

**Logic ứng dụng:** job sinh hoá đơn hàng tháng gom `OpsBillingItem` (status PENDING) theo `zoneTenantId` → tạo 1 `FinInvoiceReceivable`, set `lineItems`, đánh dấu item đã gộp là INVOICED. Nên triển khai dưới dạng Temporal workflow trong workspace `services/` (đã khai báo trong `pnpm-workspace.yaml`, hạ tầng Temporal đã chạy sẵn trong `infra/docker`) thay vì cron trong Next.js.

**Giao diện:** tab hợp đồng & hoá đơn tại `/operations/tenants/[id]`, hiện thực `/finance/receivables` lọc theo `zoneTenantId`. Đây là lần đầu ứng dụng cần **ghi dữ liệu** — nên dùng Next.js Server Actions colocated theo route (ví dụ `operations/tenants/actions.ts`), không tạo API layer riêng.

**Demo được:** sinh hoá đơn tiền thuê tháng cho tất cả DN đang hoạt động, thấy chúng lên AR.

---

## Pha 4 — Đo tiện ích + tích hợp IoT

- Gắn `IotDevice.assetId` vào tài sản hạ tầng KCN (trạm biến áp, đường ống nước, trạm XLNT) — không tạo model time-series mới, dùng `IotReading` (TimescaleDB hypertable) sẵn có.
- Job tổng hợp `IotReading` theo thiết bị/kỳ → sinh `OpsBillingItem` loại điện/nước/nước thải, ghi `sourceMeterReadingRange` để truy vết.
- Hiện thực `/assets/iot` làm dashboard đo lường + cấu hình biểu giá.
- **Demo được:** dữ liệu đồng hồ đo (mô phỏng hoặc thật) sinh ra dòng phí tiện ích theo sản lượng, cộng vào hoá đơn cùng tiền thuê.

## Pha 5 — Cổng tự phục vụ doanh nghiệp thuê

- Luồng đăng nhập scoped theo `OpsZoneTenant` (mở rộng `User`/`Role` hiện có hoặc session nhẹ riêng cho tenant contact).
- Cổng: xem hoá đơn/tình trạng thanh toán, gửi `OpsWorkOrder` (đã có sẵn `requestorType='zone_tenant'`), xem nghĩa vụ tuân thủ liên quan.
- **Demo được:** user DN thuê đăng nhập cổng riêng, gửi yêu cầu bảo trì, xem hoá đơn.

## Pha 6 — Tuân thủ pháp lý đặc thù KCN

- Mở rộng `LegalComplianceItem`/`LegalRegulation` (đã có sẵn, generic) với scope `plotId`/`zoneTenantId` để nghĩa vụ (giấy phép môi trường, QSDĐ, PCCC) gắn được vào từng lô/DN thuê.
- Hiện thực `/legal/compliance`, `/legal/regulations`, `/legal/files` + seed dữ liệu quy định KCN (luật đất đai, môi trường, xây dựng).
- **Demo được:** dashboard tuân thủ hiển thị DN/lô nào sắp/quá hạn nghĩa vụ.

## Pha 7 — Xúc tiến đầu tư / CRM + báo cáo

- Hiện thực `/business/pipeline`, `/business/contacts`, `/business/mna` (dùng `BusinessContact`/`CrmDeal`/`MnaTarget` sẵn có, mở rộng qua field `metadata` Json thay vì model mới).
- Tự động hoá: `CrmDeal.stage = CLOSED_WON` → đặt `Plot.status = RESERVED` → tạo `OpsZoneTenant` + `Contract`.
- Dashboard tỷ lệ lấp đầy/doanh thu cấp KCN (mở rộng `/dashboard`).

---

## Kiểm chứng khi thực thi mỗi pha

1. Sau thay đổi schema: `pnpm --filter @ftz-erp/db exec prisma format --schema prisma/schema && pnpm --filter @ftz-erp/db exec prisma generate --schema prisma/schema`, rồi `db:push` vào Postgres dev.
2. `pnpm --filter @ftz-erp/web exec tsc --noEmit` để typecheck.
3. `pnpm --filter @ftz-erp/web dev`, đăng nhập bằng tài khoản seed, kiểm tra route thật.
4. `pnpm build` + `biome check` toàn repo trước khi coi pha là hoàn tất.
