
import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { Suspense } from "react";
import ThemeProvider from "@/components/theme-provider";
import ThemeProviderServer from "@/components/theme-provider-server";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: {
    default: "Tienda de ropa",
    template: "%s | Tienda de ropa",
  },
  description: "Tienda online de ropa.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="es"
      suppressHydrationWarning
      className={`${inter.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-background font-sans text-foreground">
        <Suspense
          fallback={
            <ThemeProvider initialTheme="system">
              {children}
            </ThemeProvider>
          }
        >
          <ThemeProviderServer>
            {children}
          </ThemeProviderServer>
        </Suspense>
      </body>
    </html>
  );
}
