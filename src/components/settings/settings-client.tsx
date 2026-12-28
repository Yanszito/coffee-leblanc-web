"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Cloud,
  CloudDownload,
  CloudUpload,
  Download,
  KeyRound,
  RotateCcw,
  Shield,
  Trash2,
  Upload,
} from "lucide-react";
import { useCoffee } from "@/store/coffee-provider";
import type {
  AiProviderKey,
  BackupEnvelope,
  HubConsumerId,
  HubResourceId,
  PaletteKey,
  TextSizeKey,
} from "@/types/coffee";
import { HUB_CONSUMERS_META, HUB_RESOURCES_META } from "@/lib/engines/local-ai";
import { createBackupEnvelope, verifyBackupJson } from "@/lib/storage/local-db";
import {
  getCloudUser,
  isSupabaseConfigured,
  pullWorkspaceFromCloud,
  pushWorkspaceToCloud,
  signInWithMagicLink,
  signInWithPassword,
  signOutCloud,
  signUpWithPassword,
  subscribeAuthChange,
} from "@/lib/storage/supabase-adapter";
import { Badge, PageHeader, SubTabBar } from "@/components/ui/primitives";
import { downloadTextFile } from "@/lib/utils";

type SettingsTab = "aparencia" | "perfil" | "conexoes" | "hub" | "backup";

const PALETTES: { id: PaletteKey; label: string; color: string }[] = [
  { id: "floresta", label: "Floresta", color: "#7be0b5" },
  { id: "noite", label: "Noite", color: "#8ab4ff" },
  { id: "aurora", label: "Aurora", color: "#6fdcdc" },
  { id: "outono", label: "Outono", color: "#e6b85c" },
  { id: "poente", label: "Poente", color: "#f08fa0" },
  { id: "grafite", label: "Grafite", color: "#d5dae1" },
];

