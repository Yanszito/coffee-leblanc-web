"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type {
  AiRecommendation,
  AuditEntry,
  BackupEnvelope,
  CoffeeWorkspaceState,
  LocalSecretsConfig,
} from "@/types/coffee";
import { createDemoWorkspace, createEmptyWorkspace } from "@/lib/demo-data";
import {
  clearLocalSecrets,
  DEFAULT_SECRETS,
  loadLocalSecrets,
  loadWorkspaceState,
  saveLocalSecrets,
  saveWorkspaceState,
  subscribeCrossTab,
} from "@/lib/storage/local-db";
import { pushWorkspaceToCloud } from "@/lib/storage/supabase-adapter";
import { monthISO, nowISO, todayISO, uid } from "@/lib/utils";

export interface ToastItem {
  id: string;
  title: string;
  detail?: string;
  tone?: "ok" | "warn" | "bad";
}

interface CoffeeContextValue {
  state: CoffeeWorkspaceState;
  hydrated: boolean;
  secrets: LocalSecretsConfig;
  toasts: ToastItem[];
  notify: (title: string, detail?: string, tone?: ToastItem["tone"]) => void;
  dismissToast: (id: string) => void;
  updateState: (
    updater: (prev: CoffeeWorkspaceState) => CoffeeWorkspaceState,
    audit?: Omit<AuditEntry, "id" | "criadoEm" | "resultado"> & {
      resultado?: AuditEntry["resultado"];
    }
  ) => void;
  updateSecrets: (patch: Partial<LocalSecretsConfig>) => void;
  wipeSecrets: () => void;
  applyRecommendation: (rec: AiRecommendation) => void;
  completeOnboarding: (mode: "empty" | "demo", userName: string) => void;
  loadDemoData: () => void;
  resetToEmpty: () => void;
  restoreFromEnvelope: (envelope: BackupEnvelope) => void;
  replaceFullState: (next: CoffeeWorkspaceState, reason: string) => void;
}

const CoffeeContext = createContext<CoffeeContextValue | null>(null);

function applyAppearanceToDom(appearance: CoffeeWorkspaceState["appearance"]) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.dataset.pal = appearance.paleta || "floresta";
  root.dataset.texto = appearance.texto || "m";
  root.dataset.anim = appearance.animacoes ? "on" : "off";

  const setOrRemove = (prop: string, val?: string) => {
    if (val && /^#[0-9a-fA-F]{6}$/.test(val)) {
      root.style.setProperty(prop, val);
    } else {
      root.style.removeProperty(prop);
    }
  };
  setOrRemove("--t-acc", appearance.customAccent);
  setOrRemove("--t-bg", appearance.customBg);
  setOrRemove("--t-s1", appearance.customSurface);
  setOrRemove("--t-line", appearance.customBorder);
}

