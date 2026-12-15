import {
  Employee,
  AdminProfile,
  CompanyProfile,
  SyncTelemetry,
  SyncQueueItem,
  SyncState,
  TrainingRecord,
  TrainingStatus
} from '../types';
import { supabase } from './supabase';
import { NR_COURSES } from '../constants';
import {
  formatEmployeeData,
  calculateTrainingStatus,
  getExpiryDate,
  getDaysRemaining,
  parseFlexibleDate,
  normalizeKey
} from '../utils/calculations';

const DEFAULT_SHEETS_URL = 'https://script.google.com/macros/s/AKfycbyazZ7cte9PaYLtBnlPNm62UvRjzRttAQsWxsb0vaQI6J_jZ37lgwJ4lxsFp5Do8M8c/exec';
const LOCAL_STORAGE_CACHE_KEY = 'sst_employees_cache_v2';
const SYNC_QUEUE_STORAGE_KEY = 'sst_sync_queue_v1';
const EMP_META_STORAGE_KEY = 'sst_emp_meta_v1';
const IDB_NAME = 'ControlSST_OfflineDB';
const IDB_VERSION = 1;

const DEFAULT_ADMIN: AdminProfile = {
  username: 'Bruno',
  password: '#Bruno91218175',
  email: 'brunosilva1232014@gmail.com',
  icon: '👨‍💼'
};

const DEFAULT_COMPANY: CompanyProfile = {
  name: 'ControlSST',
  cnpj: '00.000.000/0001-00',
  logoUrl: '🛡️',
  footerText: 'Relatório Gerencial de Conformidade Normativa'
};

