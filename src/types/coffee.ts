export type PaletteKey =
  | "floresta"
  | "noite"
  | "aurora"
  | "outono"
  | "poente"
  | "grafite";

export type TextSizeKey = "p" | "m" | "g";

export interface AppearanceConfig {
  paleta: PaletteKey;
  texto: TextSizeKey;
  animacoes: boolean;
  customAccent?: string;
  customBg?: string;
  customSurface?: string;
  customBorder?: string;
}

export interface UserProfile {
  nome: string;
  subtitulo: string;
  avatarDataUrl?: string;
}

export type HubConsumerId = "ia_central" | "deadline" | "calling_card" | "hideout";

export type HubResourceId =
  | "calling_card.tarefas"
  | "calling_card.agenda"
  | "calling_card.carreira"
  | "deadline.universidade"
  | "deadline.metas"
  | "deadline.rotinas"
  | "deadline.financas_resumo"
  | "deadline.financas_detalhe"
  | "hideout.projetos";

export type HubPermissions = Record<HubConsumerId, HubResourceId[]>;

export interface AuditEntry {
  id: string;
  criadoEm: string;
  modulo: string;
  acao: string;
  origem: string;
  detalhes: string;
  resultado: "ok" | "aviso" | "bloqueado";
}

export type TaskPriority = "alta" | "media" | "baixa";
export type TaskStatus = "A fazer" | "Em andamento" | "Aguardando" | "Concluída";

export interface Tarefa {
  id: string;
  titulo: string;
  descricao: string;
  prazo: string;
  prioridade: TaskPriority;
  status: TaskStatus;
  projeto: string;
  categoria: string;
  duracaoMin: number;
  origem: string;
  concluidoEm?: string;
  criadoEm: string;
}

export interface EventoAgenda {
  id: string;
  titulo: string;
  descricao: string;
  inicio: string;
  fim: string;
  diaInteiro: boolean;
  tipo: "reuniao" | "foco" | "pessoal" | "entrega" | "outro";
  local: string;
  recorrencia: "nenhuma" | "diaria" | "semanal" | "mensal";
  origem: string;
}

export interface AtaReuniao {
  id: string;
  titulo: string;
  data: string;
  objetivo: string;
  participantes: string;
  topicos: string;
  decisoes: string;
  encaminhamentos: string;
  proximaReuniao: string;
  status: "rascunho" | "finalizada";
}

export type CandidaturaEtapa =
  | "Salva"
  | "Aplicada"
  | "Entrevista"
  | "Desafio"
  | "Proposta"
  | "Encerrada";

export interface Candidatura {
  id: string;
  empresa: string;
  vaga: string;
  etapa: CandidaturaEtapa;
  data: string;
  prazo: string;
  contato: string;
  url: string;
  salario: string;
  notas: string;
  criadoEm: string;
}

export interface VagaAnalise {
  aderencia: number;
  requisitos: string[];
  beneficios: string[];
  lacunas: string[];
  resumo: string;
  geradaPor: "regras_locais" | "ia_generativa";
}

export interface VagaDescoberta {
  id: string;
  fonte: "remotive" | "arbeitnow" | "adzuna" | "manual";
  titulo: string;
  empresa: string;
  local: string;
  remoto: boolean;
  url: string;
  descricao: string;
  salario: string;
  publicadoEm: string;
  status: "nova" | "interessante" | "descartada" | "candidatado";
  analise?: VagaAnalise;
}

export interface PerfilCurriculo {
  nomeCompleto: string;
  cargoAlvo: string;
  email: string;
  localizacao: string;
  links: string;
  resumo: string;
  habilidades: string;
  experiencias: string;
  formacao: string;
  idiomas: string;
}

export interface CurriculoGerado {
  id: string;
  titulo: string;
  vagaAlvo: string;
  conteudoMd: string;
  criadoEm: string;
  padrao: boolean;
}

export type FollowupPlatform = "slack" | "whatsapp" | "gmail" | "email" | "discord";

export interface FollowupMessage {
  id: string;
  plataforma: FollowupPlatform;
  destino: string;
  tipoDestino: "pessoa" | "grupo" | "canal";
  assunto: string;
  texto: string;
  agendadoPara: string;
  repetir: "nenhuma" | "diaria" | "semanal" | "mensal";
  status: "rascunho" | "agendada" | "enviada" | "cancelada";
  confirmada: boolean;
  notificadoEm?: string;
  criadoEm: string;
}