export function CoffeeProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<CoffeeWorkspaceState>(() =>
    createDemoWorkspace("Alex Silva", true)
  );
  const [hydrated, setHydrated] = useState(false);
  const [secrets, setSecrets] = useState<LocalSecretsConfig>(DEFAULT_SECRETS);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cloudTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const secretsRef = useRef<LocalSecretsConfig>(DEFAULT_SECRETS);

  useEffect(() => {
    secretsRef.current = secrets;
  }, [secrets]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (title: string, detail?: string, tone: ToastItem["tone"] = "ok") => {
      const id = uid("toast");
      setToasts((prev) => [...prev.slice(-3), { id, title, detail, tone }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  useEffect(() => {
    let mounted = true;
    (async () => {
      const saved = await loadWorkspaceState();
      const loadedSecrets = loadLocalSecrets();
      if (!mounted) return;
      if (saved) {
        const normalized: CoffeeWorkspaceState = {
          ...saved,
          onboardingDone: saved.onboardingDone ?? true,
        };
        setState(normalized);
        applyAppearanceToDom(normalized.appearance);
      } else {
        const firstVisit = createDemoWorkspace("Visitante", false);
        setState(firstVisit);
        applyAppearanceToDom(firstVisit.appearance);
      }
      setSecrets(loadedSecrets);
      setHydrated(true);
    })();

    const unsub = subscribeCrossTab(async () => {
      const remote = await loadWorkspaceState();
      if (remote && mounted) {
        setState(remote);
        applyAppearanceToDom(remote.appearance);
      }
    });

    return () => {
      mounted = false;
      unsub();
    };
  }, []);

  useEffect(() => {
    applyAppearanceToDom(state.appearance);
  }, [state.appearance]);

  // Due Follow-up reminder watcher (every 30s)
  useEffect(() => {
    if (!hydrated) return;
    const checkDue = () => {
      const nowLocal = new Date();
      const y = nowLocal.getFullYear();
      const mo = String(nowLocal.getMonth() + 1).padStart(2, "0");
      const da = String(nowLocal.getDate()).padStart(2, "0");
      const hh = String(nowLocal.getHours()).padStart(2, "0");
      const mm = String(nowLocal.getMinutes()).padStart(2, "0");
      const nowStamp = `${y}-${mo}-${da}T${hh}:${mm}`;

      const due = state.followups.filter(
        (f) =>
          f.status === "agendada" &&
          f.confirmada &&
          f.agendadoPara <= nowStamp &&
          !f.notificadoEm
      );
      if (due.length === 0) return;

      for (const f of due) {
        notify("Follow-up na hora!", `${f.assunto} → ${f.destino}`, "warn");
        if (typeof Notification !== "undefined" && Notification.permission === "granted") {
          new Notification(`Coffee LeBlanc · Follow-up: ${f.assunto}`, {
            body: `${f.plataforma.toUpperCase()} → ${f.destino}`,
          });
        }
      }

      setState((prev) => {
        const next: CoffeeWorkspaceState = {
          ...prev,
          followups: prev.followups.map((f) =>
            due.some((d) => d.id === f.id) ? { ...f, notificadoEm: nowISO() } : f
          ),
        };
        void saveWorkspaceState(next);
        return next;
      });
    };

    checkDue();
    const id = setInterval(checkDue, 30000);
    return () => clearInterval(id);
  }, [hydrated, notify, state.followups]);

  const persistLater = useCallback((next: CoffeeWorkspaceState) => {
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      void saveWorkspaceState(next);
    }, 150);

    if (secretsRef.current.autoSyncCloud) {
      if (cloudTimerRef.current) clearTimeout(cloudTimerRef.current);
      cloudTimerRef.current = setTimeout(() => {
        void pushWorkspaceToCloud(next);
      }, 2500);
    }
  }, []);

  const updateState = useCallback(
    (
      updater: (prev: CoffeeWorkspaceState) => CoffeeWorkspaceState,
      audit?: Omit<AuditEntry, "id" | "criadoEm" | "resultado"> & {
        resultado?: AuditEntry["resultado"];
      }
    ) => {
      setState((prev) => {
        const updated = updater(prev);
        const now = nowISO();
        const nextAudit = audit
          ? [
              {
                id: uid("aud"),
                criadoEm: now,
                modulo: audit.modulo,
                acao: audit.acao,
                origem: audit.origem,
                detalhes: audit.detalhes,
                resultado: (audit.resultado ?? "ok") as AuditEntry["resultado"],
              },
              ...updated.auditoria,
            ].slice(0, 250)
          : updated.auditoria;
        const finalState: CoffeeWorkspaceState = {
          ...updated,
          updatedAt: now,
          auditoria: nextAudit,
        };
        persistLater(finalState);
        return finalState;
      });
    },
    [persistLater]
  );

  const updateSecrets = useCallback((patch: Partial<LocalSecretsConfig>) => {
    setSecrets((prev) => {
      const next = { ...prev, ...patch };
      saveLocalSecrets(next);
      return next;
    });
  }, []);

  const wipeSecrets = useCallback(() => {
    clearLocalSecrets();
    setSecrets({ ...DEFAULT_SECRETS });
    notify("Chaves removidas", undefined, "warn");
  }, [notify]);

  const applyRecommendation = useCallback(
    (rec: AiRecommendation) => {
      updateState(
        (prev) => {
          const next = { ...prev };
          const action = rec.acao;
          if (action) {
            if (action.tipo === "criar_tarefa") {
              next.tarefas = [
                {
                  id: uid("t"),
                  titulo: String(action.payload.titulo || rec.titulo),
                  descricao: rec.motivo,
                  prazo: String(action.payload.prazo || todayISO()),
                  prioridade:
                    (action.payload.prioridade as "alta" | "media" | "baixa") ||
                    "media",
                  status: "A fazer",
                  projeto: String(action.payload.projeto || "Geral"),
                  categoria: "Plano",
                  duracaoMin: Number(action.payload.duracaoMin || 30),
                  origem: rec.geradaPor,
                  criadoEm: nowISO(),
                },
                ...next.tarefas,
              ];
            } else if (action.tipo === "adiar_tarefa") {
              const targetId = String(action.payload.tarefaId || "");
              const novoPrazo = String(action.payload.novoPrazo || todayISO());
              next.tarefas = next.tarefas.map((t) =>
                t.id === targetId ? { ...t, prazo: novoPrazo } : t
              );
            } else if (action.tipo === "criar_evento") {
              next.eventos = [
                {
                  id: uid("ev"),
                  titulo: String(action.payload.titulo || rec.titulo),
                  descricao: rec.motivo,
                  inicio: String(action.payload.inicio || `${todayISO()}T18:00`),
                  fim: String(action.payload.fim || `${todayISO()}T19:00`),
                  diaInteiro: false,
                  tipo:
                    (action.payload.tipo as
                      | "reuniao"
                      | "foco"
                      | "pessoal"
                      | "entrega"
                      | "outro") || "foco",
                  local: "Foco",
                  recorrencia: "nenhuma",
                  origem: rec.geradaPor,
                },
                ...next.eventos,
              ];
            } else if (action.tipo === "criar_transacao_pendente") {
              next.transacoes = [
                {
                  id: uid("tx"),
                  descricao: String(action.payload.descricao || rec.titulo),
                  valor: Math.max(0.01, Number(action.payload.valor || 1)),
                  data: todayISO(),
                  categoria: String(action.payload.categoria || "Outros"),
                  tipo: "despesa",
                  status: "revisar",
                  recorrente: false,
                  observacao: "Sugerida pelo assistente",
                  origem: rec.geradaPor,
                },
                ...next.transacoes,
              ];
            } else if (action.tipo === "definir_orcamento_categoria") {
              const cat = String(action.payload.categoria || "Geral");
              const val = Math.max(1, Number(action.payload.planejado || 500));
              const ym = monthISO();
              next.orcamentos = [
                ...next.orcamentos.filter(
                  (o) => !(o.categoria.toLowerCase() === cat.toLowerCase() && o.periodo === ym)
                ),
                { id: uid("orc"), categoria: cat, periodo: ym, planejado: val },
              ];
            }
          }
          next.iaRecomendacoes = next.iaRecomendacoes.map((r) =>
            r.id === rec.id ? { ...r, status: "aceita" } : r
          );
          return next;
        },
        {
          modulo: "ia_central",
          acao: "Recomendação aplicada",
          origem: rec.geradaPor,
          detalhes: rec.titulo,
        }
      );
      notify("Ação aplicada", rec.titulo, "ok");
    },
    [notify, updateState]
  );

  const completeOnboarding = useCallback(
    (mode: "empty" | "demo", userName: string) => {
      const next =
        mode === "empty"
          ? createEmptyWorkspace(userName || "Usuário", true)
          : createDemoWorkspace(userName || "Alex Silva", true);
      setState(next);
      void saveWorkspaceState(next);
      notify(mode === "empty" ? "Workspace pronto" : "Exemplos carregados");
    },
    [notify]
  );

  const loadDemoData = useCallback(() => {
    const demo = createDemoWorkspace(state.profile.nome || "Alex Silva", true);
    setState(demo);
    void saveWorkspaceState(demo);
    notify("Exemplos carregados");
  }, [notify, state.profile.nome]);

  const resetToEmpty = useCallback(() => {
    const fresh = createEmptyWorkspace(state.profile.nome || "Usuário", true);
    setState(fresh);
    void saveWorkspaceState(fresh);
    notify("Workspace zerado", undefined, "warn");
  }, [notify, state.profile.nome]);

  const restoreFromEnvelope = useCallback(
    (envelope: BackupEnvelope) => {
      const next: CoffeeWorkspaceState = {
        ...envelope.state,
        onboardingDone: true,
        updatedAt: nowISO(),
        auditoria: [
          {
            id: uid("aud"),
            criadoEm: nowISO(),
            modulo: "backup",
            acao: "Backup restaurado",
            origem: "usuario",
            detalhes: `Snapshot ${envelope.exportedAt.slice(0, 10)} (SHA-256 ok).`,
            resultado: "ok" as const,
          },
          ...(envelope.state.auditoria || []),
        ].slice(0, 250),
      };
      setState(next);
      void saveWorkspaceState(next);
      notify("Backup restaurado");
    },
    [notify]
  );

  const replaceFullState = useCallback(
    (next: CoffeeWorkspaceState, reason: string) => {
      const stamped: CoffeeWorkspaceState = {
        ...next,
        onboardingDone: true,
        updatedAt: nowISO(),
        auditoria: [
          {
            id: uid("aud"),
            criadoEm: nowISO(),
            modulo: "cloud",
            acao: reason,
            origem: "supabase",
            detalhes: "Sincronizado.",
            resultado: "ok" as const,
          },
          ...(next.auditoria || []),
        ].slice(0, 250),
      };
      setState(stamped);
      void saveWorkspaceState(stamped);
    },
    []
  );

  const value = useMemo<CoffeeContextValue>(
    () => ({
      state,
      hydrated,
      secrets,
      toasts,
      notify,
      dismissToast,
      updateState,
      updateSecrets,
      wipeSecrets,
      applyRecommendation,
      completeOnboarding,
      loadDemoData,
      resetToEmpty,
      restoreFromEnvelope,
      replaceFullState,
    }),
    [
      state,
      hydrated,
      secrets,
      toasts,
      notify,
      dismissToast,
      updateState,
      updateSecrets,
      wipeSecrets,
      applyRecommendation,
      completeOnboarding,
      loadDemoData,
      resetToEmpty,
      restoreFromEnvelope,
      replaceFullState,
    ]
  );

  return <CoffeeContext.Provider value={value}>{children}</CoffeeContext.Provider>;
}

export function useCoffee() {
  const ctx = useContext(CoffeeContext);
  if (!ctx) throw new Error("useCoffee precisa estar dentro de CoffeeProvider.");
  return ctx;
}
