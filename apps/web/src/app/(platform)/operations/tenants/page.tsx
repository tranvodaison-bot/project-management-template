import { auth } from "@/lib/auth";
import { formatCurrency } from "@/lib/utils";
import { prisma } from "@ftz-erp/db";
import { Building2, CheckCircle2, Plus, XCircle } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Doanh nghiệp thuê" };

export default async function ZoneTenantsPage() {
  const session = await auth();
  const tenantId = (session as any)?.tenantId as string;

  const tenants = await prisma.opsZoneTenant.findMany({
    where: { tenantId },
    include: {
      plot: { include: { zone: true } },
      _count: { select: { workOrders: true } },
    },
    orderBy: { companyName: "asc" },
  });

  const stats = {
    total: tenants.length,
    active: tenants.filter((t) => t.leaseStatus === "ACTIVE").length,
    totalRent: tenants
      .filter((t) => t.leaseStatus === "ACTIVE")
      .reduce((sum, t) => sum + Number(t.monthlyRent ?? 0), 0),
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Doanh nghiệp thuê</h1>
          <p className="text-slate-500 text-sm">{stats.total} doanh nghiệp trong KCN</p>
        </div>
        <button className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors text-sm font-medium">
          <Plus className="w-4 h-4" />
          Thêm doanh nghiệp thuê
        </button>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4 text-center">
          <p className="text-3xl font-bold text-slate-800">{stats.total}</p>
          <p className="text-sm text-slate-500 mt-0.5">Tổng doanh nghiệp</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 text-center">
          <p className="text-3xl font-bold text-green-600">{stats.active}</p>
          <p className="text-sm text-slate-500 mt-0.5">Đang thuê hoạt động</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 text-center">
          <p className="text-2xl font-bold text-indigo-600">{formatCurrency(stats.totalRent)}</p>
          <p className="text-sm text-slate-500 mt-0.5">Tổng tiền thuê / tháng</p>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-100 bg-slate-50">
          <div className="grid grid-cols-7 text-xs font-semibold text-slate-500 uppercase tracking-wide">
            <span className="col-span-2">Doanh nghiệp</span>
            <span>Ngành nghề</span>
            <span>Lô đất</span>
            <span>Diện tích</span>
            <span>Tiền thuê/tháng</span>
            <span>Trạng thái</span>
          </div>
        </div>
        {tenants.length === 0 ? (
          <div className="p-12 text-center">
            <Building2 className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <p className="text-slate-500">Chưa có doanh nghiệp thuê nào</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-50">
            {tenants.map((t) => (
              <Link
                key={t.id}
                href={`/operations/tenants/${t.id}`}
                className="px-5 py-3 grid grid-cols-7 items-center hover:bg-slate-50 transition-colors"
              >
                <div className="col-span-2">
                  <p className="font-medium text-slate-800 text-sm">{t.companyName}</p>
                  {t.registrationNumber && (
                    <p className="text-xs text-slate-400">MST: {t.registrationNumber}</p>
                  )}
                </div>
                <span className="text-sm text-slate-600">{t.industry ?? "—"}</span>
                <span className="text-sm text-slate-600">
                  {t.plot ? `${t.plot.zone.code} / ${t.plot.plotNumber}` : (t.plotNumber ?? "—")}
                </span>
                <span className="text-sm text-slate-600">
                  {t.leasedAreaSqm ? `${Number(t.leasedAreaSqm).toLocaleString("vi-VN")} m²` : "—"}
                </span>
                <span className="text-sm text-slate-700">
                  {t.monthlyRent ? formatCurrency(Number(t.monthlyRent)) : "—"}
                </span>
                <div>
                  {t.leaseStatus === "ACTIVE" ? (
                    <span className="flex items-center gap-1 text-xs text-green-700 bg-green-100 px-2 py-0.5 rounded-full w-fit">
                      <CheckCircle2 className="w-3 h-3" /> Hoạt động
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 text-xs text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full w-fit">
                      <XCircle className="w-3 h-3" /> {t.leaseStatus}
                    </span>
                  )}
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
