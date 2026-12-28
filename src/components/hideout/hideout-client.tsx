"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  Download,
  History,
  ImagePlus,
  Mic,
  Pencil,
  Plus,
  RotateCcw,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Volume2,
} from "lucide-react";
import { useCoffee } from "@/store/coffee-provider";
import type { HideoutProject } from "@/types/coffee";
import { Badge, EmptyBox, KpiCard, PageHeader, SubTabBar } from "@/components/ui/primitives";
import { ThumbnailEditor } from "./thumbnail-editor";
import { VideoRenderer } from "./video-renderer";
import { downloadTextFile, formatDateBR, nowISO, slugify, uid } from "@/lib/utils";

type HideoutTab = "estudio" | "criar" | "projetos" | "painel";
type StudioSubTab = "textos" | "capa" | "cenas" | "video";

export function HideoutClient() {
  const searchParams = useSearchParams();
  const { state, secrets, updateState, notify } = useCoffee();
  const initialTab = (searchParams.get("tab") as HideoutTab) || "estudio";
  const [activeTab, setActiveTab] = useState<HideoutTab>(
    ["estudio", "criar", "projetos", "painel"].includes(initialTab) ? initialTab : "estudio"
  );
  const [studioSub, setStudioSub] = useState<StudioSubTab>("textos");

  const activeProjects = useMemo(() => state.projetosHideout.filter((p) => !p.naLixeira), [state.projetosHideout]);
  const trashedProjects = useMemo(() => state.projetosHideout.filter((p) => p.naLixeira), [state.projetosHideout]);

  const [selectedId, setSelectedId] = useState<string>(() => activeProjects[0]?.id || "");
  const [searchProj, setSearchProj] = useState("");
  const [speaking, setSpeaking] = useState(false);
  const [ttsRate, setTtsRate] = useState(1.05);
  const [generatingScript, setGeneratingScript] = useState(false);

  // Microphone recording
  const [recordingMic, setRecordingMic] = useState(false);
  const micRecRef = useRef<MediaRecorder | null>(null);

  // Create form
  const [modo, setModo] = useState<"video" | "roteiro" | "thumb">("video");
  const [tema, setTema] = useState("");
  const [instrucoes, setInstrucoes] = useState("");
  const [formato, setFormato] = useState<"16:9" | "9:16">("16:9");
  const [duracao, setDuracao] = useState("6 a 8 minutos");
  const [moldeChave, setMoldeChave] = useState(() => state.moldes[0]?.chave || "");

  // Molde CRUD
  const [editMoldeKey, setEditMoldeKey] = useState<string | null>(null);
  const [mNome, setMNome] = useState("");
  const [mRegras, setMRegras] = useState("");

  // Scene create
  const [cNome, setCNome] = useState("");
  const [cDesc, setCDesc] = useState("");
  const [cDur, setCDur] = useState("4");

  useEffect(() => {
    const q = searchParams.get("tab") as HideoutTab | null;
    if (q && ["estudio", "criar", "projetos", "painel"].includes(q)) setActiveTab(q);
  }, [searchParams]);

  const activeProj = activeProjects.find((p) => p.id === selectedId) || activeProjects[0] || null;

  const updateProject = (id: string, updater: (p: HideoutProject) => HideoutProject, snapshotTexts = false) => {
    updateState((prev) => ({
      ...prev,
      projetosHideout: prev.projetosHideout.map((p) => {
        if (p.id !== id) return p;
        const next = updater(p);
        const hist = snapshotTexts
          ? [
              { id: uid("ver"), criadoEm: nowISO(), roteiro: p.roteiro, narracao: p.narracao, thumbnailPrompt: p.thumbnailPrompt },
              ...p.historico,
            ].slice(0, 20)
          : next.historico;
        return { ...next, historico: hist, atualizadoEm: nowISO() };
      }),
    }));
  };

  const handleCreateProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tema.trim()) return;
    const molde = state.moldes.find((m) => m.chave === moldeChave);
    const id = uid("hp");
    const project: HideoutProject = {
      id,
      slug: slugify(tema),
      tema: tema.trim(),
      tipo: modo,
      formato,
      duracaoAlvo: duracao,
      moldeChave,
      instrucoes: instrucoes.trim(),
      roteiro: modo === "thumb" ? "" : `# ${tema.trim()}\n\n## Gancho\n\n## Desenvolvimento\n\n## Fechamento\n${molde ? `(${molde.regras})` : ""}`,
      narracao: "",
      thumbnailPrompt: `Minimalist high-contrast thumbnail for "${tema.trim()}", ${formato}`,
      cenas: [],
      capa: {
        titulo: tema.trim().toUpperCase().slice(0, 42),
        posicao: "baixo",
        tamanho: 11,
        corTexto: "#7be0b5",
        fundoCor1: "#15171a",
        fundoCor2: "#0d1f18",
        brilho: 100,
        contraste: 100,
        saturacao: 100,
        espelhar: false,
      },
      historico: [],
      status: "ideia",
      naLixeira: false,
      criadoEm: nowISO(),
      atualizadoEm: nowISO(),
    };
    updateState((prev) => ({ ...prev, projetosHideout: [project, ...prev.projetosHideout] }));
    setTema("");
    setInstrucoes("");
    setSelectedId(id);
    setActiveTab("estudio");
    setStudioSub(modo === "thumb" ? "capa" : "textos");
    notify("Projeto criado");
  };

  const handleGenerateDraft = async () => {
    if (!activeProj) return;
    setGeneratingScript(true);
    try {
      const molde = state.moldes.find((m) => m.chave === activeProj.moldeChave);
      const res = await fetch("/api/ai/assist", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(secrets.iaHabilitada && secrets.geminiKey
            ? { "x-byok-provider": "gemini", "x-byok-key": secrets.geminiKey }
            : secrets.iaHabilitada && secrets.openaiKey
            ? { "x-byok-provider": "openai", "x-byok-key": secrets.openaiKey }
            : secrets.iaHabilitada && secrets.anthropicKey
            ? { "x-byok-provider": "anthropic", "x-byok-key": secrets.anthropicKey }
            : {}),
        },
        body: JSON.stringify({
          provider: secrets.provedorEscolhido,
          systemPrompt:
            "Roteirista Hideout. Escreva roteiro em pt-BR e, após '---NARRACAO---', o texto limpo para voz.",
          userPrompt: `Tema: ${activeProj.tema}\nDuração: ${activeProj.duracaoAlvo}\nMolde: ${molde?.regras || ""}\nNotas: ${activeProj.instrucoes}`,
        }),
      });
      const data = (await res.json()) as { fallback?: boolean; text?: string };
      if (!data.fallback && data.text) {
        const [rot, nar] = data.text.split("---NARRACAO---");
        updateProject(activeProj.id, (p) => ({ ...p, roteiro: rot.trim(), narracao: (nar || rot).trim(), status: "roteiro" }), true);
        notify("Gerado via IA");
      } else {
        updateProject(
          activeProj.id,
          (p) => ({
            ...p,
            roteiro: `# ${p.tema}\n\n## [00:00] Gancho\nQual o problema central?\n\n## [00:25] Ponto 1\nExemplo concreto.\n\n## [02:00] Virada\nSolução prática.\n\n## [Final] Fechamento`,
            narracao: `Hoje vamos falar direto ao ponto sobre ${p.tema}. Veja o erro mais comum e a forma prática de resolver.`,
            status: "roteiro",
          }),
          true
        );
        notify("Estrutura local aplicada", undefined, "warn");
      }
    } finally {
      setGeneratingScript(false);
    }
  };

  const toggleMicRecord = async () => {
    if (!activeProj) return;
    if (recordingMic) {
      micRecRef.current?.stop();
      setRecordingMic(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      micRecRef.current = rec;
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks, { type: "audio/webm" });
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === "string") {
            updateProject(activeProj.id, (p) => ({ ...p, audioDataUrl: reader.result as string, audioName: "gravacao-mic.webm" }));
            notify("Áudio gravado!");
          }
        };
        reader.readAsDataURL(blob);
      };
      rec.start();
      setRecordingMic(true);
    } catch {
      notify("Microfone bloqueado", undefined, "bad");
    }
  };

  const handleAudioUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!activeProj) return;
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        updateProject(activeProj.id, (p) => ({ ...p, audioDataUrl: reader.result as string, audioName: file.name }));
        notify("Áudio anexado", file.name);
      }
    };
    reader.readAsDataURL(file);
  };

  const toggleTts = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const txt = (activeProj?.narracao || activeProj?.roteiro || "").trim();
    if (!txt) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(txt);
    u.lang = "pt-BR";
    u.rate = ttsRate;
    u.onend = () => setSpeaking(false);
    u.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(u);
  };

  const uploadSceneImage = (sceneId: string, e: React.ChangeEvent<HTMLInputElement>) => {
    if (!activeProj) return;
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxW = 960;
        const scale = Math.min(1, maxW / img.width);
        const cv = document.createElement("canvas");
        cv.width = Math.round(img.width * scale);
        cv.height = Math.round(img.height * scale);
        cv.getContext("2d")?.drawImage(img, 0, 0, cv.width, cv.height);
        const dataUrl = cv.toDataURL("image/webp", 0.82);
        updateProject(activeProj.id, (p) => ({
          ...p,
          cenas: p.cenas.map((c) => (c.id === sceneId ? { ...c, mediaDataUrl: dataUrl, mediaType: "image" } : c)),
        }));
      };
      if (typeof reader.result === "string") img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  const moveScene = (index: number, delta: -1 | 1) => {
    if (!activeProj) return;
    const target = index + delta;
    if (target < 0 || target >= activeProj.cenas.length) return;
    updateProject(activeProj.id, (p) => {
      const arr = [...p.cenas];
      [arr[index], arr[target]] = [arr[target], arr[index]];
      return { ...p, cenas: arr.map((c, i) => ({ ...c, ordem: i + 1 })) };
    });
  };

  const wordCount = activeProj?.narracao ? activeProj.narracao.trim().split(/\s+/).filter(Boolean).length : 0;
  const estMin = (wordCount / 145).toFixed(1);
  const totalWordsAll = activeProjects.reduce((s, p) => s + (p.narracao ? p.narracao.trim().split(/\s+/).filter(Boolean).length : 0), 0);

  return (
    <div>
      <PageHeader title="Hideout" icon="hideout" />

      <SubTabBar<HideoutTab>
        active={activeTab}
        onChange={setActiveTab}
        tabs={[
          { id: "estudio", label: "Estúdio", icon: "studio" },
          { id: "criar", label: "Criar & Moldes", icon: "create" },
          { id: "projetos", label: "Projetos", icon: "projects", badge: activeProjects.length },
          { id: "painel", label: "Painel", icon: "reports" },
        ]}
      />

      {activeTab === "criar" && (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-3 gap-2.5">
            {(
              [
                ["video", "Vídeo"],
                ["roteiro", "Roteiro"],
                ["thumb", "Thumbnail"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setModo(id)}
                className={`p-3 rounded-[4px] border-2 font-pixel text-sm cursor-pointer ${
                  modo === id ? "bg-[var(--t-s3)] border-[var(--t-acc)] text-[var(--t-acc)]" : "bg-[var(--t-s1)] border-[var(--t-line)] text-[var(--t-mute)]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <form onSubmit={handleCreateProject} className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="cl-card p-4 lg:col-span-7 flex flex-col gap-2.5">
              <input className="cl-input" value={tema} onChange={(e) => setTema(e.target.value)} placeholder="Tema do projeto..." />
              <textarea className="cl-textarea min-h-[80px] text-xs" value={instrucoes} onChange={(e) => setInstrucoes(e.target.value)} placeholder="Instruções extras..." />
            </div>
            <div className="cl-card p-4 lg:col-span-5 flex flex-col gap-2.5">
              <select className="cl-select text-xs" value={moldeChave} onChange={(e) => setMoldeChave(e.target.value)}>
                {state.moldes.map((m) => <option key={m.chave} value={m.chave}>{m.nome}</option>)}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <select className="cl-select text-xs" value={duracao} onChange={(e) => setDuracao(e.target.value)}>
                  <option value="60 segundos">60s Short</option>
                  <option value="6 a 8 minutos">6–8 min</option>
                  <option value="10 a 12 minutos">10–12 min</option>
                </select>
                <select className="cl-select text-xs" value={formato} onChange={(e) => setFormato(e.target.value as "16:9" | "9:16")}>
                  <option value="16:9">16:9</option>
                  <option value="9:16">9:16</option>
                </select>
              </div>
              <button type="submit" className="cl-btn cl-btn-primary text-xs mt-auto"><Plus size={14} /> Criar e abrir</button>
            </div>
          </form>

          <div className="cl-card p-4 flex flex-col gap-3">
            <h3 className="font-pixel text-base">Moldes ({state.moldes.length})</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              {state.moldes.map((m) => (
                <div key={m.chave} className="cl-subcard p-3 flex flex-col gap-1.5">
                  <div className="flex justify-between items-start gap-1">
                    <span className="font-pixel text-xs text-[var(--t-acc)]">{m.nome}</span>
                    <div className="flex gap-1">
                      <button type="button" onClick={() => { setEditMoldeKey(m.chave); setMNome(m.nome); setMRegras(m.regras); }} className="text-[var(--t-mute)] hover:text-[var(--t-acc)] cursor-pointer"><Pencil size={12} /></button>
                      <button type="button" onClick={() => updateState((p) => ({ ...p, moldes: p.moldes.filter((x) => x.chave !== m.chave) }))} className="text-[var(--t-mute)] hover:text-[var(--t-bad)] cursor-pointer"><Trash2 size={12} /></button>
                    </div>
                  </div>
                  <p className="text-[11px] text-[var(--t-mute)]">{m.regras}</p>
                </div>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!mNome.trim() || !mRegras.trim()) return;
                if (editMoldeKey) {
                  updateState((p) => ({ ...p, moldes: p.moldes.map((x) => (x.chave === editMoldeKey ? { ...x, nome: mNome.trim(), regras: mRegras.trim() } : x)) }));
                  setEditMoldeKey(null);
                } else {
                  updateState((p) => ({ ...p, moldes: [...p.moldes, { chave: slugify(mNome) + "-" + uid().slice(0, 4), nome: mNome.trim(), regras: mRegras.trim() }] }));
                }
                setMNome("");
                setMRegras("");
              }}
              className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-2 border-t border-[var(--t-line)]"
            >
              <input className="cl-input sm:col-span-4 text-xs" value={mNome} onChange={(e) => setMNome(e.target.value)} placeholder="Nome do molde" />
              <input className="cl-input sm:col-span-6 text-xs" value={mRegras} onChange={(e) => setMRegras(e.target.value)} placeholder="Regras..." />
              <button type="submit" className="cl-btn cl-btn-primary sm:col-span-2 text-xs">{editMoldeKey ? "Atualizar" : "Salvar"}</button>
            </form>
          </div>
        </div>
      )}

      {activeTab === "projetos" && (
        <div className="flex flex-col gap-3">
          <input className="cl-input max-w-xs text-xs" value={searchProj} onChange={(e) => setSearchProj(e.target.value)} placeholder="Buscar projeto..." />
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {activeProjects
              .filter((p) => !searchProj.trim() || p.tema.toLowerCase().includes(searchProj.toLowerCase()))
              .map((p) => (
                <div key={p.id} className={`cl-card p-3.5 flex flex-col gap-2.5 ${activeProj?.id === p.id ? "border-[var(--t-acc)]" : ""}`}>
                  <div className="flex justify-between gap-2">
                    <div>
                      <div className="font-pixel text-sm">{p.tema}</div>
                      <div className="text-[11px] text-[var(--t-mute)]">{p.formato} · {formatDateBR(p.atualizadoEm)}</div>
                    </div>
                    <Badge tone="accent">{p.tipo}</Badge>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {p.roteiro && <Badge tone="accent">Roteiro</Badge>}
                    {p.audioDataUrl && <Badge tone="accent">Áudio</Badge>}
                    <Badge>{p.cenas.length} cenas</Badge>
                  </div>
                  <div className="flex gap-1.5 mt-auto">
                    <button type="button" onClick={() => { setSelectedId(p.id); setActiveTab("estudio"); }} className="cl-btn cl-btn-primary !py-1 text-xs flex-1">
                      Abrir
                    </button>
                    <button type="button" onClick={() => updateProject(p.id, (prev) => ({ ...prev, naLixeira: true }))} className="cl-btn cl-btn-danger !p-1.5">
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))}
          </div>

          {trashedProjects.length > 0 && (
            <div className="cl-card p-3.5 flex flex-col gap-1.5">
              <div className="font-pixel text-xs text-[var(--t-mute)]">Lixeira ({trashedProjects.length})</div>
              {trashedProjects.map((p) => (
                <div key={p.id} className="cl-subcard p-2 flex items-center justify-between text-xs">
                  <span>{p.tema}</span>
                  <div className="flex gap-1">
                    <button type="button" onClick={() => updateProject(p.id, (prev) => ({ ...prev, naLixeira: false }))} className="cl-btn !py-0.5 !px-2 text-xs">
                      <RotateCcw size={11} />
                    </button>
                    <button type="button" onClick={() => updateState((prev) => ({ ...prev, projetosHideout: prev.projetosHideout.filter((x) => x.id !== p.id) }))} className="cl-btn cl-btn-danger !py-0.5 !px-2 text-xs">
                      Apagar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === "estudio" && (
        <div>
          {!activeProj ? (
            <EmptyBox
              title="Nenhum projeto aberto"
              description="Crie um projeto para abrir o estúdio."
              action={<button type="button" onClick={() => setActiveTab("criar")} className="cl-btn cl-btn-primary text-xs">Criar</button>}
            />
          ) : (
            <div className="flex flex-col gap-3">
              <div className="cl-card p-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-pixel text-base text-[var(--t-acc)]">{activeProj.tema}</span>
                  <Badge>{activeProj.formato}</Badge>
                  <span className="text-xs text-[var(--t-mute)]">{wordCount} palavras (~{estMin}m)</span>
                </div>
                <select className="cl-select !w-auto !py-1 text-xs" value={activeProj.id} onChange={(e) => setSelectedId(e.target.value)}>
                  {activeProjects.map((p) => <option key={p.id} value={p.id}>{p.tema.slice(0, 38)}</option>)}
                </select>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ["textos", "1. Textos & Voz"],
                    ["capa", "2. Capa PNG"],
                    ["cenas", `3. Cenas (${activeProj.cenas.length})`],
                    ["video", "4. Renderizar & Exportar"],
                  ] as const
                ).map(([id, label]) => (
                  <button key={id} type="button" onClick={() => setStudioSub(id)} className={`cl-btn !py-1 !px-3 text-xs ${studioSub === id ? "cl-btn-primary" : ""}`}>
                    {label}
                  </button>
                ))}
              </div>

              {studioSub === "textos" && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                  <div className="cl-card p-4 lg:col-span-8 flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                      <span className="font-pixel text-xs text-[var(--t-mute)]">Roteiro</span>
                      <button type="button" onClick={handleGenerateDraft} disabled={generatingScript} className="cl-btn cl-btn-primary !py-1 !px-2 text-xs">
                        <Sparkles size={12} /> {generatingScript ? "..." : "Gerar"}
                      </button>
                    </div>
                    <textarea className="cl-textarea min-h-[170px] font-mono text-xs" value={activeProj.roteiro} onChange={(e) => updateProject(activeProj.id, (p) => ({ ...p, roteiro: e.target.value }))} />

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-pixel text-xs text-[var(--t-mute)]">Narração ({wordCount}p)</span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <select className="cl-select !w-auto !py-0.5 text-xs" value={ttsRate} onChange={(e) => setTtsRate(Number(e.target.value))}>
                          <option value={0.9}>0.9x</option>
                          <option value={1.05}>1.05x</option>
                          <option value={1.25}>1.25x</option>
                        </select>
                        <button type="button" onClick={toggleTts} className="cl-btn !py-1 !px-2 text-xs">
                          {speaking ? <Square size={11} /> : <Volume2 size={12} />} {speaking ? "Parar" : "Ouvir"}
                        </button>
                        <button type="button" onClick={toggleMicRecord} className={`cl-btn !py-1 !px-2 text-xs ${recordingMic ? "cl-btn-danger" : ""}`}>
                          {recordingMic ? <Square size={11} /> : <Mic size={12} />} {recordingMic ? "Gravando..." : "Gravar Mic"}
                        </button>
                        <label className="cl-btn !py-1 !px-2 text-xs cursor-pointer">
                          <Upload size={12} /> Áudio
                          <input type="file" accept="audio/*" onChange={handleAudioUpload} className="hidden" />
                        </label>
                      </div>
                    </div>
                    <textarea className="cl-textarea min-h-[115px] text-xs" value={activeProj.narracao} onChange={(e) => updateProject(activeProj.id, (p) => ({ ...p, narracao: e.target.value }))} />

                    {activeProj.audioDataUrl && (
                      <div className="cl-subcard p-2.5 flex flex-wrap items-center gap-2">
                        <audio src={activeProj.audioDataUrl} controls className="h-8 flex-1 min-w-[200px]" />
                        <a href={activeProj.audioDataUrl} download={activeProj.audioName || "narracao.webm"} className="cl-btn !py-1 !px-2 text-xs">
                          <Download size={12} />
                        </a>
                        <button type="button" onClick={() => updateProject(activeProj.id, (p) => ({ ...p, audioDataUrl: undefined, audioName: undefined }))} className="cl-btn cl-btn-danger !p-1">
                          <Trash2 size={12} />
                        </button>
                      </div>
                    )}

                    <input className="cl-input text-xs" value={activeProj.thumbnailPrompt} onChange={(e) => updateProject(activeProj.id, (p) => ({ ...p, thumbnailPrompt: e.target.value }))} placeholder="Prompt da capa..." />

                    <button type="button" onClick={() => { updateProject(activeProj.id, (p) => p, true); notify("Versão salva"); }} className="cl-btn text-xs self-start">
                      <History size={12} /> Salvar versão
                    </button>
                  </div>

                  <div className="cl-card p-3.5 lg:col-span-4 flex flex-col gap-2">
                    <div className="font-pixel text-sm">Histórico ({activeProj.historico.length})</div>
                    {activeProj.historico.map((v) => (
                      <div key={v.id} className="cl-subcard p-2 flex items-center justify-between text-xs">
                        <span>{v.criadoEm.slice(0, 16).replace("T", " ")}</span>
                        <button
                          type="button"
                          onClick={() => updateProject(activeProj.id, (p) => ({ ...p, roteiro: v.roteiro, narracao: v.narracao, thumbnailPrompt: v.thumbnailPrompt }))}
                          className="cl-btn !py-0.5 !px-2 text-xs"
                        >
                          Restaurar
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {studioSub === "capa" && (
                <div className="cl-card p-4">
                  <ThumbnailEditor
                    capa={activeProj.capa}
                    formato={activeProj.formato}
                    slug={activeProj.slug}
                    onChange={(nextCapa) => updateProject(activeProj.id, (p) => ({ ...p, capa: nextCapa }))}
                  />
                </div>
              )}

              {studioSub === "cenas" && (
                <div className="cl-card p-4 flex flex-col gap-3">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!cNome.trim()) return;
                      const num = String(activeProj.cenas.length + 1).padStart(3, "0");
                      updateProject(activeProj.id, (p) => ({
                        ...p,
                        cenas: [
                          ...p.cenas,
                          { id: uid("c"), ordem: p.cenas.length + 1, nome: `${num}_${slugify(cNome)}.png`, descricaoVisual: cDesc.trim(), duracaoSeg: Number(cDur) || 4, zoomSuave: true, transicao: "fade" },
                        ],
                      }));
                      setCNome("");
                      setCDesc("");
                    }}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2"
                  >
                    <input className="cl-input sm:col-span-3 text-xs" value={cNome} onChange={(e) => setCNome(e.target.value)} placeholder="Cena" />
                    <input className="cl-input sm:col-span-6 text-xs" value={cDesc} onChange={(e) => setCDesc(e.target.value)} placeholder="Descrição visual" />
                    <input type="number" min={1} className="cl-input sm:col-span-2 text-xs" value={cDur} onChange={(e) => setCDur(e.target.value)} placeholder="Seg" />
                    <button type="submit" className="cl-btn cl-btn-primary sm:col-span-1"><Plus size={14} /></button>
                  </form>

                  {activeProj.cenas.map((c, idx) => (
                    <div key={c.id} className="cl-subcard p-2.5 flex flex-wrap items-center gap-3">
                      {c.mediaDataUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={c.mediaDataUrl} alt={c.nome} className="w-16 h-10 object-cover border border-[var(--t-line)] shrink-0" />
                      ) : (
                        <div className="w-16 h-10 bg-[var(--t-bg)] border border-[var(--t-line)] grid place-items-center text-[10px] text-[var(--t-mute)] shrink-0">
                          #{idx + 1}
                        </div>
                      )}
                      <div className="flex-1 min-w-[160px]">
                        <div className="font-pixel text-xs text-[var(--t-acc)]">{c.nome}</div>
                        <div className="text-[11px] text-[var(--t-mute)]">{c.descricaoVisual || "—"}</div>
                      </div>
                      <input
                        type="number"
                        min={1}
                        className="cl-input !w-16 !py-1 text-xs"
                        value={c.duracaoSeg || 4}
                        onChange={(e) =>
                          updateProject(activeProj.id, (p) => ({
                            ...p,
                            cenas: p.cenas.map((x) => (x.id === c.id ? { ...x, duracaoSeg: Math.max(1, Number(e.target.value) || 4) } : x)),
                          }))
                        }
                        title="Duração (s)"
                      />
                      <select
                        className="cl-select !w-auto !py-1 text-xs"
                        value={c.transicao}
                        onChange={(e) =>
                          updateProject(activeProj.id, (p) => ({
                            ...p,
                            cenas: p.cenas.map((x) => (x.id === c.id ? { ...x, transicao: e.target.value as typeof c.transicao } : x)),
                          }))
                        }
                      >
                        <option value="corte">Corte</option>
                        <option value="fade">Fade</option>
                        <option value="escurecer">Escurecer</option>
                      </select>
                      <label className="cl-btn !p-1.5 cursor-pointer" title="Enviar imagem da cena">
                        <ImagePlus size={13} />
                        <input type="file" accept="image/*" onChange={(e) => uploadSceneImage(c.id, e)} className="hidden" />
                      </label>
                      <button type="button" onClick={() => moveScene(idx, -1)} className="cl-btn !p-1"><ArrowUp size={12} /></button>
                      <button type="button" onClick={() => moveScene(idx, 1)} className="cl-btn !p-1"><ArrowDown size={12} /></button>
                      <button
                        type="button"
                        onClick={() => updateProject(activeProj.id, (p) => ({ ...p, cenas: p.cenas.filter((x) => x.id !== c.id) }))}
                        className="cl-btn cl-btn-danger !p-1"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {studioSub === "video" && (
                <div className="flex flex-col gap-4">
                  <div className="cl-card p-4">
                    <h3 className="font-pixel text-base mb-3">Renderizador Web (Canvas + MediaRecorder)</h3>
                    <VideoRenderer project={activeProj} />
                  </div>
                  <div className="cl-card p-4 flex flex-wrap gap-2">
                    <button type="button" onClick={() => downloadTextFile("01_roteiro_edicao.md", activeProj.roteiro, "text/markdown")} className="cl-btn text-xs">
                      <Download size={13} /> 01_roteiro_edicao.md
                    </button>
                    <button type="button" onClick={() => downloadTextFile("03_narracao_limpa.txt", activeProj.narracao)} className="cl-btn text-xs">
                      <Download size={13} /> 03_narracao_limpa.txt
                    </button>
                    <button type="button" onClick={() => downloadTextFile("02_thumbnail.txt", `Prompt: ${activeProj.thumbnailPrompt}`)} className="cl-btn text-xs">
                      <Download size={13} /> 02_thumbnail.txt
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        downloadTextFile(
                          "edicao.json",
                          JSON.stringify({ projeto: activeProj.slug, formato: activeProj.formato, cenas: activeProj.cenas.map(({ mediaDataUrl: _, ...rest }) => rest) }, null, 2),
                          "application/json"
                        )
                      }
                      className="cl-btn text-xs"
                    >
                      <Download size={13} /> edicao.json
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {activeTab === "painel" && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <KpiCard label="Projetos" value={activeProjects.length} icon="projects" />
          <KpiCard label="Palavras" value={totalWordsAll} hint={`~${(totalWordsAll / 145).toFixed(1)}m`} icon="script" />
          <KpiCard label="Cenas" value={activeProjects.reduce((s, p) => s + p.cenas.length, 0)} icon="studio" />
          <KpiCard label="Moldes" value={state.moldes.length} icon="create" />
        </div>
      )}
    </div>
  );
}
