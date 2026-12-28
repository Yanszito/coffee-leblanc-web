import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import type { CoffeeWorkspaceState } from "@/types/coffee";

let cachedClient: SupabaseClient | null = null;

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (!cachedClient) {
    cachedClient = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );
  }
  return cachedClient;
}

export async function getCloudUser(): Promise<User | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  const { data } = await client.auth.getUser();
  return data.user ?? null;
}

export function subscribeAuthChange(cb: (user: User | null) => void): () => void {
  const client = getSupabaseClient();
  if (!client) return () => {};
  const { data } = client.auth.onAuthStateChange((_event, session) => {
    cb(session?.user ?? null);
  });
  return () => data.subscription.unsubscribe();
}

export async function signUpWithPassword(
  email: string,
  password: string
): Promise<{ error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { error: "Supabase não configurado." };
  const { error } = await client.auth.signUp({ email, password });
  return error ? { error: error.message } : {};
}

export async function signInWithPassword(
  email: string,
  password: string
): Promise<{ error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { error: "Supabase não configurado." };
  const { error } = await client.auth.signInWithPassword({ email, password });
  return error ? { error: error.message } : {};
}

export async function signInWithMagicLink(email: string): Promise<{ error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { error: "Supabase não configurado." };
  const { error } = await client.auth.signInWithOtp({
    email,
    options: {
      emailRedirectTo: typeof window !== "undefined" ? window.location.origin : undefined,
    },
  });
  return error ? { error: error.message } : {};
}

export async function signOutCloud(): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;
  await client.auth.signOut();
}

export async function pushWorkspaceToCloud(
  state: CoffeeWorkspaceState
): Promise<{ ok: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: "Supabase não configurado." };
  const user = await getCloudUser();
  if (!user) return { ok: false, error: "Faça login primeiro." };

  const { error } = await client.from("coffee_workspaces").upsert(
    {
      user_id: user.id,
      schema_version: state.schemaVersion,
      payload: state,
      updated_at: state.updatedAt,
    },
    { onConflict: "user_id" }
  );

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function pullWorkspaceFromCloud(): Promise<{
  state: CoffeeWorkspaceState | null;
  error?: string;
}> {
  const client = getSupabaseClient();
  if (!client) return { state: null, error: "Supabase não configurado." };
  const user = await getCloudUser();
  if (!user) return { state: null, error: "Faça login primeiro." };

  const { data, error } = await client
    .from("coffee_workspaces")
    .select("payload")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) return { state: null, error: error.message };
  return { state: (data?.payload as CoffeeWorkspaceState) ?? null };
}
