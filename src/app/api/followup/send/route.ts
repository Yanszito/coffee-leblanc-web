import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const SendSchema = z.object({
  platform: z.enum(["slack", "discord"]),
  webhookUrl: z.string().url().max(600),
  subject: z.string().max(200).optional().default(""),
  text: z.string().min(1).max(4000),
});

function isAllowedWebhookHost(platform: "slack" | "discord", urlStr: string): boolean {
  try {
    const u = new URL(urlStr);
    if (u.protocol !== "https:") return false;
    if (platform === "slack") return u.hostname === "hooks.slack.com";
    if (platform === "discord") {
      return u.hostname === "discord.com" || u.hostname === "discordapp.com";
    }
    return false;
  } catch {
    return false;
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = SendSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Payload inválido." }, { status: 400 });
    }
    const { platform, webhookUrl, subject, text } = parsed.data;
    if (!isAllowedWebhookHost(platform, webhookUrl)) {
      return NextResponse.json(
        { error: "URL de webhook não permitida (use HTTPS oficial Slack ou Discord)." },
        { status: 400 }
      );
    }

    const formatted = subject ? `*${subject}*\n${text}` : text;
    const payload =
      platform === "slack" ? { text: formatted } : { content: formatted.replace(/\*/g, "**") };

    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15000),
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: `Webhook retornou HTTP ${res.status}` },
        { status: 502 }
      );
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erro ao disparar webhook." },
      { status: 500 }
    );
  }
}
