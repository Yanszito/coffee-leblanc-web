import type {
  AiActionSensitivity,
  AiRecommendation,
  CoffeeWorkspaceState,
  Flashcard,
  HubConsumerId,
  HubResourceId,
  MateriaUni,
  VagaAnalise,
} from "@/types/coffee";
import { addDaysISO, formatBRL, monthISO, nowISO, todayISO, uid } from "@/lib/utils";

export const HUB_RESOURCES_META: Record<
  HubResourceId,
  { modulo: string; label: string; sensivel: boolean }
> = {
  "calling_card.tarefas": {
    modulo: "Calling Card",
    label: "Tarefas e prazos",
    sensivel: false,
  },
  "calling_card.agenda": {
    modulo: "Calling Card",
    label: "Compromissos e agenda",
    sensivel: false,
  },
  "calling_card.carreira": {
    modulo: "Calling Card",
    label: "Candidaturas e follow-ups",
    sensivel: false,
  },
  "deadline.universidade": {
    modulo: "Deadline",
    label: "Matérias, provas, trabalhos e faltas",
    sensivel: false,
  },
  "deadline.metas": {
    modulo: "Deadline",
    label: "Metas e projetos pessoais",
    sensivel: false,
  },
  "deadline.rotinas": {
    modulo: "Deadline",
    label: "Rotinas e hábitos",
    sensivel: false,
  },
  "deadline.financas_resumo": {
    modulo: "Deadline",
    label: "Totais financeiros do mês (sem lançamentos individuais)",
    sensivel: true,
  },
  "deadline.financas_detalhe": {
    modulo: "Deadline",
    label: "Lançamentos financeiros individuais",
    sensivel: true,
  },
  "hideout.projetos": {
    modulo: "Hideout",
    label: "Projetos de vídeo e etapas pendentes",
    sensivel: false,
  },
};

export const HUB_CONSUMERS_META: Record<HubConsumerId, string> = {
  ia_central: "Inteligência Central (Assistente)",
  deadline: "Deadline (Resumo e Plano de Ação)",
  calling_card: "Calling Card (Operações)",
  hideout: "Hideout (Estúdio)",
};

export function hasHubPermission(
  state: CoffeeWorkspaceState,
  consumer: HubConsumerId,
  resource: HubResourceId
): boolean {
  return (state.hubPermissions[consumer] || []).includes(resource);
}

// ============================================================================
// UNIVERSITY CALCULATIONS (IRA, Weighted Average, Needed Grade, Attendance)
// ============================================================================
export function calcMateriaMetrics(
  materia: MateriaUni,
  mediaMinima: number,
  notaMaxima: number,
  faltasCount: number,
  limiteFaltasPct: number
) {
  const totalPeso = materia.avaliacoes.reduce((acc, a) => acc + (a.peso || 0), 0);
  const avaliadas = materia.avaliacoes.filter((a) => a.nota !== null);
  const pesoAvaliado = avaliadas.reduce((acc, a) => acc + (a.peso || 0), 0);
  const somaPonderada = avaliadas.reduce(
    (acc, a) => acc + (a.nota || 0) * (a.peso || 0),
    0
  );

  const mediaParcial =
    pesoAvaliado > 0 ? Number((somaPonderada / pesoAvaliado).toFixed(2)) : null;

  const pesoRestante = Math.max(0, totalPeso - pesoAvaliado);
  let faltaTirar: number | null = null;
  if (pesoRestante > 0 && totalPeso > 0) {
    const necessario = (mediaMinima * totalPeso - somaPonderada) / pesoRestante;
    faltaTirar = Number(Math.max(0, necessario).toFixed(2));
  }

  const notaEfetiva =
    materia.notaFinal !== null
      ? materia.notaFinal
      : pesoRestante === 0 && mediaParcial !== null
      ? mediaParcial
      : null;

  const totalAulas = Math.max(1, Math.round(materia.carga / Math.max(1, materia.horasAula)));
  const maxFaltas = Math.floor((totalAulas * limiteFaltasPct) / 100);
  const faltasPct = Math.round((faltasCount / totalAulas) * 100);
  const alertaFaltas = faltasCount > maxFaltas * 0.75 && faltasCount > 0;

  return {
    mediaParcial,
    notaEfetiva,
    faltaTirar,
    impossivelPassar: faltaTirar !== null && faltaTirar > notaMaxima,
    totalAulas,
    maxFaltas,
    faltasPct,
    alertaFaltas,
  };
}

