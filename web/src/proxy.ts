import { NextResponse, type NextRequest } from "next/server";
import { ROLE_COOKIE, SESSION_COOKIE } from "@/lib/session-cookie";

/** Lo único que puede abrir un ayudante. */
const HELPER_PATHS = ["/escanear", "/api/scan", "/api/auth/expired"];
// Consulta de sus eventos asignados; la API limita a cuáles.
const HELPER_EVENTS = /^\/(eventos(\/[a-f0-9]{24})?|api\/events\/[a-f0-9]{24}\/export)$/;

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  // App Android: llega al backend por el mismo dominio. La API valida las credenciales.
  // Solo se expone lo que la app usa, nunca el resto de /api/v1.
  if (
    pathname === "/api/v1/health" ||
    pathname === "/api/v1/auth/login" ||
    pathname.startsWith("/api/v1/device/")
  ) {
    const api = process.env.API_URL ?? "http://localhost:8080";
    return NextResponse.rewrite(new URL(pathname + search, api));
  }
  // Las server actions validan la sesión y el rol por sí mismas; un 307 aquí las rompería.
  if (request.headers.has("next-action")) return NextResponse.next();

  if (request.cookies.has(SESSION_COOKIE)) {
    const helper = request.cookies.get(ROLE_COOKIE)?.value === "ayudante";
    if (!helper || HELPER_PATHS.includes(pathname) || HELPER_EVENTS.test(pathname)) {
      return NextResponse.next();
    }
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "No tiene permisos para esta acción" }, { status: 403 });
    }
    return redirectTo(request, "/escanear");
  }

  // El escáner espera un 401, no un redirect: el route handler lo responde.
  if (pathname === "/api/scan") return NextResponse.next();

  return redirectTo(request, "/login", pathname === "/escanear" ? "?next=/escanear" : "");
}

function redirectTo(request: NextRequest, pathname: string, search = "") {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  url.search = search;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!login|_next/static|_next/image|brand/|icon.png).*)"],
};
