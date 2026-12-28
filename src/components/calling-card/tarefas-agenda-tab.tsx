"use client";

import React, { useMemo, useState } from "react";
import {
  CalendarPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  ListChecks,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { useCoffee } from "@/store/coffee-provider";
import type { EventoAgenda, Tarefa, TaskPriority, TaskStatus } from "@/types/coffee";
import { Badge, EmptyBox } from "@/components/ui/primitives";
import { downloadTextFile, formatDateBR, nowISO, todayISO, uid } from "@/lib/utils";

const STATUS_CYCLE: TaskStatus[] = ["A fazer", "Em andamento", "Aguardando", "Concluída"];

function occursOnDay(ev: EventoAgenda, dayIso: string): boolean {
  const startDay = ev.inicio.slice(0, 10);
  if (dayIso < startDay) return false;
  if (startDay === dayIso) return true;
  if (ev.recorrencia === "nenhuma") return false;
  if (ev.recorrencia === "diaria") return true;
  const s = new Date(startDay + "T00:00:00");
  const d = new Date(dayIso + "T00:00:00");
  if (ev.recorrencia === "semanal") return s.getDay() === d.getDay();
  if (ev.recorrencia === "mensal") return s.getDate() === d.getDate();
  return false;
}

function buildIcs(events: EventoAgenda[]): string {
  const fmt = (iso: string) => iso.replace(/[-:]/g, "").slice(0, 15) + "00";
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Coffee LeBlanc Web//PT-BR",
  ];
  for (const e of events) {
    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${e.id}@coffee-leblanc`);
    lines.push(`SUMMARY:${e.titulo.replace(/\n/g, " ")}`);
    if (e.diaInteiro) {
      lines.push(`DTSTART;VALUE=DATE:${e.inicio.slice(0, 10).replace(/-/g, "")}`);
    } else {
      lines.push(`DTSTART:${fmt(e.inicio)}`);
      lines.push(`DTEND:${fmt(e.fim || e.inicio)}`);
    }
    if (e.local) lines.push(`LOCATION:${e.local}`);
    if (e.recorrencia === "diaria") lines.push("RRULE:FREQ=DAILY");
    if (e.recorrencia === "semanal") lines.push("RRULE:FREQ=WEEKLY");
    if (e.recorrencia === "mensal") lines.push("RRULE:FREQ=MONTHLY");
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

export function TarefasAgendaTab() {
  const { state, updateState, notify } = useCoffee();
  const [sub, setSub] = useState<"tarefas" | "agenda" | "atas" | "auditoria">("tarefas");

  // Task create / edit
  const [tTitle, setTTitle] = useState("");
  const [tPrazo, setTPrazo] = useState(todayISO());
  const [tPrio, setTPrio] = useState<TaskPriority>("media");
  const [tProj, setTProj] = useState("Geral");
  const [tFilter, setTFilter] = useState<"todas" | "abertas" | "concluidas">("todas");
  const [tSearch, setTSearch] = useState("");
  const [editTaskId, setEditTaskId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<Partial<Tarefa>>({});

  // Agenda
  const [calMonth, setCalMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [selectedDay, setSelectedDay] = useState(todayISO());
  const [evTitle, setEvTitle] = useState("");
  const [evStartTime, setEvStartTime] = useState("10:00");
  const [evEndTime, setEvEndTime] = useState("11:00");
  const [evAllDay, setEvAllDay] = useState(false);
  const [evRec, setEvRec] = useState<"nenhuma" | "diaria" | "semanal" | "mensal">("nenhuma");
  const [evTipo, setEvTipo] = useState<EventoAgenda["tipo"]>("reuniao");
  const [evLocal, setEvLocal] = useState("");

  // Atas
  const [ataIdEdit, setAtaIdEdit] = useState<string | null>(null);
  const [ataTitle, setAtaTitle] = useState("");
  const [ataPart, setAtaPart] = useState("");
  const [ataObj, setAtaObj] = useState("");
  const [ataDec, setAtaDec] = useState("");
  const [ataEnc, setAtaEnc] = useState("");

  const addTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tTitle.trim()) return;
    updateState((prev) => ({
      ...prev,
      tarefas: [
        {
          id: uid("t"),
          titulo: tTitle.trim(),
          descricao: "",
          prazo: tPrazo,
          prioridade: tPrio,
          status: "A fazer",
          projeto: tProj.trim() || "Geral",
          categoria: "Operações",
          duracaoMin: 30,
          origem: "calling_card",
          criadoEm: nowISO(),
        },
        ...prev.tarefas,
      ],
    }));
    setTTitle("");
  };

  const saveEditTask = (id: string) => {
    updateState((prev) => ({
      ...prev,
      tarefas: prev.tarefas.map((t) =>
        t.id === id
          ? {
              ...t,
              titulo: (editDraft.titulo ?? t.titulo).trim() || t.titulo,
              prazo: editDraft.prazo ?? t.prazo,
              prioridade: (editDraft.prioridade as TaskPriority) ?? t.prioridade,
              projeto: editDraft.projeto ?? t.projeto,
              descricao: editDraft.descricao ?? t.descricao,
            }
          : t
      ),
    }));
    setEditTaskId(null);
    notify("Tarefa atualizada");
  };

  const cycleTask = (id: string) => {
    updateState((prev) => ({
      ...prev,
      tarefas: prev.tarefas.map((t) => {
        if (t.id !== id) return t;
        const nextStatus =
          STATUS_CYCLE[(STATUS_CYCLE.indexOf(t.status) + 1) % STATUS_CYCLE.length];
        return {
          ...t,
          status: nextStatus,
          concluidoEm: nextStatus === "Concluída" ? nowISO() : undefined,
        };
      }),
    }));
  };

  const filteredTasks = useMemo(() => {
    return state.tarefas.filter((t) => {
      if (tFilter === "abertas" && t.status === "Concluída") return false;
      if (tFilter === "concluidas" && t.status !== "Concluída") return false;
      if (tSearch.trim()) {
        const q = tSearch.toLowerCase();
        return t.titulo.toLowerCase().includes(q) || t.projeto.toLowerCase().includes(q);
      }
      return true;
    });
  }, [state.tarefas, tFilter, tSearch]);

  const calendarDays = useMemo(() => {
    const year = calMonth.getFullYear();
    const month = calMonth.getMonth();
    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ iso: string | null; day: number | null }> = [];
    for (let i = 0; i < firstWeekday; i++) cells.push({ iso: null, day: null });
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      cells.push({ iso, day: d });
    }
    return cells;
  }, [calMonth]);

  const dayHasEvents = (iso: string) =>
    state.eventos.some((e) => occursOnDay(e, iso)) ||
    state.eventosUni.some((e) => e.data === iso && e.tipo !== "falta" && e.tipo !== "presenca");

  const dayEvents = useMemo(() => {
    const cc = state.eventos
      .filter((e) => occursOnDay(e, selectedDay))
      .map((e) => ({
        id: e.id,
        title: e.titulo,
        time: e.diaInteiro ? "Dia inteiro" : `${e.inicio.slice(11, 16)}–${e.fim.slice(11, 16)}`,
        tag: e.recorrencia !== "nenhuma" ? `${e.tipo} · ${e.recorrencia}` : e.tipo,
        source: "calling_card" as const,
        local: e.local,
      }));
    const uni = state.eventosUni
      .filter((e) => e.data === selectedDay && e.tipo !== "falta" && e.tipo !== "presenca")
      .map((e) => ({
        id: e.id,
        title: e.titulo,
        time: e.hora || "Acadêmico",
        tag: `uni · ${e.tipo}`,
        source: "universidade" as const,
        local: state.materias.find((m) => m.id === e.materiaId)?.nome || "Universidade",
      }));
    return [...cc, ...uni];
  }, [selectedDay, state.eventos, state.eventosUni, state.materias]);

  const addEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!evTitle.trim()) return;
    updateState((prev) => ({
      ...prev,
      eventos: [
        {
          id: uid("ev"),
          titulo: evTitle.trim(),
          descricao: "",
          inicio: `${selectedDay}T${evAllDay ? "00:00" : evStartTime}`,
          fim: `${selectedDay}T${evAllDay ? "23:59" : evEndTime}`,
          diaInteiro: evAllDay,
          tipo: evTipo,
          local: evLocal.trim(),
          recorrencia: evRec,
          origem: "calling_card",
        },
        ...prev.eventos,
      ],
    }));
    setEvTitle("");
    setEvLocal("");
    notify("Agendado");
  };

  const saveAta = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ataTitle.trim()) return;
    if (ataIdEdit) {
      updateState((prev) => ({
        ...prev,
        atas: prev.atas.map((a) =>
          a.id === ataIdEdit
            ? {
                ...a,
                titulo: ataTitle.trim(),
                participantes: ataPart.trim(),
                objetivo: ataObj.trim(),
                decisoes: ataDec.trim(),
                encaminhamentos: ataEnc.trim(),
              }
            : a
        ),
      }));
      setAtaIdEdit(null);
      notify("Ata atualizada");
    } else {
      updateState((prev) => ({
        ...prev,
        atas: [
          {
            id: uid("ata"),
            titulo: ataTitle.trim(),
            data: todayISO(),
            objetivo: ataObj.trim(),
            participantes: ataPart.trim(),
            topicos: "",
            decisoes: ataDec.trim(),
            encaminhamentos: ataEnc.trim(),
            proximaReuniao: "",
            status: "finalizada",
          },
          ...prev.atas,
        ],
      }));
      notify("Ata salva");
    }
    setAtaTitle("");
    setAtaPart("");
    setAtaObj("");
    setAtaDec("");
    setAtaEnc("");
  };

  const convertAtaToTasks = (encaminhamentos: string, origemTitulo: string) => {
    const items = encaminhamentos
      .split("\n")
      .map((l) => l.replace(/^[-*•\d.)\s]+/, "").trim())
      .filter((l) => l.length > 2);
    if (items.length === 0) return;
    updateState((prev) => ({
      ...prev,
      tarefas: [
        ...items.map((titulo) => ({
          id: uid("t"),
          titulo,
          descricao: `Da ata: ${origemTitulo}`,
          prazo: todayISO(),
          prioridade: "media" as const,
          status: "A fazer" as const,
          projeto: "Reuniões",
          categoria: "Ata",
          duracaoMin: 30,
          origem: "ata",
          criadoEm: nowISO(),
        })),
        ...prev.tarefas,
      ],
    }));
    notify(`${items.length} tarefa(s) criadas da ata`);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ["tarefas", `Tarefas (${state.tarefas.length})`],
            ["agenda", "Agenda"],
            ["atas", `Atas (${state.atas.length})`],
            ["auditoria", `Auditoria (${state.auditoria.length})`],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSub(id)}
            className={`cl-btn !py-1 !px-3 text-xs ${sub === id ? "cl-btn-primary" : ""}`}
          >
            {label}
          </button>
        ))}
      </div>

      {sub === "tarefas" && (
        <div className="flex flex-col gap-3">
          <form onSubmit={addTask} className="cl-card p-3 grid grid-cols-1 md:grid-cols-12 gap-2 items-center">
            <input
              className="cl-input md:col-span-5"
              value={tTitle}
              onChange={(e) => setTTitle(e.target.value)}
              placeholder="Nova tarefa..."
            />
            <input type="date" className="cl-input md:col-span-2" value={tPrazo} onChange={(e) => setTPrazo(e.target.value)} />
            <select className="cl-select md:col-span-2" value={tPrio} onChange={(e) => setTPrio(e.target.value as TaskPriority)}>
              <option value="alta">Alta</option>
              <option value="media">Média</option>
              <option value="baixa">Baixa</option>
            </select>
            <input className="cl-input md:col-span-2" value={tProj} onChange={(e) => setTProj(e.target.value)} placeholder="Projeto" />
            <button type="submit" className="cl-btn cl-btn-primary md:col-span-1">
              <Plus size={15} />
            </button>
          </form>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-1.5">
              {(["todas", "abertas", "concluidas"] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setTFilter(f)}
                  className={`cl-btn !py-1 !px-2.5 text-xs ${tFilter === f ? "cl-btn-primary" : ""}`}
                >
                  {f}
                </button>
              ))}
              {state.tarefas.some((t) => t.status === "Concluída") && (
                <button
                  type="button"
                  onClick={() =>
                    updateState((prev) => ({
                      ...prev,
                      tarefas: prev.tarefas.filter((t) => t.status !== "Concluída"),
                    }))
                  }
                  className="cl-btn cl-btn-danger !py-1 !px-2.5 text-xs"
                >
                  Limpar concluídas
                </button>
              )}
            </div>
            <input
              value={tSearch}
              onChange={(e) => setTSearch(e.target.value)}
              placeholder="Buscar..."
              className="cl-input !py-1 max-w-xs text-xs"
            />
          </div>

          {filteredTasks.length === 0 ? (
            <EmptyBox title="Sem tarefas" description="Adicione uma tarefa acima." />
          ) : (
            <div className="flex flex-col gap-2">
              {filteredTasks.map((t) => {
                const editing = editTaskId === t.id;
                return (
                  <div key={t.id} className="cl-card p-3 flex flex-col gap-2">
                    {editing ? (
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                        <input
                          className="cl-input sm:col-span-5 text-xs"
                          value={editDraft.titulo ?? t.titulo}
                          onChange={(e) => setEditDraft({ ...editDraft, titulo: e.target.value })}
                        />
                        <input
                          type="date"
                          className="cl-input sm:col-span-2 text-xs"
                          value={editDraft.prazo ?? t.prazo}
                          onChange={(e) => setEditDraft({ ...editDraft, prazo: e.target.value })}
                        />
                        <select
                          className="cl-select sm:col-span-2 text-xs"
                          value={editDraft.prioridade ?? t.prioridade}
                          onChange={(e) =>
                            setEditDraft({ ...editDraft, prioridade: e.target.value as TaskPriority })
                          }
                        >
                          <option value="alta">Alta</option>
                          <option value="media">Média</option>
                          <option value="baixa">Baixa</option>
                        </select>
                        <input
                          className="cl-input sm:col-span-3 text-xs"
                          value={editDraft.projeto ?? t.projeto}
                          onChange={(e) => setEditDraft({ ...editDraft, projeto: e.target.value })}
                        />
                        <input
                          className="cl-input sm:col-span-9 text-xs"
                          value={editDraft.descricao ?? t.descricao}
                          onChange={(e) => setEditDraft({ ...editDraft, descricao: e.target.value })}
                          placeholder="Notas..."
                        />
                        <div className="sm:col-span-3 flex gap-1.5">
                          <button type="button" onClick={() => saveEditTask(t.id)} className="cl-btn cl-btn-primary !py-1 text-xs flex-1">
                            Salvar
                          </button>
                          <button type="button" onClick={() => setEditTaskId(null)} className="cl-btn !py-1 text-xs">
                            Cancelar
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={() => cycleTask(t.id)}
                            className={`px-2 py-0.5 rounded-[2px] border-2 font-pixel text-xs cursor-pointer ${
                              t.status === "Concluída"
                                ? "bg-[var(--t-acc)] text-[var(--t-acc-ink)] border-[var(--t-acc)]"
                                : "bg-[var(--t-s2)] text-[var(--t-ink)] border-[var(--t-line)]"
                            }`}
                          >
                            {t.status === "Concluída" && <Check size={11} className="inline mr-1" />}
                            {t.status}
                          </button>
                          <div className="min-w-0">
                            <div className={`text-sm font-semibold ${t.status === "Concluída" ? "line-through text-[var(--t-mute)]" : ""}`}>
                              {t.titulo}
                            </div>
                            <div className="text-xs text-[var(--t-mute)]">
                              {t.projeto} · {formatDateBR(t.prazo)}
                              {t.descricao ? ` · ${t.descricao}` : ""}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Badge tone={t.prioridade === "alta" ? "bad" : t.prioridade === "media" ? "warn" : "neutral"}>
                            {t.prioridade}
                          </Badge>
                          <button
                            type="button"
                            onClick={() => {
                              setEditTaskId(t.id);
                              setEditDraft(t);
                            }}
                            className="cl-btn !p-1.5"
                            title="Editar"
                          >
                            <Pencil size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateState((prev) => ({
                                ...prev,
                                tarefas: prev.tarefas.filter((x) => x.id !== t.id),
                              }))
                            }
                            className="cl-btn cl-btn-danger !p-1.5"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {sub === "agenda" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="cl-card p-4 lg:col-span-5">
            <div className="flex items-center justify-between mb-3">
              <button
                type="button"
                className="cl-btn !p-1"
                onClick={() => setCalMonth(new Date(calMonth.getFullYear(), calMonth.getMonth() - 1, 1))}
              >
                <ChevronLeft size={15} />
              </button>
              <div className="font-pixel text-sm capitalize">
                {calMonth.toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}
              </div>
              <button
                type="button"
                className="cl-btn !p-1"
                onClick={() => setCalMonth(new Date(calMonth.getFullYear(), calMonth.getMonth() + 1, 1))}
              >
                <ChevronRight size={15} />
              </button>
            </div>
            <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-[var(--t-mute)] font-pixel mb-1">
              {["D", "S", "T", "Q", "Q", "S", "S"].map((d, idx) => (
                <div key={idx}>{d}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {calendarDays.map((cell, i) => {
                if (!cell.iso) return <div key={i} />;
                const isToday = cell.iso === todayISO();
                const isSel = cell.iso === selectedDay;
                const hasEv = dayHasEvents(cell.iso);
                return (
                  <button
                    key={cell.iso}
                    type="button"
                    onClick={() => setSelectedDay(cell.iso!)}
                    className={`py-1.5 rounded-[3px] font-pixel text-xs cursor-pointer border ${
                      isSel
                        ? "bg-[var(--t-acc)] text-[var(--t-acc-ink)] border-[var(--t-acc)] font-bold"
                        : isToday
                        ? "bg-[var(--t-s3)] text-[var(--t-acc)] border-[var(--t-acc)]"
                        : "bg-[var(--t-s2)] text-[var(--t-ink)] border-transparent hover:border-[var(--t-line)]"
                    }`}
                  >
                    {cell.day}
                    {hasEv && (
                      <span
                        className={`block w-1.5 h-1.5 mx-auto mt-0.5 ${
                          isSel ? "bg-[var(--t-acc-ink)]" : "bg-[var(--t-acc)]"
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => {
                downloadTextFile("coffee-leblanc.ics", buildIcs(state.eventos), "text/calendar;charset=utf-8");
                notify("Agenda exportada (.ics)");
              }}
              className="cl-btn w-full mt-3 text-xs"
            >
              <Download size={13} /> Exportar .ICS (Google/Apple)
            </button>
          </div>

          <div className="cl-card p-4 lg:col-span-7 flex flex-col gap-3">
            <h3 className="font-pixel text-base">{formatDateBR(selectedDay)}</h3>

            {dayEvents.length === 0 ? (
              <p className="text-xs text-[var(--t-mute)]">Sem eventos neste dia.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {dayEvents.map((ev) => (
                  <li key={`${ev.source}-${ev.id}`} className="cl-subcard p-2.5 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-semibold">{ev.title}</div>
                      <div className="text-xs text-[var(--t-mute)]">
                        {ev.time} {ev.local ? `· ${ev.local}` : ""}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Badge tone={ev.source === "universidade" ? "warn" : "accent"}>{ev.tag}</Badge>
                      <button
                        type="button"
                        onClick={() =>
                          updateState((prev) =>
                            ev.source === "universidade"
                              ? { ...prev, eventosUni: prev.eventosUni.filter((x) => x.id !== ev.id) }
                              : { ...prev, eventos: prev.eventos.filter((x) => x.id !== ev.id) }
                          )
                        }
                        className="cl-btn cl-btn-danger !p-1"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <form onSubmit={addEvent} className="border-t border-[var(--t-line)] pt-3 grid grid-cols-2 sm:grid-cols-6 gap-2 items-center">
              <input
                className="cl-input col-span-2 sm:col-span-4 text-xs"
                value={evTitle}
                onChange={(e) => setEvTitle(e.target.value)}
                placeholder="Novo compromisso..."
              />
              <select className="cl-select col-span-2 text-xs" value={evTipo} onChange={(e) => setEvTipo(e.target.value as EventoAgenda["tipo"])}>
                <option value="reuniao">Reunião</option>
                <option value="foco">Foco</option>
                <option value="entrega">Entrega</option>
                <option value="pessoal">Pessoal</option>
              </select>
              {!evAllDay && (
                <>
                  <input type="time" className="cl-input text-xs" value={evStartTime} onChange={(e) => setEvStartTime(e.target.value)} />
                  <input type="time" className="cl-input text-xs" value={evEndTime} onChange={(e) => setEvEndTime(e.target.value)} />
                </>
              )}
              <select className="cl-select col-span-2 text-xs" value={evRec} onChange={(e) => setEvRec(e.target.value as EventoAgenda["recorrencia"])}>
                <option value="nenhuma">Não repete</option>
                <option value="diaria">Diário</option>
                <option value="semanal">Semanal</option>
                <option value="mensal">Mensal</option>
              </select>
              <label className="col-span-2 flex items-center gap-1.5 text-xs cursor-pointer">
                <input type="checkbox" checked={evAllDay} onChange={(e) => setEvAllDay(e.target.checked)} className="accent-[var(--t-acc)]" />
                Dia inteiro
              </label>
              <input className="cl-input col-span-2 sm:col-span-4 text-xs" value={evLocal} onChange={(e) => setEvLocal(e.target.value)} placeholder="Local / link" />
              <button type="submit" className="cl-btn cl-btn-primary col-span-2 text-xs">
                <CalendarPlus size={14} /> Agendar
              </button>
            </form>
          </div>
        </div>
      )}

      {sub === "atas" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <form onSubmit={saveAta} className="cl-card p-4 lg:col-span-5 flex flex-col gap-2.5">
            <h3 className="font-pixel text-base">{ataIdEdit ? "Editar Ata" : "Nova Ata"}</h3>
            <input className="cl-input text-xs" value={ataTitle} onChange={(e) => setAtaTitle(e.target.value)} placeholder="Título" />
            <input className="cl-input text-xs" value={ataPart} onChange={(e) => setAtaPart(e.target.value)} placeholder="Participantes" />
            <textarea className="cl-textarea min-h-[60px] text-xs" value={ataObj} onChange={(e) => setAtaObj(e.target.value)} placeholder="Objetivo" />
            <textarea className="cl-textarea min-h-[70px] text-xs" value={ataDec} onChange={(e) => setAtaDec(e.target.value)} placeholder="Decisões" />
            <textarea className="cl-textarea min-h-[70px] text-xs" value={ataEnc} onChange={(e) => setAtaEnc(e.target.value)} placeholder="Encaminhamentos (1 por linha)" />
            <div className="flex gap-2">
              <button type="submit" className="cl-btn cl-btn-primary text-xs">Salvar</button>
              {ataIdEdit && (
                <button type="button" onClick={() => { setAtaIdEdit(null); setAtaTitle(""); setAtaPart(""); setAtaObj(""); setAtaDec(""); setAtaEnc(""); }} className="cl-btn text-xs">
                  Cancelar
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-7 flex flex-col gap-3">
            {state.atas.map((a) => (
              <div key={a.id} className="cl-card p-3.5 flex flex-col gap-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-pixel text-base">{a.titulo}</div>
                    <div className="text-xs text-[var(--t-mute)]">{formatDateBR(a.data)} · {a.participantes}</div>
                  </div>
                  <div className="flex gap-1">
                    {a.encaminhamentos && (
                      <button
                        type="button"
                        onClick={() => convertAtaToTasks(a.encaminhamentos, a.titulo)}
                        className="cl-btn cl-btn-primary !py-1 !px-2 text-xs"
                        title="Criar tarefas dos encaminhamentos"
                      >
                        <ListChecks size={13} /> Virar Tarefas
                      </button>
                    )}
                    <button
                      type="button"
                      className="cl-btn !p-1.5"
                      onClick={() => {
                        setAtaIdEdit(a.id);
                        setAtaTitle(a.titulo);
                        setAtaPart(a.participantes);
                        setAtaObj(a.objetivo);
                        setAtaDec(a.decisoes);
                        setAtaEnc(a.encaminhamentos);
                      }}
                    >
                      <Pencil size={13} />
                    </button>
                    <button
                      type="button"
                      className="cl-btn !p-1.5"
                      onClick={() =>
                        downloadTextFile(
                          `ata-${a.data}.md`,
                          `# ${a.titulo}\nData: ${a.data}\n\n## Decisões\n${a.decisoes}\n\n## Encaminhamentos\n${a.encaminhamentos}`,
                          "text/markdown;charset=utf-8"
                        )
                      }
                    >
                      <Download size={13} />
                    </button>
                    <button
                      type="button"
                      className="cl-btn cl-btn-danger !p-1.5"
                      onClick={() => updateState((prev) => ({ ...prev, atas: prev.atas.filter((x) => x.id !== a.id) }))}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
                {a.decisoes && <div className="cl-subcard p-2 text-xs whitespace-pre-wrap">{a.decisoes}</div>}
                {a.encaminhamentos && (
                  <div className="cl-subcard p-2 text-xs whitespace-pre-wrap text-[var(--t-acc)]">
                    {a.encaminhamentos}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {sub === "auditoria" && (
        <div className="cl-card p-4 flex flex-col gap-1.5">
          {state.auditoria.slice(0, 40).map((entry) => (
            <div key={entry.id} className="cl-subcard p-2 flex flex-wrap justify-between gap-2 text-xs">
              <div>
                <span className="font-pixel text-[var(--t-acc)] mr-1.5">[{entry.modulo}]</span>
                <strong>{entry.acao}</strong> · <span className="text-[var(--t-mute)]">{entry.detalhes}</span>
              </div>
              <span className="text-[var(--t-mute)]">{entry.criadoEm.slice(0, 16).replace("T", " ")}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
