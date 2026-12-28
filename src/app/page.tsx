"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Clock, Play, Plus, Square } from "lucide-react";
import { useCoffee } from "@/store/coffee-provider";
import { LeblancCanvas } from "@/components/home/leblanc-canvas";
import { PixelIcon, type PixelIconName } from "@/components/ui/pixel-icons";
import { Badge } from "@/components/ui/primitives";
import { buildConsolidatedContext } from "@/lib/engines/local-ai";
import { formatDateBR, nowISO, todayISO, uid } from "@/lib/utils";

export default function HomePage() {
  const { state, updateState, notify } = useCoffee();
  const [now, setNow] = useState<Date | null>(null);
  const [quickTitle, setQuickTitle] = useState("");

  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const ctx = useMemo(() => buildConsolidatedContext(state, "deadline"), [state]);

  const nextCommitment = useMemo(() => {
    const today = todayISO();
    const candidates: Array<{
      title: string;
      when: string;
      sortKey: string;
      source: string;
      href: string;
    }> = [];

    for (const ev of state.eventos) {
      if (ev.inicio.slice(0, 10) >= today) {
        candidates.push({
          title: ev.titulo,
          when: `${formatDateBR(ev.inicio)} · ${ev.diaInteiro ? "Dia inteiro" : ev.inicio.slice(11, 16)}`,
          sortKey: ev.inicio,
          source: "Agenda",
          href: "/calling-card?tab=tarefas",
        });
      }
    }

    for (const eu of state.eventosUni) {
      if ((eu.tipo === "prova" || eu.tipo === "trabalho") && eu.data >= today) {
        const mat = state.materias.find((m) => m.id === eu.materiaId);
        candidates.push({
          title: eu.titulo,
          when: `${formatDateBR(eu.data)}${eu.hora ? ` · ${eu.hora}` : ""}`,
          sortKey: `${eu.data}T${eu.hora || "23:59"}`,
          source: mat ? mat.nome : "Universidade",
          href: "/deadline?tab=universidade",
        });
      }
    }

    candidates.sort((a, b) => a.sortKey.localeCompare(b.sortKey));
    return candidates[0] || null;
  }, [state.eventos, state.eventosUni, state.materias]);

  const quickAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTitle.trim()) return;
    updateState((prev) => ({
      ...prev,
      tarefas: [
        {
          id: uid("t"),
          titulo: quickTitle.trim(),
          descricao: "",
          prazo: todayISO(),
          prioridade: "media",
          status: "A fazer",
          projeto: "Rápido",
          categoria: "Geral",
          duracaoMin: 30,
          origem: "home",
          criadoEm: nowISO(),
        },
        ...prev.tarefas,
      ],
    }));
    notify("Tarefa criada para hoje", quickTitle.trim());
    setQuickTitle("");
  };

  const quickToggleTimer = () => {
    if (state.tempoAtivo) {
      const mins = Math.max(
        1,
        Math.round((Date.now() - new Date(state.tempoAtivo.inicioIso).getTime()) / 60000)
      );
      const act = state.tempoAtivo;
      updateState((prev) => ({
        ...prev,
        tempoAtivo: null,
        tempoRegistros: [
          {
            id: act.id,
            atividade: act.atividade,
            categoria: act.categoria,
            planejadoMin: act.planejadoMin,
            minutos: mins,
            data: todayISO(),
            manual: false,
          },
          ...prev.tempoRegistros,
        ],
      }));
      notify("Foco salvo", `${act.atividade} · ${mins} min`);
    } else {
      const label = quickTitle.trim() || "Bloco de Foco";
      updateState((prev) => ({
        ...prev,
        tempoAtivo: {
          id: uid("tm"),
          atividade: label,
          categoria: "Foco",
          planejadoMin: 25,
          inicioIso: nowISO(),
          modo: "pomodoro",
        },
      }));
      notify("Pomodoro iniciado (25m)", label);
      setQuickTitle("");
    }
  };

  const timeStr = now
    ? now.toLocaleTimeString("pt-BR", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      })
    : "--:--:--";

  const dateStr = now
    ? now.toLocaleDateString("pt-BR", {
        weekday: "long",
        day: "2-digit",
        month: "short",
      })
    : "";

  const pillars: Array<{
    title: string;
    href: string;
    icon: PixelIconName;
    stat: string;
  }> = [
    {
      title: "Calling Card",
      href: "/calling-card",
      icon: "callingCard",
      stat: `${ctx.tarefasHoje.length + ctx.atrasadas.length} hoje · ${ctx.candidaturasAtivas.length} vagas`,
    },
    {
      title: "Deadline",
      href: "/deadline",
      icon: "deadline",
      stat: `Hábitos ${ctx.habitos.pctHoje}% · IRA ${ctx.iraParcial ?? "—"}`,
    },
    {
      title: "Hideout",
      href: "/hideout",
      icon: "hideout",
      stat: `${ctx.projetosHideoutAtivos.length} projeto(s)`,
    },
  ];

  return (
    <div className="min-h-dvh flex flex-col">
      <section className="relative min-h-[60vh] border-b-2 border-[var(--t-line)] overflow-hidden flex items-end">
        <div className="absolute inset-0">
          <LeblancCanvas />
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(90deg, rgba(13,14,16,0.92) 0%, rgba(13,14,16,0.65) 48%, rgba(13,14,16,0.18) 100%)",
            }}
          />
        </div>

        <div className="relative z-10 w-full max-w-[1320px] mx-auto px-5 sm:px-8 pt-16 pb-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
          <div className="lg:col-span-7 flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="accent">MIT · LOCAL-FIRST</Badge>
              <Badge>{state.profile.nome}</Badge>
              {state.tempoAtivo && (
                <Badge tone="warn">
                  <Clock size={11} className="mr-1" /> {state.tempoAtivo.atividade}
                </Badge>
              )}
            </div>

            <div className="font-pixel text-4xl sm:text-6xl font-bold text-[var(--t-ink)] leading-none">
              Coffee LeBlanc
            </div>

            <div className="flex flex-wrap items-baseline gap-4">
              <div className="font-pixel text-3xl sm:text-4xl text-[var(--t-acc)] tracking-wider">
                {timeStr}
              </div>
              <div className="text-xs sm:text-sm uppercase tracking-wider text-[var(--t-mute)] capitalize">
                {dateStr}
              </div>
            </div>

            {/* Quick capture + 1-click focus */}
            <form onSubmit={quickAddTask} className="flex flex-wrap gap-2 pt-1 max-w-lg">
              <input
                className="cl-input flex-1 min-w-[190px]"
                value={quickTitle}
                onChange={(e) => setQuickTitle(e.target.value)}
                placeholder="Tarefa rápida ou atividade de foco..."
              />
              <button type="submit" className="cl-btn cl-btn-primary">
                <Plus size={15} /> Tarefa
              </button>
              <button
                type="button"
                onClick={quickToggleTimer}
                className={`cl-btn ${state.tempoAtivo ? "cl-btn-danger" : ""}`}
              >
                {state.tempoAtivo ? <Square size={14} /> : <Play size={14} />}
                <span>{state.tempoAtivo ? "Parar" : "Foco 25m"}</span>
              </button>
            </form>
          </div>

          <div className="lg:col-span-5 flex lg:justify-end">
            <div className="cl-card p-4 w-full max-w-md border-[var(--t-acc)]">
              <div className="flex items-center justify-between text-xs font-pixel uppercase text-[var(--t-acc)]">
                <span>Próximo</span>
                <span>{ctx.atrasadas.length} atrasada(s)</span>
              </div>
              {nextCommitment ? (
                <Link href={nextCommitment.href} className="block mt-1.5 group">
                  <div className="font-pixel text-xl text-[var(--t-ink)] group-hover:text-[var(--t-acc)]">
                    {nextCommitment.title}
                  </div>
                  <div className="text-xs text-[var(--t-mute)] mt-1 flex items-center justify-between">
                    <span>
                      {nextCommitment.when} · {nextCommitment.source}
                    </span>
                    <ArrowRight size={14} className="text-[var(--t-acc)]" />
                  </div>
                </Link>
              ) : (
                <div className="mt-1.5 text-xs text-[var(--t-mute)]">Agenda livre.</div>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="max-w-[1320px] w-full mx-auto px-5 sm:px-8 py-6 flex-1 flex flex-col gap-5">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {pillars.map((p) => (
            <Link
              key={p.href}
              href={p.href}
              className="cl-card p-4 flex items-center justify-between gap-3 hover:border-[var(--t-acc)] transition-colors group"
            >
              <div>
                <h2 className="font-pixel text-xl text-[var(--t-ink)] group-hover:text-[var(--t-acc)]">
                  {p.title}
                </h2>
                <div className="text-xs font-pixel text-[var(--t-mute)] mt-1">{p.stat}</div>
              </div>
              <div className="p-2.5 bg-[var(--t-s2)] border-2 border-[var(--t-line)] text-[var(--t-acc)]">
                <PixelIcon name={p.icon} size={26} />
              </div>
            </Link>
          ))}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Link href="/calling-card?tab=tarefas" className="cl-subcard p-3 hover:border-[var(--t-acc)]">
            <div className="text-xs text-[var(--t-mute)] font-bold">Foco hoje</div>
            <div className="font-pixel text-2xl text-[var(--t-acc)]">
              {ctx.tarefasHoje.length + ctx.atrasadas.length}
            </div>
          </Link>
          <Link href="/deadline?tab=vida" className="cl-subcard p-3 hover:border-[var(--t-acc)]">
            <div className="text-xs text-[var(--t-mute)] font-bold">Flashcards</div>
            <div className="font-pixel text-2xl text-[var(--t-acc)]">{ctx.flashcardsHoje}</div>
          </Link>
          <Link href="/deadline?tab=universidade" className="cl-subcard p-3 hover:border-[var(--t-acc)]">
            <div className="text-xs text-[var(--t-mute)] font-bold">Provas / Entregas</div>
            <div className="font-pixel text-2xl text-[var(--t-acc)]">
              {ctx.prazosAcademicos.length}
            </div>
          </Link>
          <Link href="/deadline?tab=financas" className="cl-subcard p-3 hover:border-[var(--t-acc)]">
            <div className="text-xs text-[var(--t-mute)] font-bold">Finanças a revisar</div>
            <div className="font-pixel text-2xl text-[var(--t-warn)]">
              {ctx.financasResumo?.pendentesRevisao ?? 0}
            </div>
          </Link>
        </div>
      </section>
    </div>
  );
}
