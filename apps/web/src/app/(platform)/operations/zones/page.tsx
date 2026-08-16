import { auth } from "@/lib/auth";
import { formatCurrency } from "@/lib/utils";
import { prisma } from "@ftz-erp/db";
import { Building2, LandPlot, MapPin } from "lucide-react";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Phân khu & Lô đất" };

const statusLabels: Record<string, string> = {
  AVAILABLE: "Còn trống",
  RESERVED: "Đã giữ chỗ",
  LEASED: "Đã cho thuê",
  UNDER_DEVELOPMENT: "Đang phát triển",
};

const statusStyles: Record<string, string> = {
  AVAILABLE: "text-green-700 bg-green-100",
  RESERVED: "text-amber-700 bg-amber-100",
  LEASED: "text-indigo-700 bg-indigo-100",
  UNDER_DEVELOPMENT: "text-slate-600 bg-slate-100",
};

export default async function ZonesPage() {
  const session = await auth();
  const tenantId = (session as any)?.tenantId as string;

  const zones = await prisma.zone.findMany({
    where: { tenantId },
    include: { plots: true },
    orderBy: { code: "asc" },
  });

  const allPlots = zones.flatMap((z) => z.plots);
  const totalAreaSqm = allPlots.reduce((sum, p) => sum + Number(p.areaSqm), 0);
  const leasedAreaSqm = allPlots
    .filter((p) => p.status === "LEASED")
    .reduce((sum, p) => sum + Number(p.areaSqm), 0);
  const occupancyRate = totalAreaSqm > 0 ? Math.round((leasedAreaSqm / totalAreaSqm) * 100) : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Phân khu & Lô đất</h1>
        <p className="text-slate-500 text-sm">
          Dữ liệu gốc phân khu công nghiệp · Tình trạng lấp đầy lô đất
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center gap-2 text-indigo-600 mb-2">
            <MapPin className="w-4 h-4" />
            <p className="text-sm font-medium">Phân khu</p>
          </div>
          <p className="text-2xl font-bold text-slate-800">{zones.length}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center gap-2 text-slate-600 mb-2">
            <LandPlot className="w-4 h-4" />
            <p className="text-sm font-medium">Tổng số lô</p>
          </div>
          <p className="text-2xl font-bold text-slate-800">{allPlots.length}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center gap-2 text-green-600 mb-2">
            <Building2 className="w-4 h-4" />
            <p className="text-sm font-medium">Tỷ lệ lấp đầy</p>
          </div>
          <p className="text-2xl font-bold text-slate-800">{occupancyRate}%</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center gap-2 text-slate-600 mb-2">
            <LandPlot className="w-4 h-4" />
            <p className="text-sm font-medium">Tổng diện tích</p>
          </div>
          <p className="text-2xl font-bold text-slate-800">
            {totalAreaSqm.toLocaleString("vi-VN")} m²
          </p>
        </div>
      </div>

      {zones.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
          <MapPin className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-slate-500">Chưa có dữ liệu phân khu nào</p>
        </div>
      ) : (
        <div className="space-y-4">
          {zones.map((zone) => {
            const zoneArea = zone.plots.reduce((sum, p) => sum + Number(p.areaSqm), 0);
            const zoneLeased = zone.plots
              .filter((p) => p.status === "LEASED")
              .reduce((sum, p) => sum + Number(p.areaSqm), 0);
            const zonePct = zoneArea > 0 ? Math.round((zoneLeased / zoneArea) * 100) : 0;

            return (
              <div key={zone.id} className="bg-white rounded-xl border border-slate-200 p-5">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <p className="font-semibold text-slate-800">
                      {zone.code} — {zone.name}
                    </p>
                    <p className="text-xs text-slate-400">
                      {zone.zoneType} · {zone.plots.length} lô · {zoneArea.toLocaleString("vi-VN")}{" "}
                      m²
                    </p>
                  </div>
                  <span className="text-sm font-medium text-slate-700">{zonePct}% lấp đầy</span>
                </div>
                <div className="h-2 bg-slate-100 rounded-full overflow-hidden mb-4">
                  <div
                    className="h-full bg-indigo-500 rounded-full"
                    style={{ width: `${zonePct}%` }}
                  />
                </div>

                {zone.plots.length > 0 && (
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                    {zone.plots.map((plot) => (
                      <div
                        key={plot.id}
                        className="border border-slate-100 rounded-lg p-3 flex flex-col gap-1"
                      >
                        <span className="font-mono text-xs text-slate-500">{plot.plotNumber}</span>
                        <span className="text-sm text-slate-700">
                          {Number(plot.areaSqm).toLocaleString("vi-VN")} m²
                        </span>
                        <span
                          className={`text-xs px-2 py-0.5 rounded-full w-fit ${statusStyles[plot.status] ?? "bg-slate-100 text-slate-600"}`}
                        >
                          {statusLabels[plot.status] ?? plot.status}
                        </span>
                        {plot.ratePerSqmMonth && (
                          <span className="text-xs text-slate-400">
                            {formatCurrency(Number(plot.ratePerSqmMonth))}/m²/tháng
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
