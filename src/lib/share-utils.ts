import { toast } from "sonner";
import { triggerConfetti } from "./confetti";

/**
 * Copies the current tool state as a shareable deep link URL to clipboard,
 * updates the browser URL without reload, and triggers celebratory confetti.
 */
export function copyShareUrl(
  params: Record<string, string | number | boolean | undefined | null>,
  toolName = "Calculation",
  lang?: string
) {
  if (typeof window === "undefined") return;

  try {
    const url = new URL(window.location.origin + window.location.pathname);
    
    Object.entries(params).forEach(([key, val]) => {
      if (val !== undefined && val !== null && val !== "") {
        url.searchParams.set(key, String(val));
      }
    });

    const successMsg =
      lang === "es"
        ? `¡Enlace compartible de ${toolName} copiado al portapapeles!`
        : lang === "pt"
        ? `Link compartilhável de ${toolName} copiado para a área de transferência!`
        : `Shareable ${toolName} link copied to clipboard!`;

    const fallbackMsg =
      lang === "es"
        ? "URL actualizada con los parámetros."
        : lang === "pt"
        ? "URL atualizada com os parâmetros."
        : "URL updated with parameters.";

    navigator.clipboard.writeText(url.toString()).then(() => {
      window.history.replaceState({}, "", url.toString());
      triggerConfetti();
      toast.success(successMsg);
    }).catch(() => {
      window.history.replaceState({}, "", url.toString());
      toast.info(fallbackMsg);
    });
  } catch (err) {
    console.error("Error generating share link:", err);
  }
}
