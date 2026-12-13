import { Suspense } from "react";
import Link from "next/link";
import { Search, ShoppingBag } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import OrderList from "@/components/admin/pedidos/order-list";
import RefreshButton from "@/components/admin/pedidos/refresh-button";
import { ORDER_STATUSES, statusLabel } from "@/lib/orders";
import { STATUS_DOT, type OrderRow } from "@/lib/admin-orders";
import { io } from "next/cache";
const PAGE_SIZE = 20;
const MAX_ITEMS = 400;

const SELECT =
  "id, code, buyer_name, buyer_phone, shipping_method, shipping_city, total, status, created_at, payment_proofs(count)";

type RawParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined) {
  const text = Array.isArray(value) ? value[0] : value;
  return text?.trim() || undefined;
}

function pageHref(params: { estado?: string; buscar?: string; mostrar?: number }) {
  const query = new URLSearchParams();

  if (params.estado) query.set("estado", params.estado);
  if (params.buscar) query.set("buscar", params.buscar);
  if (params.mostrar && params.mostrar > PAGE_SIZE) {
    query.set("mostrar", String(params.mostrar));
  }

  const text = query.toString();
  return text ? `/admin/pedidos?${text}` : "/admin/pedidos";
}

function Header() {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Pedidos</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Revisa las compras, confirma pagos y actualiza el estado de cada
          pedido.
        </p>
      </div>

      <RefreshButton />
    </div>
  );
}

function OrdersSkeleton() {
  return (
    <div className="space-y-6" aria-hidden="true">
      <Header />

      <div className="animate-pulse space-y-3">
        <div className="h-12 rounded-xl bg-muted" />
        <div className="h-24 rounded-xl bg-muted" />
        <div className="h-24 rounded-xl bg-muted" />
        <div className="h-24 rounded-xl bg-muted" />
      </div>
    </div>
  );
}

