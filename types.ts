export type TrainingStatus = 'VALID' | 'EXPIRING' | 'EXPIRED' | 'NOT_TRAINED';
export type CourseStatusFilter = TrainingStatus | 'PENDING';
export type EmployeeSituation = 'ATIVO' | 'AFASTADO' | 'DEMITIDO';
export type MemberBrigadeStatus = 'ATIVO' | 'RESERVA' | 'RECONVOCADO';

export interface NRCourse {
  id: string;
  name: string;
  validityYears: number | null;
  description?: string;
  workload?: string;
  aliases?: string[];
  category?: 'CIPA' | 'BRIGADA' | 'NR' | 'EQUIPAMENTO' | 'OPERACIONAL';
}

export interface TrainingRecord {
  courseId: string;
  completionDate?: string;
  expiryDate?: string;
  status: TrainingStatus;
}

export interface Employee {
  id: string;
  rowNumber?: string | number;
  name: string;
  registration: string;
  role: string;
  setor: string;
  company: string;
  photoUrl?: string;
  situation: EmployeeSituation;
  cipaBrigadaRole?: MemberBrigadeStatus;
  updatedAt?: string;
  trainings: Record<string, TrainingRecord>;
}

export interface AdminProfile {
  username: string;
  password: string;
  email: string;
  icon: string;
}

export interface CompanyProfile {
  name: string;
  cnpj: string;
  logoUrl: string;
  footerText: string;
}

export interface TrainingPhoto {
  id: string;
  url: string;
  caption: string;
}

export type UserRole = 'admin' | 'visitor' | null;

export type SyncState = 'synced' | 'syncing' | 'offline' | 'error';

export interface SyncTelemetry {
  state: SyncState;
  pendingCount: number;
  lastSync: string | null;
  lastError?: string;
  nextRetryAt?: number | null;
}

export interface SyncQueueItem {
  queueId: string;
  type: 'UPSERT_EMPLOYEE' | 'UPSERT_BATCH';
  employees: Employee[];
  updatedAt: string;
  retryCount: number;
  nextRetryAt: number;
  lastError?: string;
}
