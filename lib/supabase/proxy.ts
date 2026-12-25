import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { CookieOptions } from "@supabase/ssr";

type CookieToSet = { name: string; value: string; options: CookieOptions };

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return response;

  const setAll = (items: CookieToSet[]): void => {
    for (const item of items) request.cookies.set(item.name, item.value);
    response = NextResponse.next({ request });
    for (const item of items) response.cookies.set(item.name, item.value, item.options);
  };

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      // See the matching typed adapter note in server.ts.
      setAll: setAll as never
    }
  });

  const { data: { user } } = await supabase.auth.getUser();
  const pathname = request.nextUrl.pathname;
  if (user && request.method === "GET" && !pathname.startsWith("/api/") && !pathname.startsWith("/auth/") && pathname !== "/favicon.ico") {
    try {
      await supabase.from("ops_events").insert({ event_name: "page_view", actor_user_id: user.id, route: pathname, method: "GET" });
    } catch {
      // Telemetry must never block normal navigation.
    }
  }
  const isAuthRoute = pathname === "/login" || pathname === "/signup";

  if (!user && pathname.startsWith("/dashboard")) {
    const target = request.nextUrl.clone();
    target.pathname = "/login";
    target.searchParams.set("next", pathname);
    return NextResponse.redirect(target);
  }

  if (user && isAuthRoute) {
    const target = request.nextUrl.clone();
    target.pathname = "/dashboard";
    target.search = "";
    return NextResponse.redirect(target);
  }

  return response;
}
