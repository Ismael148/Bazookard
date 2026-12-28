// Client Supabase côté navigateur (Phase 1.5+ : active la vraie persistance).
// Tant que les variables d'env ne sont pas définies, l'app tourne en mode DÉMO (localStorage).
import { createBrowserClient } from "@supabase/ssr";

export function supabaseEnabled(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      // Lecture toujours fraîche : on empêche le navigateur de servir une
      // réponse Supabase mise en cache (sinon la carte publique reste figée).
      global: {
        fetch: (input: RequestInfo | URL, init?: RequestInit) =>
          fetch(input, { ...init, cache: "no-store" }),
      },
    }
  );
}
