"use client";

import React, { useMemo, useState } from "react";
import { BookOpen, Plus, RotateCw, Search, Star, Trash2, Upload } from "lucide-react";
import { useCoffee } from "@/store/coffee-provider";
import { reviewFlashcardSM2, type FlashcardGrade } from "@/lib/engines/local-ai";
import { Badge, EmptyBox, KpiCard } from "@/components/ui/primitives";
import { formatDateBR, todayISO, uid } from "@/lib/utils";

type VidaSection =
  | "visao"
  | "metas"
  | "projetos"
  | "diario"
  | "biblioteca"
  | "contatos"
  | "memorias"
  | "flashcards";

const SECTIONS: { id: VidaSection; label: string }[] = [
  { id: "visao", label: "Visão Geral" },
  { id: "metas", label: "Metas" },
  { id: "projetos", label: "Projetos" },
  { id: "diario", label: "Diário" },
  { id: "biblioteca", label: "Biblioteca" },
  { id: "contatos", label: "Contatos" },
  { id: "memorias", label: "Álbum" },
  { id: "flashcards", label: "Flashcards" },
];

export function VidaPessoalTab() {
  const { state, updateState, notify } = useCoffee();
  const [sec, setSec] = useState<VidaSection>("visao");
  const [search, setSearch] = useState("");

  const [mTitulo, setMTitulo] = useState("");
  const [mHorizonte, setMHorizonte] = useState<"curto" | "medio" | "longo">("curto");
  const [mPrazo, setMPrazo] = useState("");
  const [mCat, setMCat] = useState("Pessoal");

  const [pTitulo, setPTitulo] = useState("");
  const [pPasso, setPPasso] = useState("");

  const [dTitulo, setDTitulo] = useState("");
  const [dHumor, setDHumor] = useState<"otimo" | "bem" | "neutro" | "cansado" | "dificil">("bem");
  const [dTexto, setDTexto] = useState("");

  const [bTitulo, setBTitulo] = useState("");
  const [bAutor, setBAutor] = useState("");
  const [bTipo, setBTipo] = useState<"livro" | "artigo" | "video" | "curso" | "link">("livro");
  const [bUrl, setBUrl] = useState("");

  const [cNome, setCNome] = useState("");
  const [cRel, setCRel] = useState("");
  const [cEmail, setCEmail] = useState("");
  const [cTel, setCTel] = useState("");

  const [memTit, setMemTit] = useState("");
  const [memDesc, setMemDesc] = useState("");
  const [memLocal, setMemLocal] = useState("");
  const [memImg, setMemImg] = useState("");

  const [fcDisc, setFcDisc] = useState("");
  const [fcFrente, setFcFrente] = useState("");
  const [fcVerso, setFcVerso] = useState("");
  const [fcDeckFilter, setFcDeckFilter] = useState("todos");
  const [showAnswer, setShowAnswer] = useState(false);

  const today = todayISO();
  const dueCards = useMemo(
    () =>
      state.flashcards.filter(
        (c) =>
          c.proximaRevisao <= today &&
          (fcDeckFilter === "todos" || c.disciplina === fcDeckFilter)
      ),
    [fcDeckFilter, state.flashcards, today]
  );
  const currentCard = dueCards[0] || null;
  const decks = useMemo(
    () => Array.from(new Set(state.flashcards.map((f) => f.disciplina || "Geral"))),
    [state.flashcards]
  );

  const q = search.trim().toLowerCase();
  const match = (...parts: string[]) => !q || parts.some((p) => p.toLowerCase().includes(q));

  const gradeCard = (grade: FlashcardGrade) => {
    if (!currentCard) return;
    const updated = reviewFlashcardSM2(currentCard, grade);
    updateState((prev) => ({
      ...prev,
      flashcards: prev.flashcards.map((c) => (c.id === currentCard.id ? updated : c)),
    }));
    setShowAnswer(false);
    notify(`Próxima em ${updated.intervalo}d`);
  };

  const handleMemImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxW = 720;
        const scale = Math.min(1, maxW / img.width);
        const cv = document.createElement("canvas");
        cv.width = Math.round(img.width * scale);
        cv.height = Math.round(img.height * scale);
        const ctx = cv.getContext("2d");
        ctx?.drawImage(img, 0, 0, cv.width, cv.height);
        setMemImg(cv.toDataURL("image/webp", 0.8));
      };
      if (typeof reader.result === "string") img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      <aside className="cl-card p-3 lg:col-span-3 flex flex-col gap-2 self-start">
        <div className="relative">
          <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--t-mute)]" />
          <input
            className="cl-input !pl-8 !py-1.5 text-xs"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar..."
          />
        </div>
        <div className="flex lg:flex-col flex-wrap gap-1">
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSec(s.id)}
              className={`text-left px-3 py-1.5 rounded-[3px] border-2 font-pixel text-xs cursor-pointer flex items-center justify-between ${
                sec === s.id
                  ? "bg-[var(--t-s3)] text-[var(--t-acc)] border-[var(--t-acc)]"
                  : "border-transparent text-[var(--t-mute)] hover:bg-[var(--t-s2)] hover:text-[var(--t-ink)]"
              }`}
            >
              <span>{s.label}</span>
              {s.id === "flashcards" && dueCards.length > 0 && <Badge tone="warn">{dueCards.length}</Badge>}
            </button>
          ))}
        </div>
      </aside>

      <div className="lg:col-span-9 flex flex-col gap-4">
        {sec === "visao" && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <KpiCard label="Metas" value={state.metas.filter((m) => m.status === "ativa").length} />
              <KpiCard label="Projetos" value={state.projetosPessoais.filter((p) => p.status === "ativo").length} />
              <KpiCard label="Leituras" value={state.biblioteca.filter((b) => b.status === "em_andamento").length} />
              <KpiCard label="Cards hoje" value={dueCards.length} tone={dueCards.length > 0 ? "warn" : "default"} />
            </div>
            <div className="cl-card p-4 flex flex-col gap-2.5">
              <h3 className="font-pixel text-base">Metas</h3>
              {state.metas.map((m) => (
                <div key={m.id} className="cl-subcard p-2.5">
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-semibold">{m.titulo}</span>
                    <span className="font-pixel text-[var(--t-acc)]">{m.progresso}%</span>
                  </div>
                  <div className="cl-pixel-bar"><i style={{ width: `${m.progresso}%` }} /></div>
                </div>
              ))}
            </div>
          </>
        )}

        {sec === "metas" && (
          <div className="flex flex-col gap-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!mTitulo.trim()) return;
                updateState((prev) => ({
                  ...prev,
                  metas: [
                    { id: uid("m"), titulo: mTitulo.trim(), descricao: "", categoria: mCat, horizonte: mHorizonte, prazo: mPrazo, progresso: 0, status: "ativa" },
                    ...prev.metas,
                  ],
                }));
                setMTitulo("");
              }}
              className="cl-card p-3 grid grid-cols-1 sm:grid-cols-12 gap-2"
            >
              <input className="cl-input sm:col-span-5 text-xs" value={mTitulo} onChange={(e) => setMTitulo(e.target.value)} placeholder="Nova meta" />
              <select className="cl-select sm:col-span-2 text-xs" value={mHorizonte} onChange={(e) => setMHorizonte(e.target.value as "curto" | "medio" | "longo")}>
                <option value="curto">Curto</option>
                <option value="medio">Médio</option>
                <option value="longo">Longo</option>
              </select>
              <input className="cl-input sm:col-span-2 text-xs" value={mCat} onChange={(e) => setMCat(e.target.value)} />
              <input type="date" className="cl-input sm:col-span-2 text-xs" value={mPrazo} onChange={(e) => setMPrazo(e.target.value)} />
              <button type="submit" className="cl-btn cl-btn-primary sm:col-span-1"><Plus size={14} /></button>
            </form>
            {state.metas.filter((m) => match(m.titulo, m.categoria)).map((m) => (
              <div key={m.id} className="cl-card p-3.5 flex flex-col gap-2">
                <div className="flex justify-between gap-2">
                  <div>
                    <div className="font-pixel text-sm">{m.titulo}</div>
                    <div className="text-[11px] text-[var(--t-mute)]">{m.categoria} · {m.horizonte} {m.prazo ? `· ${formatDateBR(m.prazo)}` : ""}</div>
                  </div>
                  <button type="button" onClick={() => updateState((prev) => ({ ...prev, metas: prev.metas.filter((x) => x.id !== m.id) }))} className="cl-btn cl-btn-danger !p-1">
                    <Trash2 size={12} />
                  </button>
                </div>
                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={m.progresso}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      updateState((prev) => ({
                        ...prev,
                        metas: prev.metas.map((x) => (x.id === m.id ? { ...x, progresso: val, status: val >= 100 ? "concluida" : "ativa" } : x)),
                      }));
                    }}
                    className="flex-1 accent-[var(--t-acc)]"
                  />
                  <span className="font-pixel text-xs text-[var(--t-acc)] w-10 text-right">{m.progresso}%</span>
                </div>
              </div>
            ))}
          </div>
        )}

        {sec === "projetos" && (
          <div className="flex flex-col gap-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!pTitulo.trim()) return;
                updateState((prev) => ({
                  ...prev,
                  projetosPessoais: [{ id: uid("pp"), titulo: pTitulo.trim(), descricao: "", status: "ativo", proximoPasso: pPasso.trim(), prazo: "" }, ...prev.projetosPessoais],
                }));
                setPTitulo("");
                setPPasso("");
              }}
              className="cl-card p-3 grid grid-cols-1 sm:grid-cols-12 gap-2"
            >
              <input className="cl-input sm:col-span-5 text-xs" value={pTitulo} onChange={(e) => setPTitulo(e.target.value)} placeholder="Projeto" />
              <input className="cl-input sm:col-span-5 text-xs" value={pPasso} onChange={(e) => setPPasso(e.target.value)} placeholder="Próximo passo" />
              <button type="submit" className="cl-btn cl-btn-primary sm:col-span-2 text-xs"><Plus size={14} /> Criar</button>
            </form>
            {state.projetosPessoais.filter((p) => match(p.titulo, p.proximoPasso)).map((p) => (
              <div key={p.id} className="cl-card p-3.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <div className="font-pixel text-sm">{p.titulo}</div>
                  <input
                    className="bg-transparent text-xs text-[var(--t-mute)] w-full outline-none mt-0.5"
                    value={p.proximoPasso}
                    placeholder="Definir próximo passo..."
                    onChange={(e) =>
                      updateState((prev) => ({
                        ...prev,
                        projetosPessoais: prev.projetosPessoais.map((x) => (x.id === p.id ? { ...x, proximoPasso: e.target.value } : x)),
                      }))
                    }
                  />
                </div>
                <select
                  className="cl-select !w-auto !py-1 text-xs"
                  value={p.status}
                  onChange={(e) =>
                    updateState((prev) => ({
                      ...prev,
                      projetosPessoais: prev.projetosPessoais.map((x) =>
                        x.id === p.id ? { ...x, status: e.target.value as typeof p.status } : x
                      ),
                    }))
                  }
                >
                  <option value="planejando">Planejando</option>
                  <option value="ativo">Ativo</option>
                  <option value="pausado">Pausado</option>
                  <option value="concluido">Concluído</option>
                </select>
                <button type="button" onClick={() => updateState((prev) => ({ ...prev, projetosPessoais: prev.projetosPessoais.filter((x) => x.id !== p.id) }))} className="cl-btn cl-btn-danger !p-1">
                  <Trash2 size={12} />
                </button>
              </div>
            ))}
          </div>
        )}

        {sec === "diario" && (
          <div className="flex flex-col gap-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!dTexto.trim()) return;
                updateState((prev) => ({
                  ...prev,
                  diario: [{ id: uid("d"), data: today, humor: dHumor, titulo: dTitulo.trim() || formatDateBR(today), texto: dTexto.trim(), tags: "" }, ...prev.diario],
                }));
                setDTitulo("");
                setDTexto("");
              }}
              className="cl-card p-3.5 flex flex-col gap-2"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input className="cl-input sm:col-span-2 text-xs" value={dTitulo} onChange={(e) => setDTitulo(e.target.value)} placeholder="Título" />
                <select className="cl-select text-xs" value={dHumor} onChange={(e) => setDHumor(e.target.value as typeof dHumor)}>
                  <option value="otimo">Ótimo</option>
                  <option value="bem">Bem</option>
                  <option value="neutro">Neutro</option>
                  <option value="cansado">Cansado</option>
                  <option value="dificil">Difícil</option>
                </select>
              </div>
              <textarea className="cl-textarea min-h-[85px] text-xs" value={dTexto} onChange={(e) => setDTexto(e.target.value)} placeholder="Escreva aqui..." />
              <button type="submit" className="cl-btn cl-btn-primary text-xs self-start">Salvar</button>
            </form>
            {state.diario.filter((d) => match(d.titulo, d.texto)).map((d) => (
              <div key={d.id} className="cl-card p-3.5">
                <div className="flex justify-between gap-2">
                  <div className="font-pixel text-sm">{d.titulo}</div>
                  <div className="flex items-center gap-1.5">
                    <Badge tone="accent">{d.humor}</Badge>
                    <span className="text-[11px] text-[var(--t-mute)]">{formatDateBR(d.data)}</span>
                    <button type="button" onClick={() => updateState((prev) => ({ ...prev, diario: prev.diario.filter((x) => x.id !== d.id) }))} className="text-[var(--t-mute)] hover:text-[var(--t-bad)] cursor-pointer">
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
                <p className="text-xs text-[var(--t-mute)] mt-1.5 whitespace-pre-wrap">{d.texto}</p>
              </div>
            ))}
          </div>
        )}

        {sec === "biblioteca" && (
          <div className="flex flex-col gap-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!bTitulo.trim()) return;
                updateState((prev) => ({
                  ...prev,
                  biblioteca: [{ id: uid("lib"), titulo: bTitulo.trim(), autor: bAutor.trim(), tipo: bTipo, status: "quero_ver", url: bUrl.trim(), nota: 0, anotacoes: "" }, ...prev.biblioteca],
                }));
                setBTitulo("");
                setBAutor("");
                setBUrl("");
              }}
              className="cl-card p-3 grid grid-cols-1 sm:grid-cols-12 gap-2"
            >
              <input className="cl-input sm:col-span-4 text-xs" value={bTitulo} onChange={(e) => setBTitulo(e.target.value)} placeholder="Título" />
              <input className="cl-input sm:col-span-3 text-xs" value={bAutor} onChange={(e) => setBAutor(e.target.value)} placeholder="Autor" />
              <select className="cl-select sm:col-span-2 text-xs" value={bTipo} onChange={(e) => setBTipo(e.target.value as typeof bTipo)}>
                <option value="livro">Livro</option>
                <option value="artigo">Artigo</option>
                <option value="video">Vídeo</option>
                <option value="curso">Curso</option>
                <option value="link">Link</option>
              </select>
              <input className="cl-input sm:col-span-2 text-xs" value={bUrl} onChange={(e) => setBUrl(e.target.value)} placeholder="URL" />
              <button type="submit" className="cl-btn cl-btn-primary sm:col-span-1"><Plus size={14} /></button>
            </form>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {state.biblioteca.filter((b) => match(b.titulo, b.autor)).map((b) => (
                <div key={b.id} className="cl-card p-3.5 flex flex-col gap-2">
                  <div className="flex justify-between gap-2">
                    <div>
                      <div className="font-pixel text-sm flex items-center gap-1.5">
                        <BookOpen size={13} className="text-[var(--t-acc)]" /> {b.titulo}
                      </div>
                      <div className="text-[11px] text-[var(--t-mute)]">{b.autor || "—"} · {b.tipo}</div>
                    </div>
                    <button type="button" onClick={() => updateState((prev) => ({ ...prev, biblioteca: prev.biblioteca.filter((x) => x.id !== b.id) }))} className="text-[var(--t-mute)] hover:text-[var(--t-bad)] cursor-pointer">
                      <Trash2 size={12} />
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() =>
                            updateState((prev) => ({
                              ...prev,
                              biblioteca: prev.biblioteca.map((x) => (x.id === b.id ? { ...x, nota: star } : x)),
                            }))
                          }
                          className="cursor-pointer"
                        >
                          <Star
                            size={13}
                            className={star <= b.nota ? "fill-[var(--t-warn)] text-[var(--t-warn)]" : "text-[var(--t-line)]"}
                          />
                        </button>
                      ))}
                    </div>
                    <select
                      className="cl-select !py-0.5 !text-xs !w-auto"
                      value={b.status}
                      onChange={(e) =>
                        updateState((prev) => ({
                          ...prev,
                          biblioteca: prev.biblioteca.map((x) =>
                            x.id === b.id ? { ...x, status: e.target.value as typeof b.status } : x
                          ),
                        }))
                      }
                    >
                      <option value="quero_ver">Quero ver</option>
                      <option value="em_andamento">Lendo</option>
                      <option value="concluido">Concluído</option>
                    </select>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {sec === "contatos" && (
          <div className="flex flex-col gap-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!cNome.trim()) return;
                updateState((prev) => ({
                  ...prev,
                  contatos: [{ id: uid("ct"), nome: cNome.trim(), relacao: cRel.trim(), email: cEmail.trim(), telefone: cTel.trim(), aniversario: "", notas: "" }, ...prev.contatos],
                }));
                setCNome("");
                setCRel("");
                setCEmail("");
                setCTel("");
              }}
              className="cl-card p-3 grid grid-cols-1 sm:grid-cols-12 gap-2"
            >
              <input className="cl-input sm:col-span-3 text-xs" value={cNome} onChange={(e) => setCNome(e.target.value)} placeholder="Nome" />
              <input className="cl-input sm:col-span-3 text-xs" value={cRel} onChange={(e) => setCRel(e.target.value)} placeholder="Relação" />
              <input className="cl-input sm:col-span-3 text-xs" value={cEmail} onChange={(e) => setCEmail(e.target.value)} placeholder="E-mail" />
              <input className="cl-input sm:col-span-2 text-xs" value={cTel} onChange={(e) => setCTel(e.target.value)} placeholder="Telefone" />
              <button type="submit" className="cl-btn cl-btn-primary sm:col-span-1"><Plus size={14} /></button>
            </form>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {state.contatos.filter((c) => match(c.nome, c.relacao, c.email)).map((c) => (
                <div key={c.id} className="cl-card p-3 flex justify-between gap-2">
                  <div>
                    <div className="font-pixel text-sm">{c.nome}</div>
                    <div className="text-xs text-[var(--t-acc)]">{c.relacao}</div>
                    <div className="text-[11px] text-[var(--t-mute)] flex gap-2 mt-1">
                      {c.email && <a href={`mailto:${c.email}`} className="hover:underline">{c.email}</a>}
                      {c.telefone && <span>{c.telefone}</span>}
                    </div>
                  </div>
                  <button type="button" onClick={() => updateState((prev) => ({ ...prev, contatos: prev.contatos.filter((x) => x.id !== c.id) }))} className="text-[var(--t-mute)] hover:text-[var(--t-bad)] cursor-pointer">
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {sec === "memorias" && (
          <div className="flex flex-col gap-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!memTit.trim()) return;
                updateState((prev) => ({
                  ...prev,
                  memorias: [{ id: uid("mem"), titulo: memTit.trim(), data: today, descricao: memDesc.trim(), imagemUrl: memImg.trim(), local: memLocal.trim() }, ...prev.memorias],
                }));
                setMemTit("");
                setMemDesc("");
                setMemLocal("");
                setMemImg("");
              }}
              className="cl-card p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-2"
            >
              <input className="cl-input text-xs" value={memTit} onChange={(e) => setMemTit(e.target.value)} placeholder="Título" />
              <input className="cl-input text-xs" value={memLocal} onChange={(e) => setMemLocal(e.target.value)} placeholder="Local" />
              <div className="sm:col-span-2 flex gap-2">
                <input className="cl-input flex-1 text-xs" value={memImg} onChange={(e) => setMemImg(e.target.value)} placeholder="URL ou envie foto local →" />
                <label className="cl-btn !py-1.5 text-xs cursor-pointer shrink-0">
                  <Upload size={13} /> Foto
                  <input type="file" accept="image/*" onChange={handleMemImageUpload} className="hidden" />
                </label>
              </div>
              <textarea className="cl-textarea sm:col-span-2 min-h-[60px] text-xs" value={memDesc} onChange={(e) => setMemDesc(e.target.value)} placeholder="Descrição..." />
              <button type="submit" className="cl-btn cl-btn-primary text-xs sm:col-span-2">Salvar Memória</button>
            </form>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {state.memorias.filter((m) => match(m.titulo, m.descricao, m.local)).map((m) => (
                <div key={m.id} className="cl-card p-3.5 flex flex-col gap-2">
                  <div className="flex justify-between">
                    <div>
                      <div className="font-pixel text-sm">{m.titulo}</div>
                      <div className="text-[11px] text-[var(--t-mute)]">{formatDateBR(m.data)} {m.local ? `· ${m.local}` : ""}</div>
                    </div>
                    <button type="button" onClick={() => updateState((prev) => ({ ...prev, memorias: prev.memorias.filter((x) => x.id !== m.id) }))} className="text-[var(--t-mute)] hover:text-[var(--t-bad)] cursor-pointer">
                      <Trash2 size={12} />
                    </button>
                  </div>
                  {m.imagemUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={m.imagemUrl} alt={m.titulo} className="w-full h-40 object-cover border border-[var(--t-line)]" />
                  )}
                  <p className="text-xs text-[var(--t-mute)]">{m.descricao}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {sec === "flashcards" && (
          <div className="flex flex-col gap-3">
            <div className="cl-card p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <h3 className="font-pixel text-base">Revisão SM-2</h3>
                <div className="flex items-center gap-2">
                  <select className="cl-select !w-auto !py-1 text-xs" value={fcDeckFilter} onChange={(e) => setFcDeckFilter(e.target.value)}>
                    <option value="todos">Todos os baralhos</option>
                    {decks.map((d) => <option key={d} value={d}>{d}</option>)}
                  </select>
                  <Badge tone={dueCards.length > 0 ? "warn" : "accent"}>{dueCards.length} hoje</Badge>
                </div>
              </div>
              {!currentCard ? (
                <EmptyBox title="Tudo revisado!" description="Crie novos cartões abaixo." />
              ) : (
                <div className="cl-subcard p-4 flex flex-col gap-3">
                  <div className="text-[11px] text-[var(--t-mute)] flex justify-between">
                    <span>{currentCard.disciplina}</span>
                    <span>Rep: {currentCard.repeticoes}</span>
                  </div>
                  <div className="font-pixel text-lg">{currentCard.frente}</div>
                  {showAnswer ? (
                    <>
                      <div className="border-t border-dashed border-[var(--t-line)] pt-2.5 text-sm text-[var(--t-acc)]">
                        {currentCard.verso}
                      </div>
                      <div className="grid grid-cols-4 gap-2">
                        <button type="button" onClick={() => gradeCard("errei")} className="cl-btn cl-btn-danger text-xs">Errei</button>
                        <button type="button" onClick={() => gradeCard("dificil")} className="cl-btn text-xs">Difícil</button>
                        <button type="button" onClick={() => gradeCard("lembrei")} className="cl-btn cl-btn-primary text-xs">Lembrei</button>
                        <button type="button" onClick={() => gradeCard("facil")} className="cl-btn text-xs">Fácil</button>
                      </div>
                    </>
                  ) : (
                    <button type="button" onClick={() => setShowAnswer(true)} className="cl-btn cl-btn-primary text-xs self-start">
                      <RotateCw size={13} /> Mostrar resposta
                    </button>
                  )}
                </div>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!fcFrente.trim() || !fcVerso.trim()) return;
                updateState((prev) => ({
                  ...prev,
                  flashcards: [{ id: uid("fc"), disciplina: fcDisc.trim() || "Geral", assunto: "", frente: fcFrente.trim(), verso: fcVerso.trim(), proximaRevisao: today, intervalo: 1, facilidade: 2.5, repeticoes: 0 }, ...prev.flashcards],
                }));
                setFcFrente("");
                setFcVerso("");
              }}
              className="cl-card p-3.5 flex flex-col gap-2"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input className="cl-input text-xs" value={fcDisc} onChange={(e) => setFcDisc(e.target.value)} placeholder="Baralho / Disciplina" />
                <input className="cl-input text-xs" value={fcFrente} onChange={(e) => setFcFrente(e.target.value)} placeholder="Pergunta" />
              </div>
              <textarea className="cl-textarea min-h-[60px] text-xs" value={fcVerso} onChange={(e) => setFcVerso(e.target.value)} placeholder="Resposta" />
              <button type="submit" className="cl-btn cl-btn-primary text-xs self-start"><Plus size={13} /> Adicionar</button>
            </form>

            {state.flashcards.length > 0 && (
              <div className="cl-card p-3.5 flex flex-col gap-1.5">
                <div className="font-pixel text-xs text-[var(--t-mute)]">Todos os cartões ({state.flashcards.length})</div>
                {state.flashcards.map((fc) => (
                  <div key={fc.id} className="cl-subcard px-2.5 py-1.5 flex items-center justify-between gap-2 text-xs">
                    <span className="truncate"><strong>[{fc.disciplina}]</strong> {fc.frente}</span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[var(--t-mute)]">{formatDateBR(fc.proximaRevisao)}</span>
                      <button type="button" onClick={() => updateState((prev) => ({ ...prev, flashcards: prev.flashcards.filter((x) => x.id !== fc.id) }))} className="text-[var(--t-mute)] hover:text-[var(--t-bad)] cursor-pointer">
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
