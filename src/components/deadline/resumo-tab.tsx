"use client";

import React, { useMemo, useState } from "react";
import { Check, Flame, Plus, Trash2 } from "lucide-react";
import { useCoffee } from "@/store/coffee-provider";
import {
  buildConsolidatedContext,
  generateLocalRecommendations,
} from "@/lib/engines/local-ai";
import { Badge, KpiCard } from "@/components/ui/primitives";
import { addDaysISO, formatBRL, formatDateBR, nowISO, todayISO, uid } from "@/lib/utils";

function calcStreak(dates: string[], today: string): number {
  const set = new Set(dates);
  let streak = 0;
  let cursor = set.has(today) ? today : addDaysISO(today, -1);
  while (set.has(cursor)) {
    streak += 1;
    cursor = addDaysISO(cursor, -1);
  }
  return streak;
}

export function ResumoDeadlineTab({
  onJump,
}: {
  onJump: (tab: "vida" | "universidade" | "financas" | "tempo") => void;
}) {
  const { state, updateState } = useCoffee();
  const [planScope, setPlanScope] = useState<"dia" | "semana" | "mes">("semana");
  const [newHabit, setNewHabit] = useState("");
  const [newHabitCat, setNewHabitCat] = useState("Rotina");
  const [newNoteTitle, setNewNoteTitle] = useState("");

  const today = todayISO();
  const ctx = useMemo(() => buildConsolidatedContext(state, "deadline"), [state]);
  const actionPlan = useMemo(() => generateLocalRecommendations(state).slice(0, 3), [state]);
  const last7Days = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDaysISO(today, -(6 - i))),
    [today]
  );

  const planLimit =
    planScope === "dia"
      ? today
      : planScope === "semana"
      ? addDaysISO(today, 7)
      : addDaysISO(today, 30);

  const planItems = useMemo(() => {
    const items: Array<{ id: string; date: string; title: string; tag: string }> = [];
    state.tarefas
      .filter((t) => t.status !== "Concluída" && t.prazo && t.prazo <= planLimit)
      .forEach((t) => items.push({ id: t.id, date: t.prazo, title: t.titulo, tag: t.projeto || "Tarefa" }));
    state.eventos
      .filter((e) => e.inicio.slice(0, 10) >= today && e.inicio.slice(0, 10) <= planLimit)
      .forEach((e) => items.push({ id: e.id, date: e.inicio.slice(0, 10), title: e.titulo, tag: "Agenda" }));
    state.eventosUni
      .filter((e) => (e.tipo === "prova" || e.tipo === "trabalho") && e.data >= today && e.data <= planLimit)
      .forEach((e) => items.push({ id: e.id, date: e.data, title: e.titulo, tag: `Uni · ${e.tipo}` }));
    return items.sort((a, b) => a.date.localeCompare(b.date)).slice(0, 10);
  }, [planLimit, state.eventos, state.eventosUni, state.tarefas, today]);

  const toggleHabitDay = (habitId: string, dayIso: string) => {
    updateState((prev) => ({
      ...prev,
      habitos: prev.habitos.map((h) => {
        if (h.id !== habitId) return h;
        const has = h.historicoDatas.includes(dayIso);
        return {
          ...h,
          historicoDatas: has
            ? h.historicoDatas.filter((d) => d !== dayIso)
            : [...h.historicoDatas, dayIso],
        };
      }),
    }));
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard
          label="Rotinas"
          value={`${ctx.habitos.feitosHoje}/${ctx.habitos.ativos}`}
          progress={ctx.habitos.pctHoje}
          icon="personal"
        />
        <KpiCard label="IRA" value={ctx.iraParcial ?? "—"} icon="university" />
        <KpiCard
          label="Resultado Mês"
          value={ctx.financasResumo ? formatBRL(ctx.financasResumo.resultadoDosLancamentos) : "—"}
          hint={ctx.financasResumo ? `${ctx.financasResumo.pendentesRevisao} a revisar` : undefined}
          icon="finance"
        />
        <KpiCard label="Metas Ativas" value={ctx.metasAtivas.length} icon="deadline" />
      </div>

      {/* Planning + Action Plan */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="cl-card p-4 lg:col-span-6 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-pixel text-base">Planejamento</h2>
            <div className="flex gap-1">
              {(["dia", "semana", "mes"] as const).map((sc) => (
                <button
                  key={sc}
                  type="button"
                  onClick={() => setPlanScope(sc)}
                  className={`cl-btn !py-0.5 !px-2 text-xs ${planScope === sc ? "cl-btn-primary" : ""}`}
                >
                  {sc === "dia" ? "Dia" : sc === "semana" ? "Semana" : "Mês"}
                </button>
              ))}
            </div>
          </div>

          {planItems.length === 0 ? (
            <p className="text-xs text-[var(--t-mute)] py-3">Nada pendente neste período.</p>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {planItems.map((it) => (
                <li key={it.id} className="cl-subcard px-2.5 py-2 flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold truncate">{it.title}</span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Badge tone={it.date < today ? "bad" : "accent"}>{it.tag}</Badge>
                    <span className="text-[var(--t-mute)]">{formatDateBR(it.date)}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <div className="border-t border-[var(--t-line)] pt-2.5 flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <span className="font-pixel text-xs text-[var(--t-mute)]">Plano de Ação</span>
              <Badge>Regras locais</Badge>
            </div>
            {actionPlan.map((rec, i) => (
              <div key={rec.id} className="text-xs text-[var(--t-ink)]">
                <span className="font-pixel text-[var(--t-acc)] mr-1">#{i + 1}</span>
                {rec.titulo}
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-1.5 pt-1">
            {(
              [
                ["vida", "Vida Pessoal"],
                ["universidade", "Universidade"],
                ["financas", "Finanças"],
                ["tempo", "Cronômetro"],
              ] as const
            ).map(([id, label]) => (
              <button key={id} type="button" onClick={() => onJump(id)} className="cl-btn !py-1 !px-2 text-xs">
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Hábitos 7-day interactive grid */}
        <div className="cl-card p-4 lg:col-span-6 flex flex-col gap-3">
          <h2 className="font-pixel text-base">Hábitos (clique no dia)</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newHabit.trim()) return;
              updateState((prev) => ({
                ...prev,
                habitos: [
                  ...prev.habitos,
                  {
                    id: uid("hab"),
                    titulo: newHabit.trim(),
                    categoria: newHabitCat.trim() || "Rotina",
                    frequencia: "diario",
                    ativo: true,
                    historicoDatas: [],
                  },
                ],
              }));
              setNewHabit("");
            }}
            className="flex gap-2"
          >
            <input className="cl-input !py-1.5 text-xs flex-1" value={newHabit} onChange={(e) => setNewHabit(e.target.value)} placeholder="Novo hábito..." />
            <input className="cl-input !py-1.5 text-xs w-24" value={newHabitCat} onChange={(e) => setNewHabitCat(e.target.value)} />
            <button type="submit" className="cl-btn cl-btn-primary !p-1.5">
              <Plus size={14} />
            </button>
          </form>

          <div className="flex flex-col gap-2">
            {state.habitos.map((h) => {
              const doneToday = h.historicoDatas.includes(today);
              const streak = calcStreak(h.historicoDatas, today);
              return (
                <div key={h.id} className="cl-subcard p-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <button
                      type="button"
                      onClick={() => toggleHabitDay(h.id, today)}
                      className={`w-5 h-5 rounded-[2px] border-2 grid place-items-center cursor-pointer ${
                        doneToday
                          ? "bg-[var(--t-acc)] border-[var(--t-acc)] text-[var(--t-acc-ink)]"
                          : "border-[var(--t-mute)]"
                      }`}
                    >
                      {doneToday && <Check size={12} strokeWidth={3} />}
                    </button>
                    <span className="text-sm font-semibold truncate">{h.titulo}</span>
                    {streak > 0 && (
                      <span className="text-[11px] font-pixel text-[var(--t-warn)] inline-flex items-center gap-0.5">
                        <Flame size={11} /> {streak}d
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    {last7Days.map((d) => {
                      const hit = h.historicoDatas.includes(d);
                      return (
                        <button
                          key={d}
                          type="button"
                          title={formatDateBR(d)}
                          onClick={() => toggleHabitDay(h.id, d)}
                          className={`w-4 h-4 border cursor-pointer ${
                            hit
                              ? "bg-[var(--t-acc)] border-[var(--t-acc)]"
                              : "bg-[var(--t-bg)] border-[var(--t-line)] hover:border-[var(--t-acc)]"
                          }`}
                        />
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => updateState((prev) => ({ ...prev, habitos: prev.habitos.filter((x) => x.id !== h.id) }))}
                      className="text-[var(--t-mute)] hover:text-[var(--t-bad)] ml-1 cursor-pointer"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Quick Notes */}
      <div className="cl-card p-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-pixel text-base">Notas Rápidas</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newNoteTitle.trim()) return;
              updateState((prev) => ({
                ...prev,
                notasRapidas: [
                  { id: uid("nota"), titulo: newNoteTitle.trim(), conteudo: "", atualizadoEm: nowISO() },
                  ...prev.notasRapidas,
                ],
              }));
              setNewNoteTitle("");
            }}
            className="flex gap-2"
          >
            <input className="cl-input !py-1 text-xs w-44" value={newNoteTitle} onChange={(e) => setNewNoteTitle(e.target.value)} placeholder="Nova nota..." />
            <button type="submit" className="cl-btn cl-btn-primary !py-1 !px-2 text-xs">
              <Plus size={13} />
            </button>
          </form>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {state.notasRapidas.map((n) => (
            <div key={n.id} className="cl-subcard p-2.5 flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <input
                  className="bg-transparent font-pixel text-sm text-[var(--t-acc)] outline-none flex-1"
                  value={n.titulo}
                  onChange={(e) =>
                    updateState((prev) => ({
                      ...prev,
                      notasRapidas: prev.notasRapidas.map((x) =>
                        x.id === n.id ? { ...x, titulo: e.target.value, atualizadoEm: nowISO() } : x
                      ),
                    }))
                  }
                />
                <button
                  type="button"
                  onClick={() => updateState((prev) => ({ ...prev, notasRapidas: prev.notasRapidas.filter((x) => x.id !== n.id) }))}
                  className="text-[var(--t-mute)] hover:text-[var(--t-bad)] cursor-pointer"
                >
                  <Trash2 size={12} />
                </button>
              </div>
              <textarea
                className="cl-textarea min-h-[96px] text-xs"
                value={n.conteudo}
                onChange={(e) =>
                  updateState((prev) => ({
                    ...prev,
                    notasRapidas: prev.notasRapidas.map((x) =>
                      x.id === n.id ? { ...x, conteudo: e.target.value, atualizadoEm: nowISO() } : x
                    ),
                  }))
                }
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