export function calcIRA(state: CoffeeWorkspaceState): number | null {
  let num = 0;
  let den = 0;
  for (const m of state.materias) {
    const metrics = calcMateriaMetrics(
      m,
      state.uniConfig.mediaMinima,
      state.uniConfig.notaMaxima,
      0,
      state.uniConfig.limiteFaltasPct
    );
    const nota = m.concluida ? (m.notaFinal ?? metrics.mediaParcial) : metrics.notaEfetiva;
    if (nota !== null && m.carga > 0) {
      num += nota * m.carga;
      den += m.carga;
    }
  }
  return den > 0 ? Number((num / den).toFixed(2)) : null;
}

// ============================================================================
// SPACED REPETITION SM-2 FOR FLASHCARDS
// ============================================================================
export type FlashcardGrade = "errei" | "dificil" | "lembrei" | "facil";

export function reviewFlashcardSM2(
  card: Flashcard,
  grade: FlashcardGrade
): Flashcard {
  const qualityMap: Record<FlashcardGrade, number> = {
    errei: 1,
    dificil: 3,
    lembrei: 4,
    facil: 5,
  };
  const q = qualityMap[grade];
  let reps = card.repeticoes;
  let interval = card.intervalo;
  let ease = card.facilidade || 2.5;

  if (q < 3) {
    reps = 0;
    interval = 1;
  } else {
    if (reps === 0) interval = 1;
    else if (reps === 1) interval = 6;
    else interval = Math.round(interval * ease);
    if (grade === "facil") interval = Math.round(interval * 1.3);
    if (grade === "dificil") interval = Math.max(1, Math.round(interval * 0.8));
    reps += 1;
  }

  ease = Math.max(1.3, Number((ease + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))).toFixed(2)));
  return {
    ...card,
    repeticoes: reps,
    intervalo: interval,
    facilidade: ease,
    proximaRevisao: addDaysISO(todayISO(), interval),
  };
}

