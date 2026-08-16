import { auth } from "@/lib/auth";
import { formatCurrency, formatDate } from "@/lib/utils";
import { prisma } from "@ftz-erp/db";
import { ArrowLeft, Building2, MapPin, Wrench } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

export const metadata: Metadata = { title: "Chi tiết Doanh nghiệp thuê" };

const workOrderStatusLabels: Record<string, string> = {
  OPEN: "Mới",
  ASSIGNED: "Đã giao",
  IN_PROGRESS: "Đang xử lý",
  ON_HOLD: "Tạm hoãn",
  COMPLETED: "Hoàn thành",
  CANCELLED: "Đã hủy",
};

export default async function ZoneTenantDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await auth();
  const tenantId = (session as any)?.tenantId as string;

  const zoneTenant = await prisma.opsZoneTenant.findFirst({
    where: { id, tenantId },
    include: {
      plot: { include: { zone: true } },
      workOrders: { orderBy: { createdAt: "desc" }, take: 20 },
    },
  });

  if (!zoneTenant) notFound();

  return (
    <div className="space-y-6">
      <Link
        href="/operations/tenants"
        className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700 w-fit"
      >
        <ArrowLeft className="w-4 h-4" /> Quay lại danh sách
      </Link>

      <div>
        <h1 className="text-2xl font-bold text-slate-800">{zoneTenant.companyName}</h1>
        <p className="text-slate-500 text-sm">
          {zoneTenant.industry ?? "Chưa rõ ngành nghề"}
          {zoneTenant.registrationNumber && ` · MST: ${zoneTenant.registrationNumber}`}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <h2 className="font-semibold text-slate-800 mb-4 flex items-center gap-2">
              <Building2 className="w-4 h-4 text-indigo-600" /> Thông tin thuê
            </h2>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-slate-400 text-xs">Người liên hệ</p>
                <p className="text-slate-700">{zoneTenant.contactPerson ?? "—"}</p>
              </div>
              <div>
                <p className="text-slate-400 text-xs">Email / Điện thoại</p>
                <p className="text-slate-700">
                  {zoneTenant.contactEmail ?? "—"}{" "}
                  {zoneTenant.contactPhone && `· ${zoneTenant.contactPhone}`}
                </p>
              </div>
              <div>
                <p className="text-slate-400 text-xs">Ngày bắt đầu thuê</p>
                <p className="text-slate-700">
                  {zoneTenant.leaseStartDate ? formatDate(zoneTenant.leaseStartDate) : "—"}
                </p>
              </div>
              <div>
                <p className="text-slate-400 text-xs">Ngày kết thúc thuê</p>
                <p className="text-slate-700">
                  {zoneTenant.leaseEndDate ? formatDate(zoneTenant.leaseEndDate) : "—"}
                </p>
              </div>
              <div>
                <p className="text-slate-400 text-xs">Tiền thuê / tháng</p>
                <p className="text-slate-700">
                  {zoneTenant.monthlyRent ? formatCurrency(Number(zoneTenant.monthlyRent)) : "—"}
                </p>
              </div>
              <div>
                <p className="text-slate-400 text-xs">Tiền đặt cọc</p>
                <p className="text-slate-700">
                  {zoneTenant.securityDeposit
                    ? formatCurrency(Number(zoneTenant.securityDeposit))
                    : "—"}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <h2 className="font-semibold text-slate-800 mb-4 flex items-center gap-2">
              <Wrench className="w-4 h-4 text-amber-600" /> Yêu cầu dịch vụ gần đây
            </h2>
            {zoneTenant.workOrders.length === 0 ? (
              <p className="text-sm text-slate-400">Chưa có yêu cầu dịch vụ nào</p>
            ) : (
              <div className="divide-y divide-slate-50">
                {zoneTenant.workOrders.map((wo) => (
                  <div key={wo.id} className="py-2.5 flex items-center justify-between">
                    <div>
                      <p className="text-sm text-slate-700">{wo.description}</p>
                      <p className="text-xs text-slate-400">
                        {wo.category} · {formatDate(wo.createdAt)}
                      </p>
                    </div>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                      {workOrderStatusLabels[wo.status] ?? wo.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <h2 className="font-semibold text-slate-800 mb-4 flex items-center gap-2">
              <MapPin className="w-4 h-4 text-slate-500" /> Lô đất
            </h2>
            {zoneTenant.plot ? (
              <div className="text-sm space-y-1">
                <p className="text-slate-700 font-medium">
                  {zoneTenant.plot.zone.code} / {zoneTenant.plot.plotNumber}
                </p>
                <p className="text-slate-500">{zoneTenant.plot.zone.name}</p>
                <p className="text-slate-500">
                  {Number(zoneTenant.plot.areaSqm).toLocaleString("vi-VN")} m² ·{" "}
                  {zoneTenant.plot.landUseType}
                </p>
              </div>
            ) : (
              <div className="text-sm text-slate-500 space-y-1">
                <p>
                  {zoneTenant.zoneSection ?? "—"} / {zoneTenant.plotNumber ?? "—"}
                </p>
                <p className="text-xs text-slate-400">Chưa gắn với dữ liệu lô đất chuẩn hóa</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