// ---------------- IndexedDB Helper (Safari/Chrome Mobile Safe) ----------------
const openDB = (): Promise<IDBDatabase | null> => {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(IDB_NAME, IDB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains('kv')) {
          db.createObjectStore('kv');
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
};

const idbSet = async (key: string, value: any): Promise<void> => {
  const db = await openDB();
  if (!db) return;
  try {
    await new Promise<void>((resolve) => {
      const tx = db.transaction('kv', 'readwrite');
      tx.objectStore('kv').put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    });
  } catch {
    // Fallback silencioso para localStorage
  } finally {
    db.close();
  }
};

const idbGet = async <T = any>(key: string): Promise<T | null> => {
  const db = await openDB();
  if (!db) return null;
  try {
    return await new Promise<T | null>((resolve) => {
      const tx = db.transaction('kv', 'readonly');
      const req = tx.objectStore('kv').get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  } finally {
    db.close();
  }
};

// ---------------- Local Metadata Store ----------------
interface EmployeeMeta {
  rowNumber?: string | number;
  situation?: Employee['situation'];
  cipaBrigadaRole?: Employee['cipaBrigadaRole'];
  updatedAt?: string;
}

const getMetaMap = (): Record<string, EmployeeMeta> => {
  try {
    const raw = localStorage.getItem(EMP_META_STORAGE_KEY);
    if (raw) return JSON.parse(raw) || {};
  } catch {
    // ignore
  }
  return {};
};

const saveMetaMap = (employees: Employee[]) => {
  try {
    const current = getMetaMap();
    employees.forEach(e => {
      current[e.id] = {
        rowNumber: e.rowNumber,
        situation: e.situation,
        cipaBrigadaRole: e.cipaBrigadaRole,
        updatedAt: e.updatedAt || current[e.id]?.updatedAt
      };
    });
    localStorage.setItem(EMP_META_STORAGE_KEY, JSON.stringify(current));
  } catch {
    // ignore quota error
  }
};

// ---------------- Precomputed Course Search Keys ----------------
const COURSE_SEARCH_MAP = NR_COURSES.map(course => ({
  course,
  searchKeys: Array.from(new Set([course.id, course.name, ...(course.aliases || [])].map(normalizeKey)))
}));

const parseTrainingEntry = (
  rawVal: any,
  courseId: string,
  validityYears: number | null
): TrainingRecord | null => {
  if (rawVal === undefined || rawVal === null || rawVal === '') return null;

  if (typeof rawVal === 'object' && !(rawVal instanceof Date)) {
    const rawComp = rawVal.completionDate ?? rawVal.data_conclusao ?? rawVal.data ?? rawVal.date;
    const rawExp = rawVal.expiryDate ?? rawVal.validade ?? rawVal.vencimento;
    const parsedComp = parseFlexibleDate(rawComp);
    if (parsedComp) {
      const completionDate = parsedComp.toISOString().split('T')[0];
      return {
        courseId,
        completionDate,
        expiryDate: getExpiryDate(completionDate, validityYears),
        status: calculateTrainingStatus(completionDate, validityYears)
      };
    }

    const parsedExp = parseFlexibleDate(rawExp);
    if (parsedExp) {
      const expiryDate = parsedExp.toISOString().split('T')[0];
      const days = getDaysRemaining(expiryDate);
      let status: TrainingStatus = 'VALID';
      if (days !== null) {
        if (days < 0) status = 'EXPIRED';
        else if (days <= 60) status = 'EXPIRING';
      }
      return {
        courseId,
        expiryDate,
        status
      };
    }

    if (rawVal.status && rawVal.status !== 'NOT_TRAINED') {
      return {
        courseId,
        completionDate: rawVal.completionDate,
        expiryDate: rawVal.expiryDate,
        status: rawVal.status
      };
    }
    return null;
  }

  const parsedDate = parseFlexibleDate(rawVal);
  if (!parsedDate) return null;
  const completionDate = parsedDate.toISOString().split('T')[0];
  return {
    courseId,
    completionDate,
    expiryDate: getExpiryDate(completionDate, validityYears),
    status: calculateTrainingStatus(completionDate, validityYears)
  };
};

// ---------------- Normalization & Full Multi-Schema Column Extraction ----------------
const normalizeEmployee = (emp: any, idx = 0): Employee => {
  const rawTrainings: Record<string, any> =
    emp?.trainings && typeof emp.trainings === 'object' ? { ...emp.trainings } : {};

  delete rawTrainings._meta;

  // Índices normalizados para ler tanto chaves internas de `trainings` quanto colunas diretas da tabela no banco
  const normalizedTrainingsLookup: Record<string, any> = {};
  for (const [k, v] of Object.entries(rawTrainings)) {
    if (v !== undefined && v !== null && v !== '') {
      normalizedTrainingsLookup[normalizeKey(k)] = v;
    }
  }

  const IGNORED_TOP_KEYS = new Set(['id', 'name', 'registration', 'role', 'setor', 'company', 'situation', 'photoUrl', 'trainings', 'updatedAt', 'rowNumber', 'cipaBrigadaRole']);
  const normalizedTopLookup: Record<string, any> = {};
  if (emp && typeof emp === 'object') {
    for (const [k, v] of Object.entries(emp)) {
      if (!IGNORED_TOP_KEYS.has(k) && v !== undefined && v !== null && v !== '') {
        normalizedTopLookup[normalizeKey(k)] = v;
      }
    }
  }

  const normalizedTrainings: Record<string, TrainingRecord> = {};

  for (const { course, searchKeys } of COURSE_SEARCH_MAP) {
    // 1. Tenta chave exata em trainings[course.id]
    let resolved = parseTrainingEntry(rawTrainings[course.id], course.id, course.validityYears);

    // 2. Se não houver registro válido (ou estiver NOT_TRAINED), procura por todos os aliases em `trainings`
    if (!resolved) {
      for (const sk of searchKeys) {
        const candidate = normalizedTrainingsLookup[sk];
        if (candidate !== undefined) {
          const parsed = parseTrainingEntry(candidate, course.id, course.validityYears);
          if (parsed) {
            resolved = parsed;
            break;
          }
        }
      }
    }

    // 3. Procura também em colunas de nível superior no objeto vindo do Supabase/Planilha (ex: emp.EMPILHADEIRA, emp.manipuladora)
    if (!resolved) {
      for (const sk of searchKeys) {
        if (course.id === 'CAMINHAO' && sk.includes('GUINDAUTO')) continue;
        const candidate = normalizedTopLookup[sk];
        if (candidate !== undefined) {
          const parsed = parseTrainingEntry(candidate, course.id, course.validityYears);
          if (parsed) {
            resolved = parsed;
            break;
          }
        }
      }
    }

    normalizedTrainings[course.id] = resolved || {
      courseId: course.id,
      status: 'NOT_TRAINED'
    };
  }

  // Preserva cursos extras legados (ex: NR31 caso exista em registros antigos)
  Object.entries(rawTrainings).forEach(([cid, rec]) => {
    if (!normalizedTrainings[cid] && rec && typeof rec === 'object' && rec.status) {
      normalizedTrainings[cid] = { ...rec, courseId: cid };
    }
  });

  const id = String(emp?.id || `emp-${Math.random().toString(36).substring(2, 9)}`);
  const metaMap = getMetaMap();
  const meta = metaMap[id];

  return {
    id,
    rowNumber: emp?.rowNumber ?? meta?.rowNumber ?? idx + 1,
    name: String(emp?.name || 'Sem Nome'),
    registration: String(emp?.registration || '-'),
    role: String(emp?.role || '-'),
    setor: String(emp?.setor || 'Geral'),
    company: String(emp?.company || 'Empresa Padrão'),
    situation: emp?.situation || meta?.situation || 'ATIVO',
    cipaBrigadaRole: emp?.cipaBrigadaRole || meta?.cipaBrigadaRole,
    photoUrl: emp?.photoUrl || undefined,
    updatedAt: emp?.updatedAt || meta?.updatedAt,
    trainings: normalizedTrainings
  };
};

// Compacta objetos para persistência local (omite NOT_TRAINED sem datas para evitar QuotaExceededError no localStorage)
const compactEmployeeForStorage = (emp: Employee): Employee => {
  const compactTrainings: Record<string, TrainingRecord> = {};
  Object.entries(emp.trainings || {}).forEach(([cid, rec]) => {
    if (rec && (rec.status !== 'NOT_TRAINED' || rec.completionDate || rec.expiryDate)) {
      compactTrainings[cid] = rec;
    }
  });
  return {
    ...emp,
    trainings: compactTrainings
  };
};

// ---------------- Timeout & Supabase Resilient Helpers ----------------
const withTimeout = async <T>(promise: PromiseLike<T>, ms: number, label: string): Promise<T> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      Promise.resolve(promise),
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`Timeout (${label})`)), ms);
      })
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
};