// ============================================================================
// CONSOLIDATED CONTEXT (Respects Hub Permissions!)
// ============================================================================
export function buildConsolidatedContext(
  state: CoffeeWorkspaceState,
  consumer: HubConsumerId
) {
  const today = todayISO();
  const ym = monthISO();
  const in7Days = addDaysISO(today, 7);
  const allowed = (r: HubResourceId) => hasHubPermission(state, consumer, r);

  const fontesLidas: HubResourceId[] = [];
  const fontesOmitidas: HubResourceId[] = [];
  const check = (r: HubResourceId) => {
    if (allowed(r)) {
      fontesLidas.push(r);
      return true;
    }
    fontesOmitidas.push(r);
    return false;
  };

  const tarefasAbertas = check("calling_card.tarefas")
    ? state.tarefas.filter((t) => t.status !== "Concluída")
    : [];
  const atrasadas = tarefasAbertas.filter((t) => t.prazo && t.prazo < today);
  const tarefasHoje = tarefasAbertas.filter((t) => t.prazo === today);
  const tarefasProximas = tarefasAbertas.filter(
    (t) => t.prazo && t.prazo > today && t.prazo <= in7Days
  );

  const compromissosProximos = check("calling_card.agenda")
    ? state.eventos
        .filter((e) => e.inicio.slice(0, 10) >= today && e.inicio.slice(0, 10) <= in7Days)
        .sort((a, b) => a.inicio.localeCompare(b.inicio))
    : [];

  const candidaturasAtivas = check("calling_card.carreira")
    ? state.candidaturas.filter((c) => c.etapa !== "Encerrada")
    : [];

  const uniOk = check("deadline.universidade");
  const prazosAcademicos = uniOk
    ? state.eventosUni
        .filter(
          (e) =>
            (e.tipo === "prova" || e.tipo === "trabalho") &&
            e.data >= today &&
            e.data <= in7Days
        )
        .sort((a, b) => a.data.localeCompare(b.data))
    : [];
  const iraParcial = uniOk ? calcIRA(state) : null;

  const metasAtivas = check("deadline.metas")
    ? state.metas.filter((m) => m.status === "ativa")
    : [];

  const rotinasOk = check("deadline.rotinas");
  const habitosAtivos = rotinasOk ? state.habitos.filter((h) => h.ativo) : [];
  const habitosFeitosHoje = habitosAtivos.filter((h) =>
    h.historicoDatas.includes(today)
  ).length;

  const finResumoOk = check("deadline.financas_resumo");
  const finDetalheOk = check("deadline.financas_detalhe");
  const txMes = state.transacoes.filter((t) => t.data.startsWith(ym));
  const confirmadas = txMes.filter((t) => t.status === "confirmada");
  const emRevisao = txMes.filter((t) => t.status === "revisar");
  const receitasMes = confirmadas
    .filter((t) => t.tipo === "receita")
    .reduce((s, t) => s + t.valor, 0);
  const despesasMes = confirmadas
    .filter((t) => t.tipo === "despesa")
    .reduce((s, t) => s + t.valor, 0);
  const orcamentoTotal = state.orcamentos
    .filter((o) => o.periodo === ym)
    .reduce((s, o) => s + o.planejado, 0);

  const financasResumo = finResumoOk
    ? {
        mes: ym,
        receitasConfirmadas: Number(receitasMes.toFixed(2)),
        despesasConfirmadas: Number(despesasMes.toFixed(2)),
        resultadoDosLancamentos: Number((receitasMes - despesasMes).toFixed(2)),
        orcamentoMensal: Number(orcamentoTotal.toFixed(2)),
        usoOrcamentoPct:
          orcamentoTotal > 0 ? Math.round((despesasMes / orcamentoTotal) * 100) : null,
        pendentesRevisao: emRevisao.length,
        detalhesIncluidos: finDetalheOk ? confirmadas.slice(0, 12) : undefined,
      }
    : null;

  const projetosHideoutAtivos = check("hideout.projetos")
    ? state.projetosHideout.filter((p) => !p.naLixeira && p.status !== "pronto")
    : [];

  const flashcardsHoje = state.flashcards.filter((f) => f.proximaRevisao <= today).length;

  return {
    dataReferencia: today,
    fontesLidas,
    fontesOmitidas,
    atrasadas,
    tarefasHoje,
    tarefasProximas,
    compromissosProximos,
    candidaturasAtivas,
    prazosAcademicos,
    iraParcial,
    metasAtivas,
    habitos: {
      ativos: habitosAtivos.length,
      feitosHoje: habitosFeitosHoje,
      pctHoje:
        habitosAtivos.length > 0
          ? Math.round((habitosFeitosHoje / habitosAtivos.length) * 100)
          : 0,
    },
    financasResumo,
    projetosHideoutAtivos,
    flashcardsHoje,
  };
}

