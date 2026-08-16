import { auth } from "@/lib/auth";
import { formatDate } from "@/lib/utils";
import { prisma } from "@ftz-erp/db";
import { CheckCircle2, ClipboardList, Clock, Wrench } from "lucide-react";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Work Orders" };

const statusLabels: Record<string, string> = {
  OPEN: "Mới",
  ASSIGNED: "Đã giao",
  IN_PROGRESS: "Đang xử lý",
  ON_HOLD: "Tạm hoãn",
  COMPLETED: "Hoàn thành",
  CANCELLED: "Đã hủy",
};

const priorityStyles: Record<string, string> = {
  LOW: "bg-slate-100 text-slate-600",
  NORMAL: "bg-blue-100 text-blue-700",
  HIGH: "bg-amber-100 text-amber-700",
  URGENT: "bg-red-100 text-red-700",
};

const categoryLabels: Record<string, string> = {
  maintenance: "Bảo trì",
  repair: "Sửa chữa",
  installation: "Lắp đặt",
  inspection: "Kiểm tra",
};

export default async function WorkOrdersPage() {
  const session = await auth();
  const tenantId = (session as any)?.tenantId as string;

  const workOrders = await prisma.opsWorkOrder.findMany({
    where: { tenantId },
    include: { zoneTenant: { select: { companyName: true } } },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  const stats = {
    open: workOrders.filter((w) => w.status === "OPEN").length,
    inProgress: workOrders.filter((w) => w.status === "IN_PROGRESS" || w.status === "ASSIGNED")
      .length,
    completed: workOrders.filter((w) => w.status === "COMPLETED").length,
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Work Orders</h1>
        <p className="text-slate-500 text-sm">Yêu cầu bảo trì, sửa chữa hạ tầng KCN</p>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center gap-2 text-slate-600 mb-2">
            <ClipboardList className="w-4 h-4" />
            <p className="text-sm font-medium">Mới</p>
          </div>
          <p className="text-2xl font-bold text-slate-800">{stats.open}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center gap-2 text-amber-600 mb-2">
            <Clock className="w-4 h-4" />
            <p className="text-sm font-medium">Đang xử lý</p>
          </div>
          <p className="text-2xl font-bold text-slate-800">{stats.inProgress}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center gap-2 text-green-600 mb-2">
            <CheckCircle2 className="w-4 h-4" />
            <p className="text-sm font-medium">Hoàn thành</p>
          </div>
          <p className="text-2xl font-bold text-slate-800">{stats.completed}</p>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-100 bg-slate-50">
          <div className="grid grid-cols-6 text-xs font-semibold text-slate-500 uppercase tracking-wide">
            <span className="col-span-2">Nội dung</span>
            <span>Doanh nghiệp</span>
            <span>Loại</span>
            <span>Ưu tiên</span>
            <span>Trạng thái</span>
          </div>
        </div>
        {workOrders.length === 0 ? (
          <div className="p-12 text-center">
            <Wrench className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <p className="text-slate-500">Chưa có work order nào</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-50">
            {workOrders.map((wo) => (
              <div
                key={wo.id}
                className="px-5 py-3 grid grid-cols-6 items-center hover:bg-slate-50 transition-colors"
              >
                <div className="col-span-2">
                  <p className="text-sm text-slate-800">{wo.description}</p>
                  <p className="text-xs text-slate-400">{formatDate(wo.createdAt)}</p>
                </div>
                <span className="text-sm text-slate-600">
                  {wo.zoneTenant?.companyName ?? "Nội bộ"}
                </span>
                <span className="text-sm text-slate-600">
                  {categoryLabels[wo.category] ?? wo.category}
                </span>
                <div>
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full w-fit ${priorityStyles[wo.priority] ?? "bg-slate-100 text-slate-600"}`}
                  >
                    {wo.priority}
                  </span>
                </div>
                <span className="text-sm text-slate-600">
                  {statusLabels[wo.status] ?? wo.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