export type AiActionType =
  | "criar_tarefa"
  | "adiar_tarefa"
  | "criar_evento"
  | "criar_transacao_pendente"
  | "definir_orcamento_categoria";

export type AiActionSensitivity = "normal" | "compromisso" | "financeiro";

export interface AiRecommendation {
  id: string;
  titulo: string;
  motivo: string;
  prioridade: "alta" | "media" | "baixa";
  geradaPor: "regras_locais" | "ia_generativa";
  provedor?: string;
  status: "pendente" | "aceita" | "rejeitada";
  sensibilidade: AiActionSensitivity;
  acao?: {
    tipo: AiActionType;
    payload: Record<string, string | number>;
  };
  criadoEm: string;
}

export interface AiChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  source: "regras_locais" | "ia_generativa" | "usuario";
  criadoEm: string;
}

export interface MetaPessoal {
  id: string;
  titulo: string;
  descricao: string;
  categoria: string;
  horizonte: "curto" | "medio" | "longo";
  prazo: string;
  progresso: number;
  status: "ativa" | "concluida" | "pausada";
}

export interface ProjetoPessoal {
  id: string;
  titulo: string;
  descricao: string;
  status: "planejando" | "ativo" | "pausado" | "concluido";
  proximoPasso: string;
  prazo: string;
}

export interface DiarioEntry {
  id: string;
  data: string;
  humor: "otimo" | "bem" | "neutro" | "cansado" | "dificil";
  titulo: string;
  texto: string;
  tags: string;
}

export interface BibliotecaItem {
  id: string;
  titulo: string;
  autor: string;
  tipo: "livro" | "artigo" | "video" | "curso" | "link";
  status: "quero_ver" | "em_andamento" | "concluido";
  url: string;
  nota: number;
  anotacoes: string;
}

export interface Contato {
  id: string;
  nome: string;
  relacao: string;
  email: string;
  telefone: string;
  aniversario: string;
  notas: string;
}

export interface MemoriaItem {
  id: string;
  titulo: string;
  data: string;
  descricao: string;
  imagemUrl: string;
  local: string;
}

export interface Flashcard {
  id: string;
  disciplina: string;
  assunto: string;
  frente: string;
  verso: string;
  proximaRevisao: string;
  intervalo: number;
  facilidade: number;
  repeticoes: number;
}

export interface Habito {
  id: string;
  titulo: string;
  categoria: string;
  frequencia: "diario" | "dias_uteis" | "semanal";
  ativo: boolean;
  historicoDatas: string[];
}

export interface NotaRapida {
  id: string;
  titulo: string;
  conteudo: string;
  atualizadoEm: string;
}

export interface AvaliacaoUni {
  id: string;
  nome: string;
  peso: number;
  nota: number | null;
}

export interface SemestreUni {
  id: string;
  nome: string;
  ativo: boolean;
}

export interface MateriaUni {
  id: string;
  semestreId: string;
  nome: string;
  codigo: string;
  professor: string;
  local: string;
  horario: string;
  cor: string;
  carga: number;
  horasAula: number;
  concluida: boolean;
  notaFinal: number | null;
  avaliacoes: AvaliacaoUni[];
}

export interface PastaUni {
  id: string;
  materiaId: string;
  nome: string;
}

export interface PaginaUni {
  id: string;
  materiaId: string;
  pastaId: string;
  titulo: string;
  conteudoHtml: string;
  atualizadoEm: string;
}

export type EventoUniTipo = "prova" | "trabalho" | "falta" | "presenca" | "estudo" | "outro";

export interface EventoUni {
  id: string;
  materiaId: string;
  titulo: string;
  tipo: EventoUniTipo;
  data: string;
  hora: string;
  notas: string;
}

export interface UniConfig {
  curso: string;
  instituicao: string;
  mediaMinima: number;
  notaMaxima: number;
  limiteFaltasPct: number;
}

export interface Transacao {
  id: string;
  descricao: string;
  valor: number;
  data: string;
  categoria: string;
  tipo: "receita" | "despesa";
  status: "confirmada" | "revisar";
  recorrente: boolean;
  observacao: string;
  origem: string;
}

export interface Orcamento {
  id: string;
  categoria: string;
  periodo: string;
  planejado: number;
}

export interface PatrimonioItem {
  id: string;
  tipo: "conta" | "investimento" | "bem" | "divida";
  nome: string;
  valor: number;
  instituicao: string;
  atualizadoEm: string;
}

