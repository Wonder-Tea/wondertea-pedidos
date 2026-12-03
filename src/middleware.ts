import { NextResponse, type NextRequest } from "next/server";

/**
 * Separa os dois endereços do mesmo site:
 *  - painel.*  → "/" abre o painel (login)
 *  - pedidos.* → o painel não é acessível (clientes só veem o formulário)
 * Outros hosts (ex.: *.vercel.app, localhost) funcionam normalmente.
 */
export function middleware(req: NextRequest) {
  const host = (req.headers.get("host") ?? "").toLowerCase();
  const { pathname } = req.nextUrl;

  if (host.startsWith("painel.") && pathname === "/") {
    const url = req.nextUrl.clone();
    url.pathname = "/painel";
    return NextResponse.rewrite(url);
  }
  if (host.startsWith("pedidos.") && pathname.startsWith("/painel")) {
    const url = req.nextUrl.clone();
    url.pathname = "/404";
    return NextResponse.rewrite(url, { status: 404 });
  }
  return NextResponse.next();
}

export const config = { matcher: ["/", "/painel/:path*"] };
