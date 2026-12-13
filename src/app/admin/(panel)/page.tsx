import { Suspense, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { io } from "next/cache";
import {
  CircleCheck,
  Clock,
  Shirt,
  TriangleAlert,
  Trophy,
  Wallet,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import RefreshButton from "@/components/admin/pedidos/refresh-button";
import { STORE_TIME_ZONE } from "@/lib/admin-orders";
import {
  LOW_STOCK_THRESHOLD,
  ageLabel,
  greetingFor,
  parseDashboard,
  plural,
} from "@/lib/admin-dashboard";
import { formatPrice } from "@/lib/format";

/* ---------- Piezas ---------- */

function Header({ subtitle }: { subtitle: string }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Inicio</h1>
        <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
      </div>

      <RefreshButton />
    </div>
  );
}

function Card({
  title,
  icon,
  action,
  tone = "default",
  children,
}: {
  title: string;
  icon: ReactNode;
  action?: ReactNode;
  tone?: "default" | "warning" | "success";
  children: ReactNode;
}) {
  const toneClass =
    tone === "warning"
      ? "border-warning bg-warning/10"
      : tone === "success"
        ? "border-success/40 bg-success/10"
        : "border-border bg-card";

  return (
    <section className={`flex flex-col rounded-2xl border p-5 sm:p-6 ${toneClass}`}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2.5 text-base font-bold">
          <span
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-background text-muted-foreground"
          >
            {icon}
          </span>
          {title}
        </h2>

        {action}
      </div>

      <div className="mt-5 flex flex-1 flex-col">{children}</div>
    </section>
  );
}

function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="shrink-0 text-sm font-semibold text-primary hover:underline"
    >
      {children}
    </Link>
  );
}

function BigNumber({ children }: { children: ReactNode }) {
  return (
    <p className="text-4xl font-bold tabular-nums text-foreground sm:text-5xl">
      {children}
    </p>
  );
}

function Thumb({ url }: { url: string | null }) {
  return (
    <div className="relative h-16 w-12 shrink-0 overflow-hidden rounded-lg bg-muted">
      {url ? (
        <Image
          src={url}
          alt=""
          fill
          unoptimized
          sizes="48px"
          className="object-cover"
        />
      ) : (
        <div className="flex h-full items-center justify-center text-muted-foreground">
          <Shirt size={18} strokeWidth={1.5} />
        </div>
      )}
    </div>
  );
}

function EmptyNote({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-xl bg-background px-4 py-6 text-center text-sm text-muted-foreground">
      {children}
    </p>
  );
}

function HomeSkeleton() {
  return (
    <div className="space-y-6" aria-hidden="true">
      <Header subtitle="Cargando el resumen de tu tienda…" />

      <div className="grid animate-pulse gap-4 lg:grid-cols-2 lg:gap-6">
        <div className="h-52 rounded-2xl bg-muted" />
        <div className="h-52 rounded-2xl bg-muted" />
        <div className="h-72 rounded-2xl bg-muted" />
        <div className="h-72 rounded-2xl bg-muted" />
      </div>
    </div>
  );
}

/* ---------- Pantalla ---------- */