async function OrdersContent({
  searchParams,
}: {
  searchParams: Promise<RawParams>;
}) {
  const raw = await searchParams;

  const rawEstado = first(raw.estado);
  const estado = ORDER_STATUSES.find((status) => status === rawEstado);

  // Se quitan los caracteres que rompen el filtro de búsqueda.
  const term = (first(raw.buscar) ?? "")
    .replace(/[,()%*\\:"']/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);

  const limit = Math.min(
    Math.max(parseInt(first(raw.mostrar) ?? "", 10) || PAGE_SIZE, PAGE_SIZE),
    MAX_ITEMS
  );
await io();
  const supabase = await createClient();

  const filter = term
    ? `code.ilike.%${term}%,buyer_name.ilike.%${term}%,buyer_phone.ilike.%${term}%`
    : null;

  // Lista principal: el filtro elegido, o todos menos los pendientes.
  let listQuery = supabase
    .from("orders")
    .select(SELECT, { count: "exact" })
    .order("created_at", { ascending: estado === "por_confirmar_pago" })
    .range(0, limit - 1);

  listQuery = estado
    ? listQuery.eq("status", estado)
    : listQuery.neq("status", "por_confirmar_pago");

  if (filter) listQuery = listQuery.or(filter);

  // Pendientes de confirmar: arriba y destacados (los más antiguos primero).
  let pendingQuery = supabase
    .from("orders")
    .select(SELECT)
    .eq("status", "por_confirmar_pago")
    .order("created_at", { ascending: true })
    .limit(50);

  if (filter) pendingQuery = pendingQuery.or(filter);

  const countsPromise = Promise.all(
    ORDER_STATUSES.map((status) =>
      supabase
        .from("orders")
        .select("id", { count: "exact", head: true })
        .eq("status", status)
    )
  );

  const [listResult, pendingResult, countResults] = await Promise.all([
    listQuery,
    estado ? Promise.resolve(null) : pendingQuery,
    countsPromise,
  ]);

  const rows = (listResult.data ?? []) as unknown as OrderRow[];
  const pending = (pendingResult?.data ?? []) as unknown as OrderRow[];
  const matching = listResult.count ?? rows.length;
  const hasError = Boolean(listResult.error);

  const counts = Object.fromEntries(
    ORDER_STATUSES.map((status, index) => [
      status,
      countResults[index].count ?? 0,
    ])
  ) as Record<(typeof ORDER_STATUSES)[number], number>;

  const allCount = ORDER_STATUSES.reduce((sum, status) => sum + counts[status], 0);

  const tabs = [
    { value: undefined, label: "Todos", count: allCount, dot: null },
    ...ORDER_STATUSES.map((status) => ({
      value: status as string | undefined,
      label: statusLabel(status, "envio"),
      count: counts[status],
      dot: STATUS_DOT[status],
    })),
  ];

  const nothing = !hasError && rows.length === 0 && pending.length === 0;

  return (
    <div className="space-y-6">
      <Header />

      {/* Filtros por estado */}
      <nav
        aria-label="Filtrar por estado"
        className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0"
      >
        {tabs.map((tab) => {
          const active = tab.value === estado;

          return (
            <Link
              key={tab.label}
              href={pageHref({ estado: tab.value, buscar: term })}
              aria-current={active ? "page" : undefined}
              className={`flex h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition ${
                active
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-foreground hover:bg-muted"
              }`}
            >
              {tab.dot && (
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 rounded-full ${tab.dot}`}
                />
              )}
              {tab.label}
              <span className={active ? "opacity-80" : "text-muted-foreground"}>
                {tab.count}
              </span>
            </Link>
          );
        })}
      </nav>

      {/* Búsqueda */}
      <form action="/admin/pedidos" method="get" className="flex gap-2">
        {estado && <input type="hidden" name="estado" value={estado} />}

        <div className="relative flex-1">
          <Search
            size={18}
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground"
          />

          <input
            type="search"
            name="buscar"
            defaultValue={term}
            maxLength={60}
            placeholder="Buscar por código, nombre o teléfono"
            aria-label="Buscar pedidos"
            className="h-12 w-full rounded-xl border border-border bg-card pl-11 pr-4 text-base outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>

        <button
          type="submit"
          className="h-12 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground hover:opacity-90"
        >
          Buscar
        </button>
      </form>

      {term && (
        <p className="text-sm text-muted-foreground">
          Resultados para “{term}”.{" "}
          <Link
            href={pageHref({ estado })}
            className="font-semibold text-foreground underline underline-offset-4"
          >
            Quitar búsqueda
          </Link>
        </p>
      )}

      {hasError && (
        <div className="rounded-xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">
          No pudimos cargar los pedidos. Prueba con “Actualizar”.
        </div>
      )}

      {nothing && (
        <section className="rounded-xl border border-border bg-card px-5 py-12 text-center">
          <ShoppingBag className="mx-auto mb-4 text-muted-foreground" size={36} />

          <h2 className="font-semibold text-foreground">
            {term || estado
              ? "No hay pedidos con esos filtros"
              : "Aún no tienes pedidos"}
          </h2>

          <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
            {term || estado
              ? "Prueba con otro estado o quita la búsqueda."
              : "Cuando un cliente compre en tu tienda, su pedido aparecerá aquí."}
          </p>

          {(term || estado) && (
            <Link
              href="/admin/pedidos"
              className="mt-5 inline-flex h-11 items-center rounded-xl border border-border px-5 text-sm font-semibold hover:bg-muted"
            >
              Ver todos los pedidos
            </Link>
          )}
        </section>
      )}

      {/* Por confirmar pago: destacados arriba */}
      {pending.length > 0 && (
        <section aria-labelledby="pendientes" className="space-y-3">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 id="pendientes" className="text-lg font-bold">
              Por confirmar pago ({pending.length})
            </h2>
            <p className="text-sm text-muted-foreground">
              Los más antiguos primero.
            </p>
          </div>

          <OrderList rows={pending} highlight />
        </section>
      )}

      {/* Resto de pedidos o filtro elegido */}
      {rows.length > 0 && (
        <section aria-labelledby="lista" className="space-y-3">
          <h2 id="lista" className="text-lg font-bold">
            {estado
              ? `${statusLabel(estado, "envio")} (${matching})`
              : pending.length > 0
                ? `Otros pedidos (${matching})`
                : `Todos los pedidos (${matching})`}
          </h2>

          <OrderList rows={rows} highlight={estado === "por_confirmar_pago"} />

          {matching > rows.length && (
            <div className="flex flex-col items-center gap-2 pt-2">
              <p className="text-sm text-muted-foreground">
                Mostrando {rows.length} de {matching}
              </p>

              <Link
                href={pageHref({
                  estado,
                  buscar: term,
                  mostrar: limit + PAGE_SIZE,
                })}
                scroll={false}
                className="flex h-12 items-center justify-center rounded-xl border border-border bg-card px-10 text-sm font-semibold hover:bg-muted"
              >
                Cargar más
              </Link>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

export default function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<RawParams>;
}) {
  return (
    <Suspense fallback={<OrdersSkeleton />}>
      <OrdersContent searchParams={searchParams} />
    </Suspense>
  );
}