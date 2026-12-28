import type {
  BackupEnvelope,
  CoffeeWorkspaceState,
  LocalSecretsConfig,
} from "@/types/coffee";
import { sha256Hex } from "@/lib/utils";

const DB_NAME = "coffee_leblanc_web_db";
const DB_VERSION = 1;
const STORE_NAME = "workspace";
const STATE_KEY = "primary_state_v1";
const FALLBACK_LS_KEY = "coffee_leblanc_state_v1";
const SECRETS_LS_KEY = "coffee_leblanc_byok_v1";
const CHANNEL_NAME = "coffee_leblanc_sync_v1";

export const DEFAULT_SECRETS: LocalSecretsConfig = {
  iaHabilitada: true,
  provedorEscolhido: "auto",
  geminiKey: "",
  geminiModel: "gemini-2.5-flash",
  openaiKey: "",
  openaiModel: "gpt-4o-mini",
  anthropicKey: "",
  anthropicModel: "claude-3-5-sonnet-latest",
  slackWebhook: "",
  discordWebhook: "",
  autoSyncCloud: false,
};

function openIDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB indisponível"));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("Erro ao abrir IndexedDB"));
  });
}

export async function loadWorkspaceState(): Promise<CoffeeWorkspaceState | null> {
  try {
    const db = await openIDB();
    const result = await new Promise<CoffeeWorkspaceState | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const getReq = store.get(STATE_KEY);
      getReq.onsuccess = () => resolve((getReq.result as CoffeeWorkspaceState) ?? null);
      getReq.onerror = () => reject(getReq.error);
    });
    db.close();
    if (result && typeof result === "object" && "schemaVersion" in result) {
      return result;
    }
  } catch {
    // Fallback to localStorage below
  }

  try {
    if (typeof localStorage !== "undefined") {
      const raw = localStorage.getItem(FALLBACK_LS_KEY);
      if (raw) return JSON.parse(raw) as CoffeeWorkspaceState;
    }
  } catch {
    // ignore corrupted fallback
  }
  return null;
}

export async function saveWorkspaceState(state: CoffeeWorkspaceState): Promise<void> {
  try {
    const db = await openIDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      store.put(state, STATE_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    try {
      if (typeof localStorage !== "undefined") {
        localStorage.setItem(FALLBACK_LS_KEY, JSON.stringify(state));
      }
    } catch {
      // storage full
    }
  }

  // Notify sibling browser tabs
  try {
    if (typeof BroadcastChannel !== "undefined") {
      const ch = new BroadcastChannel(CHANNEL_NAME);
      ch.postMessage({ type: "STATE_UPDATED", updatedAt: state.updatedAt });
      ch.close();
    }
  } catch {
    // BroadcastChannel unavailable
  }
}

export function subscribeCrossTab(onRemoteUpdate: () => void): () => void {
  if (typeof BroadcastChannel === "undefined") return () => {};
  try {
    const ch = new BroadcastChannel(CHANNEL_NAME);
    ch.onmessage = (ev) => {
      if (ev.data?.type === "STATE_UPDATED") {
        onRemoteUpdate();
      }
    };
    return () => ch.close();
  } catch {
    return () => {};
  }
}

// ============================================================================
// BYOK SECRETS (STRICTLY ISOLATED FROM WORKSPACE BACKUPS!)
// ============================================================================
export function loadLocalSecrets(): LocalSecretsConfig {
  try {
    if (typeof localStorage === "undefined") return { ...DEFAULT_SECRETS };
    const raw = localStorage.getItem(SECRETS_LS_KEY);
    if (!raw) return { ...DEFAULT_SECRETS };
    return { ...DEFAULT_SECRETS, ...(JSON.parse(raw) as Partial<LocalSecretsConfig>) };
  } catch {
    return { ...DEFAULT_SECRETS };
  }
}

export function saveLocalSecrets(secrets: LocalSecretsConfig): void {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(SECRETS_LS_KEY, JSON.stringify(secrets));
    }
  } catch {
    // ignore
  }
}

export function clearLocalSecrets(): void {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.removeItem(SECRETS_LS_KEY);
    }
  } catch {
    // ignore
  }
}

// ============================================================================
// SHA-256 VERIFIED BACKUP EXPORT & IMPORT (NEVER EXPORTS SECRETS!)
// ============================================================================
export async function createBackupEnvelope(
  state: CoffeeWorkspaceState,
  note = "Backup manual"
): Promise<BackupEnvelope> {
  const canonical = JSON.stringify(state);
  const hash = await sha256Hex(canonical);
  return {
    app: "coffee-leblanc-web",
    schemaVersion: state.schemaVersion,
    exportedAt: new Date().toISOString(),
    note: note.slice(0, 200),
    sha256: hash,
    state,
  };
}

export async function verifyBackupJson(rawJson: string): Promise<{
  ok: boolean;
  error?: string;
  envelope?: BackupEnvelope;
  counts?: {
    tarefas: number;
    eventos: number;
    materias: number;
    transacoes: number;
    projetosHideout: number;
  };
}> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: "Arquivo JSON inválido ou corrompido." };
  }

  if (!parsed || typeof parsed !== "object") {
    return { ok: false, error: "Estrutura de backup inválida." };
  }

  const env = parsed as Partial<BackupEnvelope>;
  if (env.app !== "coffee-leblanc-web" || !env.state || typeof env.state !== "object") {
    return { ok: false, error: "Este arquivo não é um backup válido do Coffee LeBlanc Web." };
  }

  const computedHash = await sha256Hex(JSON.stringify(env.state));
  if (env.sha256 && env.sha256 !== computedHash) {
    return {
      ok: false,
      error: "Falha na verificação de integridade (SHA-256 não confere). O arquivo pode ter sido alterado.",
    };
  }

  const st = env.state as CoffeeWorkspaceState;
  return {
    ok: true,
    envelope: env as BackupEnvelope,
    counts: {
      tarefas: Array.isArray(st.tarefas) ? st.tarefas.length : 0,
      eventos: Array.isArray(st.eventos) ? st.eventos.length : 0,
      materias: Array.isArray(st.materias) ? st.materias.length : 0,
      transacoes: Array.isArray(st.transacoes) ? st.transacoes.length : 0,
      projetosHideout: Array.isArray(st.projetosHideout) ? st.projetosHideout.length : 0,
    },
  };
}
