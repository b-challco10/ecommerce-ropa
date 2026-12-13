import Link from "next/link";
import { ChevronRight, Receipt } from "lucide-react";
import OrderStatusBadge from "@/components/admin/pedidos/order-status-badge";
import { formatPrice } from "@/lib/format";
import { formatDateTime, proofCount, type OrderRow } from "@/lib/admin-orders";

type Props = {
  rows: OrderRow[];
  /** Resalta las filas (se usa para los pedidos por confirmar). */
  highlight?: boolean;
};

function delivery(row: OrderRow) {
  return row.shipping_method === "recojo"
    ? "Recojo en tienda"
    : row.shipping_city || "Envío";
}

function ProofChip({ row }: { row: OrderRow }) {
  if (row.status !== "por_confirmar_pago") return null;

  const has = proofCount(row) > 0;

  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
        has ? "text-success" : "text-muted-foreground"
      }`}
    >
      <Receipt size={14} />
      {has ? "Con comprobante" : "Sin comprobante"}
    </span>
  );
}

export default function OrderList({ rows, highlight = false }: Props) {
  const rowTone = highlight ? "bg-warning/10" : "";

  return (
    <>
      {/* Celular: tarjetas */}
      <ul className="space-y-3 md:hidden">
        {rows.map((row) => (
          <li key={row.id}>
            <Link
              href={`/admin/pedidos/${row.id}`}
              className={`block rounded-xl border p-4 transition hover:bg-muted ${
                highlight ? "border-warning bg-warning/10" : "border-border bg-card"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-base font-bold tracking-wide">{row.code}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatDateTime(row.created_at)}
                  </p>
                </div>

                <OrderStatusBadge status={row.status} method={row.shipping_method} />
              </div>

              <div className="mt-3 flex items-end justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-base font-semibold">{row.buyer_name}</p>
                  <p className="text-sm text-muted-foreground">{row.buyer_phone}</p>
                  <p className="text-sm text-muted-foreground">{delivery(row)}</p>
                </div>

                <p className="shrink-0 text-lg font-bold">{formatPrice(row.total)}</p>
              </div>

              {row.status === "por_confirmar_pago" && (
                <div className="mt-3 border-t border-border pt-3">
                  <ProofChip row={row} />
                </div>
              )}
            </Link>
          </li>
        ))}
      </ul>

      {/* Computadora: tabla */}
      <div className="hidden overflow-hidden rounded-xl border border-border bg-card md:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border bg-muted text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">Pedido</th>
              <th scope="col" className="px-4 py-3 font-semibold">Cliente</th>
              <th scope="col" className="px-4 py-3 font-semibold">Entrega</th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">Total</th>
              <th scope="col" className="px-4 py-3 font-semibold">Estado</th>
              <th scope="col" className="w-12 px-4 py-3">
                <span className="sr-only">Ver</span>
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-border">
            {rows.map((row) => (
              <tr key={row.id} className={`${rowTone} hover:bg-muted`}>
                <td className="px-4 py-3">
                  <Link
                    href={`/admin/pedidos/${row.id}`}
                    className="font-bold tracking-wide hover:underline"
                  >
                    {row.code}
                  </Link>
                  <p className="text-xs text-muted-foreground">
                    {formatDateTime(row.created_at)}
                  </p>
                </td>

                <td className="px-4 py-3">
                  <p className="font-semibold">{row.buyer_name}</p>
                  <p className="text-muted-foreground">{row.buyer_phone}</p>
                </td>

                <td className="px-4 py-3 text-muted-foreground">{delivery(row)}</td>

                <td className="px-4 py-3 text-right font-bold">
                  {formatPrice(row.total)}
                </td>

                <td className="px-4 py-3">
                  <div className="flex flex-col items-start gap-1.5">
                    <OrderStatusBadge status={row.status} method={row.shipping_method} />
                    <ProofChip row={row} />
                  </div>
                </td>

                <td className="px-4 py-3">
                  <Link
                    href={`/admin/pedidos/${row.id}`}
                    aria-label={`Ver pedido ${row.code}`}
                    className="flex h-10 w-10 items-center justify-center rounded-lg text-muted-foreground hover:bg-background hover:text-foreground"
                  >
                    <ChevronRight size={20} />
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}