// ============================================================================
// DETERMINISTIC LOCAL ACTION PLAN & RECOMMENDATIONS (ZERO-KEY HONEST ENGINE)
// ============================================================================
export function generateLocalRecommendations(
  state: CoffeeWorkspaceState
): AiRecommendation[] {
  const ctx = buildConsolidatedContext(state, "ia_central");
  const recs: AiRecommendation[] = [];
  const now = nowISO();

  if (ctx.atrasadas.length > 0) {
    const first = ctx.atrasadas[0];
    recs.push({
      id: uid("rec"),
      titulo: `Reagendar ou resolver tarefa atrasada: "${first.titulo}"`,
      motivo: `Você tem ${ctx.atrasadas.length} tarefa(s) com prazo vencido. Trazer "${first.titulo}" para hoje evita acúmulo no Calling Card.`,
      prioridade: "alta",
      geradaPor: "regras_locais",
      status: "pendente",
      sensibilidade: "normal",
      acao: {
        tipo: "adiar_tarefa",
        payload: { tarefaId: first.id, novoPrazo: ctx.dataReferencia },
      },
      criadoEm: now,
    });
  }

  if (ctx.prazosAcademicos.length > 0) {
    const prox = ctx.prazosAcademicos[0];
    const materia = state.materias.find((m) => m.id === prox.materiaId);
    recs.push({
      id: uid("rec"),
      titulo: `Reservar bloco de revisão para ${prox.titulo}`,
      motivo: `Prazo acadêmico em ${prox.data}${materia ? ` (${materia.nome})` : ""}. Criar um bloco de foco na agenda protege seu IRA.`,
      prioridade: "alta",
      geradaPor: "regras_locais",
      status: "pendente",
      sensibilidade: "compromisso",
      acao: {
        tipo: "criar_evento",
        payload: {
          titulo: `Revisão: ${prox.titulo}`,
          inicio: `${ctx.dataReferencia}T20:00`,
          fim: `${ctx.dataReferencia}T21:00`,
          tipo: "foco",
        },
      },
      criadoEm: now,
    });
  }

  if (ctx.financasResumo && ctx.financasResumo.pendentesRevisao > 0) {
    recs.push({
      id: uid("rec"),
      titulo: `Revisar ${ctx.financasResumo.pendentesRevisao} lançamento(s) pendente(s) em Finanças`,
      motivo:
        "Lançamentos marcados como 'revisar' ficam fora dos totais confirmados do mês para manter a honestidade do resultado.",
      prioridade: "media",
      geradaPor: "regras_locais",
      status: "pendente",
      sensibilidade: "normal",
      acao: {
        tipo: "criar_tarefa",
        payload: {
          titulo: "Conferir lançamentos em revisão no Deadline > Finanças",
          prazo: ctx.dataReferencia,
          prioridade: "media",
          projeto: "Finanças",
        },
      },
      criadoEm: now,
    });
  }

  if (
    ctx.financasResumo &&
    ctx.financasResumo.usoOrcamentoPct !== null &&
    ctx.financasResumo.usoOrcamentoPct >= 80
  ) {
    recs.push({
      id: uid("rec"),
      titulo: `Atenção ao orçamento mensal (${ctx.financasResumo.usoOrcamentoPct}% utilizado)`,
      motivo: `Despesas confirmadas em ${formatBRL(ctx.financasResumo.despesasConfirmadas)} contra orçamento de ${formatBRL(ctx.financasResumo.orcamentoMensal)}.`,
      prioridade: "alta",
      geradaPor: "regras_locais",
      status: "pendente",
      sensibilidade: "financeiro",
      criadoEm: now,
    });
  }

  if (ctx.flashcardsHoje > 0 && recs.length < 4) {
    recs.push({
      id: uid("rec"),
      titulo: `Revisar ${ctx.flashcardsHoje} flashcard(s) vencido(s) hoje`,
      motivo:
        "A revisão espaçada SM-2 funciona melhor em sessões curtas diárias (5–15 min).",
      prioridade: "media",
      geradaPor: "regras_locais",
      status: "pendente",
      sensibilidade: "normal",
      acao: {
        tipo: "criar_tarefa",
        payload: {
          titulo: `Sessão de flashcards (${ctx.flashcardsHoje} cards)`,
          prazo: ctx.dataReferencia,
          prioridade: "baixa",
          projeto: "Estudos",
        },
      },
      criadoEm: now,
    });
  }

  if (recs.length === 0) {
    recs.push({
      id: uid("rec"),
      titulo: "Dia equilibrado — definir 1 prioridade principal",
      motivo:
        "Não há tarefas atrasadas nem alertas críticos nos módulos autorizados. Que tal escolher uma meta ativa ou projeto do Hideout para avançar hoje?",
      prioridade: "baixa",
      geradaPor: "regras_locais",
      status: "pendente",
      sensibilidade: "normal",
      criadoEm: now,
    });
  }

  return recs.slice(0, 4);
}