async function HomeContent() {
  await io();
  const supabase = await createClient();

  const { data, error } = await supabase.rpc("admin_dashboard_stats", {
    p_low_stock: LOW_STOCK_THRESHOLD,
  });

  if (error) {
    console.error("admin_dashboard_stats", error.code, error.message);
  }

  const stats = error ? null : parseDashboard(data);

  if (!stats) {
    return (
      <div className="space-y-6">
        <Header subtitle="Un resumen de cómo va tu tienda." />

        <div className="rounded-2xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
          No pudimos cargar el resumen. Prueba con “Actualizar”.
        </div>
      </div>
    );
  }

  const { today, month, pending, lowStock, bestSellers } = stats;

  const nowDate = new Date(stats.now);
  const dateLabel = nowDate.toLocaleDateString("es-BO", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: STORE_TIME_ZONE,
  });
  const monthName = nowDate.toLocaleDateString("es-BO", {
    month: "long",
    timeZone: STORE_TIME_ZONE,
  });

  const oldest = ageLabel(pending.oldestAt, stats.now);
  const hiddenLowStock = lowStock.count - lowStock.items.length;

  return (
    <div className="space-y-6">
      <Header
        subtitle={`${greetingFor(stats.now)}. Así va tu tienda hoy, ${dateLabel}.`}
      />

      <div className="grid gap-4 lg:grid-cols-2 lg:gap-6">
        {/* Ventas de hoy */}
        <Card
          title="Ventas de hoy"
          icon={<Wallet size={18} />}
          action={<TextLink href="/admin/pedidos">Ver pedidos</TextLink>}
        >
          <BigNumber>{formatPrice(today.sales)}</BigNumber>

          <p className="mt-1 text-sm text-muted-foreground">
            {today.orders === 0
              ? "Todavía no confirmaste pagos hoy."
              : `${today.orders} ${plural(today.orders, "pedido con pago confirmado", "pedidos con pago confirmado")}`}
          </p>

          <div className="mt-auto pt-6">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-t border-border pt-4 text-sm">
              <span className="text-muted-foreground">
                Este mes ({monthName})
              </span>

              <span className="font-semibold">
                {formatPrice(month.sales)}
                <span className="font-normal text-muted-foreground">
                  {" "}
                  · {month.orders} {plural(month.orders, "pedido", "pedidos")}
                </span>
              </span>
            </div>
          </div>
        </Card>

        {/* Pedidos por confirmar */}
        <Card
          title="Pedidos por confirmar"
          icon={<Clock size={18} />}
          tone={pending.count > 0 ? "warning" : "success"}
        >
          <BigNumber>{pending.count}</BigNumber>

          {pending.count > 0 ? (
            <>
              <div className="mt-1 space-y-0.5 text-sm text-muted-foreground">
                <p>
                  {pending.withProof > 0
                    ? `${pending.withProof} ${plural(pending.withProof, "tiene comprobante listo", "tienen comprobante listo")} para revisar.`
                    : "Ninguno subió comprobante todavía."}
                </p>

                {oldest && <p>El más antiguo espera desde {oldest}.</p>}
              </div>

              <Link
                href="/admin/pedidos?estado=por_confirmar_pago"
                className="mt-auto flex h-12 items-center justify-center rounded-xl bg-primary text-sm font-semibold text-primary-foreground transition hover:opacity-90"
              >
                Revisar pagos
              </Link>
            </>
          ) : (
            <p className="mt-1 flex items-center gap-2 text-sm font-medium">
              <CircleCheck size={18} className="text-success" />
              Todo al día. No hay pagos esperando confirmación.
            </p>
          )}
        </Card>

        {/* Por agotarse */}
        <Card
          title="Por agotarse"
          icon={<TriangleAlert size={18} />}
          action={<TextLink href="/admin/productos">Ver productos</TextLink>}
        >
          {lowStock.items.length > 0 ? (
            <>
              <p className="mb-3 text-sm text-muted-foreground">
                Tallas y colores con {lowStock.threshold} unidades o menos.
              </p>

              <ul className="divide-y divide-border">
                {lowStock.items.map((item, index) => (
                  <li
                    key={`${item.productId}-${item.color}-${item.size}-${index}`}
                    className="flex items-center gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <Thumb url={item.imageUrl} />

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-base font-semibold">
                        {item.name}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {item.color} · Talla {item.size}
                      </p>
                    </div>

                    <span
                      className={`shrink-0 rounded-full px-3 py-1 text-sm font-bold ${
                        item.quantity === 1
                          ? "bg-destructive/15 text-destructive"
                          : "bg-warning/25 text-foreground"
                      }`}
                    >
                      {item.quantity === 1 ? "Queda 1" : `Quedan ${item.quantity}`}
                    </span>
                  </li>
                ))}
              </ul>

              {hiddenLowStock > 0 && (
                <p className="mt-3 text-sm text-muted-foreground">
                  Y {hiddenLowStock} más.{" "}
                  <Link
                    href="/admin/productos"
                    className="font-semibold text-primary hover:underline"
                  >
                    Ver todos
                  </Link>
                </p>
              )}
            </>
          ) : (
            <EmptyNote>
              Ninguna prenda está por agotarse. Tu stock está bien.
            </EmptyNote>
          )}

          {lowStock.soldOutProducts > 0 && (
            <p className="mt-4 flex items-start gap-2 rounded-xl bg-destructive/10 px-4 py-3 text-sm font-medium">
              <TriangleAlert
                size={18}
                className="mt-0.5 shrink-0 text-destructive"
              />
              {lowStock.soldOutProducts}{" "}
              {plural(
                lowStock.soldOutProducts,
                "producto está agotado",
                "productos están agotados"
              )}{" "}
              en tu tienda.
            </p>
          )}
        </Card>

        {/* Más vendidos del mes */}
        <Card title={`Más vendidos de ${monthName}`} icon={<Trophy size={18} />}>
          {bestSellers.length > 0 ? (
            <ol className="divide-y divide-border">
              {bestSellers.map((item, index) => (
                <li
                  key={`${item.productId ?? item.name}-${index}`}
                  className="flex items-center gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <span
                    aria-hidden="true"
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary"
                  >
                    {index + 1}
                  </span>

                  <Thumb url={item.imageUrl} />

                  <p className="min-w-0 flex-1 truncate text-base font-semibold">
                    {item.name}
                  </p>

                  <span className="shrink-0 text-sm font-bold">
                    {item.units} {plural(item.units, "vendida", "vendidas")}
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <EmptyNote>
              Aún no hay ventas este mes. Cuando confirmes pagos, aquí verás qué
              prendas se venden más.
            </EmptyNote>
          )}
        </Card>
      </div>
    </div>
  );
}

export default function AdminHomePage() {
  return (
    <Suspense fallback={<HomeSkeleton />}>
      <HomeContent />
    </Suspense>
  );
}