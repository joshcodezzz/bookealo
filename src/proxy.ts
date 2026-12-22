import { NextResponse, type NextRequest } from "next/server";
import { MARKDOWN_PATH_HEADER, classifyMarkdownPath, prefersMarkdown } from "@/lib/agent/markdown";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Agentes que piden Markdown (Accept: text/markdown) reciben la versión en Markdown de la página
  // pública, o un 404 en Markdown si la ruta no existe. La dirección no cambia.
  if ((request.method === "GET" || request.method === "HEAD") && prefersMarkdown(request.headers.get("accept"))) {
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

  return updateSession(request);
}

/**
 * Solo pasa por aquí lo que lo necesita: pantallas con sesión y agentes que piden Markdown. Las páginas
 * públicas salen directo de la red de entrega, sin despertar al servidor.
 */
export const config = {
  matcher: [
    "/login",
    "/registro",
    "/publicar",
    "/mis-reservas/:path*",
    "/perfil/:path*",
    "/mensajes/:path*",
    "/panel/:path*",
    "/admin/:path*",
    {
      source: "/((?!_next/|api/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|woff2|js|css|map)$).*)",
      has: [{ type: "header", key: "accept", value: ".*text/(?:x-)?markdown.*" }],
    },
  ],
};
