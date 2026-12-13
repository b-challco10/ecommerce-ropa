import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Cliente de Supabase con permisos de servidor.
 * Se salta las políticas de seguridad (RLS): usar SOLO en código del servidor
 * (Server Actions, rutas API), nunca en componentes de cliente.
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    throw new Error(
      "Falta NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en las variables de entorno."
    );
  }

  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}