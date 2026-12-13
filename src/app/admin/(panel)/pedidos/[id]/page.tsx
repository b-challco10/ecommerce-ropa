import { Suspense, type ReactNode } from "react";
import { io } from "next/cache";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MessageSquareText, Phone } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import OrderActions from "@/components/admin/pedidos/order-actions";
import OrderStatusBadge from "@/components/admin/pedidos/order-status-badge";
import ProofGallery, {
  type ProofItem,
} from "@/components/admin/pedidos/proof-gallery";
import { UUID_RE } from "@/lib/cart";
import { formatPrice } from "@/lib/format";
import { whatsappUrl } from "@/lib/contact";
import { statusLabel, type OrderStatus } from "@/lib/orders";
import {
  buildBuyerMessage,
  buyerWhatsappNumber,
  formatDateTime,
} from "@/lib/admin-orders";

type DetailOrder = {
  id: string;
  code: string;
  buyer_name: string;
  buyer_phone: string;
  buyer_email: string | null;
  shipping_method: string;
  shipping_city: string | null;
  shipping_address: string | null;
  shipping_cost: number | string;
  subtotal: number | string;
  discount: number | string;
  total: number | string;
  coupon_code: string | null;
  status: OrderStatus;
  created_at: string;
  order_items:
    | {
        id: string;
        product_name: string;
        size: string;
        color: string;
        quantity: number;
        unit_price: number | string;
        line_total: number | string;
      }[]
    | null;
  order_status_history:
    | {
        new_status: OrderStatus;
        note: string | null;
        created_at: string;
      }[]
    | null;
  payment_proofs:
    | { id: string; file_path: string; uploaded_at: string }[]
    | null;
};

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <h2 className="mb-4 text-base font-bold">{title}</h2>
      {children}
    </section>
  );
}

function DetailSkeleton() {
  return (
    <div className="animate-pulse space-y-4" aria-hidden="true">
      <div className="h-8 w-56 rounded bg-muted" />
      <div className="h-48 rounded-xl bg-muted" />
      <div className="h-64 rounded-xl bg-muted" />
    </div>
  );
}