const toSupabaseFullPayload = (emp: Employee) => ({
  id: emp.id,
  name: emp.name,
  registration: emp.registration,
  role: emp.role,
  setor: emp.setor,
  company: emp.company,
  situation: emp.situation || 'ATIVO',
  photoUrl: emp.photoUrl || null,
  updatedAt: emp.updatedAt || new Date().toISOString(),
  trainings: compactEmployeeForStorage(emp).trainings
});

const toSupabaseLegacyPayload = (emp: Employee) => ({
  id: emp.id,
  name: emp.name,
  registration: emp.registration,
  role: emp.role,
  setor: emp.setor,
  company: emp.company,
  photoUrl: emp.photoUrl || null,
  trainings: compactEmployeeForStorage(emp).trainings
});

const upsertSupabaseChunk = async (chunk: Employee[], timeoutMs = 6500): Promise<void> => {
  const fullRows = chunk.map(toSupabaseFullPayload);
  const res = await withTimeout(
    supabase.from('employees').upsert(fullRows, { onConflict: 'id' }),
    timeoutMs,
    'supabase upsert'
  );

  if (res.error) {
    const msg = `${res.error.code || ''} ${res.error.message || ''}`.toLowerCase();
    if (msg.includes('column') || msg.includes('pgrst204') || msg.includes('schema cache')) {
      const legacyRows = chunk.map(toSupabaseLegacyPayload);
      const fallbackRes = await withTimeout(
        supabase.from('employees').upsert(legacyRows, { onConflict: 'id' }),
        timeoutMs,
        'supabase legacy upsert'
      );
      if (fallbackRes.error) {
        throw new Error(fallbackRes.error.message || 'Falha no upsert Supabase');
      }
      return;
    }
    throw new Error(res.error.message || 'Falha no upsert Supabase');
  }
};

// ---------------- Offline Sync Queue & Telemetry Engine ----------------
type TelemetryListener = (telemetry: SyncTelemetry) => void;
const listeners = new Set<TelemetryListener>();

let retryTimer: ReturnType<typeof setTimeout> | null = null;
let isFlushingQueue = false;
let autoSyncStarted = false;
let globalOnDataCallback: ((employees: Employee[]) => void) | null = null;

const isBrowserOnline = (): boolean => {
  if (typeof navigator === 'undefined') return true;
  return navigator.onLine !== false;
};

