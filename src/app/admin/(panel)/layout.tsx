
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import AdminNavigation from "@/components/admin/admin-navigation";
import LogoutButton from "./logout-button";

async function AdminLayoutContent({
  children,
}: {
  children: React.ReactNode;
}) {
  await connection();

  const supabase = await createClient();

  // Verificar que exista una sesión.
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/admin/login");
  }

  // Verificar que el usuario sea administrador.
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profileError || profile?.role !== "owner") {
    await supabase.auth.signOut();
    redirect("/admin/login?error=sin_autorizacion");
  }

  // Obtener nombre y logo de la tienda.
  const { data: store, error: storeError } = await supabase
    .from("store_settings")
    .select("name, logo_url")
    .eq("id", 1)
    .single();

  if (storeError) {
    throw new Error("No se pudo cargar la configuración de la tienda.");
  }

  const storeName = store.name || "Mi tienda";

  return (
    <div className="admin-theme min-h-screen bg-background text-foreground">
      <AdminNavigation
        storeName={storeName}
        logoUrl={store.logo_url}
      />

      {/* Área principal */}
      <div className="min-h-screen md:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-background/95 px-4 backdrop-blur sm:px-6">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-foreground">
              {storeName}
            </p>
            <p className="text-xs text-muted-foreground">
              Panel de administración
            </p>
          </div>

          <LogoutButton />
        </header>

        <main className="mx-auto w-full max-w-7xl p-4 pb-24 sm:p-6 sm:pb-8">
          {children}
        </main>
      </div>
    </div>
  );
}

export default function AdminPanelLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <main className="admin-theme flex min-h-screen items-center justify-center bg-background">
          <p className="text-sm text-muted-foreground">
            Cargando panel...
          </p>
        </main>
      }
    >
      <AdminLayoutContent>{children}</AdminLayoutContent>
    </Suspense>
  );
}
