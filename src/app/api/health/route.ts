import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    ok: true,
    app: "coffee-leblanc-web",
    version: "1.0.0",
    mode: "local-first",
    capabilities: {
      supabaseConfigured: Boolean(
        process.env.NEXT_PUBLIC_SUPABASE_URL &&
          process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
      ),
      serverProviders: {
        gemini: Boolean(process.env.GEMINI_API_KEY),
        openai: Boolean(process.env.OPENAI_API_KEY),
        anthropic: Boolean(process.env.ANTHROPIC_API_KEY),
      },
      adzunaConfigured: Boolean(
        process.env.ADZUNA_APP_ID && process.env.ADZUNA_APP_KEY
      ),
    },
  });
}
