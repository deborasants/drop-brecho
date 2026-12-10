import { createBrowserClient } from "@supabase/ssr";

export function createClient(options?: { fetch?: typeof fetch }) {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    options?.fetch
      ? {
          isSingleton: false,
          global: { fetch: options.fetch },
        }
      : undefined,
  );
}