export interface MetaEconomia {
  id: string;
  nome: string;
  valorAlvo: number;
  valorAtual: number;
  prazo: string;
}

export interface RecorrenciaFin {
  id: string;
  descricao: string;
  valor: number;
  diaMes: number;
  categoria: string;
  tipo: "receita" | "despesa";
  ativa: boolean;
}

export interface TempoRegistro {
  id: string;
  atividade: string;
  categoria: string;
  planejadoMin: number;
  minutos: number;
  data: string;
  manual: boolean;
}

export interface TempoAtivo {
  id: string;
  atividade: string;
  categoria: string;
  planejadoMin: number;
  inicioIso: string;
  modo?: "cronometro" | "pomodoro";
}

export interface MoldeHideout {
  chave: string;
  nome: string;
  regras: string;
}

export interface VersaoTexto {
  id: string;
  criadoEm: string;
  roteiro: string;
  narracao: string;
  thumbnailPrompt: string;
}

export interface CenaHideout {
  id: string;
  ordem: number;
  nome: string;
  descricaoVisual: string;
  duracaoSeg: number | null;
  zoomSuave: boolean;
  transicao: "corte" | "fade" | "escurecer";
  mediaDataUrl?: string;
  mediaType?: "image" | "video";
}

export interface CapaConfig {
  titulo: string;
  posicao: "topo" | "meio" | "baixo";
  tamanho: number;
  corTexto: string;
  fundoCor1: string;
  fundoCor2: string;
  brilho: number;
  contraste: number;
  saturacao: number;
  espelhar: boolean;
  imagemDataUrl?: string;
}

export interface HideoutProject {
  id: string;
  slug: string;
  tema: string;
  tipo: "video" | "roteiro" | "thumb";
  formato: "16:9" | "9:16";
  duracaoAlvo: string;
  moldeChave: string;
  instrucoes: string;
  roteiro: string;
  narracao: string;
  thumbnailPrompt: string;
  audioDataUrl?: string;
  audioName?: string;
  cenas: CenaHideout[];
  capa: CapaConfig;
  historico: VersaoTexto[];
  status: "ideia" | "roteiro" | "producao" | "pronto";
  naLixeira: boolean;
  criadoEm: string;
  atualizadoEm: string;
}

export type AiProviderKey = "auto" | "gemini" | "openai" | "anthropic";

export interface LocalSecretsConfig {
  iaHabilitada: boolean;
  provedorEscolhido: AiProviderKey;
  geminiKey: string;
  geminiModel: string;
  openaiKey: string;
  openaiModel: string;
  anthropicKey: string;
  anthropicModel: string;
  slackWebhook: string;
  discordWebhook: string;
  autoSyncCloud: boolean;
}

export interface CoffeeWorkspaceState {
  schemaVersion: number;
  onboardingDone: boolean;
  updatedAt: string;
  profile: UserProfile;
  appearance: AppearanceConfig;
  hubPermissions: HubPermissions;
  auditoria: AuditEntry[];
  tarefas: Tarefa[];
  eventos: EventoAgenda[];
  atas: AtaReuniao[];
  candidaturas: Candidatura[];
  vagas: VagaDescoberta[];
  perfilCurriculo: PerfilCurriculo;
  curriculos: CurriculoGerado[];
  followups: FollowupMessage[];
  iaRecomendacoes: AiRecommendation[];
  iaChat: AiChatMessage[];
  metas: MetaPessoal[];
  projetosPessoais: ProjetoPessoal[];
  diario: DiarioEntry[];
  biblioteca: BibliotecaItem[];
  contatos: Contato[];
  memorias: MemoriaItem[];
  flashcards: Flashcard[];
  habitos: Habito[];
  notasRapidas: NotaRapida[];
  uniConfig: UniConfig;
  semestres: SemestreUni[];
  materias: MateriaUni[];
  pastasUni: PastaUni[];
  paginasUni: PaginaUni[];
  eventosUni: EventoUni[];
  transacoes: Transacao[];
  orcamentos: Orcamento[];
  patrimonio: PatrimonioItem[];
  metasEconomia: MetaEconomia[];
  recorrencias: RecorrenciaFin[];
  tempoRegistros: TempoRegistro[];
  tempoAtivo: TempoAtivo | null;
  moldes: MoldeHideout[];
  projetosHideout: HideoutProject[];
}

export interface BackupEnvelope {
  app: "coffee-leblanc-web";
  schemaVersion: number;
  exportedAt: string;
  note: string;
  sha256: string;
  state: CoffeeWorkspaceState;
}
