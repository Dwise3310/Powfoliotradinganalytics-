import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { CookieOptions } from "@supabase/ssr";

type CookieToSet = { name: string; value: string; options: CookieOptions };

export async function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("Supabase environment variables are missing.");
  const cookieStore = await cookies();

  const setAll = (items: CookieToSet[]): void => {
    try {
      for (const item of items) {
        cookieStore.set(item.name, item.value, item.options);
      }
    } catch {
      // Server Components cannot write cookies; middleware refreshes them.
    }
  };

  return createServerClient(url, key, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      // @supabase/ssr 0.5.x ships untyped cookie callback parameters in some
      // TypeScript combinations. The typed wrapper above keeps our code strict.
      setAll: setAll as never
    }
  });
}
