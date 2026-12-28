import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const AssistSchema = z.object({
  provider: z.enum(["auto", "gemini", "openai", "anthropic"]).default("auto"),
  model: z.string().max(80).optional(),
  systemPrompt: z.string().max(4000).optional(),
  userPrompt: z.string().min(1).max(16000),
});

async function callGemini(apiKey: string, model: string, systemPrompt: string, userPrompt: string) {
  const targetModel = model || process.env.GEMINI_MODEL || "gemini-2.5-flash";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(targetModel)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: systemPrompt ? { parts: [{ text: systemPrompt }] } : undefined,
      contents: [{ role: "user", parts: [{ text: userPrompt }] }],
    }),
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(`Gemini retornou HTTP ${res.status}`);
  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";
  if (!text) throw new Error("Gemini retornou resposta vazia.");
  return { text, provider: "gemini", model: targetModel };
}

async function callOpenAI(apiKey: string, model: string, systemPrompt: string, userPrompt: string) {
  const targetModel = model || process.env.OPENAI_MODEL || "gpt-4o-mini";
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: targetModel,
      messages: [
        ...(systemPrompt ? [{ role: "system", content: systemPrompt }] : []),
        { role: "user", content: userPrompt },
      ],
    }),
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(`OpenAI retornou HTTP ${res.status}`);
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = data.choices?.[0]?.message?.content || "";
  if (!text) throw new Error("OpenAI retornou resposta vazia.");
  return { text, provider: "openai", model: targetModel };
}

async function callAnthropic(apiKey: string, model: string, systemPrompt: string, userPrompt: string) {
  const targetModel = model || process.env.ANTHROPIC_MODEL || "claude-3-5-sonnet-latest";
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: targetModel,
      max_tokens: 1400,
      system: systemPrompt || undefined,
      messages: [{ role: "user", content: userPrompt }],
    }),
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(`Anthropic retornou HTTP ${res.status}`);
  const data = (await res.json()) as {
    content?: Array<{ type?: string; text?: string }>;
  };
  const text = data.content?.filter((c) => c.type === "text").map((c) => c.text || "").join("") || "";
  if (!text) throw new Error("Anthropic retornou resposta vazia.");
  return { text, provider: "anthropic", model: targetModel };
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = AssistSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Requisição de IA inválida." }, { status: 400 });
    }

    const { provider, model, systemPrompt = "", userPrompt } = parsed.data;
    const headerKey = req.headers.get("x-byok-key")?.trim() || "";
    const headerProvider = req.headers.get("x-byok-provider")?.trim() || "";

    const candidates: Array<{ id: "gemini" | "openai" | "anthropic"; key: string }> = [];
    if (headerKey && (headerProvider === "gemini" || headerProvider === "openai" || headerProvider === "anthropic")) {
      candidates.push({ id: headerProvider, key: headerKey });
    }

    const envMap: Record<"gemini" | "openai" | "anthropic", string> = {
      gemini: process.env.GEMINI_API_KEY?.trim() || "",
      openai: process.env.OPENAI_API_KEY?.trim() || "",
      anthropic: process.env.ANTHROPIC_API_KEY?.trim() || "",
    };

    if (provider !== "auto") {
      if (headerKey && !headerProvider) {
        candidates.push({ id: provider, key: headerKey });
      }
      if (envMap[provider]) {
        candidates.push({ id: provider, key: envMap[provider] });
      }
    } else {
      for (const pid of ["gemini", "openai", "anthropic"] as const) {
        if (envMap[pid]) candidates.push({ id: pid, key: envMap[pid] });
      }
    }

    const chosen = candidates.find((c) => Boolean(c.key));
    if (!chosen) {
      return NextResponse.json({
        fallback: true,
        reason: "Nenhuma chave BYOK ou de servidor configurada.",
      });
    }

    const result =
      chosen.id === "gemini"
        ? await callGemini(chosen.key, model || "", systemPrompt, userPrompt)
        : chosen.id === "openai"
        ? await callOpenAI(chosen.key, model || "", systemPrompt, userPrompt)
        : await callAnthropic(chosen.key, model || "", systemPrompt, userPrompt);

    return NextResponse.json({
      fallback: false,
      ...result,
    });
  } catch (err) {
    return NextResponse.json(
      {
        fallback: true,
        error: err instanceof Error ? err.message : "Erro ao consultar provedor de IA.",
      },
      { status: 502 }
    );
  }
}
