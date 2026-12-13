
"use client";

import { useEffect, useState } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";

export default function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  function changeTheme(value: string) {
    setTheme(value);

    document.cookie = `ecommerce-theme=${value}; path=/; max-age=31536000; samesite=lax`;
  }

  if (!mounted) {
    return (
      <div
        aria-hidden="true"
        className="h-11 w-11 rounded-lg bg-muted"
      />
    );
  }

  return (
    <div className="flex items-center gap-1 rounded-lg border border-border bg-card p-1">
      <button
        type="button"
        onClick={() => changeTheme("light")}
        aria-label="Activar modo claro"
        aria-pressed={theme === "light"}
        title="Modo claro"
        className={`flex h-9 w-9 items-center justify-center rounded-md ${
          theme === "light"
            ? "bg-primary text-primary-foreground"
            : "text-muted-foreground hover:bg-muted"
        }`}
      >
        <Sun size={19} />
      </button>

      <button
        type="button"
        onClick={() => changeTheme("dark")}
        aria-label="Activar modo oscuro"
        aria-pressed={theme === "dark"}
        title="Modo oscuro"
        className={`flex h-9 w-9 items-center justify-center rounded-md ${
          theme === "dark"
            ? "bg-primary text-primary-foreground"
            : "text-muted-foreground hover:bg-muted"
        }`}
      >
        <Moon size={19} />
      </button>

      <button
        type="button"
        onClick={() => changeTheme("system")}
        aria-label="Usar tema del dispositivo"
        aria-pressed={theme === "system"}
        title="Automático"
        className={`flex h-9 w-9 items-center justify-center rounded-md ${
          theme === "system"
            ? "bg-primary text-primary-foreground"
            : "text-muted-foreground hover:bg-muted"
        }`}
      >
        <Monitor size={19} />
      </button>
    </div>
  );
}