async function OrderDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  if (!UUID_RE.test(id)) notFound();
await io();
  const supabase = await createClient();

  const { data } = await supabase
    .from("orders")
    .select(
      `
      id, code, buyer_name, buyer_phone, buyer_email,
      shipping_method, shipping_city, shipping_address,
      shipping_cost, subtotal, discount, total, coupon_code,
      status, created_at,
      order_items ( id, product_name, size, color, quantity, unit_price, line_total ),
      order_status_history ( new_status, note, created_at ),
      payment_proofs ( id, file_path, uploaded_at )
    `
    )
    .eq("id", id)
    .maybeSingle();

  if (!data) notFound();

  const order = data as unknown as DetailOrder;
  const items = order.order_items ?? [];
  const proofs = [...(order.payment_proofs ?? [])].sort(
    (a, b) => new Date(a.uploaded_at).getTime() - new Date(b.uploaded_at).getTime()
  );
  const history = [...(order.order_status_history ?? [])].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );

  // Enlaces temporales (1 hora) para ver los comprobantes del bucket privado.
  const urlByPath = new Map<string, string>();

  if (proofs.length > 0) {
    const signed = await supabase.storage
      .from("comprobantes")
      .createSignedUrls(
        proofs.map((proof) => proof.file_path),
        3600
      );

    for (const entry of signed.data ?? []) {
      if (entry.path && entry.signedUrl) {
        urlByPath.set(entry.path, entry.signedUrl);
      }
    }
  }

  const proofItems: ProofItem[] = proofs.map((proof) => ({
    id: proof.id,
    url: urlByPath.get(proof.file_path) ?? null,
    isImage: /\.(jpe?g|png|webp)$/i.test(proof.file_path),
    dateLabel: formatDateTime(proof.uploaded_at, true),
  }));

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/+$/, "");
  const trackingUrl = siteUrl ? `${siteUrl}/pedido/${order.code}` : null;

  const waHref = whatsappUrl(
    buyerWhatsappNumber(order.buyer_phone),
    buildBuyerMessage(
      {
        code: order.code,
        buyerName: order.buyer_name,
        status: order.status,
        shippingMethod: order.shipping_method,
        total: Number(order.total),
        proofsCount: proofs.length,
      },
      trackingUrl
    )
  );

  const isPickup = order.shipping_method === "recojo";
  const discount = Number(order.discount);
  const shippingCost = Number(order.shipping_cost);

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/admin/pedidos"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft size={16} />
          Volver a pedidos
        </Link>

        <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-wide">{order.code}</h1>
            <p className="text-sm text-muted-foreground">
              {formatDateTime(order.created_at, true)}
            </p>
          </div>

          <OrderStatusBadge status={order.status} method={order.shipping_method} />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
        {/* Columna derecha en computadora; arriba en celular */}
        <aside className="space-y-6 lg:order-2 lg:sticky lg:top-6">
          <Card title="Acciones">
            <OrderActions
              orderId={order.id}
              status={order.status}
              shippingMethod={order.shipping_method}
              hasProof={proofs.length > 0}
            />

            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-whatsapp text-sm font-semibold text-black transition hover:opacity-90"
            >
              <MessageSquareText size={18} />
              Escribir por WhatsApp
            </a>
          </Card>

          <Card title="Cliente y entrega">
            <dl className="space-y-4 text-sm">
              <div>
                <dt className="text-muted-foreground">Nombre</dt>
                <dd className="text-base font-semibold">{order.buyer_name}</dd>
              </div>

              <div>
                <dt className="text-muted-foreground">Teléfono</dt>
                <dd>
                  <a
                    href={`tel:${order.buyer_phone.replace(/[^\d+]/g, "")}`}
                    className="inline-flex items-center gap-2 text-base font-semibold hover:underline"
                  >
                    <Phone size={16} />
                    {order.buyer_phone}
                  </a>
                </dd>
              </div>

              {order.buyer_email && (
                <div>
                  <dt className="text-muted-foreground">Correo</dt>
                  <dd className="break-all font-semibold">{order.buyer_email}</dd>
                </div>
              )}

              <div>
                <dt className="text-muted-foreground">Entrega</dt>
                <dd className="font-semibold">
                  {isPickup ? "Recojo en tienda" : `Envío a ${order.shipping_city ?? "—"}`}
                </dd>

                {!isPickup && order.shipping_address && (
                  <dd className="mt-1 whitespace-pre-line text-muted-foreground">
                    {order.shipping_address}
                  </dd>
                )}
              </div>
            </dl>
          </Card>
        </aside>

        <div className="min-w-0 space-y-6 lg:order-1">
          <Card title={`Comprobante de pago (${proofs.length})`}>
            {proofItems.length > 0 ? (
              <ProofGallery proofs={proofItems} />
            ) : (
              <p className="text-sm text-muted-foreground">
                El cliente todavía no subió ningún comprobante.
              </p>
            )}
          </Card>

          <Card title="Productos">
            <ul className="divide-y divide-border">
              {items.map((item) => (
                <li key={item.id} className="flex justify-between gap-4 py-3 first:pt-0">
                  <div className="min-w-0">
                    <p className="text-base font-semibold leading-snug">
                      {item.product_name}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {item.color} · Talla {item.size}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {item.quantity} x {formatPrice(item.unit_price)}
                    </p>
                  </div>

                  <p className="shrink-0 text-base font-semibold">
                    {formatPrice(item.line_total)}
                  </p>
                </li>
              ))}
            </ul>

            <div className="mt-4 space-y-2 border-t border-border pt-4 text-sm">
              <div className="flex justify-between gap-3">
                <span className="text-muted-foreground">Subtotal</span>
                <span className="font-semibold">{formatPrice(order.subtotal)}</span>
              </div>

              {discount > 0 && (
                <div className="flex justify-between gap-3">
                  <span className="text-muted-foreground">
                    Descuento{order.coupon_code ? ` (${order.coupon_code})` : ""}
                  </span>
                  <span className="font-semibold text-success">
                    − {formatPrice(discount)}
                  </span>
                </div>
              )}

              <div className="flex justify-between gap-3">
                <span className="text-muted-foreground">Envío</span>
                <span className="font-semibold">
                  {shippingCost === 0 ? "Gratis" : formatPrice(shippingCost)}
                </span>
              </div>

              <div className="flex items-baseline justify-between gap-3 pt-2">
                <span className="text-base font-bold">Total</span>
                <span className="text-2xl font-bold">{formatPrice(order.total)}</span>
              </div>
            </div>
          </Card>

          <Card title="Historial">
            {history.length > 0 ? (
              <ol className="space-y-4">
                {history.map((entry, index) => (
                  <li
                    key={`${entry.created_at}-${entry.new_status}-${index}`}
                    className="flex gap-3"
                  >
                    <span
                      aria-hidden="true"
                      className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-primary"
                    />

                    <div className="min-w-0">
                      <p className="text-sm font-semibold">
                        {statusLabel(entry.new_status, isPickup ? "recojo" : "envio")}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatDateTime(entry.created_at, true)}
                      </p>
                      {entry.note && (
                        <p className="mt-1 text-sm text-muted-foreground">
                          {entry.note}
                        </p>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-sm text-muted-foreground">
                Este pedido todavía no tiene historial.
              </p>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

export default function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <OrderDetail params={params} />
    </Suspense>
  );
}