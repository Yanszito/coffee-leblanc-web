"use client";

import React, { useState } from "react";
import {
  Briefcase,
  Download,
  ExternalLink,
  FileText,
  Pencil,
  Plus,
  Printer,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { useCoffee } from "@/store/coffee-provider";
import type { Candidatura, CandidaturaEtapa, VagaDescoberta } from "@/types/coffee";
import { analyzeJobLocally } from "@/lib/engines/local-ai";
import { Badge, EmptyBox } from "@/components/ui/primitives";
import { downloadTextFile, formatDateBR, nowISO, todayISO, uid } from "@/lib/utils";

const ETAPAS: CandidaturaEtapa[] = [
  "Salva",
  "Aplicada",
  "Entrevista",
  "Desafio",
  "Proposta",
  "Encerrada",
];

function mdToCleanHtml(title: string, md: string): string {
  const body = md
    .replace(/^### (.*)$/gm, "<h3>$1</h3>")
    .replace(/^## (.*)$/gm, "<h2>$1</h2>")
    .replace(/^# (.*)$/gm, "<h1>$1</h1>")
    .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
    .replace(/\n/g, "<br/>");
  return `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>${title}</title><style>body{font-family:system-ui,sans-serif;max-width:760px;margin:32px auto;line-height:1.55;color:#111;padding:0 16px}h1{border-bottom:2px solid #111;padding-bottom:6px}h2{margin-top:20px;color:#222}</style><body>${body}</body></html>`;
}

export function CarreiraTab() {
  const { state, secrets, updateState, notify } = useCoffee();
  const [sub, setSub] = useState<"quadro" | "vagas" | "curriculos">("quadro");

  // Application create / edit
  const [editCandId, setEditCandId] = useState<string | null>(null);
  const [empresa, setEmpresa] = useState("");
  const [vaga, setVaga] = useState("");
  const [etapa, setEtapa] = useState<CandidaturaEtapa>("Salva");
  const [salario, setSalario] = useState("");
  const [url, setUrl] = useState("");
  const [notas, setNotas] = useState("");

  // Job search
  const [cargoBusca, setCargoBusca] = useState("React TypeScript");
  const [searching, setSearching] = useState(false);
  const [onlyRemote, setOnlyRemote] = useState(false);

  // Resume generator & editor
  const [cvVagaAlvo, setCvVagaAlvo] = useState("");
  const [cvDescAlvo, setCvDescAlvo] = useState("");
  const [editingCvId, setEditingCvId] = useState<string | null>(null);

  const saveCandidatura = (e: React.FormEvent) => {
    e.preventDefault();
    if (!empresa.trim() || !vaga.trim()) return;
    if (editCandId) {
      updateState((prev) => ({
        ...prev,
        candidaturas: prev.candidaturas.map((c) =>
          c.id === editCandId
            ? {
                ...c,
                empresa: empresa.trim(),
                vaga: vaga.trim(),
                etapa,
                salario: salario.trim(),
                url: url.trim(),
                notas: notas.trim(),
              }
            : c
        ),
      }));
      setEditCandId(null);
      notify("Candidatura atualizada");
    } else {
      updateState((prev) => ({
        ...prev,
        candidaturas: [
          {
            id: uid("cand"),
            empresa: empresa.trim(),
            vaga: vaga.trim(),
            etapa,
            data: todayISO(),
            prazo: "",
            contato: "",
            url: url.trim(),
            salario: salario.trim(),
            notas: notas.trim(),
            criadoEm: nowISO(),
          },
          ...prev.candidaturas,
        ],
      }));
      notify("Adicionada ao quadro");
    }
    setEmpresa("");
    setVaga("");
    setSalario("");
    setUrl("");
    setNotas("");
  };

  const startEditCand = (c: Candidatura) => {
    setEditCandId(c.id);
    setEmpresa(c.empresa);
    setVaga(c.vaga);
    setEtapa(c.etapa);
    setSalario(c.salario);
    setUrl(c.url);
    setNotas(c.notas);
  };

  const searchJobs = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cargoBusca.trim().length < 2) return;
    setSearching(true);
    try {
      const res = await fetch("/api/jobs/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cargo: cargoBusca.trim(), fontes: ["remotive", "arbeitnow"] }),
      });
      const data = (await res.json()) as {
        jobs?: Array<Omit<VagaDescoberta, "status">>;
        error?: string;
      };
      if (!res.ok) {
        notify("Erro na busca", data.error, "bad");
        return;
      }
      const incoming: VagaDescoberta[] = (data.jobs || []).map((j) => ({ ...j, status: "nova" }));
      updateState((prev) => {
        const ids = new Set(prev.vagas.map((v) => v.id));
        return {
          ...prev,
          vagas: [...incoming.filter((v) => !ids.has(v.id)), ...prev.vagas].slice(0, 80),
        };
      });
      notify(`${incoming.length} vaga(s) encontradas`);
    } catch {
      notify("Sem resposta das APIs de vagas", undefined, "bad");
    } finally {
      setSearching(false);
    }
  };

  const analyzeVaga = async (vagaItem: VagaDescoberta) => {
    if (secrets.iaHabilitada && (secrets.geminiKey || secrets.openaiKey || secrets.anthropicKey)) {
      try {
        const provider = secrets.geminiKey
          ? "gemini"
          : secrets.openaiKey
          ? "openai"
          : "anthropic";
        const key =
          provider === "gemini"
            ? secrets.geminiKey
            : provider === "openai"
            ? secrets.openaiKey
            : secrets.anthropicKey;
        const res = await fetch("/api/ai/assist", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-byok-provider": provider,
            "x-byok-key": key,
          },
          body: JSON.stringify({
            provider,
            systemPrompt:
              'Analise a vaga contra o perfil e responda SOMENTE JSON: {"aderencia":0-100,"requisitos":["..."],"beneficios":["..."],"lacunas":["..."],"resumo":"1 frase"}',
            userPrompt: `Habilidades: ${state.perfilCurriculo.habilidades}\nVaga: ${vagaItem.titulo} (${vagaItem.empresa})\n${vagaItem.descricao.slice(0, 3500)}`,
          }),
        });
        const data = (await res.json()) as { fallback?: boolean; text?: string };
        const m = data.text?.match(/\{[\s\S]*\}/);
        if (!data.fallback && m) {
          const parsed = JSON.parse(m[0]);
          updateState((prev) => ({
            ...prev,
            vagas: prev.vagas.map((v) =>
              v.id === vagaItem.id
                ? { ...v, analise: { ...parsed, geradaPor: "ia_generativa" } }
                : v
            ),
          }));
          notify("Analisada via IA", `Aderência ${parsed.aderencia}%`);
          return;
        }
      } catch {
        // fallback local
      }
    }
    const analysis = analyzeJobLocally(
      vagaItem.descricao,
      vagaItem.titulo,
      state.perfilCurriculo.habilidades
    );
    updateState((prev) => ({
      ...prev,
      vagas: prev.vagas.map((v) => (v.id === vagaItem.id ? { ...v, analise: analysis } : v)),
    }));
    notify("Analisada (Regras locais)", `Aderência ${analysis.aderencia}%`);
  };

  const promoteJob = (vagaItem: VagaDescoberta) => {
    updateState((prev) => ({
      ...prev,
      vagas: prev.vagas.map((v) =>
        v.id === vagaItem.id ? { ...v, status: "candidatado" } : v
      ),
      candidaturas: [
        {
          id: uid("cand"),
          empresa: vagaItem.empresa,
          vaga: vagaItem.titulo,
          etapa: "Salva",
          data: todayISO(),
          prazo: "",
          contato: "",
          url: vagaItem.url,
          salario: vagaItem.salario,
          notas: vagaItem.analise ? `Aderência ${vagaItem.analise.aderencia}%` : "",
          criadoEm: nowISO(),
        },
        ...prev.candidaturas,
      ],
    }));
    notify("Salva no Quadro");
  };

  const importResumeFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const raw = await file.text();
    const cleaned = file.name.endsWith(".html")
      ? raw.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()
      : raw.trim();
    updateState((prev) => ({
      ...prev,
      curriculos: [
        {
          id: uid("cv"),
          titulo: file.name.replace(/\.[^.]+$/, ""),
          vagaAlvo: "Importado",
          conteudoMd: cleaned,
          criadoEm: nowISO(),
          padrao: prev.curriculos.length === 0,
        },
        ...prev.curriculos,
      ],
    }));
    notify("Currículo importado", file.name);
  };

  const generateResume = (e: React.FormEvent) => {
    e.preventDefault();
    const p = state.perfilCurriculo;
    const titulo = cvVagaAlvo.trim() ? `CV — ${cvVagaAlvo.trim()}` : `CV (${todayISO()})`;
    const analysis = cvDescAlvo.trim() ? analyzeJobLocally(cvDescAlvo, cvVagaAlvo, p.habilidades) : null;

    const md = [
      `# ${p.nomeCompleto || state.profile.nome}`,
      `**${cvVagaAlvo.trim() || p.cargoAlvo}**`,
      [p.localizacao, p.email, p.links].filter(Boolean).join(" | "),
      "",
      "## Resumo",
      p.resumo,
      "",
      "## Competências",
      p.habilidades,
      ...(analysis ? ["", `**Foco da vaga:** ${analysis.requisitos.join(", ")}`] : []),
      "",
      "## Experiência",
      p.experiencias,
      "",
      "## Formação",
      `${p.formacao}${p.idiomas ? `\n**Idiomas:** ${p.idiomas}` : ""}`,
    ].join("\n");

    updateState((prev) => ({
      ...prev,
      curriculos: [
        {
          id: uid("cv"),
          titulo,
          vagaAlvo: cvVagaAlvo.trim() || p.cargoAlvo,
          conteudoMd: md,
          criadoEm: nowISO(),
          padrao: prev.curriculos.length === 0,
        },
        ...prev.curriculos,
      ],
    }));
    setCvVagaAlvo("");
    setCvDescAlvo("");
    notify("Currículo gerado");
  };

  const visibleJobs = state.vagas.filter((v) => v.status !== "descartada" && (!onlyRemote || v.remoto));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ["quadro", `Quadro (${state.candidaturas.length})`],
            ["vagas", `Vagas (${visibleJobs.length})`],
            ["curriculos", `Currículos (${state.curriculos.length})`],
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

      {sub === "quadro" && (
        <div className="flex flex-col gap-3">
          <form onSubmit={saveCandidatura} className="cl-card p-3 grid grid-cols-1 md:grid-cols-12 gap-2">
            <input className="cl-input md:col-span-3 text-xs" value={empresa} onChange={(e) => setEmpresa(e.target.value)} placeholder="Empresa" />
            <input className="cl-input md:col-span-3 text-xs" value={vaga} onChange={(e) => setVaga(e.target.value)} placeholder="Vaga" />
            <select className="cl-select md:col-span-2 text-xs" value={etapa} onChange={(e) => setEtapa(e.target.value as CandidaturaEtapa)}>
              {ETAPAS.map((st) => <option key={st} value={st}>{st}</option>)}
            </select>
            <input className="cl-input md:col-span-2 text-xs" value={salario} onChange={(e) => setSalario(e.target.value)} placeholder="Salário" />
            <button type="submit" className="cl-btn cl-btn-primary md:col-span-2 text-xs">
              <Plus size={14} /> {editCandId ? "Salvar" : "Adicionar"}
            </button>
            <input className="cl-input md:col-span-6 text-xs" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="URL" />
            <input className="cl-input md:col-span-6 text-xs" value={notas} onChange={(e) => setNotas(e.target.value)} placeholder="Notas" />
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {ETAPAS.map((stage) => {
              const items = state.candidaturas.filter((c) => c.etapa === stage);
              return (
                <div key={stage} className="cl-card p-3 flex flex-col gap-2">
                  <div className="flex items-center justify-between border-b border-[var(--t-line)] pb-1.5">
                    <span className="font-pixel text-xs text-[var(--t-acc)]">{stage}</span>
                    <Badge>{items.length}</Badge>
                  </div>
                  {items.map((c) => (
                    <div key={c.id} className="cl-subcard p-2.5 flex flex-col gap-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-bold text-sm">{c.empresa}</div>
                          <div className="text-xs text-[var(--t-acc)]">{c.vaga}</div>
                        </div>
                        <div className="flex gap-1">
                          <button type="button" onClick={() => startEditCand(c)} className="text-[var(--t-mute)] hover:text-[var(--t-acc)] cursor-pointer">
                            <Pencil size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => updateState((prev) => ({ ...prev, candidaturas: prev.candidaturas.filter((x) => x.id !== c.id) }))}
                            className="text-[var(--t-mute)] hover:text-[var(--t-bad)] cursor-pointer"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                      {c.salario && <div className="text-[11px] text-[var(--t-mute)]">{c.salario}</div>}
                      {c.notas && <div className="text-[11px] text-[var(--t-mute)]">{c.notas}</div>}
                      <div className="flex items-center gap-1.5 pt-1">
                        <select
                          className="cl-select !py-1 !text-xs flex-1"
                          value={c.etapa}
                          onChange={(e) =>
                            updateState((prev) => ({
                              ...prev,
                              candidaturas: prev.candidaturas.map((x) =>
                                x.id === c.id ? { ...x, etapa: e.target.value as CandidaturaEtapa } : x
                              ),
                            }))
                          }
                        >
                          {ETAPAS.map((st) => <option key={st} value={st}>{st}</option>)}
                        </select>
                        {c.url && (
                          <a href={c.url} target="_blank" rel="noreferrer" className="cl-btn !p-1">
                            <ExternalLink size={12} />
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {sub === "vagas" && (
        <div className="flex flex-col gap-3">
          <form onSubmit={searchJobs} className="cl-card p-3 flex flex-wrap gap-2 items-center">
            <input className="cl-input flex-1 min-w-[200px]" value={cargoBusca} onChange={(e) => setCargoBusca(e.target.value)} placeholder="Cargo (Remotive + Arbeitnow)" />
            <label className="flex items-center gap-1.5 text-xs cursor-pointer px-2">
              <input type="checkbox" checked={onlyRemote} onChange={(e) => setOnlyRemote(e.target.checked)} className="accent-[var(--t-acc)]" />
              Só remoto
            </label>
            <button type="submit" disabled={searching} className="cl-btn cl-btn-primary text-xs">
              <Search size={14} /> {searching ? "Buscando..." : "Buscar"}
            </button>
          </form>

          {visibleJobs.length === 0 ? (
            <EmptyBox title="Sem vagas carregadas" description="Pesquise acima para buscar nas APIs públicas." />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {visibleJobs.slice(0, 24).map((v) => (
                <div key={v.id} className="cl-card p-3.5 flex flex-col gap-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-pixel text-sm">{v.titulo}</div>
                      <div className="text-xs text-[var(--t-mute)]">{v.empresa} · {v.local}</div>
                    </div>
                    <Badge tone="accent">{v.fonte}</Badge>
                  </div>
                  {v.analise && (
                    <div className="cl-subcard p-2 text-xs">
                      <strong className="text-[var(--t-acc)]">{v.analise.aderencia}% aderência</strong> ·{" "}
                      {v.analise.requisitos.join(", ")}
                    </div>
                  )}
                  <div className="flex flex-wrap gap-1.5 mt-auto pt-1">
                    <button type="button" onClick={() => analyzeVaga(v)} className="cl-btn !py-1 !px-2 text-xs">
                      <Sparkles size={12} /> Analisar
                    </button>
                    <button
                      type="button"
                      onClick={() => promoteJob(v)}
                      disabled={v.status === "candidatado"}
                      className="cl-btn cl-btn-primary !py-1 !px-2 text-xs"
                    >
                      <Briefcase size={12} /> {v.status === "candidatado" ? "Salva" : "Salvar"}
                    </button>
                    {v.url && (
                      <a href={v.url} target="_blank" rel="noreferrer" className="cl-btn !py-1 !px-2 text-xs">
                        <ExternalLink size={12} />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        updateState((prev) => ({
                          ...prev,
                          vagas: prev.vagas.map((x) => (x.id === v.id ? { ...x, status: "descartada" } : x)),
                        }))
                      }
                      className="cl-btn cl-btn-danger !py-1 !px-2 text-xs ml-auto"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {sub === "curriculos" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="cl-card p-4 lg:col-span-6 flex flex-col gap-2.5">
            <h3 className="font-pixel text-base">Perfil Mestre</h3>
            {(
              [
                ["nomeCompleto", "Nome"],
                ["cargoAlvo", "Cargo"],
                ["email", "E-mail"],
                ["localizacao", "Local"],
                ["links", "Links"],
              ] as const
            ).map(([field, label]) => (
              <input
                key={field}
                className="cl-input text-xs"
                placeholder={label}
                value={state.perfilCurriculo[field]}
                onChange={(e) =>
                  updateState((prev) => ({
                    ...prev,
                    perfilCurriculo: { ...prev.perfilCurriculo, [field]: e.target.value },
                  }))
                }
              />
            ))}
            {(
              [
                ["resumo", "Resumo"],
                ["habilidades", "Habilidades (vírgula)"],
                ["experiencias", "Experiências"],
                ["formacao", "Formação"],
              ] as const
            ).map(([field, label]) => (
              <textarea
                key={field}
                className="cl-textarea min-h-[60px] text-xs"
                placeholder={label}
                value={state.perfilCurriculo[field]}
                onChange={(e) =>
                  updateState((prev) => ({
                    ...prev,
                    perfilCurriculo: { ...prev.perfilCurriculo, [field]: e.target.value },
                  }))
                }
              />
            ))}
          </div>

          <div className="lg:col-span-6 flex flex-col gap-3">
            <form onSubmit={generateResume} className="cl-card p-4 flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <h3 className="font-pixel text-base">Gerar / Importar CV</h3>
                <label className="cl-btn !py-1 !px-2 text-xs cursor-pointer">
                  <Upload size={12} /> Importar (.md/.txt/.html)
                  <input type="file" accept=".md,.txt,.html" onChange={importResumeFile} className="hidden" />
                </label>
              </div>
              <input className="cl-input text-xs" value={cvVagaAlvo} onChange={(e) => setCvVagaAlvo(e.target.value)} placeholder="Cargo alvo" />
              <textarea className="cl-textarea min-h-[70px] text-xs" value={cvDescAlvo} onChange={(e) => setCvDescAlvo(e.target.value)} placeholder="Descrição da vaga (opcional)" />
              <button type="submit" className="cl-btn cl-btn-primary text-xs self-start">
                <FileText size={13} /> Gerar versão
              </button>
            </form>

            {state.curriculos.map((cv) => (
              <div key={cv.id} className="cl-card p-3.5 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-pixel text-sm">{cv.titulo}</div>
                    <div className="text-[11px] text-[var(--t-mute)]">{formatDateBR(cv.criadoEm)}</div>
                  </div>
                  <div className="flex gap-1">
                    <button type="button" onClick={() => setEditingCvId(editingCvId === cv.id ? null : cv.id)} className="cl-btn !p-1.5" title="Editar">
                      <Pencil size={12} />
                    </button>
                    <button
                      type="button"
                      className="cl-btn !p-1.5"
                      title="Exportar HTML (Imprimir PDF)"
                      onClick={() => {
                        const html = mdToCleanHtml(cv.titulo, cv.conteudoMd);
                        const w = window.open("", "_blank");
                        if (w) {
                          w.document.write(html);
                          w.document.close();
                          w.print();
                        }
                      }}
                    >
                      <Printer size={12} />
                    </button>
                    <button
                      type="button"
                      className="cl-btn !p-1.5"
                      title="Baixar .md"
                      onClick={() => downloadTextFile(`${cv.titulo}.md`, cv.conteudoMd, "text/markdown;charset=utf-8")}
                    >
                      <Download size={12} />
                    </button>
                    <button
                      type="button"
                      className="cl-btn cl-btn-danger !p-1.5"
                      onClick={() => updateState((prev) => ({ ...prev, curriculos: prev.curriculos.filter((x) => x.id !== cv.id) }))}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
                {editingCvId === cv.id ? (
                  <textarea
                    className="cl-textarea min-h-[160px] font-mono text-xs"
                    value={cv.conteudoMd}
                    onChange={(e) =>
                      updateState((prev) => ({
                        ...prev,
                        curriculos: prev.curriculos.map((x) =>
                          x.id === cv.id ? { ...x, conteudoMd: e.target.value } : x
                        ),
                      }))
                    }
                  />
                ) : (
                  <pre className="cl-subcard p-2.5 text-xs whitespace-pre-wrap max-h-40 overflow-auto text-[var(--t-mute)]">
                    {cv.conteudoMd}
                  </pre>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
