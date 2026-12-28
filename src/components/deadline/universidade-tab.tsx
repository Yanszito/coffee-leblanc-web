"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Bold,
  Code,
  Download,
  FilePlus,
  FolderPlus,
  ImagePlus,
  Italic,
  List,
  Maximize2,
  Minimize2,
  Plus,
  Printer,
  Quote,
  Save,
  Settings2,
  Table2,
  Trash2,
} from "lucide-react";
import { useCoffee } from "@/store/coffee-provider";
import { calcIRA, calcMateriaMetrics } from "@/lib/engines/local-ai";
import type { EventoUniTipo } from "@/types/coffee";
import { Badge, EmptyBox, KpiCard } from "@/components/ui/primitives";
import {
  downloadTextFile,
  formatDateBR,
  nowISO,
  sanitizeHtml,
  todayISO,
  uid,
} from "@/lib/utils";

export function UniversidadeTab() {
  const { state, updateState, notify } = useCoffee();
  const [selectedSemId, setSelectedSemId] = useState<string>(
    () => state.semestres.find((s) => s.ativo)?.id || state.semestres[0]?.id || ""
  );
  const [selectedMatId, setSelectedMatId] = useState<string>(
    () => state.materias[0]?.id || ""
  );
  const [matView, setMatView] = useState<"notas" | "calendario" | "paginas" | "detalhes">("notas");
  const [showUniCfg, setShowUniCfg] = useState(false);

  const [newSemName, setNewSemName] = useState("");
  const [newMatName, setNewMatName] = useState("");
  const [newMatCarga, setNewMatCarga] = useState(60);
  const [newAvName, setNewAvName] = useState("");
  const [newAvPeso, setNewAvPeso] = useState(1);

  const [evTit, setEvTit] = useState("");
  const [evTipo, setEvTipo] = useState<EventoUniTipo>("prova");
  const [evData, setEvData] = useState(todayISO());
  const [evHora, setEvHora] = useState("19:00");

  const [newFolderName, setNewFolderName] = useState("");
  const [selectedFolderId, setSelectedFolderId] = useState<string>("");
  const [selectedPageId, setSelectedPageId] = useState<string>(
    () => state.paginasUni[0]?.id || ""
  );
  const [focusMode, setFocusMode] = useState(false);
  const editorRef = useRef<HTMLDivElement | null>(null);

  const ira = useMemo(() => calcIRA(state), [state]);
  const completedHours = useMemo(
    () => state.materias.filter((m) => m.concluida).reduce((s, m) => s + m.carga, 0),
    [state.materias]
  );

  const visibleMaterias = useMemo(
    () =>
      selectedSemId
        ? state.materias.filter((m) => m.semestreId === selectedSemId)
        : state.materias,
    [selectedSemId, state.materias]
  );

  const activeMateria =
    state.materias.find((m) => m.id === selectedMatId) || visibleMaterias[0] || null;

  const activeMateriaEvents = useMemo(
    () =>
      activeMateria
        ? state.eventosUni
            .filter((e) => e.materiaId === activeMateria.id)
            .sort((a, b) => a.data.localeCompare(b.data))
        : [],
    [activeMateria, state.eventosUni]
  );

  const activeMateriaFaltas = activeMateriaEvents.filter((e) => e.tipo === "falta").length;

  const activeMetrics = useMemo(() => {
    if (!activeMateria) return null;
    return calcMateriaMetrics(
      activeMateria,
      state.uniConfig.mediaMinima,
      state.uniConfig.notaMaxima,
      activeMateriaFaltas,
      state.uniConfig.limiteFaltasPct
    );
  }, [activeMateria, activeMateriaFaltas, state.uniConfig]);

  const materiaFolders = useMemo(
    () => (activeMateria ? state.pastasUni.filter((p) => p.materiaId === activeMateria.id) : []),
    [activeMateria, state.pastasUni]
  );

  const materiaPages = useMemo(
    () =>
      activeMateria
        ? state.paginasUni.filter(
            (p) => p.materiaId === activeMateria.id && (!selectedFolderId || p.pastaId === selectedFolderId)
          )
        : [],
    [activeMateria, selectedFolderId, state.paginasUni]
  );

  const activePage =
    materiaPages.find((p) => p.id === selectedPageId) || materiaPages[0] || null;

  useEffect(() => {
    if (editorRef.current && activePage) {
      if (editorRef.current.innerHTML !== activePage.conteudoHtml) {
        editorRef.current.innerHTML = sanitizeHtml(activePage.conteudoHtml);
      }
    }
  }, [activePage?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const saveCurrentPage = (silent = false) => {
    if (!activePage || !editorRef.current) return;
    const clean = sanitizeHtml(editorRef.current.innerHTML);
    updateState((prev) => ({
      ...prev,
      paginasUni: prev.paginasUni.map((p) =>
        p.id === activePage.id ? { ...p, conteudoHtml: clean, atualizadoEm: nowISO() } : p
      ),
    }));
    if (!silent) notify("Salvo");
  };

  const execFmt = (cmd: string, value?: string) => {
    document.execCommand(cmd, false, value);
    editorRef.current?.focus();
    saveCurrentPage(true);
  };

  const insertImageInEditor = (e: React.ChangeEvent<HTMLInputElement>) => {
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
        cv.getContext("2d")?.drawImage(img, 0, 0, cv.width, cv.height);
        const dataUrl = cv.toDataURL("image/webp", 0.8);
        execFmt("insertHTML", `<p><img src="${dataUrl}" alt="${file.name}" style="max-width:100%;border:2px solid #2f343b"/></p>`);
      };
      if (typeof reader.result === "string") img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard label="IRA" value={ira ?? "—"} hint={`Mín. ${state.uniConfig.mediaMinima}`} icon="university" />
        <KpiCard label="Concluídas" value={`${completedHours}h`} />
        <KpiCard label="Matérias" value={visibleMaterias.length} />
        <KpiCard
          label="Prazos"
          value={state.eventosUni.filter((e) => (e.tipo === "prova" || e.tipo === "trabalho") && e.data >= todayISO()).length}
          tone="warn"
        />
      </div>

      {/* Semester bar + config toggle */}
      <div className="cl-card p-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {state.semestres.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSelectedSemId(s.id)}
              className={`cl-btn !py-1 !px-2.5 text-xs ${selectedSemId === s.id ? "cl-btn-primary" : ""}`}
            >
              {s.nome}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newSemName.trim()) return;
              const id = uid("sem");
              updateState((prev) => ({
                ...prev,
                semestres: [...prev.semestres, { id, nome: newSemName.trim(), ativo: true }],
              }));
              setSelectedSemId(id);
              setNewSemName("");
            }}
            className="flex gap-1.5"
          >
            <input className="cl-input w-28 !py-1 text-xs" value={newSemName} onChange={(e) => setNewSemName(e.target.value)} placeholder="2027.1" />
            <button type="submit" className="cl-btn !py-1 !px-2 text-xs"><Plus size={13} /></button>
          </form>
          <button type="button" onClick={() => setShowUniCfg((v) => !v)} className="cl-btn !py-1 !px-2 text-xs">
            <Settings2 size={13} /> Regras
          </button>
        </div>
      </div>

      {showUniCfg && (
        <div className="cl-card p-3.5 grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
          <input
            className="cl-input text-xs"
            placeholder="Curso"
            value={state.uniConfig.curso}
            onChange={(e) => updateState((p) => ({ ...p, uniConfig: { ...p.uniConfig, curso: e.target.value } }))}
          />
          <input
            className="cl-input text-xs"
            placeholder="Instituição"
            value={state.uniConfig.instituicao}
            onChange={(e) => updateState((p) => ({ ...p, uniConfig: { ...p.uniConfig, instituicao: e.target.value } }))}
          />
          <label className="flex items-center gap-1.5">
            <span>Média:</span>
            <input
              type="number"
              step="0.5"
              className="cl-input text-xs"
              value={state.uniConfig.mediaMinima}
              onChange={(e) => updateState((p) => ({ ...p, uniConfig: { ...p.uniConfig, mediaMinima: Number(e.target.value) || 6 } }))}
            />
          </label>
          <label className="flex items-center gap-1.5">
            <span>Máx:</span>
            <input
              type="number"
              className="cl-input text-xs"
              value={state.uniConfig.notaMaxima}
              onChange={(e) => updateState((p) => ({ ...p, uniConfig: { ...p.uniConfig, notaMaxima: Number(e.target.value) || 10 } }))}
            />
          </label>
          <label className="flex items-center gap-1.5">
            <span>Faltas%:</span>
            <input
              type="number"
              className="cl-input text-xs"
              value={state.uniConfig.limiteFaltasPct}
              onChange={(e) => updateState((p) => ({ ...p, uniConfig: { ...p.uniConfig, limiteFaltasPct: Number(e.target.value) || 25 } }))}
            />
          </label>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {!focusMode && (
          <div className="cl-card p-3.5 lg:col-span-4 flex flex-col gap-2.5 self-start">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newMatName.trim()) return;
                let targetSem = selectedSemId;
                if (!targetSem && state.semestres.length === 0) {
                  targetSem = uid("sem");
                  updateState((prev) => ({ ...prev, semestres: [{ id: targetSem, nome: "2026.2", ativo: true }] }));
                  setSelectedSemId(targetSem);
                }
                const matId = uid("mat");
                updateState((prev) => ({
                  ...prev,
                  materias: [
                    ...prev.materias,
                    {
                      id: matId,
                      semestreId: targetSem || prev.semestres[0]?.id || "",
                      nome: newMatName.trim(),
                      codigo: "",
                      professor: "",
                      local: "",
                      horario: "",
                      cor: "#7be0b5",
                      carga: Math.max(10, Number(newMatCarga) || 60),
                      horasAula: 2,
                      concluida: false,
                      notaFinal: null,
                      avaliacoes: [
                        { id: uid("av"), nome: "Prova 1", peso: 5, nota: null },
                        { id: uid("av"), nome: "Prova 2", peso: 5, nota: null },
                      ],
                    },
                  ],
                }));
                setSelectedMatId(matId);
                setNewMatName("");
              }}
              className="flex gap-1.5"
            >
              <input className="cl-input flex-1 !py-1 text-xs" value={newMatName} onChange={(e) => setNewMatName(e.target.value)} placeholder="Nova matéria..." />
              <input type="number" className="cl-input w-14 !py-1 text-xs" value={newMatCarga} onChange={(e) => setNewMatCarga(Number(e.target.value))} title="Carga (h)" />
              <button type="submit" className="cl-btn cl-btn-primary !p-1.5"><Plus size={14} /></button>
            </form>

            {visibleMaterias.map((m) => {
              const faltas = state.eventosUni.filter((e) => e.materiaId === m.id && e.tipo === "falta").length;
              const met = calcMateriaMetrics(m, state.uniConfig.mediaMinima, state.uniConfig.notaMaxima, faltas, state.uniConfig.limiteFaltasPct);
              const isSel = activeMateria?.id === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setSelectedMatId(m.id);
                    setSelectedFolderId("");
                  }}
                  className={`text-left p-2.5 rounded-[3px] border-2 cursor-pointer ${
                    isSel ? "bg-[var(--t-s3)] border-[var(--t-acc)]" : "bg-[var(--t-s2)] border-[var(--t-line)] hover:border-[var(--t-acc)]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-pixel text-sm truncate">{m.nome}</span>
                    <Badge tone={m.concluida ? "accent" : met.alertaFaltas ? "bad" : "neutral"}>
                      {met.mediaParcial ?? `${m.carga}h`}
                    </Badge>
                  </div>
                  <div className="text-[11px] text-[var(--t-mute)] mt-0.5 flex justify-between">
                    <span>{m.codigo || `${m.carga}h`}</span>
                    <span>Faltas {faltas}/{met.maxFaltas}</span>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        <div className={`${focusMode ? "lg:col-span-12" : "lg:col-span-8"} flex flex-col gap-3`}>
          {!activeMateria || !activeMetrics ? (
            <EmptyBox title="Sem matéria selecionada" description="Crie uma matéria ao lado." />
          ) : (
            <div className="cl-card p-4 flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--t-line)] pb-2.5">
                <h2 className="font-pixel text-lg text-[var(--t-acc)]">{activeMateria.nome}</h2>
                <div className="flex flex-wrap gap-1">
                  {(["notas", "calendario", "paginas", "detalhes"] as const).map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setMatView(v)}
                      className={`cl-btn !py-1 !px-2 text-xs ${matView === v ? "cl-btn-primary" : ""}`}
                    >
                      {v === "notas" ? "Notas" : v === "calendario" ? "Agenda/Faltas" : v === "paginas" ? "Páginas" : "Detalhes"}
                    </button>
                  ))}
                </div>
              </div>

              {matView === "notas" && (
                <div className="flex flex-col gap-3">
                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="cl-subcard p-2.5">
                      <div className="text-[11px] text-[var(--t-mute)]">Média</div>
                      <div className="font-pixel text-2xl text-[var(--t-acc)]">{activeMetrics.mediaParcial ?? "—"}</div>
                    </div>
                    <div className="cl-subcard p-2.5">
                      <div className="text-[11px] text-[var(--t-mute)]">Falta tirar</div>
                      <div className={`font-pixel text-2xl ${activeMetrics.impossivelPassar ? "text-[var(--t-bad)]" : "text-[var(--t-warn)]"}`}>
                        {activeMetrics.faltaTirar !== null ? activeMetrics.faltaTirar : "OK"}
                      </div>
                    </div>
                    <label className="cl-subcard p-2.5 flex items-center gap-2 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={activeMateria.concluida}
                        onChange={(e) =>
                          updateState((prev) => ({
                            ...prev,
                            materias: prev.materias.map((m) =>
                              m.id === activeMateria.id
                                ? { ...m, concluida: e.target.checked, notaFinal: e.target.checked && m.notaFinal === null ? activeMetrics.mediaParcial : m.notaFinal }
                                : m
                            ),
                          }))
                        }
                        className="accent-[var(--t-acc)]"
                      />
                      Concluída
                    </label>
                  </div>

                  {activeMateria.avaliacoes.map((av) => (
                    <div key={av.id} className="cl-subcard p-2 grid grid-cols-12 gap-2 items-center text-xs">
                      <span className="col-span-5 font-semibold">{av.nome}</span>
                      <input
                        type="number"
                        step="0.5"
                        className="cl-input col-span-3 !py-1 text-xs"
                        value={av.peso}
                        title="Peso"
                        onChange={(e) => {
                          const peso = Math.max(0.1, Number(e.target.value) || 1);
                          updateState((p) => ({
                            ...p,
                            materias: p.materias.map((m) =>
                              m.id === activeMateria.id
                                ? { ...m, avaliacoes: m.avaliacoes.map((x) => (x.id === av.id ? { ...x, peso } : x)) }
                                : m
                            ),
                          }));
                        }}
                      />
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        max={state.uniConfig.notaMaxima}
                        className="cl-input col-span-3 !py-1 text-xs"
                        placeholder="Nota"
                        value={av.nota ?? ""}
                        onChange={(e) => {
                          const nota = e.target.value === "" ? null : Number(e.target.value);
                          updateState((p) => ({
                            ...p,
                            materias: p.materias.map((m) =>
                              m.id === activeMateria.id
                                ? { ...m, avaliacoes: m.avaliacoes.map((x) => (x.id === av.id ? { ...x, nota } : x)) }
                                : m
                            ),
                          }));
                        }}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateState((p) => ({
                            ...p,
                            materias: p.materias.map((m) =>
                              m.id === activeMateria.id
                                ? { ...m, avaliacoes: m.avaliacoes.filter((x) => x.id !== av.id) }
                                : m
                            ),
                          }))
                        }
                        className="col-span-1 text-[var(--t-mute)] hover:text-[var(--t-bad)] cursor-pointer justify-self-end"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))}

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!newAvName.trim()) return;
                      updateState((p) => ({
                        ...p,
                        materias: p.materias.map((m) =>
                          m.id === activeMateria.id
                            ? { ...m, avaliacoes: [...m.avaliacoes, { id: uid("av"), nome: newAvName.trim(), peso: Math.max(0.1, Number(newAvPeso) || 1), nota: null }] }
                            : m
                        ),
                      }));
                      setNewAvName("");
                    }}
                    className="flex gap-2"
                  >
                    <input className="cl-input flex-1 text-xs" value={newAvName} onChange={(e) => setNewAvName(e.target.value)} placeholder="Nova avaliação" />
                    <input type="number" className="cl-input w-20 text-xs" value={newAvPeso} onChange={(e) => setNewAvPeso(Number(e.target.value))} placeholder="Peso" />
                    <button type="submit" className="cl-btn cl-btn-primary text-xs"><Plus size={14} /></button>
                  </form>
                </div>
              )}

              {matView === "calendario" && (
                <div className="flex flex-col gap-3">
                  <div className="cl-subcard p-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex-1 min-w-[200px]">
                      <div className="text-xs font-pixel">
                        Faltas: {activeMateriaFaltas}/{activeMetrics.maxFaltas} ({activeMetrics.faltasPct}%)
                      </div>
                      <div className="cl-progress-track mt-1">
                        <div
                          className="cl-progress-fill"
                          style={{
                            width: `${Math.min(100, Math.round((activeMateriaFaltas / Math.max(1, activeMetrics.maxFaltas)) * 100))}%`,
                            backgroundColor: activeMetrics.alertaFaltas ? "var(--t-bad)" : "var(--t-acc)",
                          }}
                        />
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        updateState((p) => ({
                          ...p,
                          eventosUni: [...p.eventosUni, { id: uid("evu"), materiaId: activeMateria.id, titulo: "Falta", tipo: "falta", data: todayISO(), hora: "", notas: "" }],
                        }))
                      }
                      className="cl-btn cl-btn-danger !py-1 !px-2.5 text-xs"
                    >
                      +1 Falta
                    </button>
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!evTit.trim()) return;
                      updateState((p) => ({
                        ...p,
                        eventosUni: [...p.eventosUni, { id: uid("evu"), materiaId: activeMateria.id, titulo: evTit.trim(), tipo: evTipo, data: evData, hora: evHora, notas: "" }],
                      }));
                      setEvTit("");
                    }}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2"
                  >
                    <input className="cl-input sm:col-span-4 text-xs" value={evTit} onChange={(e) => setEvTit(e.target.value)} placeholder="Prova / Trabalho" />
                    <select className="cl-select sm:col-span-2 text-xs" value={evTipo} onChange={(e) => setEvTipo(e.target.value as EventoUniTipo)}>
                      <option value="prova">Prova</option>
                      <option value="trabalho">Trabalho</option>
                      <option value="estudo">Estudo</option>
                      <option value="falta">Falta</option>
                    </select>
                    <input type="date" className="cl-input sm:col-span-3 text-xs" value={evData} onChange={(e) => setEvData(e.target.value)} />
                    <input type="time" className="cl-input sm:col-span-2 text-xs" value={evHora} onChange={(e) => setEvHora(e.target.value)} />
                    <button type="submit" className="cl-btn cl-btn-primary sm:col-span-1"><Plus size={14} /></button>
                  </form>

                  {activeMateriaEvents.map((e) => (
                    <div key={e.id} className="cl-subcard px-3 py-2 flex items-center justify-between gap-2 text-xs">
                      <span><strong>{e.titulo}</strong> · {formatDateBR(e.data)} {e.hora}</span>
                      <div className="flex items-center gap-1.5">
                        <Badge tone={e.tipo === "falta" ? "bad" : "warn"}>{e.tipo}</Badge>
                        <button type="button" onClick={() => updateState((p) => ({ ...p, eventosUni: p.eventosUni.filter((x) => x.id !== e.id) }))} className="text-[var(--t-mute)] hover:text-[var(--t-bad)] cursor-pointer">
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {matView === "paginas" && (
                <div className="flex flex-col gap-3">
                  {/* Folders & Pages bar */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button type="button" onClick={() => setSelectedFolderId("")} className={`cl-btn !py-0.5 !px-2 text-xs ${!selectedFolderId ? "cl-btn-primary" : ""}`}>
                      Todas
                    </button>
                    {materiaFolders.map((f) => (
                      <button key={f.id} type="button" onClick={() => setSelectedFolderId(f.id)} className={`cl-btn !py-0.5 !px-2 text-xs ${selectedFolderId === f.id ? "cl-btn-primary" : ""}`}>
                        {f.nome}
                      </button>
                    ))}
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!newFolderName.trim()) return;
                        const fid = uid("pasta");
                        updateState((p) => ({ ...p, pastasUni: [...p.pastasUni, { id: fid, materiaId: activeMateria.id, nome: newFolderName.trim() }] }));
                        setNewFolderName("");
                        setSelectedFolderId(fid);
                      }}
                      className="flex gap-1 ml-auto"
                    >
                      <input className="cl-input !py-0.5 text-xs w-28" value={newFolderName} onChange={(e) => setNewFolderName(e.target.value)} placeholder="Nova pasta" />
                      <button type="submit" className="cl-btn !py-0.5 !px-1.5 text-xs" title="Criar pasta"><FolderPlus size={13} /></button>
                    </form>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {materiaPages.map((p) => (
                      <button key={p.id} type="button" onClick={() => setSelectedPageId(p.id)} className={`cl-btn !py-1 !px-2 text-xs ${activePage?.id === p.id ? "cl-btn-primary" : ""}`}>
                        {p.titulo}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        const pid = uid("pag");
                        updateState((p) => ({
                          ...p,
                          paginasUni: [...p.paginasUni, { id: pid, materiaId: activeMateria.id, pastaId: selectedFolderId, titulo: `Página ${materiaPages.length + 1}`, conteudoHtml: "<p></p>", atualizadoEm: nowISO() }],
                        }));
                        setSelectedPageId(pid);
                      }}
                      className="cl-btn !py-1 !px-2 text-xs"
                    >
                      <FilePlus size={13} /> Página
                    </button>
                    <button type="button" onClick={() => setFocusMode((v) => !v)} className="cl-btn !py-1 !px-2 text-xs ml-auto">
                      {focusMode ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
                    </button>
                  </div>

                  {activePage ? (
                    <div className="flex flex-col gap-2">
                      <div className="flex gap-2">
                        <input
                          className="cl-input font-pixel text-sm flex-1"
                          value={activePage.titulo}
                          onChange={(e) =>
                            updateState((p) => ({
                              ...p,
                              paginasUni: p.paginasUni.map((x) => (x.id === activePage.id ? { ...x, titulo: e.target.value } : x)),
                            }))
                          }
                        />
                        <button
                          type="button"
                          onClick={() => updateState((p) => ({ ...p, paginasUni: p.paginasUni.filter((x) => x.id !== activePage.id) }))}
                          className="cl-btn cl-btn-danger !p-2"
                          title="Excluir página"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>

                      <div className="flex flex-wrap gap-1 p-1 bg-[var(--t-s2)] border-2 border-[var(--t-line)]">
                        <button type="button" onClick={() => execFmt("formatBlock", "H2")} className="cl-btn !py-1 !px-2 text-xs">H2</button>
                        <button type="button" onClick={() => execFmt("bold")} className="cl-btn !p-1.5"><Bold size={12} /></button>
                        <button type="button" onClick={() => execFmt("italic")} className="cl-btn !p-1.5"><Italic size={12} /></button>
                        <button type="button" onClick={() => execFmt("insertUnorderedList")} className="cl-btn !p-1.5"><List size={12} /></button>
                        <button type="button" onClick={() => execFmt("formatBlock", "BLOCKQUOTE")} className="cl-btn !p-1.5"><Quote size={12} /></button>
                        <button type="button" onClick={() => execFmt("formatBlock", "PRE")} className="cl-btn !p-1.5"><Code size={12} /></button>
                        <button type="button" onClick={() => execFmt("insertHTML", "<table><tr><th>Col 1</th><th>Col 2</th></tr><tr><td></td><td></td></tr></table>")} className="cl-btn !p-1.5"><Table2 size={12} /></button>
                        <label className="cl-btn !p-1.5 cursor-pointer" title="Inserir imagem">
                          <ImagePlus size={12} />
                          <input type="file" accept="image/*" onChange={insertImageInEditor} className="hidden" />
                        </label>
                        <div className="ml-auto flex gap-1">
                          <button type="button" onClick={() => saveCurrentPage(false)} className="cl-btn cl-btn-primary !py-1 !px-2 text-xs"><Save size={12} /></button>
                          <button
                            type="button"
                            onClick={() => downloadTextFile(`${activePage.titulo}.html`, `<!doctype html><meta charset="utf-8"><title>${activePage.titulo}</title><body><h1>${activePage.titulo}</h1>${activePage.conteudoHtml}</body>`, "text/html")}
                            className="cl-btn !p-1.5"
                          >
                            <Download size={12} />
                          </button>
                          <button type="button" onClick={() => window.print()} className="cl-btn !p-1.5"><Printer size={12} /></button>
                        </div>
                      </div>

                      <div
                        ref={editorRef}
                        contentEditable
                        suppressContentEditableWarning
                        onBlur={() => saveCurrentPage(true)}
                        onKeyDown={(e) => {
                          if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
                            e.preventDefault();
                            saveCurrentPage(false);
                          }
                        }}
                        className="cl-doc-editor"
                      />
                    </div>
                  ) : (
                    <EmptyBox title="Sem páginas" description="Clique em + Página acima." />
                  )}
                </div>
              )}

              {matView === "detalhes" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  {(
                    [
                      ["nome", "Nome"],
                      ["codigo", "Código"],
                      ["professor", "Professor(a)"],
                      ["local", "Sala / Local"],
                      ["horario", "Horário"],
                    ] as const
                  ).map(([field, label]) => (
                    <input
                      key={field}
                      className="cl-input text-xs"
                      placeholder={label}
                      value={activeMateria[field]}
                      onChange={(e) =>
                        updateState((p) => ({
                          ...p,
                          materias: p.materias.map((m) => (m.id === activeMateria.id ? { ...m, [field]: e.target.value } : m)),
                        }))
                      }
                    />
                  ))}
                  <input
                    type="number"
                    className="cl-input text-xs"
                    placeholder="Carga horária (h)"
                    value={activeMateria.carga}
                    onChange={(e) =>
                      updateState((p) => ({
                        ...p,
                        materias: p.materias.map((m) => (m.id === activeMateria.id ? { ...m, carga: Math.max(1, Number(e.target.value) || 60) } : m)),
                      }))
                    }
                  />
                  <div className="sm:col-span-2 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        updateState((p) => ({
                          ...p,
                          materias: p.materias.filter((m) => m.id !== activeMateria.id),
                          eventosUni: p.eventosUni.filter((e) => e.materiaId !== activeMateria.id),
                          paginasUni: p.paginasUni.filter((pg) => pg.materiaId !== activeMateria.id),
                        }));
                        notify("Matéria excluída", undefined, "warn");
                      }}
                      className="cl-btn cl-btn-danger text-xs"
                    >
                      <Trash2 size={13} /> Excluir matéria
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
