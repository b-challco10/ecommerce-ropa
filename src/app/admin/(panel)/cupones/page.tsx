import { Suspense } from "react";
import { io } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import CouponManager from "@/components/admin/cupones/coupon-manager";
import {
  buildCouponViews,
  currentTime,
  type CouponRow,
} from "@/lib/admin-coupons";

function CouponsSkeleton() {
  return (
    <div className="space-y-6" aria-hidden="true">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Cupones</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Crea códigos de descuento para tus clientes.
        </p>
      </div>

      <div className="grid animate-pulse gap-4 md:grid-cols-2 xl:grid-cols-3">
        <div className="h-64 rounded-2xl bg-muted" />
        <div className="h-64 rounded-2xl bg-muted" />
        <div className="hidden h-64 rounded-2xl bg-muted xl:block" />
      </div>
    </div>
  );
}

async function CouponsContent() {
  await io();

  const supabase = await createClient();

  const { data, error } = await supabase
    .from("coupons")
    .select(
      "id, code, discount_type, discount_value, minimum_purchase, max_uses, uses_count, starts_at, expires_at, show_in_store, created_at"
    )
    .order("created_at", { ascending: false });

  if (error) {
    console.error("coupons", error.code, error.message);

    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold text-foreground">Cupones</h1>

        <div className="rounded-xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">
          No pudimos cargar los cupones. Recarga la página para intentarlo de
          nuevo.
        </div>
      </div>
    );
  }

  const coupons = buildCouponViews(
    (data ?? []) as unknown as CouponRow[],
    currentTime()
  );

  return <CouponManager coupons={coupons} />;
}

export default function CouponsPage() {
  return (
    <Suspense fallback={<CouponsSkeleton />}>
      <CouponsContent />
    </Suspense>
  );
}