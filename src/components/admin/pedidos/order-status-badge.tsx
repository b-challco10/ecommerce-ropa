import { statusLabel, type OrderStatus } from "@/lib/orders";
import { STATUS_BG, STATUS_DOT } from "@/lib/admin-orders";

export default function OrderStatusBadge({
  status,
  method,
}: {
  status: OrderStatus;
  method: string;
}) {
  return (
    <span
      className={`inline-flex h-8 shrink-0 items-center gap-2 rounded-full px-3 text-sm font-semibold text-foreground ${STATUS_BG[status]}`}
    >
      <span
        aria-hidden="true"
        className={`h-2 w-2 rounded-full ${STATUS_DOT[status]}`}
      />
      {statusLabel(status, method === "recojo" ? "recojo" : "envio")}
    </span>
  );
}