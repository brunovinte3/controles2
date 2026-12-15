import { NRCourse, EmployeeSituation, CourseStatusFilter } from './types';

export const IDENTIFICATION_COLUMNS = [
  { key: 'rowNumber', header: 'N°', aliases: ['N°', 'Nº', 'N', 'NO', 'NUMERO', 'ORDEM', 'ITEM'] },
  { key: 'situation', header: 'SITUAÇÃO', aliases: ['SITUAÇÃO', 'SITUACAO', 'STATUS'] },
  { key: 'registration', header: 'MATRICULA', aliases: ['MATRICULA', 'MATRÍCULA', 'REGISTRO', 'RE'] },
  { key: 'name', header: 'NOME', aliases: ['NOME', 'NOME COMPLETO', 'COLABORADOR', 'FUNCIONARIO'] },
  { key: 'role', header: 'FUNÇÃO', aliases: ['FUNÇÃO', 'FUNCAO', 'CARGO'] },
  { key: 'setor', header: 'SETOR', aliases: ['SETOR', 'DEPARTAMENTO', 'AREA'] },
  { key: 'company', header: 'EMPRESA', aliases: ['EMPRESA', 'UNIDADE'] },
] as const;

export const NR_COURSES: NRCourse[] = [
  {
    id: 'NR05',
    name: 'NR 05 - CIPA Urbana',
    validityYears: 1,
    workload: '20h',
    category: 'CIPA',
    description: 'Comissão Interna de Prevenção de Acidentes (CIPA Urbana). Foca na prevenção de acidentes e doenças decorrentes do trabalho.',
    aliases: ['NR05', 'NR 05', 'NR 05 - CIPA', 'CIPA', 'CIPA URBANA', 'NR05 CIPA']
  },
  {
    id: 'NR06',
    name: 'NR 06 - EPI',
    validityYears: null,
    workload: '4h',
    category: 'NR',
    description: 'Equipamento de Proteção Individual. Orientações sobre o uso, guarda e conservação de EPIs.',
    aliases: ['NR06', 'NR 06', 'EPI', 'NR06 EPI']
  },
  {
    id: 'NR10',
    name: 'NR 10 - Segurança em Eletricidade',
    validityYears: 2,
    workload: '40h',
    category: 'NR',
    description: 'Segurança em Instalações e Serviços em Eletricidade. Requisitos mínimos para segurança de trabalhadores.',
    aliases: ['NR10', 'NR 10', 'ELETRICA', 'ELÉTRICA', 'ELETRICIDADE', 'SEGURANCA EM ELETRICIDADE']
  },
  {
    id: 'NR11',
    name: 'NR 11 - Transporte/Movimentação',
    validityYears: 1,
    workload: '16h',
    category: 'NR',
    description: 'Transporte, Movimentação, Armazenagem e Manuseio de Materiais. Focado em operação e movimentação segura.',
    aliases: ['NR11', 'NR 11', 'TRANSPORTES', 'TRANSPORTE', 'MOVIMENTACAO', 'TRANSPORTE/MOVIMENTACAO']
  },
  {
    id: 'NR12',
    name: 'NR 12 - Máquinas e Equipamentos',
    validityYears: 2,
    workload: '16h',
    category: 'NR',
    description: 'Segurança no Trabalho em Máquinas e Equipamentos. Referências técnicas e medidas de proteção.',
    aliases: ['NR12', 'NR 12', 'MAQUINAS', 'MÁQUINAS', 'MAQUINAS E EQUIPAMENTOS']
  },
  {
    id: 'NR13CL',
    name: 'NR 13 - Caldeiras',
    validityYears: 1,
    workload: '40h',
    category: 'NR',
    description: 'Normas de segurança para operação e manutenção de caldeiras a vapor.',
    aliases: ['NR13CL', 'NR 13 CL', 'NR13 CL', 'NR 13 - CALDEIRAS', 'NR13 CALDEIRAS', 'CALDEIRAS', 'NR13-CL']
  },
  {
    id: 'NR13VP',
    name: 'NR 13 - Vasos de Pressão',
    validityYears: 1,
    workload: '40h',
    category: 'NR',
    description: 'Estabelece requisitos para a integridade estrutural de vasos de pressão e suas inspeções.',
    aliases: ['NR13VP', 'NR 13 VP', 'NR13 VP', 'NR 13 - VASOS DE PRESSÃO', 'NR13 VASOS DE PRESSAO', 'VASOS DE PRESSAO', 'NR13-VP']
  },
  {
    id: 'NR18',
    name: 'NR 18 - Construção Civil',
    validityYears: 2,
    workload: '4h a 16h',
    category: 'NR',
    description: 'Condições e Meio Ambiente de Trabalho na Indústria da Construção. Diretrizes de planejamento e organização.',
    aliases: ['NR18', 'NR 18', 'CONSTRUCAO', 'CONSTRUCAO CIVIL', 'CONSTRUÇÃO CIVIL']
  },
  {
    id: 'NR20',
    name: 'NR 20 - Inflamáveis e Combustíveis',
    validityYears: 1,
    workload: '8h a 32h',
    category: 'NR',
    description: 'Segurança e Saúde no Trabalho com Inflamáveis e Combustíveis.',
    aliases: ['NR20', 'NR 20', 'INFLAMAVEIS', 'INFLAMÁVEIS', 'INFLAMAVEIS E COMBUSTIVEIS']
  },
  {
    id: 'NR23',
    name: 'NR 23 - Brigada / Proteção contra Incêndios',
    validityYears: 1,
    workload: '8h',
    category: 'BRIGADA',
    description: 'Brigada Industrial / Proteção Contra Incêndios. Medidas de prevenção e procedimentos de emergência.',
    aliases: ['NR 23', 'NR23', 'NR 23 - INCÊNDIO', 'NR23 INCENDIO', 'BRIGADA', 'BRIGADA INDUSTRIAL', 'BRIGADA DE INCENDIO', 'NR23 INDUSTRIAL']
  },
  {
    id: 'NR23QC',
    name: 'NR 23 - Queima Controlada',
    validityYears: 1,
    workload: '8h',
    category: 'BRIGADA',
    description: 'Proteção Contra Incêndios em Atividades de Queima Controlada. Medidas preventivas, confecção de aceiros e combate seguro.',
    aliases: [
      'NR23 QUEIMA CONTROLADA',
      'NR 23 QUEIMA CONTROLADA',
      'NR23 - QUEIMA CONTROLADA',
      'NR 23 - QUEIMA CONTROLADA',
      'QUEIMA CONTROLADA',
      'NR23QC',
      'NR23_QC'
    ]
  },
  {
    id: 'NR23MEC',
    name: 'NR 23 - Mecanizada',
    validityYears: 1,
    workload: '8h',
    category: 'BRIGADA',
    description: 'Proteção Contra Incêndios com Operações Mecanizadas. Prevenção e combate com veículos pesados, tratores e implementos.',
    aliases: [
      'NR23 MECANIZADA',
      'NR 23 MECANIZADA',
      'NR23 - MECANIZADA',
      'NR 23 - MECANIZADA',
      'MECANIZADA',
      'BRIGADA MECANIZADA',
      'NR23MEC',
      'NR23_MEC'
    ]
  },
  {
    id: 'NR26',
    name: 'NR 26 - Sinalização de Segurança',
    validityYears: null,
    workload: '4h',
    category: 'NR',
    description: 'Sinalização de Segurança. Estabelece padrões de cores e avisos para identificar perigos no ambiente laboral.',
    aliases: ['NR26', 'NR 26', 'SINALIZACAO', 'SINALIZACAO DE SEGURANCA']
  },
  {
    id: 'NR315',
    name: 'NR 31.5 - CIPATR (CIPA Rural)',
    validityYears: 2,
    workload: '20h',
    category: 'CIPA',
    description: 'Comissão Interna de Prevenção de Acidentes do Trabalho Rural - CIPATR. Prevenção de acidentes e doenças no trabalho rural.',
    aliases: ['NR315', 'NR31.5', 'NR 31.5', 'NR31 5', 'CIPATR', 'CIPA RURAL', 'NR 31.5 CIPATR']
  },
  {
    id: 'NR317',
    name: 'NR 31.7 - Agrotóxicos',
    validityYears: 2,
    workload: '16h',
    category: 'NR',
    description: 'Agrotóxicos, Aditivos, Adjuvantes e Produtos Afins. Segurança e saúde no manuseio de agrotóxicos no trabalho rural.',
    aliases: ['NR317', 'NR31.7', 'NR 31.7', 'NR31 7', 'AGROTOXICOS', 'AGROTÓXICOS']
  },
  {
    id: 'NR3112',
    name: 'NR 31.12 - Máquinas Agrícolas',
    validityYears: 1,
    workload: '24h',
    category: 'NR',
    description: 'Segurança no Trabalho em Máquinas, Equipamentos e Implementos Agrícolas conforme NR-31.',
    aliases: ['NR3112', 'NR31.12', 'NR 31.12', 'NR31 12', 'MAQUINAS AGRICOLAS', 'MÁQUINAS AGRÍCOLAS']
  },
  {
    id: 'NR32',
    name: 'NR 32 - Serviços de Saúde',
    validityYears: 2,
    workload: '32h',
    category: 'NR',
    description: 'Segurança e Saúde no Trabalho em Serviços de Saúde. Foca em riscos biológicos, químicos e radiológicos.',
    aliases: ['NR32', 'NR 32', 'SAUDE', 'SAÚDE', 'SERVICOS DE SAUDE']
  },
  {
    id: 'NR33',
    name: 'NR 33 - Espaço Confinado',
    validityYears: 1,
    workload: '16h',
    category: 'NR',
    description: 'Segurança e Saúde nos Trabalhos em Espaços Confinados. Gestão de riscos e entrada.',
    aliases: ['NR33', 'NR 33', 'ESPACO CONFINADO', 'ESPAÇO CONFINADO']
  },
  {
    id: 'NR34',
    name: 'NR 34 - Trabalho a Quente / Naval',
    validityYears: 1,
    workload: '12h',
    category: 'NR',
    description: 'Condições e Meio Ambiente de Trabalho na Indústria da Construção e Reparação Naval (Foco em Trabalho a Quente).',
    aliases: ['NR34', 'NR 34', 'TRABALHO A QUENTE', 'NAVAL', 'TRABALHO A QUENTE / NAVAL']
  },
  {
    id: 'NR35',
    name: 'NR 35 - Trabalho em Altura',
    validityYears: 2,
    workload: '8h',
    category: 'NR',
    description: 'Trabalho em Altura. Requisitos para planejamento, organização e execução de serviços em altura.',
    aliases: ['NR35', 'NR 35', 'TRABALHO EM ALTURA', 'ALTURA']
  },
  {
    id: 'ROCADEIRA',
    name: 'Curso de Roçadeira',
    validityYears: 1,
    workload: '8h',
    category: 'EQUIPAMENTO',
    description: 'Treinamento de segurança na operação, manutenção preventiva e uso correto de EPIs para roçadeiras.',
    aliases: ['ROCADEIRA', 'ROÇADEIRA', 'CURSO DE ROCADEIRA', 'CURSO DE ROÇADEIRA']
  },
  {
    id: 'MOTOSERRA',
    name: 'Curso de Motoserra',
    validityYears: 2,
    workload: '16h',
    category: 'EQUIPAMENTO',
    description: 'Treinamento para operação segura de motosserra, atendendo aos requisitos de segurança e legislação florestal e ambiental.',
    aliases: ['MOTOSERRA', 'MOTOSSERRA', 'CURSO DE MOTOSERRA', 'CURSO DE MOTOSSERRA']
  },
  {
    id: 'EMPILHADEIRA',
    name: 'Curso de Empilhadeira',
    validityYears: 1,
    workload: '16h',
    category: 'EQUIPAMENTO',
    description: 'Treinamento para capacitação, movimentação segura e operação de empilhadeiras conforme a NR 11.',
    aliases: [
      'EMPILHADEIRA',
      'EMPILHADEIRAS',
      'EMPILHADERA',
      'CURSO DE EMPILHADEIRA',
      'CURSO EMPILHADEIRA',
      'OP EMPILHADEIRA',
      'OP. EMPILHADEIRA',
      'OPERADOR DE EMPILHADEIRA',
      'EMPILHADEIRA NR11',
      'NR11 EMPILHADEIRA',
      'NR 11 EMPILHADEIRA',
      'NR 11 - EMPILHADEIRA',
      'TREINAMENTO EMPILHADEIRA',
      'EMPILHADEIRA_NR11'
    ]
  },
  {
    id: 'MANIPULADORA',
    name: 'Curso de Manipuladora',
    validityYears: 1,
    workload: '16h',
    category: 'EQUIPAMENTO',
    description: 'Treinamento para capacitação, operação segura e movimentação de cargas com manipulador telescópico.',
    aliases: [
      'MANIPULADORA',
      'MANIPULADORAS',
      'MANIPULADOR',
      'CURSO DE MANIPULADORA',
      'CURSO MANIPULADORA',
      'CURSO DE MANIPULADOR',
      'MANIPULADOR TELESCOPICO',
      'MANIPULADORA TELESCOPICA',
      'OPERADOR DE MANIPULADORA',
      'OP MANIPULADORA',
      'OP. MANIPULADORA',
      'MANIPULADORA DE CARGAS',
      'MANIPULADORA DE MATERIAIS',
      'TREINAMENTO MANIPULADORA'
    ]
  },
  {
    id: 'CESTOAEREO',
    name: 'Curso de Cesto Aéreo',
    validityYears: 2,
    workload: '8h',
    category: 'EQUIPAMENTO',
    description: 'Treinamento de segurança para operação de plataformas de trabalho aéreo e cestos suspensos acoplados conforme as normas de segurança.',
    aliases: ['CESTOAEREO', 'CESTO AEREO', 'CESTO AÉREO', 'CESTO_AEREO', 'CURSO DE CESTO AEREO']
  },
  {
    id: 'ATR',
    name: 'Curso ATR',
    validityYears: 1,
    workload: '8h',
    category: 'OPERACIONAL',
    description: 'Capacitação técnica e autorização para atividades operacionais críticas e análise de tarefas de risco (ATR).',
    aliases: ['ATR', 'CURSO ATR', 'CURSO DE ATR', 'TREINAMENTO ATR']
  },
  {
    id: 'GUINDAUTO',
    name: 'Curso de Caminhão Guindauto',
    validityYears: 1,
    workload: '16h',
    category: 'EQUIPAMENTO',
    description: 'Treinamento para capacitação, patolamento, içamento e operação segura de caminhão guindauto (Munck) conforme NR 11 e NR 12.',
    aliases: [
      'CAMINHAO GUINDAUTO',
      'CAMINHÃO GUINDAUTO',
      'CAMINHAO - GUINDAUTO',
      'CAMINHÃO - GUINDAUTO',
      'CAMINHAO_GUINDAUTO',
      'CAMINHAOGUINDAUTO',
      'CURSO DE CAMINHAO GUINDAUTO',
      'CURSO DE CAMINHÃO GUINDAUTO',
      'CURSO CAMINHAO GUINDAUTO',
      'GUINDAUTO'
    ]
  },
  {
    id: 'CAMINHAO',
    name: 'Curso de Caminhão',
    validityYears: 1,
    workload: '16h',
    category: 'EQUIPAMENTO',
    description: 'Capacitação em direção defensiva, inspeção diária e operação segura de caminhões em áreas industriais e rurais.',
    aliases: [
      'CAMINHAO',
      'CAMINHÃO',
      'CURSO DE CAMINHAO',
      'CURSO DE CAMINHÃO',
      'CURSO CAMINHAO',
      'CAMINHAO OPERACIONAL'
    ]
  },
  {
    id: 'SUPERVISOR',
    name: 'Curso de Supervisor',
    validityYears: 2,
    workload: '40h',
    category: 'OPERACIONAL',
    description: 'Treinamento de capacitação para supervisores de segurança e operação em atividades e espaços específicos.',
    aliases: ['SUPERVISOR', 'CURSO DE SUPERVISOR', 'SUPERVISOR DE SEGURANCA']
  }
];

