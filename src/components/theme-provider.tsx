
"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";
import type { ReactNode } from "react";

type Props = {
  children: ReactNode;
  initialTheme: string;
};

export default function ThemeProvider({
  children,
  initialTheme,
}: Props) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme={initialTheme}
      enableSystem
      themes={["light", "dark", "system"]}
      storageKey="ecommerce-theme"
    >
      {children}
    </NextThemesProvider>
  );
}
