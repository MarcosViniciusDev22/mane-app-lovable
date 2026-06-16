import { useState } from "react";
import { ImageIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Imagem ilustrativa do questionário.
 * - Carregando: shimmer suave (fundo creme).
 * - Sem imagem ainda OU erro de carregamento: mostra um placeholder tracejado
 *   reservando o espaço (para as fotos serem adicionadas depois em public/quiz/).
 */
export function ImagemQuiz({
  src,
  alt,
  className,
}: {
  src?: string;
  alt: string;
  className?: string;
}) {
  const [estado, setEstado] = useState<"load" | "ok" | "erro">("load");
  const semImagem = !src || estado === "erro";

  return (
    <div
      className={cn(
        "relative flex items-center justify-center overflow-hidden rounded-lg bg-secondary",
        semImagem ? "border border-dashed border-border" : "",
        className,
      )}
    >
      {semImagem ? (
        <ImageIcon className="h-6 w-6 text-muted-foreground/40" aria-hidden />
      ) : (
        <>
          {estado === "load" && (
            <div className="absolute inset-0 animate-pulse bg-secondary" />
          )}
          <img
            src={src}
            alt={alt}
            loading="lazy"
            onLoad={() => setEstado("ok")}
            onError={() => setEstado("erro")}
            className={cn(
              "h-full w-full object-cover transition-opacity duration-300",
              estado === "ok" ? "opacity-100" : "opacity-0",
            )}
            style={{ objectPosition: "center 15%" }}
          />
        </>
      )}
    </div>
  );
}