export const STATUS_CONFIG = {
  VALID: { label: 'Válido', color: 'bg-green-500', text: 'text-green-700', bg: 'bg-green-50' },
  EXPIRING: { label: 'Próximo a Vencer', color: 'bg-yellow-500', text: 'text-yellow-700', bg: 'bg-yellow-50' },
  EXPIRED: { label: 'Vencido', color: 'bg-red-500', text: 'text-red-700', bg: 'bg-red-50' },
  NOT_TRAINED: { label: 'Não Realizado', color: 'bg-gray-400', text: 'text-gray-600', bg: 'bg-gray-100' },
};

export const COURSE_STATUS_FILTER_OPTIONS: { value: CourseStatusFilter; label: string }[] = [
  { value: 'VALID', label: 'Válido' },
  { value: 'EXPIRING', label: 'Próximo a Vencer' },
  { value: 'EXPIRED', label: 'Vencido' },
  { value: 'NOT_TRAINED', label: 'Não Realizado' },
  { value: 'PENDING', label: 'Pendente (Não Válidos)' },
];

export const SITUATION_CONFIG: Record<EmployeeSituation, { label: string, color: string, bg: string, text: string }> = {
  ATIVO: { label: 'ATIVO', color: 'bg-green-500', bg: 'bg-green-50', text: 'text-green-700' },
  AFASTADO: { label: 'AFASTADO', color: 'bg-yellow-500', bg: 'bg-yellow-50', text: 'text-yellow-700' },
  DEMITIDO: { label: 'DEMITIDO', color: 'bg-red-500', bg: 'bg-red-50', text: 'text-red-700' }
};

export const DEPT_COLORS: string[] = [
  '#064E3B', '#10B981', '#3B82F6', '#6366F1', '#8B5CF6',
  '#EC4899', '#F43F5E', '#F97316', '#EAB308', '#22C55E'
];

export const getDeptColor = (deptName: string) => {
  let hash = 0;
  for (let i = 0; i < deptName.length; i++) {
    hash = deptName.charCodeAt(i) + ((hash << 5) - hash);
  }
  return DEPT_COLORS[Math.abs(hash) % DEPT_COLORS.length];
};
