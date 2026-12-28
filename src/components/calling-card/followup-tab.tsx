"use client";

import React, { useMemo, useState } from "react";
import {
  Bell,
  CheckCircle2,
  Copy,
  ExternalLink,
  Pencil,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useCoffee } from "@/store/coffee-provider";
import type { FollowupMessage, FollowupPlatform } from "@/types/coffee";
import { Badge, EmptyBox } from "@/components/ui/primitives";
import { nowISO, todayISO, uid } from "@/lib/utils";

function detectDestination(
  platform: FollowupPlatform,
  raw: string
): { valid: boolean; kind?: "pessoa" | "grupo" | "canal"; hint: string } {
  const d = raw.trim();
  if (!d) return { valid: false, hint: "" };
  if (platform === "slack" || platform === "discord") {
    if (d.startsWith("https://")) return { valid: true, kind: "canal", hint: "Webhook HTTPS" };
    if (/^#[\w\-.]{1,80}$/.test(d)) return { valid: true, kind: "canal", hint: "Canal" };
    const m = d.match(/^([CGDUW])[A-Z0-9]{8,14}$/);
    if (m) return { valid: true, kind: m[1] === "C" ? "canal" : m[1] === "G" ? "grupo" : "pessoa", hint: "ID válido" };
    return { valid: false, hint: "Use #canal, ID ou Webhook configurado" };
  }
  if (platform === "whatsapp") {
    if (d.toLowerCase().endsWith("@g.us")) return { valid: true, kind: "grupo", hint: "Grupo" };
    const digits = d.replace(/[\s\-()+.]/g, "");
    if (/^\d{12,15}$/.test(digits)) return { valid: true, kind: "pessoa", hint: `+${digits}` };
    return { valid: false, hint: "DDI+DDD+número (ex: 5511999990000)" };
  }
  const emails = d.split(/[,;\s]+/).filter(Boolean);
  const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (emails.length > 0 && emails.every((em) => re.test(em))) {
    return { valid: true, kind: emails.length === 1 ? "pessoa" : "grupo", hint: `${emails.length} e-mail(s)` };
  }
  return { valid: false, hint: "E-mail inválido" };
}

export function FollowupTab() {
  const { state, secrets, updateState, notify } = useCoffee();
  const [editId, setEditId] = useState<string | null>(null);
  const [plataforma, setPlataforma] = useState<FollowupPlatform>("email");
  const [destino, setDestino] = useState("");
  const [assunto, setAssunto] = useState("");
  const [texto, setTexto] = useState("");
  const [agendadoPara, setAgendadoPara] = useState(`${todayISO()}T10:00`);
  const [repetir, setRepetir] = useState<FollowupMessage["repetir"]>("nenhuma");
  const [confirmado, setConfirmado] = useState(false);
  const [sendingId, setSendingId] = useState<string | null>(null);

  const det = useMemo(() => detectDestination(plataforma, destino), [plataforma, destino]);

  const requestNotif = async () => {
    if (typeof Notification === "undefined") {
      notify("Notificações indisponíveis neste navegador", undefined, "warn");
      return;
    }
    const perm = await Notification.requestPermission();
    notify(perm === "granted" ? "Alertas ativados" : "Permissão negada");
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!det.valid || !det.kind || !texto.trim()) {
      notify("Verifique destino e mensagem", det.hint, "warn");
      return;
    }
    if (editId) {
      updateState((prev) => ({
        ...prev,
        followups: prev.followups.map((f) =>
          f.id === editId
            ? {
                ...f,
                plataforma,
                destino: destino.trim(),
                tipoDestino: det.kind!,
                assunto: assunto.trim() || "Follow-up",
                texto: texto.trim(),
                agendadoPara,
                repetir,
                confirmada: confirmado,
                status: confirmado ? "agendada" : "rascunho",
              }
            : f
        ),
      }));
      setEditId(null);
      notify("Follow-up atualizado");
    } else {
      updateState((prev) => ({
        ...prev,
        followups: [
          {
            id: uid("fu"),
            plataforma,
            destino: destino.trim(),
            tipoDestino: det.kind!,
            assunto: assunto.trim() || "Follow-up",
            texto: texto.trim(),
            agendadoPara,
            repetir,
            status: confirmado ? "agendada" : "rascunho",
            confirmada: confirmado,
            criadoEm: nowISO(),
          },
          ...prev.followups,
        ],
      }));
      notify(confirmado ? "Agendado" : "Rascunho salvo");
    }
    setDestino("");
    setAssunto("");
    setTexto("");
    setConfirmado(false);
  };

  const sendViaWebhook = async (f: FollowupMessage) => {
    const webhookUrl =
      f.destino.startsWith("https://")
        ? f.destino
        : f.plataforma === "slack"
        ? secrets.slackWebhook
        : secrets.discordWebhook;
    if (!webhookUrl) {
      notify("Webhook não configurado", "Configure em Ajustes > Conexões.", "warn");
      return;
    }
    setSendingId(f.id);
    try {
      const res = await fetch("/api/followup/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          platform: f.plataforma === "discord" ? "discord" : "slack",
          webhookUrl,
          subject: f.assunto,
          text: f.texto,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        notify("Falha no envio", data.error, "bad");
        return;
      }
      updateState((prev) => ({
        ...prev,
        followups: prev.followups.map((x) => (x.id === f.id ? { ...x, status: "enviada" } : x)),
      }));
      notify("Enviado via Webhook!");
    } finally {
      setSendingId(null);
    }
  };

  const draftWithAi = async () => {
    if (secrets.iaHabilitada && (secrets.geminiKey || secrets.openaiKey || secrets.anthropicKey)) {
      const provider = secrets.geminiKey ? "gemini" : secrets.openaiKey ? "openai" : "anthropic";
      const key = provider === "gemini" ? secrets.geminiKey : provider === "openai" ? secrets.openaiKey : secrets.anthropicKey;
      const res = await fetch("/api/ai/assist", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-byok-provider": provider, "x-byok-key": key },
        body: JSON.stringify({
          provider,
          systemPrompt: "Escreva uma mensagem curta e profissional de follow-up em português (máx 3 linhas).",
          userPrompt: `Plataforma: ${plataforma}. Assunto: ${assunto || "Acompanhamento"}.`,
        }),
      });
      const data = (await res.json()) as { fallback?: boolean; text?: string };
      if (!data.fallback && data.text) {
        setTexto(data.text.trim());
        return;
      }
    }
    setTexto("Olá! Passando para acompanhar o andamento e confirmar se precisa de algo da minha parte. Obrigado!");
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      <form onSubmit={handleSave} className="cl-card p-4 lg:col-span-5 flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <h2 className="font-pixel text-base">{editId ? "Editar Follow-up" : "Novo Follow-up"}</h2>
          <button type="button" onClick={requestNotif} className="cl-btn !py-1 !px-2 text-xs">
            <Bell size={12} /> Alertas
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <select className="cl-select text-xs" value={plataforma} onChange={(e) => setPlataforma(e.target.value as FollowupPlatform)}>
            <option value="email">E-mail</option>
            <option value="gmail">Gmail</option>
            <option value="whatsapp">WhatsApp</option>
            <option value="slack">Slack</option>
            <option value="discord">Discord</option>
          </select>
          <select className="cl-select text-xs" value={repetir} onChange={(e) => setRepetir(e.target.value as FollowupMessage["repetir"])}>
            <option value="nenhuma">1 vez</option>
            <option value="diaria">Diário</option>
            <option value="semanal">Semanal</option>
            <option value="mensal">Mensal</option>
          </select>
        </div>

        <div>
          <input
            className="cl-input text-xs"
            value={destino}
            onChange={(e) => setDestino(e.target.value)}
            placeholder={
              plataforma === "whatsapp"
                ? "5511999990000"
                : plataforma === "slack" || plataforma === "discord"
                ? "#canal ou URL webhook"
                : "pessoa@empresa.com"
            }
          />
          {det.hint && (
            <div className={`text-[11px] mt-0.5 ${det.valid ? "text-[var(--t-acc)]" : "text-[var(--t-warn)]"}`}>
              {det.hint}
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <input className="cl-input text-xs" value={assunto} onChange={(e) => setAssunto(e.target.value)} placeholder="Assunto" />
          <input type="datetime-local" className="cl-input text-xs" value={agendadoPara} onChange={(e) => setAgendadoPara(e.target.value)} />
        </div>

        <div>
          <div className="flex justify-end mb-1">
            <button type="button" onClick={draftWithAi} className="text-[11px] font-pixel text-[var(--t-acc)] cursor-pointer inline-flex items-center gap-1">
              <Sparkles size={11} /> Sugerir texto
            </button>
          </div>
          <textarea className="cl-textarea min-h-[85px] text-xs" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Mensagem..." />
        </div>

        <label className="flex items-center gap-2 text-xs cl-subcard p-2 cursor-pointer">
          <input type="checkbox" checked={confirmado} onChange={(e) => setConfirmado(e.target.checked)} className="accent-[var(--t-acc)]" />
          <span>Confirmar agendamento</span>
        </label>

        <div className="flex gap-2">
          <button type="submit" className="cl-btn cl-btn-primary text-xs flex-1">
            <Send size={13} /> {confirmado ? "Agendar" : "Salvar rascunho"}
          </button>
          {editId && (
            <button type="button" onClick={() => { setEditId(null); setDestino(""); setAssunto(""); setTexto(""); }} className="cl-btn text-xs">
              Cancelar
            </button>
          )}
        </div>
      </form>

      <div className="lg:col-span-7 flex flex-col gap-2.5">
        {state.followups.length === 0 ? (
          <EmptyBox title="Sem follow-ups" description="Agende retornos no formulário ao lado." />
        ) : (
          state.followups.map((f) => {
            const openHref =
              f.plataforma === "whatsapp" && f.tipoDestino === "pessoa"
                ? `https://wa.me/${f.destino.replace(/\D/g, "")}?text=${encodeURIComponent(f.texto)}`
                : f.plataforma === "email" || f.plataforma === "gmail"
                ? `mailto:${f.destino}?subject=${encodeURIComponent(f.assunto)}&body=${encodeURIComponent(f.texto)}`
                : null;
            const canWebhook = f.plataforma === "slack" || f.plataforma === "discord";

            return (
              <div key={f.id} className="cl-card p-3.5 flex flex-col gap-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-pixel text-sm">{f.assunto}</div>
                    <div className="text-xs text-[var(--t-mute)]">
                      {f.plataforma.toUpperCase()} · {f.destino} · {f.agendadoPara.replace("T", " ")}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <Badge tone={f.status === "enviada" ? "accent" : f.status === "agendada" ? "warn" : "neutral"}>
                      {f.status}
                    </Badge>
                    {f.confirmada && <ShieldCheck size={14} className="text-[var(--t-acc)]" />}
                  </div>
                </div>
                <p className="text-xs text-[var(--t-mute)] whitespace-pre-wrap">{f.texto}</p>
                <div className="flex flex-wrap gap-1.5">
                  {openHref && (
                    <a href={openHref} target="_blank" rel="noreferrer" className="cl-btn cl-btn-primary !py-1 !px-2 text-xs">
                      <ExternalLink size={12} /> Abrir
                    </a>
                  )}
                  {canWebhook && f.status !== "enviada" && (
                    <button
                      type="button"
                      disabled={sendingId === f.id}
                      onClick={() => sendViaWebhook(f)}
                      className="cl-btn cl-btn-primary !py-1 !px-2 text-xs"
                    >
                      <Send size={12} /> {sendingId === f.id ? "Enviando..." : "Enviar Webhook"}
                    </button>
                  )}
                  <button
                    type="button"
                    className="cl-btn !py-1 !px-2 text-xs"
                    onClick={() => {
                      navigator.clipboard?.writeText(f.texto);
                      notify("Copiado");
                    }}
                  >
                    <Copy size={12} />
                  </button>
                  {f.status !== "enviada" && (
                    <button
                      type="button"
                      className="cl-btn !py-1 !px-2 text-xs"
                      onClick={() =>
                        updateState((prev) => ({
                          ...prev,
                          followups: prev.followups.map((x) => (x.id === f.id ? { ...x, status: "enviada" } : x)),
                        }))
                      }
                    >
                      <CheckCircle2 size={12} /> Feito
                    </button>
                  )}
                  <button
                    type="button"
                    className="cl-btn !py-1 !px-2 text-xs"
                    onClick={() => {
                      setEditId(f.id);
                      setPlataforma(f.plataforma);
                      setDestino(f.destino);
                      setAssunto(f.assunto);
                      setTexto(f.texto);
                      setAgendadoPara(f.agendadoPara);
                      setRepetir(f.repetir);
                      setConfirmado(f.confirmada);
                    }}
                  >
                    <Pencil size={12} />
                  </button>
                  <button
                    type="button"
                    className="cl-btn cl-btn-danger !py-1 !px-2 text-xs ml-auto"
                    onClick={() => updateState((prev) => ({ ...prev, followups: prev.followups.filter((x) => x.id !== f.id) }))}
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
