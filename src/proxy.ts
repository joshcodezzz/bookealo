import { NextResponse, type NextRequest } from "next/server";
import {
  MARKDOWN_PATH_HEADER,
  classifyMarkdownPath,
  prefersMarkdown,
  variesOnAccept,
} from "@/lib/agent/markdown";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const method = request.method;

  // Agentes que piden Markdown (Accept: text/markdown) reciben la versión en Markdown de la página
  // pública, o un 404 en Markdown si la ruta no existe. La dirección no cambia.
  if ((method === "GET" || method === "HEAD") && prefersMarkdown(request.headers.get("accept"))) {
    const route = classifyMarkdownPath(pathname);
    if (route.kind !== "html") {
      const target = new URL("/api/agent/markdown", request.url);
      target.searchParams.set("path", pathname);
      // La ruta original también va en una cabecera: al reescribir, la consulta puede no conservarse.
      const headers = new Headers(request.headers);
      headers.set(MARKDOWN_PATH_HEADER, pathname);
      return NextResponse.rewrite(target, { request: { headers } });
    }
  }

  const response = await updateSession(request);
  // La misma dirección puede responder HTML o Markdown según Accept: las cachés deben saberlo.
  if (variesOnAccept(pathname) && !response.headers.has("location")) {
    const vary = response.headers.get("vary");
    if (!vary || !/(^|,)\s*accept\s*(,|$)/i.test(vary)) {
      response.headers.set("Vary", vary ? `${vary}, Accept` : "Accept");
    }
  }
  return response;
}

export const config = {
  matcher: [
    /*
     * Ejecuta proxy en todas las rutas salvo archivos estáticos e imágenes:
     * - _next/static
     * - _next/image
     * - favicon.ico y extensiones estáticas comunes
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