const readQueue = (): SyncQueueItem[] => {
  try {
    const raw = localStorage.getItem(SYNC_QUEUE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const writeQueue = (queue: SyncQueueItem[]): void => {
  const compactQueue = queue.map(item => ({
    ...item,
    employees: item.employees.map(compactEmployeeForStorage)
  }));
  try {
    localStorage.setItem(SYNC_QUEUE_STORAGE_KEY, JSON.stringify(compactQueue));
  } catch {
    // ignore storage quota errors
  }
  idbSet(SYNC_QUEUE_STORAGE_KEY, compactQueue).catch(() => {});
};

let currentTelemetry: SyncTelemetry = {
  state: isBrowserOnline() ? 'synced' : 'offline',
  pendingCount: readQueue().reduce((acc, q) => acc + q.employees.length, 0),
  lastSync: typeof localStorage !== 'undefined' ? localStorage.getItem('last_sync_timestamp') : null,
  nextRetryAt: null
};

const emitTelemetry = (partial?: Partial<SyncTelemetry>) => {
  const queue = readQueue();
  const pendingCount = queue.reduce((acc, item) => acc + item.employees.length, 0);
  const online = isBrowserOnline();

  let nextState: SyncState = partial?.state ?? currentTelemetry.state;
  if (!online) {
    nextState = 'offline';
  } else if (isFlushingQueue) {
    nextState = 'syncing';
  } else if (pendingCount === 0 && nextState !== 'error') {
    nextState = 'synced';
  }

  currentTelemetry = {
    ...currentTelemetry,
    ...partial,
    state: nextState,
    pendingCount,
    lastSync: StorageService.getLastSyncTime()
  };

  listeners.forEach(cb => {
    try {
      cb(currentTelemetry);
    } catch {
      // ignore listener errors
    }
  });
};

const enqueueMutation = (type: 'UPSERT_EMPLOYEE' | 'UPSERT_BATCH', employees: Employee[], errorMsg?: string) => {
  const queue = readQueue();
  const nowIso = new Date().toISOString();
  const nowMs = Date.now();

  if (type === 'UPSERT_EMPLOYEE' && employees.length === 1) {
    const targetId = employees[0].id;
    const filtered = queue.filter(item => !(item.type === 'UPSERT_EMPLOYEE' && item.employees[0]?.id === targetId));
    filtered.push({
      queueId: `q-${targetId}-${nowMs}`,
      type: 'UPSERT_EMPLOYEE',
      employees,
      updatedAt: nowIso,
      retryCount: 0,
      nextRetryAt: nowMs,
      lastError: errorMsg
    });
    writeQueue(filtered);
  } else {
    const filtered = queue.filter(item => item.type !== 'UPSERT_BATCH');
    filtered.push({
      queueId: `batch-${nowMs}`,
      type: 'UPSERT_BATCH',
      employees,
      updatedAt: nowIso,
      retryCount: 0,
      nextRetryAt: nowMs,
      lastError: errorMsg
    });
    writeQueue(filtered);
  }

  emitTelemetry({
    state: isBrowserOnline() ? 'error' : 'offline',
    lastError: errorMsg
  });
};

const scheduleRetry = (delayMs: number) => {
  if (retryTimer) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
  if (!isBrowserOnline()) return;

  const nextRetryAt = Date.now() + delayMs;
  emitTelemetry({ nextRetryAt });

  retryTimer = setTimeout(() => {
    retryTimer = null;
    StorageService.flushSyncQueue().catch(() => {});
  }, delayMs);
};

// ---------------- Conflict Resolution (Timestamp / Last-Write-Wins Merge) ----------------
const getPendingEmployeeMap = (): Map<string, Employee> => {
  const map = new Map<string, Employee>();
  const queue = readQueue();
  for (const item of queue) {
    for (const emp of item.employees) {
      map.set(emp.id, normalizeEmployee(emp));
    }
  }
  return map;
};

const toMs = (iso?: string): number => {
  if (!iso) return 0;
  const t = Date.parse(iso);
  return isNaN(t) ? 0 : t;
};

const mergeEmployeesWithConflictResolution = (
  remoteList: Employee[],
  localList: Employee[],
  source: 'supabase' | 'sheets'
): Employee[] => {
  const pendingMap = getPendingEmployeeMap();
  const localMap = new Map<string, Employee>();
  localList.forEach(e => localMap.set(e.id, e));

  const mergedMap = new Map<string, Employee>();

  for (const remote of remoteList) {
    const pending = pendingMap.get(remote.id);
    if (pending) {
      mergedMap.set(remote.id, pending);
      continue;
    }

    const local = localMap.get(remote.id);
    if (!local) {
      mergedMap.set(remote.id, remote);
      continue;
    }

    if (source === 'supabase') {
      const localTs = toMs(local.updatedAt);
      const remoteTs = toMs(remote.updatedAt);
      if (localTs > remoteTs && remoteTs > 0) {
        mergedMap.set(remote.id, local);
      } else {
        // Preenche eventuais treinamentos ausentes no remoto com dados válidos já existentes localmente
        const mergedTrainings: Record<string, TrainingRecord> = { ...remote.trainings };
        Object.entries(local.trainings || {}).forEach(([cid, localRec]) => {
          const remoteRec = mergedTrainings[cid];
          if ((!remoteRec || remoteRec.status === 'NOT_TRAINED') && localRec && localRec.status !== 'NOT_TRAINED') {
            mergedTrainings[cid] = localRec;
          }
        });
        mergedMap.set(remote.id, {
          ...remote,
          rowNumber: remote.rowNumber ?? local.rowNumber,
          cipaBrigadaRole: remote.cipaBrigadaRole ?? local.cipaBrigadaRole,
          trainings: mergedTrainings
        });
      }
    } else {
      // Para Google Sheets (fonte principal), mescla preservando edições manuais mais recentes sem apagar cursos novos da planilha
      const lastManualEditMs = Number(localStorage.getItem('sst_last_manual_edit_ms') || '0');
      const lastSheetsMs = Number(localStorage.getItem('sst_last_sheets_sync_ms') || '0');
      if (local.updatedAt && toMs(local.updatedAt) > lastSheetsMs && lastManualEditMs > lastSheetsMs) {
        const mergedTrainings: Record<string, TrainingRecord> = { ...remote.trainings };
        Object.entries(local.trainings || {}).forEach(([cid, localRec]) => {
          const remoteRec = mergedTrainings[cid];
          const localDateMs = localRec?.completionDate ? Date.parse(localRec.completionDate) : 0;
          const remoteDateMs = remoteRec?.completionDate ? Date.parse(remoteRec.completionDate) : 0;
          if (localDateMs > remoteDateMs) {
            mergedTrainings[cid] = localRec;
          }
        });
        mergedMap.set(remote.id, {
          ...remote,
          cipaBrigadaRole: local.cipaBrigadaRole ?? remote.cipaBrigadaRole,
          trainings: mergedTrainings
        });
      } else {
        mergedMap.set(remote.id, {
          ...remote,
          cipaBrigadaRole: local.cipaBrigadaRole ?? remote.cipaBrigadaRole
        });
      }
    }
  }

  pendingMap.forEach((pendingEmp, id) => {
    if (!mergedMap.has(id)) {
      mergedMap.set(id, pendingEmp);
    }
  });

  return Array.from(mergedMap.values());
};

// ---------------- Public StorageService API ----------------
export const StorageService = {
  subscribeSyncStatus(listener: TelemetryListener): () => void {
    listeners.add(listener);
    listener(currentTelemetry);
    return () => {
      listeners.delete(listener);
    };
  },

  getSyncTelemetry(): SyncTelemetry {
    return currentTelemetry;
  },

  initSyncEngine(onEmployeesUpdated?: (data: Employee[]) => void): () => void {
    if (onEmployeesUpdated) {
      globalOnDataCallback = onEmployeesUpdated;
    }

    Promise.all([
      idbGet<SyncQueueItem[]>(SYNC_QUEUE_STORAGE_KEY),
      idbGet<Employee[]>(LOCAL_STORAGE_CACHE_KEY)
    ])
      .then(([idbQueue, idbCache]) => {
        if (Array.isArray(idbQueue) && idbQueue.length > 0 && readQueue().length === 0) {
          writeQueue(idbQueue);
        }
        if (Array.isArray(idbCache) && idbCache.length > 0 && this.getCachedEmployees().length === 0) {
          const hydrated = idbCache.map((e, i) => normalizeEmployee(e, i));
          this.setCachedEmployees(hydrated);
          if (globalOnDataCallback) globalOnDataCallback(hydrated);
        }
        emitTelemetry();
        if (isBrowserOnline() && readQueue().length > 0) {
          this.flushSyncQueue().catch(() => {});
        }
      })
      .catch(() => {});

    if (autoSyncStarted || typeof window === 'undefined') {
      return () => {};
    }
    autoSyncStarted = true;

    const handleOnline = () => {
      emitTelemetry({ state: readQueue().length > 0 ? 'syncing' : 'synced', lastError: undefined });
      this.flushSyncQueue()
        .then((flushed) => {
          if (flushed && globalOnDataCallback) {
            globalOnDataCallback(this.getCachedEmployees());
          }
        })
        .catch(() => {});
    };

    const handleOffline = () => {
      if (retryTimer) {
        clearTimeout(retryTimer);
        retryTimer = null;
      }
      emitTelemetry({ state: 'offline', nextRetryAt: null });
    };

    const handleResume = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      if (isBrowserOnline() && readQueue().length > 0) {
        this.flushSyncQueue().catch(() => {});
      } else {
        emitTelemetry();
      }
    };

    const handlePageHide = () => {
      const cache = this.getCachedEmployees().map(compactEmployeeForStorage);
      if (cache.length > 0) idbSet(LOCAL_STORAGE_CACHE_KEY, cache).catch(() => {});
      const q = readQueue();
      if (q.length > 0) idbSet(SYNC_QUEUE_STORAGE_KEY, q).catch(() => {});
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('focus', handleResume);
    window.addEventListener('pagehide', handlePageHide);
    document.addEventListener('visibilitychange', handleResume);

    if (isBrowserOnline() && readQueue().length > 0) {
      this.flushSyncQueue().catch(() => {});
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('focus', handleResume);
      window.removeEventListener('pagehide', handlePageHide);
      document.removeEventListener('visibilitychange', handleResume);
      autoSyncStarted = false;
    };
  },

  async flushSyncQueue(): Promise<boolean> {
    if (isFlushingQueue) return false;
    const queue = readQueue();
    if (queue.length === 0) {
      emitTelemetry({ state: isBrowserOnline() ? 'synced' : 'offline', lastError: undefined, nextRetryAt: null });
      return true;
    }

    if (!isBrowserOnline()) {
      emitTelemetry({ state: 'offline' });
      return false;
    }

    isFlushingQueue = true;
    emitTelemetry({ state: 'syncing', lastError: undefined });

    const remaining: SyncQueueItem[] = [];
    let anyError: string | undefined;

    for (let i = 0; i < queue.length; i++) {
      const item = queue[i];
      try {
        const CHUNK_SIZE = 100;
        const hydrated = item.employees.map((e, idx) => normalizeEmployee(e, idx));
        for (let start = 0; start < hydrated.length; start += CHUNK_SIZE) {
          const chunk = hydrated.slice(start, start + CHUNK_SIZE);
          await upsertSupabaseChunk(chunk, 7000);
        }
      } catch (err: any) {
        const message = err?.message || 'Falha de conexão com o banco';
        anyError = message;
        const nextRetryCount = item.retryCount + 1;
        const backoffMs =
          Math.min(45000, 1500 * Math.pow(2, Math.min(nextRetryCount, 5))) + Math.round(Math.random() * 500);
        remaining.push({
          ...item,
          retryCount: nextRetryCount,
          nextRetryAt: Date.now() + backoffMs,
          lastError: message
        });
      }
    }

    writeQueue(remaining);
    isFlushingQueue = false;

    if (remaining.length === 0) {
      if (retryTimer) {
        clearTimeout(retryTimer);
        retryTimer = null;
      }
      this.setLastSyncTime();
      emitTelemetry({ state: 'synced', lastError: undefined, nextRetryAt: null });
      return true;
    }

    const minWait = Math.max(1500, Math.min(...remaining.map(r => r.nextRetryAt - Date.now())));
    emitTelemetry({
      state: isBrowserOnline() ? 'error' : 'offline',
      lastError: anyError
    });
    if (isBrowserOnline()) {
      scheduleRetry(minWait);
    }
    return false;
  },

  getCachedEmployees(): Employee[] {
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((e, i) => normalizeEmployee(e, i));
        }
      }
    } catch (e) {
      console.warn('Falha ao ler cache local de colaboradores', e);
    }
    return [];
  },

  setCachedEmployees(data: Employee[]): void {
    const compacted = data.map(compactEmployeeForStorage);
    try {
      saveMetaMap(data);
      localStorage.setItem(LOCAL_STORAGE_CACHE_KEY, JSON.stringify(compacted));
    } catch (e) {
      console.warn('Falha ao salvar cache local de colaboradores', e);
    }
    idbSet(LOCAL_STORAGE_CACHE_KEY, compacted).catch(() => {});
  },

  async getAppSettings(): Promise<{ company: CompanyProfile; admin: AdminProfile }> {
    try {
      const { data, error } = await withTimeout(
        supabase.from('app_settings').select('*'),
        3500,
        'app_settings'
      );

      if (error) return { company: DEFAULT_COMPANY, admin: DEFAULT_ADMIN };
      const company = data?.find((i: any) => i.key === 'company_profile')?.value || DEFAULT_COMPANY;
      const admin = data?.find((i: any) => i.key === 'admin_profile')?.value || DEFAULT_ADMIN;
      return { company, admin };
    } catch {
      return { company: DEFAULT_COMPANY, admin: DEFAULT_ADMIN };
    }
  },

  async updateAppSetting(key: 'company_profile' | 'admin_profile', value: any) {
    try {
      await withTimeout(supabase.from('app_settings').upsert({ key, value }), 4000, 'updateAppSetting');
    } catch {
      console.warn('Não foi possível salvar configuração no Supabase.');
    }
  },

  async fetchFromSupabase(timeoutMs = 6000): Promise<Employee[]> {
    if (!isBrowserOnline()) return [];
    try {
      const PAGE_SIZE = 1000;
      const allRows: any[] = [];
      let from = 0;

      // Pagina automaticamente para nunca cortar em 1.000 registros (ex: 1.291 colaboradores)
      while (true) {
        const { data, error } = await withTimeout(
          supabase
            .from('employees')
            .select('*')
            .order('name')
            .range(from, from + PAGE_SIZE - 1),
          timeoutMs,
          'supabase select'
        );

        if (error || !Array.isArray(data)) break;
        allRows.push(...data);
        if (data.length < PAGE_SIZE) break;
        from += PAGE_SIZE;
      }

      if (allRows.length > 0) {
        const remoteNormalized = allRows.map((e, i) => normalizeEmployee(e, i));
        const merged = mergeEmployeesWithConflictResolution(remoteNormalized, this.getCachedEmployees(), 'supabase');
        this.setCachedEmployees(merged);
        return merged;
      }
    } catch {
      console.warn('Supabase falhou ou atingiu timeout');
    }
    return [];
  },

  async getEmployees(onBackgroundUpdate?: (data: Employee[]) => void): Promise<Employee[]> {
    const cached = this.getCachedEmployees();

    if (!isBrowserOnline()) {
      emitTelemetry({ state: 'offline' });
      return cached;
    }

    if (readQueue().length > 0) {
      await this.flushSyncQueue();
    }

    const supaPromise = this.fetchFromSupabase(6000);
    const sheetsPromise = this.fetchDirectlyFromSheets(15000);

    const fastSupa = await supaPromise;
    if (fastSupa.length > 0) {
      sheetsPromise
        .then((sheetsData) => {
          if (sheetsData.length > 0) {
            const merged = mergeEmployeesWithConflictResolution(sheetsData, this.getCachedEmployees(), 'sheets');
            this.setCachedEmployees(merged);
            localStorage.setItem('sst_last_sheets_sync_ms', String(Date.now()));
            this.saveEmployees(merged).catch(() => {});
            if (onBackgroundUpdate) onBackgroundUpdate(merged);
          }
        })
        .catch(() => {});
      emitTelemetry({ state: readQueue().length === 0 ? 'synced' : 'error' });
      return fastSupa;
    }

    const sheetsData = await sheetsPromise;
    if (sheetsData.length > 0) {
      const merged = mergeEmployeesWithConflictResolution(sheetsData, cached, 'sheets');
      this.setCachedEmployees(merged);
      localStorage.setItem('sst_last_sheets_sync_ms', String(Date.now()));
      this.saveEmployees(merged).catch(() => {});
      return merged;
    }

    return cached;
  },

  async fetchDirectlyFromSheets(timeoutMs = 15000): Promise<Employee[]> {
    if (!isBrowserOnline()) return [];
    const url = this.getSheetsUrl();
    if (!url) return [];

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, {
        method: 'GET',
        redirect: 'follow',
        cache: 'no-store',
        signal: controller.signal
      });
      clearTimeout(timeoutId);

      if (!response.ok) return [];
      const text = await response.text();
      const data = JSON.parse(text);
      if (Array.isArray(data)) {
        const formatted = formatEmployeeData(data).map((e, i) => normalizeEmployee(e, i));
        if (formatted.length > 0) {
          this.setLastSyncTime();
        }
        return formatted;
      }
    } catch {
      clearTimeout(timeoutId);
      console.warn('Erro ou timeout no fetch do Sheets');
    }
    return [];
  },

  async saveEmployees(employees: Employee[]): Promise<void> {
    if (!employees.length) return;
    const nowIso = new Date().toISOString();
    const normalized = employees.map((e, i) =>
      normalizeEmployee({ ...e, updatedAt: e.updatedAt || nowIso }, i)
    );
    this.setCachedEmployees(normalized);

    if (!isBrowserOnline()) {
      enqueueMutation('UPSERT_BATCH', normalized, 'Dispositivo offline');
      return;
    }

    emitTelemetry({ state: 'syncing', lastError: undefined });
    try {
      const CHUNK_SIZE = 100;
      const chunks: Employee[][] = [];
      for (let i = 0; i < normalized.length; i += CHUNK_SIZE) {
        chunks.push(normalized.slice(i, i + CHUNK_SIZE));
      }

      // Envia em ondas paralelas de 4 lotes para atualizar todos os >1200 registros rapidamente
      const CONCURRENCY = 4;
      for (let i = 0; i < chunks.length; i += CONCURRENCY) {
        await Promise.all(chunks.slice(i, i + CONCURRENCY).map(c => upsertSupabaseChunk(c, 8000)));
      }

      this.setLastSyncTime();
      emitTelemetry({ state: readQueue().length === 0 ? 'synced' : 'error', lastError: undefined });
    } catch (err: any) {
      enqueueMutation('UPSERT_BATCH', normalized, err?.message || 'Erro ao enviar lote para o servidor');
      scheduleRetry(3000);
    }
  },

  async updateEmployee(employee: Employee): Promise<void> {
    const nowIso = new Date().toISOString();
    const normalized = normalizeEmployee({ ...employee, updatedAt: nowIso });
    localStorage.setItem('sst_last_manual_edit_ms', String(Date.now()));

    const current = this.getCachedEmployees();
    const idx = current.findIndex(e => e.id === normalized.id);
    const updated =
      idx >= 0 ? current.map((e, i) => (i === idx ? normalized : e)) : [normalized, ...current];
    this.setCachedEmployees(updated);

    if (!isBrowserOnline()) {
      enqueueMutation('UPSERT_EMPLOYEE', [normalized], 'Dispositivo offline');
      return;
    }

    emitTelemetry({ state: 'syncing', lastError: undefined });
    try {
      await upsertSupabaseChunk([normalized], 5500);
      const remaining = readQueue().filter(
        item => !(item.type === 'UPSERT_EMPLOYEE' && item.employees[0]?.id === normalized.id)
      );
      writeQueue(remaining);
      this.setLastSyncTime();
      emitTelemetry({ state: remaining.length === 0 ? 'synced' : 'error', lastError: undefined });
    } catch (err: any) {
      enqueueMutation('UPSERT_EMPLOYEE', [normalized], err?.message || 'Oscilação de rede ao salvar');
      scheduleRetry(2500);
    }
  },

  async forceSync(): Promise<{
    success: boolean;
    employees: Employee[];
    source: 'sheets+supabase' | 'supabase' | 'cache';
    durationMs: number;
  }> {
    const startTime = performance.now();

    if (!isBrowserOnline()) {
      emitTelemetry({ state: 'offline' });
      const cached = this.getCachedEmployees();
      return {
        success: cached.length > 0,
        employees: cached,
        source: 'cache',
        durationMs: Math.round(performance.now() - startTime)
      };
    }

    emitTelemetry({ state: 'syncing', lastError: undefined });

    if (readQueue().length > 0) {
      await this.flushSyncQueue();
    }

    const [sheetsData, supaData] = await Promise.all([
      this.fetchDirectlyFromSheets(15000),
      this.fetchFromSupabase(6000)
    ]);

    if (sheetsData.length > 0) {
      const baseLocal = supaData.length > 0 ? supaData : this.getCachedEmployees();
      const merged = mergeEmployeesWithConflictResolution(sheetsData, baseLocal, 'sheets');
      this.setCachedEmployees(merged);
      localStorage.setItem('sst_last_sheets_sync_ms', String(Date.now()));
      this.setLastSyncTime();

      await Promise.race([
        this.saveEmployees(merged),
        new Promise(resolve => setTimeout(resolve, 4500))
      ]);

      return {
        success: true,
        employees: merged,
        source: 'sheets+supabase',
        durationMs: Math.round(performance.now() - startTime)
      };
    }

    if (supaData.length > 0) {
      this.setCachedEmployees(supaData);
      this.setLastSyncTime();
      emitTelemetry({ state: readQueue().length === 0 ? 'synced' : 'error' });
      return {
        success: true,
        employees: supaData,
        source: 'supabase',
        durationMs: Math.round(performance.now() - startTime)
      };
    }

    const cached = this.getCachedEmployees();
    emitTelemetry({
      state: readQueue().length > 0 ? 'error' : 'synced',
      lastError: cached.length === 0 ? 'Não foi possível conectar ao servidor' : undefined
    });
    return {
      success: cached.length > 0,
      employees: cached,
      source: 'cache',
      durationMs: Math.round(performance.now() - startTime)
    };
  },

  async syncWithSheets(): Promise<boolean> {
    const result = await this.forceSync();
    return result.success;
  },

  getSheetsUrl(): string {
    return localStorage.getItem('google_sheets_url') || DEFAULT_SHEETS_URL;
  },

  saveSheetsUrl(url: string): void {
    localStorage.setItem('google_sheets_url', url.trim());
  },

  getLastSyncTime(): string | null {
    return localStorage.getItem('last_sync_timestamp');
  },

  setLastSyncTime(): void {
    const now = new Date().toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
    localStorage.setItem('last_sync_timestamp', now);
  },

  getAdminProfile(): AdminProfile {
    return DEFAULT_ADMIN;
  },
  getCompanyProfile(): CompanyProfile {
    return DEFAULT_COMPANY;
  },

  async updateAdminProfile(admin: AdminProfile) {
    await this.updateAppSetting('admin_profile', admin);
  }
};
