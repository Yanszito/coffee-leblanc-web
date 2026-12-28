"use client";

import React, { useMemo, useState } from "react";
import { Check, Download, Plus, RefreshCw, Trash2, Upload } from "lucide-react";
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
import { Badge, KpiCard } from "@/components/ui/primitives";
import { downloadTextFile, formatBRL, formatDateBR, monthISO, todayISO, uid } from "@/lib/utils";

function parseCsvAmount(raw: string): number {
  const clean = raw.replace(/[R$\s]/g, "").replace(/\./g, "").replace(",", ".");
  const n = Number(clean);
  return Number.isFinite(n) ? n : 0;
}

export function FinancasTab() {
  const { state, updateState, notify } = useCoffee();
  const [selectedMonth, setSelectedMonth] = useState(monthISO());
  const [sub, setSub] = useState<"lancamentos" | "orcamentos" | "patrimonio" | "metas" | "comparar">("lancamentos");
  const [txSearch, setTxSearch] = useState("");

  // Transaction form
  const [desc, setDesc] = useState("");
  const [valor, setValor] = useState("");
  const [cat, setCat] = useState("Alimentação");
  const [tipo, setTipo] = useState<"despesa" | "receita">("despesa");
  const [status, setStatus] = useState<"confirmada" | "revisar">("confirmada");
  const [data, setData] = useState(todayISO());

  // Budget + Recurrence
  const [orcCat, setOrcCat] = useState("");
  const [orcVal, setOrcVal] = useState("");
  const [recDesc, setRecDesc] = useState("");
  const [recVal, setRecVal] = useState("");
  const [recDia, setRecDia] = useState(5);
  const [recCat, setRecCat] = useState("Fixas");

  // Patrimonio
  const [patNome, setPatNome] = useState("");
  const [patTipo, setPatTipo] = useState<"conta" | "investimento" | "bem" | "divida">("conta");
  const [patValor, setPatValor] = useState("");
  const [patInst, setPatInst] = useState("");

  // Savings goal
  const [meNome, setMeNome] = useState("");
  const [meAlvo, setMeAlvo] = useState("");
  const [meAtual, setMeAtual] = useState("");
  const [mePrazo, setMePrazo] = useState("");

  const monthTx = useMemo(
    () =>
      state.transacoes
        .filter((t) => t.data.startsWith(selectedMonth))
        .filter(
          (t) =>
            !txSearch.trim() ||
            t.descricao.toLowerCase().includes(txSearch.toLowerCase()) ||
            t.categoria.toLowerCase().includes(txSearch.toLowerCase())
        )
        .sort((a, b) => b.data.localeCompare(a.data)),
    [selectedMonth, state.transacoes, txSearch]
  );

  const confirmedTx = monthTx.filter((t) => t.status === "confirmada");
  const pendingTx = monthTx.filter((t) => t.status === "revisar");

  const receitas = confirmedTx.filter((t) => t.tipo === "receita").reduce((s, t) => s + t.valor, 0);
  const despesas = confirmedTx.filter((t) => t.tipo === "despesa").reduce((s, t) => s + t.valor, 0);
  const resultadoMes = receitas - despesas;

  const ativos = state.patrimonio.filter((p) => p.tipo !== "divida").reduce((s, p) => s + p.valor, 0);
  const passivos = state.patrimonio.filter((p) => p.tipo === "divida").reduce((s, p) => s + p.valor, 0);
  const patrimonioLiquido = ativos - passivos;

  // 6-month series
  const sixMonthSeries = useMemo(() => {
    const base = new Date();
    return Array.from({ length: 6 }, (_, idx) => {
      const d = new Date(base.getFullYear(), base.getMonth() - (5 - idx), 1);
      const ym = monthISO(d);
      const list = state.transacoes.filter((t) => t.status === "confirmada" && t.data.startsWith(ym));
      return {
        mes: ym.slice(2),
        receitas: Number(list.filter((t) => t.tipo === "receita").reduce((s, t) => s + t.valor, 0).toFixed(2)),
        despesas: Number(list.filter((t) => t.tipo === "despesa").reduce((s, t) => s + t.valor, 0).toFixed(2)),
      };
    });
  }, [state.transacoes]);

  const addTransaction = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(valor.replace(",", "."));
    if (!desc.trim() || !Number.isFinite(num) || num <= 0) {
      notify("Valor inválido", undefined, "warn");
      return;
    }
    updateState((prev) => ({
      ...prev,
      transacoes: [
        {
          id: uid("tx"),
          descricao: desc.trim(),
          valor: Number(num.toFixed(2)),
          data,
          categoria: cat.trim() || "Outros",
          tipo,
          status,
          recorrente: false,
          observacao: "",
          origem: "manual",
        },
        ...prev.transacoes,
      ],
    }));
    setDesc("");
    setValor("");
  };

  const exportCsv = () => {
    const header = "data,descricao,categoria,tipo,status,valor";
    const lines = monthTx.map((t) =>
      [t.data, `"${t.descricao.replace(/"/g, '""')}"`, t.categoria, t.tipo, t.status, t.valor.toFixed(2)].join(",")
    );
    downloadTextFile(`financas-${selectedMonth}.csv`, [header, ...lines].join("\n"), "text/csv;charset=utf-8");
    notify("CSV exportado");
  };

  const importCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const imported: typeof state.transacoes = [];
    for (let i = 1; i < lines.length; i++) {
      const sep = lines[i].includes(";") ? ";" : ",";
      const cols = lines[i].split(sep).map((c) => c.replace(/^"|"$/g, "").trim());
      if (cols.length < 3) continue;
      const dt = /^\d{4}-\d{2}-\d{2}$/.test(cols[0]) ? cols[0] : todayISO();
      const rawVal = parseCsvAmount(cols[cols.length - 1]);
      if (rawVal === 0) continue;
      imported.push({
        id: uid("tx"),
        data: dt,
        descricao: cols[1] || "Importado CSV",
        categoria: cols[2] && cols.length >= 4 ? cols[2] : "Importado",
        tipo: rawVal < 0 || cols[3] === "despesa" ? "despesa" : "receita",
        valor: Math.abs(Number(rawVal.toFixed(2))),
        status: "revisar", // Always enters as 'revisar' for Coffee LeBlanc honesty!
        recorrente: false,
        observacao: "Importado via CSV",
        origem: "csv",
      });
    }
    if (imported.length === 0) {
      notify("Nenhuma linha válida encontrada", "Use colunas: data,descricao,categoria,tipo,valor", "warn");
      return;
    }
    updateState((prev) => ({ ...prev, transacoes: [...imported, ...prev.transacoes] }));
    notify(`${imported.length} importado(s) como Em revisão`);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="cl-input !w-auto !py-1 text-xs"
          />
          <Badge tone="warn">Resultado ≠ saldo bancário · Em revisão fica fora</Badge>
        </div>
        <div className="flex gap-1.5">
          <label className="cl-btn !py-1 !px-2.5 text-xs cursor-pointer">
            <Upload size={12} /> Importar CSV
            <input type="file" accept=".csv,text/csv" onChange={importCsv} className="hidden" />
          </label>
          <button type="button" onClick={exportCsv} className="cl-btn !py-1 !px-2.5 text-xs">
            <Download size={12} /> CSV
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard label="Resultado Mês" value={formatBRL(resultadoMes)} tone={resultadoMes < 0 ? "bad" : "accent"} icon="finance" />
        <KpiCard label="Receitas" value={formatBRL(receitas)} />
        <KpiCard label="Despesas" value={formatBRL(despesas)} tone="warn" />
        <KpiCard label="Em Revisão" value={pendingTx.length} hint={`Patrimônio ${formatBRL(patrimonioLiquido)}`} tone={pendingTx.length > 0 ? "warn" : "default"} />
      </div>

      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ["lancamentos", `Lançamentos (${monthTx.length})`],
            ["orcamentos", "Orçamentos & Fixas"],
            ["patrimonio", `Patrimônio (${state.patrimonio.length})`],
            ["metas", `Metas (${state.metasEconomia.length})`],
            ["comparar", "6 Meses"],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" onClick={() => setSub(id)} className={`cl-btn !py-1 !px-2.5 text-xs ${sub === id ? "cl-btn-primary" : ""}`}>
            {label}
          </button>
        ))}
      </div>

      {sub === "lancamentos" && (
        <div className="flex flex-col gap-3">
          <form onSubmit={addTransaction} className="cl-card p-3 grid grid-cols-2 sm:grid-cols-12 gap-2">
            <input className="cl-input col-span-2 sm:col-span-3 text-xs" value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Descrição" />
            <input className="cl-input sm:col-span-2 text-xs" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="Valor" />
            <input className="cl-input sm:col-span-2 text-xs" value={cat} onChange={(e) => setCat(e.target.value)} placeholder="Categoria" />
            <select className="cl-select sm:col-span-1 text-xs" value={tipo} onChange={(e) => setTipo(e.target.value as "despesa" | "receita")}>
              <option value="despesa">Desp.</option>
              <option value="receita">Rec.</option>
            </select>
            <select className="cl-select sm:col-span-1 text-xs" value={status} onChange={(e) => setStatus(e.target.value as "confirmada" | "revisar")}>
              <option value="confirmada">OK</option>
              <option value="revisar">Rev.</option>
            </select>
            <input type="date" className="cl-input sm:col-span-2 text-xs" value={data} onChange={(e) => setData(e.target.value)} />
            <button type="submit" className="cl-btn cl-btn-primary sm:col-span-1"><Plus size={14} /></button>
          </form>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <input className="cl-input !py-1 text-xs max-w-xs" value={txSearch} onChange={(e) => setTxSearch(e.target.value)} placeholder="Filtrar..." />
            {pendingTx.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  updateState((prev) => ({
                    ...prev,
                    transacoes: prev.transacoes.map((t) =>
                      t.data.startsWith(selectedMonth) ? { ...t, status: "confirmada" } : t
                    ),
                  }))
                }
                className="cl-btn cl-btn-primary !py-1 !px-2.5 text-xs"
              >
                <Check size={12} /> Confirmar todos ({pendingTx.length})
              </button>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            {monthTx.map((tx) => (
              <div key={tx.id} className="cl-card p-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold flex items-center gap-2">
                    <span>{tx.descricao}</span>
                    {tx.status === "revisar" && <Badge tone="warn">Em revisão</Badge>}
                  </div>
                  <div className="text-[11px] text-[var(--t-mute)]">{formatDateBR(tx.data)} · {tx.categoria}</div>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`font-pixel text-sm font-bold ${tx.tipo === "receita" ? "text-[var(--t-acc)]" : ""}`}>
                    {tx.tipo === "receita" ? "+" : "−"} {formatBRL(tx.valor)}
                  </span>
                  {tx.status === "revisar" && (
                    <button
                      type="button"
                      onClick={() => updateState((p) => ({ ...p, transacoes: p.transacoes.map((x) => (x.id === tx.id ? { ...x, status: "confirmada" } : x)) }))}
                      className="cl-btn cl-btn-primary !py-1 !px-2 text-xs"
                    >
                      <Check size={12} />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => updateState((p) => ({ ...p, transacoes: p.transacoes.filter((x) => x.id !== tx.id) }))}
                    className="cl-btn cl-btn-danger !p-1"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {sub === "orcamentos" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="cl-card p-4 lg:col-span-6 flex flex-col gap-3">
            <h3 className="font-pixel text-base">Orçamentos ({selectedMonth})</h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const val = Number(orcVal.replace(",", "."));
                if (!orcCat.trim() || val <= 0) return;
                updateState((p) => ({
                  ...p,
                  orcamentos: [
                    ...p.orcamentos.filter((o) => !(o.categoria === orcCat.trim() && o.periodo === selectedMonth)),
                    { id: uid("orc"), categoria: orcCat.trim(), periodo: selectedMonth, planejado: val },
                  ],
                }));
                setOrcCat("");
                setOrcVal("");
              }}
              className="flex gap-2"
            >
              <input className="cl-input flex-1 text-xs" value={orcCat} onChange={(e) => setOrcCat(e.target.value)} placeholder="Categoria" />
              <input className="cl-input w-28 text-xs" value={orcVal} onChange={(e) => setOrcVal(e.target.value)} placeholder="Limite" />
              <button type="submit" className="cl-btn cl-btn-primary"><Plus size={14} /></button>
            </form>
            {state.orcamentos.filter((o) => o.periodo === selectedMonth).map((o) => {
              const spent = confirmedTx.filter((t) => t.tipo === "despesa" && t.categoria.toLowerCase() === o.categoria.toLowerCase()).reduce((s, t) => s + t.valor, 0);
              const pct = Math.min(100, Math.round((spent / o.planejado) * 100));
              const over = spent > o.planejado;
              return (
                <div key={o.id} className="cl-subcard p-2.5">
                  <div className="flex justify-between text-xs mb-1">
                    <strong>{o.categoria}</strong>
                    <span className={over ? "text-[var(--t-bad)] font-bold" : "text-[var(--t-mute)]"}>
                      {formatBRL(spent)} / {formatBRL(o.planejado)}
                    </span>
                  </div>
                  <div className="cl-pixel-bar"><i style={{ width: `${pct}%`, backgroundImage: over ? "repeating-linear-gradient(90deg, var(--t-bad) 0 6px, transparent 6px 8px)" : undefined }} /></div>
                </div>
              );
            })}
          </div>

          <div className="cl-card p-4 lg:col-span-6 flex flex-col gap-3">
            <h3 className="font-pixel text-base">Recorrências</h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const val = Number(recVal.replace(",", "."));
                if (!recDesc.trim() || val <= 0) return;
                updateState((p) => ({
                  ...p,
                  recorrencias: [...p.recorrencias, { id: uid("rec"), descricao: recDesc.trim(), valor: val, diaMes: Math.min(28, Math.max(1, recDia)), categoria: recCat || "Fixas", tipo: "despesa", ativa: true }],
                }));
                setRecDesc("");
                setRecVal("");
              }}
              className="grid grid-cols-12 gap-1.5"
            >
              <input className="cl-input col-span-5 text-xs" value={recDesc} onChange={(e) => setRecDesc(e.target.value)} placeholder="Conta fixa" />
              <input className="cl-input col-span-3 text-xs" value={recVal} onChange={(e) => setRecVal(e.target.value)} placeholder="Valor" />
              <input type="number" min={1} max={28} className="cl-input col-span-2 text-xs" value={recDia} onChange={(e) => setRecDia(Number(e.target.value))} title="Dia" />
              <button type="submit" className="cl-btn cl-btn-primary col-span-2"><Plus size={14} /></button>
            </form>
            {state.recorrencias.map((r) => (
              <div key={r.id} className="cl-subcard p-2.5 flex items-center justify-between gap-2 text-xs">
                <div>
                  <strong>{r.descricao}</strong>
                  <div className="text-[var(--t-mute)]">Dia {r.diaMes} · {formatBRL(r.valor)}</div>
                </div>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      const dStr = String(r.diaMes).padStart(2, "0");
                      updateState((p) => ({
                        ...p,
                        transacoes: [
                          { id: uid("tx"), descricao: r.descricao, valor: r.valor, data: `${selectedMonth}-${dStr}`, categoria: r.categoria, tipo: r.tipo, status: "revisar", recorrente: true, observacao: "", origem: "recorrencia" },
                          ...p.transacoes,
                        ],
                      }));
                      notify("Lançada (Em revisão)");
                    }}
                    className="cl-btn !py-1 !px-2 text-xs"
                  >
                    <RefreshCw size={11} /> Lançar
                  </button>
                  <button type="button" onClick={() => updateState((p) => ({ ...p, recorrencias: p.recorrencias.filter((x) => x.id !== r.id) }))} className="cl-btn cl-btn-danger !p-1">
                    <Trash2 size={11} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {sub === "patrimonio" && (
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-3 gap-3">
            <KpiCard label="Ativos" value={formatBRL(ativos)} />
            <KpiCard label="Dívidas" value={formatBRL(passivos)} tone="bad" />
            <KpiCard label="Líquido" value={formatBRL(patrimonioLiquido)} tone="accent" />
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const val = Number(patValor.replace(",", "."));
              if (!patNome.trim() || val < 0) return;
              updateState((p) => ({
                ...p,
                patrimonio: [...p.patrimonio, { id: uid("pat"), tipo: patTipo, nome: patNome.trim(), valor: val, instituicao: patInst.trim(), atualizadoEm: todayISO() }],
              }));
              setPatNome("");
              setPatValor("");
              setPatInst("");
            }}
            className="cl-card p-3 grid grid-cols-1 sm:grid-cols-12 gap-2"
          >
            <select className="cl-select sm:col-span-2 text-xs" value={patTipo} onChange={(e) => setPatTipo(e.target.value as typeof patTipo)}>
              <option value="conta">Conta</option>
              <option value="investimento">Invest.</option>
              <option value="bem">Bem</option>
              <option value="divida">Dívida</option>
            </select>
            <input className="cl-input sm:col-span-4 text-xs" value={patNome} onChange={(e) => setPatNome(e.target.value)} placeholder="Item" />
            <input className="cl-input sm:col-span-3 text-xs" value={patInst} onChange={(e) => setPatInst(e.target.value)} placeholder="Instituição" />
            <input className="cl-input sm:col-span-2 text-xs" value={patValor} onChange={(e) => setPatValor(e.target.value)} placeholder="Valor" />
            <button type="submit" className="cl-btn cl-btn-primary sm:col-span-1"><Plus size={14} /></button>
          </form>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {state.patrimonio.map((p) => (
              <div key={p.id} className="cl-card p-3 flex items-center justify-between gap-2 text-xs">
                <div>
                  <div className="font-pixel text-sm">{p.nome}</div>
                  <div className="text-[var(--t-mute)]">{p.tipo} · {p.instituicao || "Manual"}</div>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`font-pixel text-sm ${p.tipo === "divida" ? "text-[var(--t-bad)]" : "text-[var(--t-acc)]"}`}>{formatBRL(p.valor)}</span>
                  <button type="button" onClick={() => updateState((prev) => ({ ...prev, patrimonio: prev.patrimonio.filter((x) => x.id !== p.id) }))} className="cl-btn cl-btn-danger !p-1">
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {sub === "metas" && (
        <div className="flex flex-col gap-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const alvo = Number(meAlvo.replace(",", "."));
              const atual = Number((meAtual || "0").replace(",", "."));
              if (!meNome.trim() || alvo <= 0) return;
              updateState((p) => ({
                ...p,
                metasEconomia: [...p.metasEconomia, { id: uid("me"), nome: meNome.trim(), valorAlvo: alvo, valorAtual: Math.max(0, atual), prazo: mePrazo }],
              }));
              setMeNome("");
              setMeAlvo("");
              setMeAtual("");
              setMePrazo("");
            }}
            className="cl-card p-3 grid grid-cols-1 sm:grid-cols-12 gap-2"
          >
            <input className="cl-input sm:col-span-4 text-xs" value={meNome} onChange={(e) => setMeNome(e.target.value)} placeholder="Meta" />
            <input className="cl-input sm:col-span-2 text-xs" value={meAlvo} onChange={(e) => setMeAlvo(e.target.value)} placeholder="Alvo" />
            <input className="cl-input sm:col-span-2 text-xs" value={meAtual} onChange={(e) => setMeAtual(e.target.value)} placeholder="Atual" />
            <input type="date" className="cl-input sm:col-span-3 text-xs" value={mePrazo} onChange={(e) => setMePrazo(e.target.value)} />
            <button type="submit" className="cl-btn cl-btn-primary sm:col-span-1"><Plus size={14} /></button>
          </form>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {state.metasEconomia.map((m) => {
              const pct = Math.min(100, Math.round((m.valorAtual / m.valorAlvo) * 100));
              const falta = Math.max(0, m.valorAlvo - m.valorAtual);
              return (
                <div key={m.id} className="cl-card p-3.5 flex flex-col gap-2">
                  <div className="flex justify-between items-start gap-2">
                    <div>
                      <div className="font-pixel text-sm">{m.nome}</div>
                      <div className="text-xs text-[var(--t-mute)]">{formatBRL(m.valorAtual)} / {formatBRL(m.valorAlvo)} ({pct}%)</div>
                    </div>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          const add = Number(prompt("Valor do aporte (R$):", "100")?.replace(",", ".") || 0);
                          if (add > 0) {
                            updateState((p) => ({
                              ...p,
                              metasEconomia: p.metasEconomia.map((x) => (x.id === m.id ? { ...x, valorAtual: x.valorAtual + add } : x)),
                            }));
                          }
                        }}
                        className="cl-btn cl-btn-primary !py-0.5 !px-2 text-xs"
                      >
                        + Aportar
                      </button>
                      <button type="button" onClick={() => updateState((p) => ({ ...p, metasEconomia: p.metasEconomia.filter((x) => x.id !== m.id) }))} className="cl-btn cl-btn-danger !p-1">
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                  <div className="cl-pixel-bar"><i style={{ width: `${pct}%` }} /></div>
                  <div className="text-[11px] text-[var(--t-acc)]">Falta {formatBRL(falta)}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {sub === "comparar" && (
        <div className="cl-card p-4">
          <h3 className="font-pixel text-base mb-3">Receitas × Despesas (6 meses confirmados)</h3>
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={sixMonthSeries}>
                <CartesianGrid stroke="#2f343b" strokeDasharray="3 3" />
                <XAxis dataKey="mes" stroke="#98a0ab" fontSize={12} />
                <YAxis stroke="#98a0ab" fontSize={12} />
                <Tooltip contentStyle={{ backgroundColor: "#15171a", border: "2px solid #2f343b", color: "#e8eaed" }} />
                <Bar dataKey="receitas" name="Receitas" fill="var(--t-acc)" />
                <Bar dataKey="despesas" name="Despesas" fill="var(--t-bad)" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}
