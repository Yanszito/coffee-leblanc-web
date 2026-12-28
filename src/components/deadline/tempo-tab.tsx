"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Play, Plus, Square, Trash2 } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useCoffee } from "@/store/coffee-provider";
import { KpiCard } from "@/components/ui/primitives";
import { addDaysISO, formatDateBR, formatMinutes, nowISO, todayISO, uid } from "@/lib/utils";

function playGentleChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(523.25, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(783.99, ctx.currentTime + 0.25);
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.6);
  } catch {
    // Audio unavailable
  }
}

export function TempoTab() {
  const { state, updateState, notify } = useCoffee();
  const [modo, setModo] = useState<"cronometro" | "pomodoro">("pomodoro");
  const [atividade, setAtividade] = useState("");
  const [categoria, setCategoria] = useState("Foco");
  const [planejado, setPlanejado] = useState(25);
  const [elapsedSec, setElapsedSec] = useState(0);
  const chimedRef = useRef(false);

  const [manAtiv, setManAtiv] = useState("");
  const [manCat, setManCat] = useState("Estudos");
  const [manMin, setManMin] = useState(30);

  useEffect(() => {
    if (!state.tempoAtivo) {
      setElapsedSec(0);
      chimedRef.current = false;
      return;
    }
    const tick = () => {
      const diff = Math.max(
        0,
        Math.floor((Date.now() - new Date(state.tempoAtivo!.inicioIso).getTime()) / 1000)
      );
      setElapsedSec(diff);
      if (
        state.tempoAtivo?.modo === "pomodoro" &&
        state.tempoAtivo.planejadoMin > 0 &&
        diff >= state.tempoAtivo.planejadoMin * 60 &&
        !chimedRef.current
      ) {
        chimedRef.current = true;
        playGentleChime();
        notify("Pomodoro concluído!", state.tempoAtivo.atividade, "ok");
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [notify, state.tempoAtivo]);

  const startTimer = (e: React.FormEvent) => {
    e.preventDefault();
    const title = atividade.trim() || (modo === "pomodoro" ? "Pomodoro" : "Sessão");
    updateState((prev) => ({
      ...prev,
      tempoAtivo: {
        id: uid("tm"),
        atividade: title,
        categoria: categoria.trim() || "Foco",
        planejadoMin: Math.max(1, Number(planejado) || 25),
        inicioIso: nowISO(),
        modo,
      },
    }));
  };

  const stopTimer = () => {
    if (!state.tempoAtivo) return;
    const act = state.tempoAtivo;
    const mins = Math.max(1, Math.round(elapsedSec / 60));
    updateState((prev) => ({
      ...prev,
      tempoAtivo: null,
      tempoRegistros: [
        { id: act.id, atividade: act.atividade, categoria: act.categoria, planejadoMin: act.planejadoMin, minutos: mins, data: todayISO(), manual: false },
        ...prev.tempoRegistros,
      ],
    }));
    setAtividade("");
    notify("Sessão salva", `${mins} min`);
  };

  const today = todayISO();
  const minutesToday = state.tempoRegistros.filter((r) => r.data === today).reduce((s, r) => s + r.minutos, 0);
  const last7Series = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const iso = addDaysISO(today, -(6 - i));
        return {
          dia: iso.slice(5),
          minutos: state.tempoRegistros.filter((r) => r.data === iso).reduce((s, r) => s + r.minutos, 0),
        };
      }),
    [state.tempoRegistros, today]
  );

  const isPomoRunning = state.tempoAtivo?.modo === "pomodoro";
  const displaySec = isPomoRunning
    ? Math.max(0, state.tempoAtivo!.planejadoMin * 60 - elapsedSec)
    : elapsedSec;
  const hh = String(Math.floor(displaySec / 3600)).padStart(2, "0");
  const mm = String(Math.floor((displaySec % 3600) / 60)).padStart(2, "0");
  const ss = String(displaySec % 60).padStart(2, "0");

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-3 gap-3">
        <KpiCard label="Hoje" value={formatMinutes(minutesToday)} icon="time" />
        <KpiCard label="Planejado" value={formatMinutes(state.tempoRegistros.reduce((s, r) => s + (r.planejadoMin || 0), 0))} />
        <KpiCard label="Realizado" value={formatMinutes(state.tempoRegistros.reduce((s, r) => s + r.minutos, 0))} tone="accent" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="cl-card p-4 lg:col-span-6 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="font-pixel text-base">Foco</h2>
            {!state.tempoAtivo && (
              <div className="flex gap-1">
                <button type="button" onClick={() => { setModo("pomodoro"); setPlanejado(25); }} className={`cl-btn !py-0.5 !px-2 text-xs ${modo === "pomodoro" ? "cl-btn-primary" : ""}`}>
                  Pomodoro
                </button>
                <button type="button" onClick={() => setModo("cronometro")} className={`cl-btn !py-0.5 !px-2 text-xs ${modo === "cronometro" ? "cl-btn-primary" : ""}`}>
                  Livre
                </button>
              </div>
            )}
          </div>
          <div className="cl-subcard p-4 text-center">
            <div className="font-pixel text-4xl text-[var(--t-acc)] tracking-widest">
              {hh}:{mm}:{ss}
            </div>
            <div className="text-xs text-[var(--t-mute)] mt-1">
              {state.tempoAtivo ? `${state.tempoAtivo.atividade} · ${state.tempoAtivo.modo || "cronometro"}` : "Pronto"}
            </div>
          </div>

          {!state.tempoAtivo ? (
            <form onSubmit={startTimer} className="grid grid-cols-12 gap-2">
              <input className="cl-input col-span-6 text-xs" value={atividade} onChange={(e) => setAtividade(e.target.value)} placeholder="Atividade" />
              <input className="cl-input col-span-3 text-xs" value={categoria} onChange={(e) => setCategoria(e.target.value)} placeholder="Cat." />
              <input type="number" min={1} className="cl-input col-span-3 text-xs" value={planejado} onChange={(e) => setPlanejado(Number(e.target.value))} title="Minutos" />
              <button type="submit" className="cl-btn cl-btn-primary col-span-12 text-xs">
                <Play size={14} /> Iniciar {modo === "pomodoro" ? `(${planejado}m)` : ""}
              </button>
            </form>
          ) : (
            <button type="button" onClick={stopTimer} className="cl-btn cl-btn-danger text-xs">
              <Square size={14} /> Parar e Salvar
            </button>
          )}
        </div>

        <div className="cl-card p-4 lg:col-span-6">
          <h3 className="font-pixel text-base mb-2">7 dias (min)</h3>
          <div className="h-[205px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={last7Series}>
                <CartesianGrid stroke="#2f343b" strokeDasharray="3 3" />
                <XAxis dataKey="dia" stroke="#98a0ab" fontSize={11} />
                <YAxis stroke="#98a0ab" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: "#15171a", border: "2px solid #2f343b", color: "#e8eaed" }} />
                <Bar dataKey="minutos" fill="var(--t-acc)" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!manAtiv.trim() || manMin < 1) return;
          updateState((p) => ({
            ...p,
            tempoRegistros: [{ id: uid("tr"), atividade: manAtiv.trim(), categoria: manCat || "Geral", planejadoMin: manMin, minutos: manMin, data: today, manual: true }, ...p.tempoRegistros],
          }));
          setManAtiv("");
        }}
        className="cl-card p-3 grid grid-cols-1 sm:grid-cols-12 gap-2"
      >
        <input className="cl-input sm:col-span-6 text-xs" value={manAtiv} onChange={(e) => setManAtiv(e.target.value)} placeholder="Registro manual" />
        <input className="cl-input sm:col-span-3 text-xs" value={manCat} onChange={(e) => setManCat(e.target.value)} />
        <input type="number" min={1} className="cl-input sm:col-span-2 text-xs" value={manMin} onChange={(e) => setManMin(Number(e.target.value))} />
        <button type="submit" className="cl-btn cl-btn-primary sm:col-span-1"><Plus size={14} /></button>
      </form>

      <div className="flex flex-col gap-1.5">
        {state.tempoRegistros.slice(0, 15).map((r) => (
          <div key={r.id} className="cl-card p-2.5 flex items-center justify-between gap-2 text-xs">
            <span><strong>{r.atividade}</strong> · <span className="text-[var(--t-mute)]">{r.categoria} · {formatDateBR(r.data)}</span></span>
            <div className="flex items-center gap-2">
              <span className="font-pixel text-[var(--t-acc)]">{r.minutos}m</span>
              <button type="button" onClick={() => updateState((p) => ({ ...p, tempoRegistros: p.tempoRegistros.filter((x) => x.id !== r.id) }))} className="text-[var(--t-mute)] hover:text-[var(--t-bad)] cursor-pointer">
                <Trash2 size={12} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
