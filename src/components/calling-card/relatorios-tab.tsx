"use client";

import React, { useMemo, useState } from "react";
import { Download } from "lucide-react";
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
import { addDaysISO, downloadTextFile, formatBRL, formatMinutes, todayISO } from "@/lib/utils";

export function RelatoriosTab() {
  const { state, notify } = useCoffee();
  const [windowDays, setWindowDays] = useState<7 | 30 | 90>(30);
  const cutoff = useMemo(() => addDaysISO(todayISO(), -(windowDays - 1)), [windowDays]);

  const stats = useMemo(() => {
    const doneTasks = state.tarefas.filter(
      (t) => t.status === "Concluída" && (t.concluidoEm || t.criadoEm).slice(0, 10) >= cutoff
    );
    const onTimeTasks = doneTasks.filter(
      (t) => !t.prazo || (t.concluidoEm || todayISO()).slice(0, 10) <= t.prazo
    );
    const timeMin = state.tempoRegistros
      .filter((r) => r.data >= cutoff)
      .reduce((s, r) => s + r.minutos, 0);
    const expenses = state.transacoes
      .filter((t) => t.status === "confirmada" && t.tipo === "despesa" && t.data >= cutoff)
      .reduce((s, t) => s + t.valor, 0);

    const statusData = ["A fazer", "Em andamento", "Aguardando", "Concluída"].map((st) => ({
      name: st,
      total: state.tarefas.filter((t) => t.status === st).length,
    }));

    const careerData = ["Salva", "Aplicada", "Entrevista", "Desafio", "Proposta", "Encerrada"].map(
      (st) => ({
        name: st,
        total: state.candidaturas.filter((c) => c.etapa === st).length,
      })
    );

    return {
      doneCount: doneTasks.length,
      onTimePct: doneTasks.length > 0 ? Math.round((onTimeTasks.length / doneTasks.length) * 100) : 100,
      timeMin,
      expenses,
      statusData,
      careerData,
    };
  }, [cutoff, state.candidaturas, state.tarefas, state.tempoRegistros, state.transacoes]);

  const exportCsv = () => {
    const rows = [
      ["Metrica", "Valor"],
      ["Periodo_dias", String(windowDays)],
      ["Tarefas_concluidas", String(stats.doneCount)],
      ["Taxa_no_prazo_pct", String(stats.onTimePct)],
      ["Tempo_minutos", String(stats.timeMin)],
      ["Despesas_confirmadas", String(stats.expenses.toFixed(2))],
      ["Candidaturas_total", String(state.candidaturas.length)],
    ];
    downloadTextFile(
      `relatorio-${windowDays}d-${todayISO()}.csv`,
      rows.map((r) => r.join(",")).join("\n"),
      "text/csv;charset=utf-8"
    );
    notify("Relatório CSV exportado");
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1.5">
          {([7, 30, 90] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setWindowDays(d)}
              className={`cl-btn !py-1 !px-3 text-xs ${windowDays === d ? "cl-btn-primary" : ""}`}
            >
              {d}d
            </button>
          ))}
        </div>
        <button type="button" onClick={exportCsv} className="cl-btn !py-1 !px-3 text-xs">
          <Download size={13} /> Exportar CSV
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard label="Concluídas" value={stats.doneCount} hint={`${stats.onTimePct}% no prazo`} icon="tasks" />
        <KpiCard label="Tempo" value={formatMinutes(stats.timeMin)} icon="time" />
        <KpiCard label="Despesas" value={formatBRL(stats.expenses)} icon="finance" />
        <KpiCard label="Candidaturas" value={state.candidaturas.length} icon="career" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="cl-card p-4">
          <h3 className="font-pixel text-sm mb-2">Tarefas por Status</h3>
          <div className="h-[200px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.statusData}>
                <CartesianGrid stroke="#2f343b" strokeDasharray="3 3" />
                <XAxis dataKey="name" stroke="#98a0ab" fontSize={11} />
                <YAxis stroke="#98a0ab" fontSize={11} allowDecimals={false} />
                <Tooltip contentStyle={{ backgroundColor: "#15171a", border: "2px solid #2f343b", color: "#e8eaed" }} />
                <Bar dataKey="total" fill="var(--t-acc)" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="cl-card p-4">
          <h3 className="font-pixel text-sm mb-2">Funil de Carreira</h3>
          <div className="h-[200px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.careerData}>
                <CartesianGrid stroke="#2f343b" strokeDasharray="3 3" />
                <XAxis dataKey="name" stroke="#98a0ab" fontSize={11} />
                <YAxis stroke="#98a0ab" fontSize={11} allowDecimals={false} />
                <Tooltip contentStyle={{ backgroundColor: "#15171a", border: "2px solid #2f343b", color: "#e8eaed" }} />
                <Bar dataKey="total" fill="var(--t-acc)" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
