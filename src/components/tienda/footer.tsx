
import Link from "next/link";
import {
  MessageCircle,
} from "lucide-react";
import { SiInstagram, SiTiktok } from "@icons-pack/react-simple-icons";
type Props = {
  storeName: string;
  whatsapp: string | null;
  tiktok: string | null;
  instagram: string | null;
};

function whatsappUrl(phone: string | null) {
  if (!phone) return null;

  const number = phone.replace(/\D/g, "");
  return number ? `https://wa.me/${number}` : null;
}

function socialUrl(value: string | null, platform: "tiktok" | "instagram") {
  if (!value) return null;

  if (value.startsWith("http://") || value.startsWith("https://")) {
    return value;
  }

  const username = value.replace(/^@/, "");

  return platform === "tiktok"
    ? `https://www.tiktok.com/@${username}`
    : `https://www.instagram.com/${username}`;
}

export default function Footer({
  storeName,
  whatsapp,
  tiktok,
  instagram,
}: Props) {
  const whatsappLink = whatsappUrl(whatsapp);
  const tiktokLink = socialUrl(tiktok, "tiktok");
  const instagramLink = socialUrl(instagram, "instagram");

  return (
    <footer className="mt-16 border-t border-border bg-card">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-10 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
        <div>
          <h2 className="text-lg font-bold text-card-foreground">
            {storeName}
          </h2>
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-muted-foreground">
            Descubre nuestras prendas y encuentra tu próximo estilo favorito.
          </p>
        </div>

        <div>
          <h3 className="font-semibold text-card-foreground">
            Navegación
          </h3>
          <div className="mt-3 flex flex-col gap-3 text-sm text-muted-foreground">
            <Link href="/" className="hover:text-primary">Inicio</Link>
            <Link href="/catalogo" className="hover:text-primary">Catálogo</Link>
          </div>
        </div>

        <div>
          <h3 className="font-semibold text-card-foreground">
            Ayuda
          </h3>
          <div className="mt-3 flex flex-col gap-3 text-sm text-muted-foreground">
            {whatsappLink ? (
              <a href={whatsappLink} target="_blank" rel="noreferrer" className="hover:text-primary">
                Contactar por WhatsApp
              </a>
            ) : (
              <span>Próximamente</span>
            )}
          </div>
        </div>

        <div>
          <h3 className="font-semibold text-card-foreground">
            Síguenos
          </h3>

          <div className="mt-3 flex items-center gap-3">
            {whatsappLink && (
              <a
                href={whatsappLink}
                target="_blank"
                rel="noreferrer"
                aria-label="WhatsApp"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-whatsapp text-white"
              >
                <MessageCircle size={19} />
              </a>
            )}

            {tiktokLink && (
              <a
                href={tiktokLink}
                target="_blank"
                rel="noreferrer"
                aria-label="TikTok"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-border text-card-foreground hover:bg-muted"
              >
                <SiTiktok size={22} />
              </a>
            )}

            {instagramLink && (
              <a
                href={instagramLink}
                target="_blank"
                rel="noreferrer"
                aria-label="Instagram"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-border text-card-foreground hover:bg-muted"
              >
                <SiInstagram size={22} />
              </a>
            )}
          </div>
        </div>
      </div>

      <div className="border-t border-border px-4 py-5 text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} {storeName}. Todos los derechos reservados.
      </div>
    </footer>
  );
}
