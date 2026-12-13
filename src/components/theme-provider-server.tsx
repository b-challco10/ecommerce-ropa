
import { cookies } from "next/headers";
import type { ReactNode } from "react";
import ThemeProvider from "@/components/theme-provider";

export default async function ThemeProviderServer({
  children,
}: {
  children: ReactNode;
}) {
  const cookieStore = await cookies();
  const savedTheme = cookieStore.get("ecommerce-theme")?.value;

  const initialTheme =
    savedTheme === "light" || savedTheme === "dark"
      ? savedTheme
      : "system";

  return (
    <ThemeProvider initialTheme={initialTheme}>
      {children}
    </ThemeProvider>
  );
}
