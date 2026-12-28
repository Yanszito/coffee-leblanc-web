"use client";

import React, { useMemo, useState } from "react";
import {
  Check,
  Eye,
  Pencil,
  Plus,
  RefreshCw,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useCoffee } from "@/store/coffee-provider";
import {
  buildConsolidatedContext,
  generateLocalChatReply,
  generateLocalRecommendations,
  sensitivityNotice,
} from "@/lib/engines/local-ai";
import { Badge, KpiCard } from "@/components/ui/primitives";
import type { AiActionType, AiRecommendation } from "@/types/coffee";
import { formatDateBR, nowISO, todayISO, uid } from "@/lib/utils";

export function PainelCentralTab({
  onJumpTab,
}: {
  onJumpTab: (tab: "tarefas" | "carreira" | "followup" | "relatorios") => void;
}) {
  const { state, secrets, updateState, applyRecommendation, notify } = useCoffee();
  const [loadingAi, setLoadingAi] = useState(false);
  const [showContextPreview, setShowContextPreview] = useState(false);
  const [confirmSensitiveId, setConfirmSensitiveId] = useState<string | null>(null);
  const [editingRecId, setEditingRecId] = useState<string | null>(null);
  const [editingRecTitle, setEditingRecTitle] = useState("");
  const [quickTask, setQuickTask] = useState("");
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);

  const today = todayISO();
  const ctx = useMemo(() => buildConsolidatedContext(state, "ia_central"), [state]);

  const openTasks = state.tarefas.filter((t) => t.status !== "Concluída");
  const doneTasks = state.tarefas.filter((t) => t.status === "Concluída");
  const completionPct =
    state.tarefas.length > 0
      ? Math.round((doneTasks.length / state.tarefas.length) * 100)
      : 0;

  const pendingRecs = state.iaRecomendacoes.filter((r) => r.status === "pendente");

  const activeByok = useMemo(() => {
    if (!secrets.iaHabilitada) return null;
    if (secrets.provedorEscolhido === "gemini" && secrets.geminiKey)
      return { provider: "gemini" as const, key: secrets.geminiKey, model: secrets.geminiModel };
    if (secrets.provedorEscolhido === "openai" && secrets.openaiKey)
      return { provider: "openai" as const, key: secrets.openaiKey, model: secrets.openaiModel };
    if (secrets.provedorEscolhido === "anthropic" && secrets.anthropicKey)
      return { provider: "anthropic" as const, key: secrets.anthropicKey, model: secrets.anthropicModel };
    if (secrets.provedorEscolhido === "auto") {
      if (secrets.geminiKey)
        return { provider: "gemini" as const, key: secrets.geminiKey, model: secrets.geminiModel };
      if (secrets.openaiKey)
        return { provider: "openai" as const, key: secrets.openaiKey, model: secrets.openaiModel };
      if (secrets.anthropicKey)
        return { provider: "anthropic" as const, key: secrets.anthropicKey, model: secrets.anthropicModel };
    }
    return null;
  }, [secrets]);

  const handleQuickTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTask.trim()) return;
    updateState((prev) => ({
      ...prev,
      tarefas: [
        {
          id: uid("t"),
          titulo: quickTask.trim(),
          descricao: "",
          prazo: today,
          prioridade: "media",
          status: "A fazer",
          projeto: "Geral",
          categoria: "Operações",
          duracaoMin: 30,
          origem: "calling_card",
          criadoEm: nowISO(),
        },
        ...prev.tarefas,
      ],
    }));
    setQuickTask("");
  };

  const handleAnalyze = async () => {
    setLoadingAi(true);
    try {
      let generated: AiRecommendation[] = [];

      if (secrets.iaHabilitada) {
        const res = await fetch("/api/ai/assist", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(activeByok
              ? { "x-byok-provider": activeByok.provider, "x-byok-key": activeByok.key }
              : {}),
          },
          body: JSON.stringify({
            provider: activeByok?.provider || secrets.provedorEscolhido,
            model: activeByok?.model,
            systemPrompt:
              'Responda SOMENTE JSON: {"recomendacoes":[{"titulo":"curto","motivo":"1 frase","prioridade":"alta|media|baixa","sensibilidade":"normal|compromisso|financeiro","acao":{"tipo":"criar_tarefa|criar_evento|criar_transacao_pendente","payload":{"titulo":"...","prazo":"YYYY-MM-DD"}}}]}. Max 3 itens em pt-BR.',
            userPrompt: JSON.stringify(ctx),
          }),
        });
        const data = (await res.json()) as {
          fallback?: boolean;
          text?: string;
          provider?: string;
        };
        if (!data.fallback && data.text) {
          const match = data.text.match(/\{[\s\S]*\}/);
          if (match) {
            const parsed = JSON.parse(match[0]) as {
              recomendacoes?: Array<{
                titulo?: string;
                motivo?: string;
                prioridade?: "alta" | "media" | "baixa";
                sensibilidade?: "normal" | "compromisso" | "financeiro";
                acao?: { tipo?: AiActionType; payload?: Record<string, string | number> };
              }>;
            };
            if (Array.isArray(parsed.recomendacoes) && parsed.recomendacoes.length > 0) {
              generated = parsed.recomendacoes.slice(0, 3).map((r) => ({
                id: uid("rec"),
                titulo: String(r.titulo || "Ação sugerida"),
                motivo: String(r.motivo || ""),
                prioridade: r.prioridade || "media",
                geradaPor: "ia_generativa",
                provedor: data.provider,
                status: "pendente",
                sensibilidade: r.sensibilidade || "normal",
                acao:
                  r.acao?.tipo && r.acao.payload
                    ? { tipo: r.acao.tipo, payload: r.acao.payload }
                    : undefined,
                criadoEm: nowISO(),
              }));
            }
          }
        }
      }

      if (generated.length === 0) {
        generated = generateLocalRecommendations(state);
      }

      updateState(
        (prev) => ({
          ...prev,
          iaRecomendacoes: [...generated, ...prev.iaRecomendacoes].slice(0, 25),
        }),
        {
          modulo: "ia_central",
          acao: "Análise",
          origem: generated[0]?.geradaPor || "regras_locais",
          detalhes: `${generated.length} sugestão(ões)`,
        }
      );

      notify(
        "Análise pronta",
        generated[0]?.geradaPor === "ia_generativa"
          ? `IA (${generated[0].provedor})`
          : "Regras locais"
      );
    } catch {
      const local = generateLocalRecommendations(state);
      updateState((prev) => ({
        ...prev,
        iaRecomendacoes: [...local, ...prev.iaRecomendacoes].slice(0, 25),
      }));
      notify("Regras locais aplicadas", undefined, "warn");
    } finally {
      setLoadingAi(false);
    }
  };

  const handleChatSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const prompt = chatInput.trim();
    if (!prompt) return;
    setChatInput("");
    setChatLoading(true);

    updateState((prev) => ({
      ...prev,
      iaChat: [
        ...prev.iaChat,
        {
          id: uid("msg"),
          role: "user" as const,
          content: prompt,
          source: "usuario" as const,
          criadoEm: nowISO(),
        },
      ].slice(-40),
    }));

    try {
      let replyText = "";
      let source: "regras_locais" | "ia_generativa" = "regras_locais";

      if (secrets.iaHabilitada) {
        const res = await fetch("/api/ai/assist", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(activeByok
              ? { "x-byok-provider": activeByok.provider, "x-byok-key": activeByok.key }
              : {}),
          },
          body: JSON.stringify({
            provider: activeByok?.provider || secrets.provedorEscolhido,
            model: activeByok?.model,
            systemPrompt:
              "Assistente Coffee LeBlanc. Responda de forma curta e objetiva em português com base apenas no contexto fornecido.",
            userPrompt: `Contexto:\n${JSON.stringify(ctx)}\n\nPergunta: ${prompt}`,
          }),
        });
        const data = (await res.json()) as { fallback?: boolean; text?: string };
        if (!data.fallback && data.text) {
          replyText = data.text;
          source = "ia_generativa";
        }
      }

      if (!replyText) replyText = generateLocalChatReply(prompt, state);

      updateState((prev) => ({
        ...prev,
        iaChat: [
          ...prev.iaChat,
          {
            id: uid("msg"),
            role: "assistant" as const,
            content: replyText,
            source,
            criadoEm: nowISO(),
          },
        ].slice(-40),
      }));
    } catch {
      updateState((prev) => ({
        ...prev,
        iaChat: [
          ...prev.iaChat,
          {
            id: uid("msg"),
            role: "assistant" as const,
            content: generateLocalChatReply(prompt, state),
            source: "regras_locais" as const,
            criadoEm: nowISO(),
          },
        ].slice(-40),
      }));
    } finally {
      setChatLoading(false);
    }
  };

  const toggleTaskDone = (taskId: string) => {
    updateState((prev) => ({
      ...prev,
      tarefas: prev.tarefas.map((t) =>
        t.id === taskId
          ? {
              ...t,
              status: t.status === "Concluída" ? "A fazer" : "Concluída",
              concluidoEm: t.status === "Concluída" ? undefined : nowISO(),
            }
          : t
      ),
    }));
  };

  const saveRecTitle = (id: string) => {
    if (!editingRecTitle.trim()) return;
    updateState((prev) => ({
      ...prev,
      iaRecomendacoes: prev.iaRecomendacoes.map((r) =>
        r.id === id
          ? {
              ...r,
              titulo: editingRecTitle.trim(),
              acao: r.acao
                ? {
                    ...r.acao,
                    payload: { ...r.acao.payload, titulo: editingRecTitle.trim() },
                  }
                : undefined,
            }
          : r
      ),
    }));
    setEditingRecId(null);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard
          label="Abertas"
          value={openTasks.length}
          hint={`${completionPct}% concluídas`}
          icon="tasks"
          progress={completionPct}
          tone={ctx.atrasadas.length > 0 ? "warn" : "default"}
        />
        <KpiCard
          label="Agenda (7d)"
          value={ctx.compromissosProximos.length}
          hint={`${ctx.prazosAcademicos.length} acadêmico(s)`}
          icon="calendar"
        />
        <KpiCard label="Candidaturas" value={ctx.candidaturasAtivas.length} icon="career" />
        <KpiCard
          label="Follow-ups"
          value={state.followups.filter((f) => f.status === "agendada").length}
          icon="followup"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="cl-card p-4 lg:col-span-6 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="font-pixel text-base">Agenda</h2>
            <button type="button" onClick={() => onJumpTab("tarefas")} className="cl-btn !py-1 !px-2 text-xs">
              Abrir
            </button>
          </div>
          {ctx.compromissosProximos.length === 0 ? (
            <p className="text-xs text-[var(--t-mute)]">Sem compromissos nos próximos 7 dias.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {ctx.compromissosProximos.slice(0, 5).map((ev) => (
                <li key={ev.id} className="cl-subcard p-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold text-sm truncate">{ev.titulo}</div>
                    <div className="text-xs text-[var(--t-mute)]">
                      {formatDateBR(ev.inicio)} ·{" "}
                      {ev.diaInteiro ? "Dia inteiro" : `${ev.inicio.slice(11, 16)}–${ev.fim.slice(11, 16)}`}
                    </div>
                  </div>
                  <Badge tone="accent">{ev.tipo}</Badge>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="cl-card p-4 lg:col-span-6 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="font-pixel text-base">Tarefas</h2>
            <button type="button" onClick={() => onJumpTab("tarefas")} className="cl-btn !py-1 !px-2 text-xs">
              Todas
            </button>
          </div>
          <form onSubmit={handleQuickTask} className="flex gap-2">
            <input
              className="cl-input !py-1.5 text-xs flex-1"
              value={quickTask}
              onChange={(e) => setQuickTask(e.target.value)}
              placeholder="Adicionar tarefa rápida..."
            />
            <button type="submit" className="cl-btn cl-btn-primary !py-1.5 !px-2.5 text-xs">
              <Plus size={14} />
            </button>
          </form>
          <ul className="flex flex-col gap-1.5">
            {state.tarefas.slice(0, 5).map((t) => {
              const done = t.status === "Concluída";
              const overdue = !done && Boolean(t.prazo) && t.prazo < today;
              return (
                <li key={t.id} className="cl-subcard px-2.5 py-2 flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => toggleTaskDone(t.id)}
                    className={`w-5 h-5 rounded-[2px] border-2 grid place-items-center shrink-0 cursor-pointer ${
                      done
                        ? "bg-[var(--t-acc)] border-[var(--t-acc)] text-[var(--t-acc-ink)]"
                        : "border-[var(--t-mute)]"
                    }`}
                  >
                    {done && <Check size={12} strokeWidth={3} />}
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className={`text-sm truncate ${done ? "line-through text-[var(--t-mute)]" : ""}`}>
                      {t.titulo}
                    </div>
                  </div>
                  {overdue ? (
                    <Badge tone="bad">Atrasada</Badge>
                  ) : (
                    <Badge tone={t.prioridade === "alta" ? "warn" : "neutral"}>{t.prioridade}</Badge>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      {/* Assistant & Chat */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="cl-card p-4 lg:col-span-7 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles size={16} className="text-[var(--t-acc)]" />
              <h2 className="font-pixel text-base">Assistente</h2>
              <Badge tone={activeByok ? "accent" : "neutral"}>
                {activeByok ? `IA · ${activeByok.provider}` : "Regras locais"}
              </Badge>
            </div>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setShowContextPreview((v) => !v)}
                className="cl-btn !py-1 !px-2 text-xs"
                title="Ver dados enviados"
              >
                <Eye size={13} /> Contexto
              </button>
              <button
                type="button"
                onClick={handleAnalyze}
                disabled={loadingAi}
                className="cl-btn cl-btn-primary !py-1 !px-2.5 text-xs"
              >
                <RefreshCw size={13} className={loadingAi ? "animate-spin" : ""} />
                <span>{loadingAi ? "..." : "Analisar"}</span>
              </button>
            </div>
          </div>

          {showContextPreview && (
            <pre className="cl-subcard p-2.5 overflow-auto max-h-40 text-[11px] text-[var(--t-mute)]">
              {JSON.stringify(ctx, null, 2)}
            </pre>
          )}

          {pendingRecs.length === 0 ? (
            <p className="text-xs text-[var(--t-mute)] py-4 text-center">
              Clique em <strong>Analisar</strong> para gerar ações prioritárias.
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              {pendingRecs.map((rec) => {
                const notice = sensitivityNotice(rec.sensibilidade);
                const awaitingConfirm = confirmSensitiveId === rec.id;
                const isEditing = editingRecId === rec.id;
                return (
                  <div key={rec.id} className="cl-subcard p-3 flex flex-col gap-2">
                    <div className="flex items-start justify-between gap-2">
                      {isEditing ? (
                        <div className="flex gap-1.5 flex-1">
                          <input
                            className="cl-input !py-1 text-xs flex-1"
                            value={editingRecTitle}
                            onChange={(e) => setEditingRecTitle(e.target.value)}
                          />
                          <button type="button" onClick={() => saveRecTitle(rec.id)} className="cl-btn cl-btn-primary !py-1 !px-2 text-xs">
                            OK
                          </button>
                        </div>
                      ) : (
                        <div className="font-pixel text-sm">{rec.titulo}</div>
                      )}
                      <div className="flex items-center gap-1 shrink-0">
                        <Badge tone={rec.geradaPor === "ia_generativa" ? "accent" : "neutral"}>
                          {rec.geradaPor === "ia_generativa" ? rec.provedor || "IA" : "Regras locais"}
                        </Badge>
                        {!isEditing && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingRecId(rec.id);
                              setEditingRecTitle(rec.titulo);
                            }}
                            className="text-[var(--t-mute)] hover:text-[var(--t-acc)] p-0.5 cursor-pointer"
                            title="Editar"
                          >
                            <Pencil size={12} />
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="text-xs text-[var(--t-mute)]">{rec.motivo}</p>
                    {notice && (
                      <div className="text-[11px] text-[var(--t-warn)] flex items-center gap-1.5">
                        <ShieldAlert size={13} /> {notice}
                      </div>
                    )}
                    <div className="flex gap-1.5">
                      {!awaitingConfirm ? (
                        <button
                          type="button"
                          onClick={() =>
                            rec.sensibilidade !== "normal"
                              ? setConfirmSensitiveId(rec.id)
                              : applyRecommendation(rec)
                          }
                          className="cl-btn cl-btn-primary !py-1 !px-2.5 text-xs"
                        >
                          <Check size={13} /> {rec.acao ? "Aplicar" : "OK"}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            applyRecommendation(rec);
                            setConfirmSensitiveId(null);
                          }}
                          className="cl-btn cl-btn-primary !py-1 !px-2.5 text-xs"
                        >
                          <ShieldAlert size={13} /> Confirmar
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          updateState((prev) => ({
                            ...prev,
                            iaRecomendacoes: prev.iaRecomendacoes.map((r) =>
                              r.id === rec.id ? { ...r, status: "rejeitada" } : r
                            ),
                          }))
                        }
                        className="cl-btn !py-1 !px-2.5 text-xs"
                      >
                        <X size={13} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="cl-card p-4 lg:col-span-5 flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <h2 className="font-pixel text-base">Chat</h2>
            {state.iaChat.length > 0 && (
              <button
                type="button"
                onClick={() => updateState((prev) => ({ ...prev, iaChat: [] }))}
                className="text-[var(--t-mute)] hover:text-[var(--t-bad)] cursor-pointer"
                title="Limpar chat"
              >
                <Trash2 size={13} />
              </button>
            )}
          </div>
          <div className="flex-1 min-h-[210px] max-h-[300px] overflow-y-auto flex flex-col gap-2 pr-1">
            {state.iaChat.length === 0 ? (
              <div className="text-xs text-[var(--t-mute)] py-6 text-center">
                Pergunte sobre hoje, finanças, provas ou carreira.
              </div>
            ) : (
              state.iaChat.map((m) => (
                <div
                  key={m.id}
                  className={`p-2 rounded-[3px] border text-xs whitespace-pre-wrap ${
                    m.role === "user"
                      ? "bg-[var(--t-s3)] border-[var(--t-acc)] ml-6"
                      : "bg-[var(--t-s2)] border-[var(--t-line)] mr-4"
                  }`}
                >
                  {m.content}
                </div>
              ))
            )}
          </div>
          <form onSubmit={handleChatSend} className="flex gap-2">
            <input
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Perguntar..."
              className="cl-input !py-1.5 text-xs"
              disabled={chatLoading}
            />
            <button type="submit" disabled={chatLoading || !chatInput.trim()} className="cl-btn cl-btn-primary !p-2">
              <Send size={14} />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
