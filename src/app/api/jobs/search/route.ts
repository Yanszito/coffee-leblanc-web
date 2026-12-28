import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const SearchSchema = z.object({
  cargo: z.string().trim().min(2).max(120),
  local: z.string().trim().max(80).optional().default(""),
  fontes: z
    .array(z.enum(["remotive", "arbeitnow", "adzuna"]))
    .optional()
    .default(["remotive", "arbeitnow"]),
});

interface RawJob {
  id: string;
  fonte: "remotive" | "arbeitnow" | "adzuna";
  titulo: string;
  empresa: string;
  local: string;
  remoto: boolean;
  url: string;
  descricao: string;
  salario: string;
  publicadoEm: string;
}

function stripHtml(html: string): string {
  return html
    .replace(/<br\s*\/?>|<\/p>|<\/li>|<\/h\d>/gi, "\n")
    .replace(/<li[^>]*>/gi, "• ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n\n")
    .trim()
    .slice(0, 6000);
}

async function fetchRemotive(cargo: string): Promise<RawJob[]> {
  const url = `https://remotive.com/api/remote-jobs?limit=25&search=${encodeURIComponent(cargo)}`;
  const res = await fetch(url, {
    headers: { "User-Agent": "CoffeeLeBlancWeb/1.0", Accept: "application/json" },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`Remotive HTTP ${res.status}`);
  const data = (await res.json()) as {
    jobs?: Array<{
      id?: number;
      title?: string;
      company_name?: string;
      candidate_required_location?: string;
      url?: string;
      description?: string;
      salary?: string;
      publication_date?: string;
    }>;
  };
  return (data.jobs || []).slice(0, 20).map((j) => ({
    id: `rem_${j.id || Math.random().toString(36).slice(2, 10)}`,
    fonte: "remotive",
    titulo: (j.title || "Vaga sem título").slice(0, 180),
    empresa: (j.company_name || "Empresa").slice(0, 140),
    local: (j.candidate_required_location || "Remoto").slice(0, 140),
    remoto: true,
    url: j.url || "",
    descricao: stripHtml(j.description || ""),
    salario: (j.salary || "").slice(0, 100),
    publicadoEm: (j.publication_date || "").slice(0, 10),
  }));
}

async function fetchArbeitnow(cargo: string): Promise<RawJob[]> {
  const res = await fetch("https://www.arbeitnow.com/api/job-board-api", {
    headers: { "User-Agent": "CoffeeLeBlancWeb/1.0", Accept: "application/json" },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`Arbeitnow HTTP ${res.status}`);
  const data = (await res.json()) as {
    data?: Array<{
      slug?: string;
      title?: string;
      company_name?: string;
      location?: string;
      remote?: boolean;
      url?: string;
      description?: string;
      tags?: string[];
      created_at?: number;
    }>;
  };
  const tokens = cargo
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length > 2);
  const filtered = (data.data || []).filter((j) => {
    if (tokens.length === 0) return true;
    const target = `${j.title || ""} ${(j.tags || []).join(" ")}`.toLowerCase();
    return tokens.some((tk) => target.includes(tk));
  });
  return filtered.slice(0, 20).map((j) => ({
    id: `arb_${(j.slug || Math.random().toString(36).slice(2, 10)).slice(0, 24)}`,
    fonte: "arbeitnow",
    titulo: (j.title || "Vaga sem título").slice(0, 180),
    empresa: (j.company_name || "Empresa").slice(0, 140),
    local: (j.location || "Remoto / Europa").slice(0, 140),
    remoto: Boolean(j.remote),
    url: j.url || "",
    descricao: stripHtml(j.description || ""),
    salario: "",
    publicadoEm: j.created_at
      ? new Date(j.created_at * 1000).toISOString().slice(0, 10)
      : "",
  }));
}

async function fetchAdzuna(cargo: string, local: string): Promise<RawJob[]> {
  const appId = process.env.ADZUNA_APP_ID?.trim();
  const appKey = process.env.ADZUNA_APP_KEY?.trim();
  if (!appId || !appKey) {
    throw new Error("Adzuna não configurada (.env ADZUNA_APP_ID / ADZUNA_APP_KEY).");
  }
  let url = `https://api.adzuna.com/v1/api/jobs/br/search/1?app_id=${encodeURIComponent(appId)}&app_key=${encodeURIComponent(appKey)}&results_per_page=20&what=${encodeURIComponent(cargo)}`;
  if (local) url += `&where=${encodeURIComponent(local)}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`Adzuna HTTP ${res.status}`);
  const data = (await res.json()) as {
    results?: Array<{
      id?: string;
      title?: string;
      company?: { display_name?: string };
      location?: { display_name?: string };
      redirect_url?: string;
      description?: string;
      salary_min?: number;
      salary_max?: number;
      created?: string;
    }>;
  };
  return (data.results || []).map((j) => ({
    id: `adz_${j.id || Math.random().toString(36).slice(2, 10)}`,
    fonte: "adzuna",
    titulo: stripHtml(j.title || "Vaga"),
    empresa: j.company?.display_name || "Empresa",
    local: j.location?.display_name || "Brasil",
    remoto: false,
    url: j.redirect_url || "",
    descricao: stripHtml(j.description || ""),
    salario: j.salary_min
      ? `R$ ${Math.round(j.salary_min).toLocaleString("pt-BR")}${
          j.salary_max ? ` – R$ ${Math.round(j.salary_max).toLocaleString("pt-BR")}` : ""
        }`
      : "",
    publicadoEm: (j.created || "").slice(0, 10),
  }));
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = SearchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Informe um cargo ou palavra-chave com pelo menos 2 caracteres." },
        { status: 400 }
      );
    }

    const { cargo, local, fontes } = parsed.data;
    const jobs: RawJob[] = [];
    const warnings: string[] = [];

    const tasks = fontes.map(async (src) => {
      try {
        if (src === "remotive") return await fetchRemotive(cargo);
        if (src === "arbeitnow") return await fetchArbeitnow(cargo);
        if (src === "adzuna") return await fetchAdzuna(cargo, local);
        return [];
      } catch (err) {
        warnings.push(
          `${src}: ${err instanceof Error ? err.message : "falha ao consultar fonte"}`
        );
        return [];
      }
    });

    const settled = await Promise.all(tasks);
    for (const batch of settled) jobs.push(...batch);

    return NextResponse.json({
      jobs,
      warnings,
      total: jobs.length,
    });
  } catch {
    return NextResponse.json(
      { error: "Não foi possível processar a busca de vagas." },
      { status: 500 }
    );
  }
}