export function SettingsClient() {
  const {
    state,
    secrets,
    updateState,
    updateSecrets,
    wipeSecrets,
    loadDemoData,
    resetToEmpty,
    restoreFromEnvelope,
    replaceFullState,
    notify,
  } = useCoffee();

  const [tab, setTab] = useState<SettingsTab>("aparencia");

  // Write-only secret inputs
  const [gemInput, setGemInput] = useState("");
  const [oaiInput, setOaiInput] = useState("");
  const [antInput, setAntInput] = useState("");
  const [slackWhInput, setSlackWhInput] = useState("");
  const [discordWhInput, setDiscordWhInput] = useState("");

  // Backup restore
  const [verifiedBackup, setVerifiedBackup] = useState<{
    envelope: BackupEnvelope;
    counts: { tarefas: number; eventos: number; materias: number; transacoes: number; projetosHideout: number };
  } | null>(null);
  const [restoreConfirmText, setRestoreConfirmText] = useState("");
  const [backupNote, setBackupNote] = useState("");

  // Multi-user Supabase Auth
  const supabaseReady = isSupabaseConfigured();
  const [authMode, setAuthMode] = useState<"login" | "signup" | "magic">("login");
  const [cloudEmail, setCloudEmail] = useState("");
  const [cloudPass, setCloudPass] = useState("");
  const [cloudUserEmail, setCloudUserEmail] = useState<string | null>(null);
  const [cloudBusy, setCloudBusy] = useState(false);

  useEffect(() => {
    if (!supabaseReady) return;
    getCloudUser().then((u) => setCloudUserEmail(u?.email ?? null));
    return subscribeAuthChange((u) => setCloudUserEmail(u?.email ?? null));
  }, [supabaseReady]);

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const cv = document.createElement("canvas");
        cv.width = 160;
        cv.height = 160;
        const size = Math.min(img.width, img.height);
        cv.getContext("2d")?.drawImage(
          img,
          (img.width - size) / 2,
          (img.height - size) / 2,
          size,
          size,
          0,
          0,
          160,
          160
        );
        updateState((prev) => ({
          ...prev,
          profile: { ...prev.profile, avatarDataUrl: cv.toDataURL("image/webp", 0.85) },
        }));
      };
      if (typeof reader.result === "string") img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  const handleCloudAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cloudEmail.trim()) return;
    setCloudBusy(true);
    try {
      const res =
        authMode === "magic"
          ? await signInWithMagicLink(cloudEmail.trim())
          : authMode === "signup"
          ? await signUpWithPassword(cloudEmail.trim(), cloudPass)
          : await signInWithPassword(cloudEmail.trim(), cloudPass);
      if (res.error) notify("Erro de autenticação", res.error, "bad");
      else notify(authMode === "login" ? "Conectado!" : "Verifique seu e-mail");
    } finally {
      setCloudBusy(false);
    }
  };

  const handleExportBackup = async () => {
    const env = await createBackupEnvelope(state, backupNote || "Backup manual");
    downloadTextFile(
      `coffee-leblanc-backup-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(env, null, 2),
      "application/json"
    );
    notify("Backup exportado (SHA-256)");
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const res = await verifyBackupJson(await file.text());
    if (!res.ok || !res.envelope || !res.counts) {
      setVerifiedBackup(null);
      notify("Backup inválido", res.error, "bad");
      return;
    }
    setVerifiedBackup({ envelope: res.envelope, counts: res.counts });
    setRestoreConfirmText("");
  };

  const toggleHubPerm = (consumer: HubConsumerId, resource: HubResourceId) => {
    updateState((prev) => {
      const current = prev.hubPermissions[consumer] || [];
      const has = current.includes(resource);
      return {
        ...prev,
        hubPermissions: {
          ...prev.hubPermissions,
          [consumer]: has ? current.filter((r) => r !== resource) : [...current, resource],
        },
      };
    });
  };

  return (
    <div>
      <PageHeader title="Ajustes" icon="settings" />

      <SubTabBar<SettingsTab>
        active={tab}
        onChange={setTab}
        tabs={[
          { id: "aparencia", label: "Aparência", icon: "thumb" },
          { id: "perfil", label: "Perfil", icon: "personal" },
          { id: "conexoes", label: "Conexões", icon: "ai" },
          { id: "hub", label: "Hub", icon: "hub" },
          { id: "backup", label: "Backup", icon: "backup" },
        ]}
      />

      {tab === "aparencia" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="cl-card p-4 lg:col-span-7 flex flex-col gap-3">
            <h2 className="font-pixel text-base">Paletas</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {PALETTES.map((p) => {
                const active = state.appearance.paleta === p.id && !state.appearance.customAccent;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() =>
                      updateState((prev) => ({
                        ...prev,
                        appearance: { ...prev.appearance, paleta: p.id, customAccent: undefined },
                      }))
                    }
                    className={`p-2.5 rounded-[4px] border-2 flex items-center gap-2 cursor-pointer font-pixel text-sm ${
                      active
                        ? "bg-[var(--t-s3)] border-[var(--t-acc)] text-[var(--t-ink)]"
                        : "bg-[var(--t-s2)] border-[var(--t-line)] text-[var(--t-mute)] hover:border-[var(--t-acc)]"
                    }`}
                  >
                    <span className="w-4 h-4 border border-black/50 shrink-0" style={{ backgroundColor: p.color }} />
                    <span>{p.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="border-t border-[var(--t-line)] pt-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              {(
                [
                  ["customAccent", "Destaque", "#7be0b5"],
                  ["customBg", "Fundo", "#0d0e10"],
                  ["customSurface", "Blocos", "#15171a"],
                  ["customBorder", "Bordas", "#2f343b"],
                ] as const
              ).map(([field, label, fallback]) => (
                <label key={field} className="flex flex-col gap-1 text-[var(--t-mute)]">
                  <span>{label}</span>
                  <input
                    type="color"
                    value={state.appearance[field] || fallback}
                    onChange={(e) =>
                      updateState((prev) => ({
                        ...prev,
                        appearance: { ...prev.appearance, [field]: e.target.value },
                      }))
                    }
                    className="w-full h-9 bg-[var(--t-field)] border-2 border-[var(--t-line)] p-0.5 cursor-pointer"
                  />
                </label>
              ))}
            </div>
            <button
              type="button"
              onClick={() =>
                updateState((prev) => ({ ...prev, appearance: { paleta: "floresta", texto: "m", animacoes: true } }))
              }
              className="cl-btn self-start text-xs"
            >
              <RotateCcw size={12} /> Restaurar padrão
            </button>
          </div>

          <div className="cl-card p-4 lg:col-span-5 flex flex-col gap-3">
            <h2 className="font-pixel text-base">Texto & Animações</h2>
            <div className="flex gap-2">
              {([["p", "P"], ["m", "M"], ["g", "G"]] as [TextSizeKey, string][]).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => updateState((p) => ({ ...p, appearance: { ...p.appearance, texto: id } }))}
                  className={`cl-btn flex-1 text-xs ${state.appearance.texto === id ? "cl-btn-primary" : ""}`}
                >
                  {label}
                </button>
              ))}
            </div>
            <label className="cl-subcard p-3 flex items-center justify-between text-xs cursor-pointer">
              <span>Animações ativas</span>
              <input
                type="checkbox"
                checked={state.appearance.animacoes}
                onChange={(e) => updateState((p) => ({ ...p, appearance: { ...p.appearance, animacoes: e.target.checked } }))}
                className="w-4 h-4 accent-[var(--t-acc)]"
              />
            </label>
          </div>
        </div>
      )}

      {tab === "perfil" && (
        <div className="cl-card p-4 max-w-xl flex flex-col gap-3">
          <div className="flex items-center gap-3">
            <div className="w-16 h-16 rounded-full border-2 border-[var(--t-acc)] bg-[var(--t-s2)] overflow-hidden grid place-items-center font-pixel text-xl text-[var(--t-acc)]">
              {state.profile.avatarDataUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={state.profile.avatarDataUrl} alt="Avatar" className="w-full h-full object-cover" />
              ) : (
                (state.profile.nome || "CL").slice(0, 2).toUpperCase()
              )}
            </div>
            <label className="cl-btn cursor-pointer text-xs">
              <Upload size={13} /> Foto
              <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
            </label>
            {state.profile.avatarDataUrl && (
              <button type="button" onClick={() => updateState((p) => ({ ...p, profile: { ...p.profile, avatarDataUrl: undefined } }))} className="cl-btn cl-btn-danger text-xs">
                Remover
              </button>
            )}
          </div>
          <input className="cl-input text-xs" placeholder="Nome" value={state.profile.nome} onChange={(e) => updateState((p) => ({ ...p, profile: { ...p.profile, nome: e.target.value } }))} />
          <input className="cl-input text-xs" placeholder="Subtítulo" value={state.profile.subtitulo} onChange={(e) => updateState((p) => ({ ...p, profile: { ...p.profile, subtitulo: e.target.value } }))} />
        </div>
      )}

      {tab === "conexoes" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="cl-card p-4 lg:col-span-7 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="font-pixel text-base flex items-center gap-1.5">
                <KeyRound size={15} className="text-[var(--t-acc)]" /> Chaves BYOK & Webhooks
              </h2>
              <Badge tone="accent">Fora dos backups</Badge>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <label className="cl-subcard p-2.5 flex items-center justify-between cursor-pointer">
                <span>IA ativa</span>
                <input type="checkbox" checked={secrets.iaHabilitada} onChange={(e) => updateSecrets({ iaHabilitada: e.target.checked })} className="accent-[var(--t-acc)]" />
              </label>
              <select className="cl-select text-xs" value={secrets.provedorEscolhido} onChange={(e) => updateSecrets({ provedorEscolhido: e.target.value as AiProviderKey })}>
                <option value="auto">Provedor: Auto</option>
                <option value="gemini">Gemini</option>
                <option value="openai">OpenAI</option>
                <option value="anthropic">Anthropic</option>
              </select>
            </div>

            {(
              [
                { id: "gemini", label: "Gemini API Key", saved: Boolean(secrets.geminiKey), val: gemInput, setVal: setGemInput, save: () => { if (gemInput.trim()) { updateSecrets({ geminiKey: gemInput.trim() }); setGemInput(""); notify("Salvo"); } } },
                { id: "openai", label: "OpenAI API Key", saved: Boolean(secrets.openaiKey), val: oaiInput, setVal: setOaiInput, save: () => { if (oaiInput.trim()) { updateSecrets({ openaiKey: oaiInput.trim() }); setOaiInput(""); notify("Salvo"); } } },
                { id: "anthropic", label: "Anthropic API Key", saved: Boolean(secrets.anthropicKey), val: antInput, setVal: setAntInput, save: () => { if (antInput.trim()) { updateSecrets({ anthropicKey: antInput.trim() }); setAntInput(""); notify("Salvo"); } } },
                { id: "slack", label: "Slack Webhook URL", saved: Boolean(secrets.slackWebhook), val: slackWhInput, setVal: setSlackWhInput, save: () => { if (slackWhInput.trim()) { updateSecrets({ slackWebhook: slackWhInput.trim() }); setSlackWhInput(""); notify("Salvo"); } } },
                { id: "discord", label: "Discord Webhook URL", saved: Boolean(secrets.discordWebhook), val: discordWhInput, setVal: setDiscordWhInput, save: () => { if (discordWhInput.trim()) { updateSecrets({ discordWebhook: discordWhInput.trim() }); setDiscordWhInput(""); notify("Salvo"); } } },
              ] as const
            ).map((p) => (
              <div key={p.id} className="cl-subcard p-2.5 flex flex-col gap-1.5">
                <div className="flex justify-between text-xs">
                  <span className="font-bold">{p.label}</span>
                  <Badge tone={p.saved ? "accent" : "neutral"}>{p.saved ? "OK" : "Vazio"}</Badge>
                </div>
                <div className="flex gap-2">
                  <input type="password" className="cl-input !py-1 text-xs flex-1" value={p.val} onChange={(e) => p.setVal(e.target.value)} placeholder={p.saved ? "••••••••" : "Cole aqui"} />
                  <button type="button" onClick={p.save} className="cl-btn cl-btn-primary !py-1 text-xs">Salvar</button>
                </div>
              </div>
            ))}

            <button type="button" onClick={wipeSecrets} className="cl-btn cl-btn-danger self-start text-xs">
              <Trash2 size={12} /> Limpar chaves
            </button>
          </div>

          <div className="cl-card p-4 lg:col-span-5 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="font-pixel text-base flex items-center gap-1.5">
                <Cloud size={15} className="text-[var(--t-acc)]" /> Conta & Sync (Supabase)
              </h2>
              <Badge tone={supabaseReady ? "accent" : "neutral"}>{supabaseReady ? "Ativo" : "Local-First"}</Badge>
            </div>

            {!supabaseReady ? (
              <div className="cl-subcard p-3 text-xs text-[var(--t-mute)]">
                Rodando 100% no navegador (IndexedDB). Para multi-usuário na web, configure{" "}
                <code className="text-[var(--t-acc)]">NEXT_PUBLIC_SUPABASE_URL</code> +{" "}
                <code className="text-[var(--t-acc)]">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> e rode{" "}
                <code>supabase/schema.sql</code>.
              </div>
            ) : !cloudUserEmail ? (
              <form onSubmit={handleCloudAuth} className="flex flex-col gap-2">
                <div className="flex gap-1">
                  {(
                    [
                      ["login", "Entrar"],
                      ["signup", "Criar conta"],
                      ["magic", "Link mágico"],
                    ] as const
                  ).map(([m, label]) => (
                    <button key={m} type="button" onClick={() => setAuthMode(m)} className={`cl-btn !py-1 !px-2 text-xs flex-1 ${authMode === m ? "cl-btn-primary" : ""}`}>
                      {label}
                    </button>
                  ))}
                </div>
                <input type="email" className="cl-input text-xs" value={cloudEmail} onChange={(e) => setCloudEmail(e.target.value)} placeholder="E-mail" />
                {authMode !== "magic" && (
                  <input type="password" className="cl-input text-xs" value={cloudPass} onChange={(e) => setCloudPass(e.target.value)} placeholder="Senha (mín. 6)" />
                )}
                <button type="submit" disabled={cloudBusy} className="cl-btn cl-btn-primary text-xs">
                  {authMode === "login" ? "Entrar" : authMode === "signup" ? "Criar conta" : "Enviar link"}
                </button>
              </form>
            ) : (
              <div className="flex flex-col gap-2.5">
                <div className="cl-subcard p-2.5 text-xs">
                  Conectado: <strong className="text-[var(--t-acc)]">{cloudUserEmail}</strong>
                </div>
                <label className="cl-subcard p-2.5 flex items-center justify-between text-xs cursor-pointer">
                  <span>Auto-sync ao editar</span>
                  <input type="checkbox" checked={secrets.autoSyncCloud} onChange={(e) => updateSecrets({ autoSyncCloud: e.target.checked })} className="accent-[var(--t-acc)]" />
                </label>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={cloudBusy}
                    onClick={async () => {
                      setCloudBusy(true);
                      const r = await pushWorkspaceToCloud(state);
                      setCloudBusy(false);
                      notify(r.ok ? "Enviado" : "Erro", r.error, r.ok ? "ok" : "bad");
                    }}
                    className="cl-btn cl-btn-primary text-xs"
                  >
                    <CloudUpload size={13} /> Enviar
                  </button>
                  <button
                    type="button"
                    disabled={cloudBusy}
                    onClick={async () => {
                      setCloudBusy(true);
                      const r = await pullWorkspaceFromCloud();
                      setCloudBusy(false);
                      if (r.state) {
                        replaceFullState(r.state, "Pull nuvem");
                        notify("Atualizado da nuvem");
                      } else notify("Sem snapshot", r.error, "warn");
                    }}
                    className="cl-btn text-xs"
                  >
                    <CloudDownload size={13} /> Baixar
                  </button>
                  <button type="button" onClick={() => void signOutCloud()} className="cl-btn cl-btn-danger text-xs">
                    Sair
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === "hub" && (
        <div className="cl-card p-4 overflow-x-auto">
          <div className="flex items-center gap-2 mb-3">
            <Shield size={16} className="text-[var(--t-acc)]" />
            <h2 className="font-pixel text-base">Permissões entre módulos</h2>
          </div>
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b-2 border-[var(--t-line)] text-left font-pixel text-[var(--t-mute)]">
                <th className="py-2 pr-3">Recurso</th>
                {(Object.keys(HUB_CONSUMERS_META) as HubConsumerId[]).map((c) => (
                  <th key={c} className="py-2 px-2 text-center">{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(Object.keys(HUB_RESOURCES_META) as HubResourceId[]).map((resId) => {
                const meta = HUB_RESOURCES_META[resId];
                return (
                  <tr key={resId} className="border-b border-[var(--t-line)]">
                    <td className="py-2 pr-3">
                      <span className="font-semibold">{meta.label}</span>{" "}
                      {meta.sensivel && <Badge tone="warn">Sensível</Badge>}
                    </td>
                    {(Object.keys(HUB_CONSUMERS_META) as HubConsumerId[]).map((cId) => (
                      <td key={cId} className="py-2 px-2 text-center">
                        <input
                          type="checkbox"
                          checked={(state.hubPermissions[cId] || []).includes(resId)}
                          onChange={() => toggleHubPerm(cId, resId)}
                          className="w-4 h-4 accent-[var(--t-acc)] cursor-pointer"
                        />
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {tab === "backup" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="cl-card p-4 lg:col-span-6 flex flex-col gap-3">
            <h2 className="font-pixel text-base">Exportar Backup (SHA-256)</h2>
            <input className="cl-input text-xs" value={backupNote} onChange={(e) => setBackupNote(e.target.value)} placeholder="Nota opcional..." />
            <button type="button" onClick={handleExportBackup} className="cl-btn cl-btn-primary text-xs self-start">
              <Download size={14} /> Baixar JSON
            </button>
            <div className="border-t border-[var(--t-line)] pt-3 flex flex-wrap gap-2">
              <button type="button" onClick={loadDemoData} className="cl-btn text-xs">Carregar exemplos</button>
              <button type="button" onClick={resetToEmpty} className="cl-btn cl-btn-danger text-xs">Zerar workspace</button>
            </div>
          </div>

          <div className="cl-card p-4 lg:col-span-6 flex flex-col gap-3">
            <h2 className="font-pixel text-base">Restaurar Backup</h2>
            <label className="cl-btn cursor-pointer self-start text-xs">
              <Upload size={13} /> Escolher .json
              <input type="file" accept=".json,application/json" onChange={handleImportFile} className="hidden" />
            </label>
            {verifiedBackup && (
              <div className="cl-subcard p-3 flex flex-col gap-2 border-[var(--t-acc)]">
                <div className="flex items-center gap-1.5 text-xs font-pixel text-[var(--t-acc)]">
                  <CheckCircle2 size={14} /> SHA-256 OK · {verifiedBackup.envelope.exportedAt.slice(0, 10)}
                </div>
                <div className="text-[11px] text-[var(--t-mute)]">
                  {verifiedBackup.counts.tarefas} tarefas · {verifiedBackup.counts.materias} matérias · {verifiedBackup.counts.transacoes} lançamentos
                </div>
                <input className="cl-input text-xs" value={restoreConfirmText} onChange={(e) => setRestoreConfirmText(e.target.value)} placeholder="Digite RESTAURAR" />
                <button
                  type="button"
                  disabled={restoreConfirmText.trim().toUpperCase() !== "RESTAURAR"}
                  onClick={() => {
                    restoreFromEnvelope(verifiedBackup.envelope);
                    setVerifiedBackup(null);
                    setRestoreConfirmText("");
                  }}
                  className="cl-btn cl-btn-primary text-xs self-start"
                >
                  Confirmar
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
