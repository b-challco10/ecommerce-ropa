import { Suspense } from "react";
import { connection } from "next/server";
import { Press_Start_2P } from "next/font/google";
import { createClient } from "@/lib/supabase/server";
import AnnouncementBar from "@/components/tienda/announcement-bar";
import Navbar from "@/components/tienda/navbar";
import Footer from "@/components/tienda/footer";
import WhatsAppFloat from "@/components/tienda/whatsapp-float";
import { CartProvider } from "@/components/tienda/cart-provider";
import CartDrawer from "@/components/tienda/cart-drawer";

/** Fuente de píxeles del banner LED (solo se carga en la tienda). */
const pixel = Press_Start_2P({
  weight: "400",
  subsets: ["latin", "latin-ext"],
  display: "swap",
  variable: "--font-pixel",
});

async function StoreContent({
  children,
}: {
  children: React.ReactNode;
}) {
  await connection();

  const supabase = await createClient();

  const [{ data: store }, { data: categories }] = await Promise.all([
    supabase
      .from("store_settings")
      .select("name, logo_url, whatsapp, tiktok, instagram")
      .eq("id", 1)
      .maybeSingle(),

    supabase
      .from("categories")
      .select("id, name, slug")
      .eq("show_in_store", true)
      .order("name", { ascending: true }),
  ]);

  const storeName = store?.name || "Mi tienda";

  return (
    <CartProvider>
      <div
        className={`${pixel.variable} flex min-h-screen flex-col bg-background text-foreground`}
      >
        <AnnouncementBar />

        <Navbar
          storeName={storeName}
          logoUrl={store?.logo_url ?? null}
          categories={categories ?? []}
          whatsapp={store?.whatsapp ?? null}
          tiktok={store?.tiktok ?? null}
          instagram={store?.instagram ?? null}
        />

        <main className="flex-1">{children}</main>

        <Footer
          storeName={storeName}
          whatsapp={store?.whatsapp ?? null}
          tiktok={store?.tiktok ?? null}
          instagram={store?.instagram ?? null}
        />

        <WhatsAppFloat
          whatsapp={store?.whatsapp ?? null}
          storeName={storeName}
        />
      </div>

      <CartDrawer />
    </CartProvider>
  );
}

export default function StoreLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen flex-col bg-background">
          <div className="h-[30px] animate-pulse bg-muted sm:h-10" />
          <div className="h-16 animate-pulse border-b border-border bg-background" />
          <main className="flex-1" />
        </div>
      }
    >
      <StoreContent>{children}</StoreContent>
    </Suspense>
  );
}