export function generateLocalChatReply(
  question: string,
  state: CoffeeWorkspaceState
): string {
  const q = question.toLowerCase();
  const ctx = buildConsolidatedContext(state, "ia_central");

  if (q.includes("finan") || q.includes("gast") || q.includes("orçamento") || q.includes("dinheiro")) {
    if (!ctx.financasResumo) {
      return "[Regras locais] O acesso a Finanças está desativado para a IA Central no Hub de Permissões (Ajustes > Hub).";
    }
    const f = ctx.financasResumo;
    return `[Regras locais · ${f.mes}] Receitas confirmadas: ${formatBRL(f.receitasConfirmadas)} | Despesas confirmadas: ${formatBRL(f.despesasConfirmadas)} | Resultado dos lançamentos (não é saldo bancário): ${formatBRL(f.resultadoDosLancamentos)}. Há ${f.pendentesRevisao} lançamento(s) aguardando revisão.`;
  }

  if (q.includes("univ") || q.includes("prova") || q.includes("ira") || q.includes("facul")) {
    const prox = ctx.prazosAcademicos
      .slice(0, 3)
      .map((e) => `• ${e.data}: ${e.titulo} (${e.tipo})`)
      .join("\n");
    return `[Regras locais · Universidade] IRA parcial calculado: ${ctx.iraParcial ?? "sem notas suficientes"}.\n${
      prox ? `Próximos prazos (7 dias):\n${prox}` : "Nenhum prazo acadêmico crítico nos próximos 7 dias."
    }`;
  }

  if (q.includes("carreira") || q.includes("vaga") || q.includes("entrevista")) {
    return `[Regras locais · Carreira] Você acompanha ${ctx.candidaturasAtivas.length} candidatura(s) ativa(s). ${
      ctx.candidaturasAtivas
        .slice(0, 3)
        .map((c) => `${c.empresa} (${c.etapa})`)
        .join(", ") || "Nenhuma cadastrada."
    }`;
  }

  return `[Regras locais · Resumo de hoje (${ctx.dataReferencia})]
• Tarefas atrasadas: ${ctx.atrasadas.length} | Para hoje: ${ctx.tarefasHoje.length}
• Compromissos próximos (7d): ${ctx.compromissosProximos.length}
• Prazos acadêmicos (7d): ${ctx.prazosAcademicos.length}
• Hábitos hoje: ${ctx.habitos.feitosHoje}/${ctx.habitos.ativos} (${ctx.habitos.pctHoje}%)
• Projetos ativos no Hideout: ${ctx.projetosHideoutAtivos.length}

Dica: pergunte sobre "finanças", "universidade", "carreira" ou configure uma chave BYOK (Gemini, OpenAI ou Anthropic) em Ajustes para respostas generativas.`;
}

// ============================================================================
// LOCAL JOB ANALYZER (HONEST RULES FALLBACK)
// ============================================================================
export function analyzeJobLocally(
  descricao: string,
  titulo: string,
  userSkillsCsv: string
): VagaAnalise {
  const corpus = `${titulo} ${descricao}`.toLowerCase();
  const skills = userSkillsCsv
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2);

  const knownTech = [
    "typescript",
    "javascript",
    "react",
    "next.js",
    "nextjs",
    "node",
    "python",
    "sql",
    "postgresql",
    "docker",
    "aws",
    "tailwind",
    "git",
    "graphql",
    "kubernetes",
    "go",
    "rust",
    "java",
    "figma",
  ];

  const detectedReqs = knownTech.filter((k) => corpus.includes(k));
  const matched = skills.filter((s) => corpus.includes(s.toLowerCase()));
  const lacunas = detectedReqs.filter(
    (req) => !skills.some((s) => s.toLowerCase().includes(req) || req.includes(s.toLowerCase()))
  );

  const benefitHints: [string, string][] = [
    ["remote", "Trabalho remoto"],
    ["remoto", "Trabalho remoto"],
    ["equity", "Participação / Equity"],
    ["health", "Plano de saúde"],
    ["saúde", "Plano de saúde"],
    ["flexible", "Horário flexível"],
    ["flexível", "Horário flexível"],
    ["pto", "Férias / PTO flexível"],
    ["learning", "Verba de estudos"],
  ];
  const beneficios = Array.from(
    new Set(benefitHints.filter(([k]) => corpus.includes(k)).map(([, label]) => label))
  );

  const baseScore =
    detectedReqs.length > 0
      ? Math.round((matched.length / Math.max(detectedReqs.length, 3)) * 100)
      : matched.length > 0
      ? 68
      : 45;
  const aderencia = Math.max(15, Math.min(98, baseScore));

  return {
    aderencia,
    requisitos: detectedReqs.length > 0 ? detectedReqs.slice(0, 8) : ["Leitura manual recomendada"],
    beneficios: beneficios.length > 0 ? beneficios : ["Não especificados claramente no anúncio"],
    lacunas: lacunas.slice(0, 5),
    resumo: `Análise por regras locais: ${matched.length} habilidade(s) do seu Perfil Mestre encontradas no anúncio.`,
    geradaPor: "regras_locais",
  };
}

export function sensitivityNotice(s: AiActionSensitivity): string | null {
  if (s === "compromisso") return "Ação sensível: altera sua agenda de compromissos.";
  if (s === "financeiro") return "Ação sensível: altera dados financeiros.";
  return null;
}
