import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Employee, TrainingStatus, TrainingRecord, EmployeeSituation, CourseStatusFilter } from '../types';
import { NR_COURSES, STATUS_CONFIG, SITUATION_CONFIG, COURSE_STATUS_FILTER_OPTIONS } from '../constants';
import { getDaysRemaining, formatDateBR, matchesCourseStatusFilter } from '../utils/calculations';

interface ReportsProps {
  employees: Employee[];
}

const COURSE_NAME_MAP: Record<string, string> = NR_COURSES.reduce((acc, c) => {
  acc[c.id] = c.name;
  return acc;
}, {} as Record<string, string>);

const STATUS_SHORT_LABEL: Record<TrainingStatus, string> = {
  VALID: 'Válido',
  EXPIRING: 'Próx. Vencer',
  EXPIRED: 'Vencido',
  NOT_TRAINED: 'Não Realiz.'
};

const SITUATION_SHORT_LABEL: Record<EmployeeSituation, string> = {
  ATIVO: 'ATIVO',
  AFASTADO: 'AFAS.',
  DEMITIDO: 'DEM.'
};

const Reports: React.FC<ReportsProps> = ({ employees }) => {
  const [filters, setFilters] = useState({
    company: '',
    setores: null as string[] | null, // null = todos os setores ativos
    status: '' as CourseStatusFilter | '',
    situation: '' as EmployeeSituation | '',
    course: '',
    search: '',
    period: 'all' as 'all' | '15' | '30' | '60' | '90' | 'expired',
    realization: '' as 'realizado' | 'nao_realizado' | ''
  });

  const [isSetorDropdownOpen, setIsSetorDropdownOpen] = useState(false);
  const [setorSearch, setSetorSearch] = useState('');
  const setorDropdownRef = useRef<HTMLDivElement>(null);

  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 25;

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (setorDropdownRef.current && !setorDropdownRef.current.contains(e.target as Node)) {
        setIsSetorDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handlePrint = () => {
    window.print();
  };

  const companies = useMemo(
    () => Array.from(new Set(employees.map(e => e.company))).sort((a, b) => a.localeCompare(b, 'pt-BR')),
    [employees]
  );
  const setores = useMemo(
    () => Array.from(new Set(employees.map(e => e.setor))).sort((a, b) => a.localeCompare(b, 'pt-BR')),
    [employees]
  );

  const filteredSetoresList = useMemo(() => {
    const q = setorSearch.trim().toLowerCase();
    if (!q) return setores;
    return setores.filter(s => s.toLowerCase().includes(q));
  }, [setores, setorSearch]);

  const isSetorChecked = (s: string) => filters.setores === null || filters.setores.includes(s);

  const toggleSetor = (s: string) => {
    setFilters(prev => {
      const current = prev.setores === null ? [...setores] : [...prev.setores];
      const exists = current.includes(s);
      const next = exists ? current.filter(item => item !== s) : [...current, s];
      return { ...prev, setores: next.length === setores.length ? null : next };
    });
  };

  const reportData = useMemo(() => {
    const result: any[] = [];
    const searchLower = filters.search.trim().toLowerCase();
    const selectedSetorSet = filters.setores !== null ? new Set(filters.setores) : null;

    employees.forEach(emp => {
      const matchesSearch =
        !searchLower ||
        emp.name.toLowerCase().includes(searchLower) ||
        String(emp.registration || '').toLowerCase().includes(searchLower) ||
        String(emp.role || '').toLowerCase().includes(searchLower) ||
        String(emp.rowNumber ?? '').toLowerCase().includes(searchLower);
      const matchesCompany = !filters.company || emp.company === filters.company;
      const matchesSetor = selectedSetorSet === null || selectedSetorSet.has(emp.setor);
      const matchesSituation = !filters.situation || emp.situation === filters.situation;

      if (!matchesSearch || !matchesCompany || !matchesSetor || !matchesSituation) return;

      const trainingsObj = emp.trainings && typeof emp.trainings === 'object' ? emp.trainings : {};
      const courseIds = filters.course
        ? [filters.course]
        : Array.from(new Set([...NR_COURSES.map(c => c.id), ...Object.keys(trainingsObj)]));

      courseIds.forEach(cid => {
        const t: TrainingRecord = (trainingsObj[cid] as TrainingRecord) || {
          courseId: cid,
          status: 'NOT_TRAINED'
        };

        const matchesStatus = matchesCourseStatusFilter(t.status, filters.status);
        const matchesCourse = !filters.course || cid === filters.course;

        let matchesPeriod = true;
        if (filters.period === 'expired') matchesPeriod = t.status === 'EXPIRED';

        let matchesRealization = true;
        if (filters.realization === 'realizado') {
          matchesRealization = t.status !== 'NOT_TRAINED';
        } else if (filters.realization === 'nao_realizado') {
          matchesRealization = t.status === 'NOT_TRAINED';
        }

        if (matchesStatus && matchesCourse && matchesPeriod && matchesRealization) {
          const days = getDaysRemaining(t.expiryDate);
          result.push({ employee: emp, courseId: cid, record: t, days });
        }
      });
    });
    return result;
  }, [employees, filters]);

  useEffect(() => {
    setCurrentPage(1);
  }, [filters]);

  const totalPages = Math.max(1, Math.ceil(reportData.length / pageSize));
  const pagedReportData = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return reportData.slice(start, start + pageSize);
  }, [reportData, currentPage, pageSize]);

  const stats = useMemo(() => {
    const uniqueEmployees = new Set(reportData.map(item => item.employee.registration)).size;
    const totalRecords = reportData.length;
    let valid = 0;
    let expiring = 0;
    let expired = 0;
    let pending = 0;
    for (let i = 0; i < reportData.length; i++) {
      const st = reportData[i].record?.status;
      if (st === 'VALID') valid++;
      else {
        pending++;
        if (st === 'EXPIRING') expiring++;
        else if (st === 'EXPIRED') expired++;
      }
    }
    return { uniqueEmployees, totalRecords, valid, expiring, expired, pending };
  }, [reportData]);

  const activeFiltersSummary = useMemo(() => {
    const parts: string[] = [];
    if (filters.company) parts.push(`Empresa: ${filters.company}`);
    if (filters.course) parts.push(`Curso: ${COURSE_NAME_MAP[filters.course] || filters.course}`);
    if (filters.setores !== null) {
      parts.push(
        filters.setores.length === 0
          ? 'Setores: Nenhum selecionado'
          : `Setores (${filters.setores.length}): ${filters.setores.join(', ')}`
      );
    }
    if (filters.status) {
      const statusLabel =
        filters.status === 'PENDING'
          ? 'Pendente (Não Válidos)'
          : STATUS_CONFIG[filters.status]?.label || filters.status;
      parts.push(`Status: ${statusLabel}`);
    }
    if (filters.situation) parts.push(`Situação: ${SITUATION_CONFIG[filters.situation]?.label || filters.situation}`);
    if (filters.realization) parts.push(`Aproveitamento: ${filters.realization === 'realizado' ? 'Realizado' : 'Não Realizado'}`);
    if (filters.search.trim()) parts.push(`Busca: "${filters.search.trim()}"`);
    return parts.length > 0 ? parts.join(' | ') : 'Todos os registros (sem filtro restritivo)';
  }, [filters]);

  return (
    <div className="space-y-6 pb-20 animate-fadeIn print:pb-0 print:space-y-0">
      {/* Header da Seção */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 no-print bg-[#251F56]/60 backdrop-blur-md p-4 px-6 rounded-2xl border border-[#3A307E]/70">
        <div>
          <h2 className="text-2xl font-black text-white tracking-tight flex items-center gap-2">
            <span>Relatórios & Auditoria Normativa</span>
            <span className="text-xs bg-[#5439C7] text-white px-2.5 py-0.5 rounded-full font-bold">SST Analytics</span>
          </h2>
          <p className="text-xs text-[#A59FD3] font-medium mt-0.5">
            Filtragem detalhada por todas as NRs, empresa, setor, situação e status de validade
          </p>
        </div>
        <button
          onClick={handlePrint}
          className="bg-[#5439C7] hover:bg-[#432CA5] text-white px-6 py-2.5 rounded-xl font-bold text-xs uppercase tracking-wider shadow-lg shadow-purple-950/30 transition-all flex items-center gap-2 cursor-pointer active:scale-95 whitespace-nowrap"
        >
          <span>🖨️</span>
          <span>Exportar PDF / Imprimir ({reportData.length})</span>
        </button>
      </div>

      {/* Painel de Filtros Avançados */}
      <div className="bg-white p-6 rounded-[2rem] shadow-[0_10px_35px_rgba(0,0,0,0.1)] border border-[#ECEAF6] no-print space-y-4">
        <div className="flex items-center justify-between border-b border-[#F0EEF8] pb-3">
          <span className="text-xs font-black text-[#1A143E] uppercase tracking-wider flex items-center gap-2">
            <span>🔍</span> Filtros de Auditoria ({NR_COURSES.length} Cursos & NRs)
          </span>
          <button
            onClick={() => {
              setFilters({ company: '', setores: null, status: '', situation: '', course: '', search: '', period: 'all', realization: '' });
              setSetorSearch('');
            }}
            className="text-[11px] font-bold text-[#7C74A7] hover:text-[#5439C7] transition-colors"
          >
            Limpar Filtros
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-3">
          <div>
            <label className="block text-[10px] font-bold text-[#7E77A9] uppercase mb-1.5">Empresa</label>
            <select
              className="w-full bg-[#F5F4FC] hover:bg-[#EFEBF9] border border-[#E1DCF5] rounded-xl p-2.5 text-xs font-bold text-[#1A143E] outline-none transition-all"
              value={filters.company}
              onChange={e => setFilters({ ...filters, company: e.target.value })}
            >
              <option value="">Todas as Empresas</option>
              {companies.map(c => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-[#7E77A9] uppercase mb-1.5">Treinamento (NR)</label>
            <select
              className="w-full bg-[#F5F4FC] hover:bg-[#EFEBF9] border border-[#E1DCF5] rounded-xl p-2.5 text-xs font-bold text-[#1A143E] outline-none transition-all"
              value={filters.course}
              onChange={e => setFilters({ ...filters, course: e.target.value })}
            >
              <option value="">Todas as NRs ({NR_COURSES.length})</option>
              {NR_COURSES.map(c => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="relative" ref={setorDropdownRef}>
            <label className="block text-[10px] font-bold text-[#7E77A9] uppercase mb-1.5">Setor (Múltiplo)</label>
            <button
              type="button"
              onClick={() => setIsSetorDropdownOpen(prev => !prev)}
              className="w-full bg-[#F5F4FC] hover:bg-[#EFEBF9] border border-[#E1DCF5] rounded-xl p-2.5 text-xs font-bold text-[#1A143E] outline-none transition-all flex items-center justify-between gap-2 text-left"
            >
              <span className="truncate">
                {filters.setores === null
                  ? 'Todos os Setores'
                  : filters.setores.length === 0
                    ? 'Nenhum Setor'
                    : filters.setores.length === 1
                      ? filters.setores[0]
                      : `${filters.setores.length} setores ativos`}
              </span>
              <span className="text-[10px] text-[#7E77A9] flex-shrink-0">
                {isSetorDropdownOpen ? '▴' : '▾'}
              </span>
            </button>

            {isSetorDropdownOpen && (
              <div className="absolute left-0 mt-2 w-72 max-w-[90vw] bg-white rounded-2xl shadow-2xl border border-[#DDD7F4] z-50 p-3 space-y-2.5 animate-fadeIn">
                <input
                  type="text"
                  value={setorSearch}
                  onChange={e => setSetorSearch(e.target.value)}
                  placeholder="Filtrar setor..."
                  className="w-full bg-[#F5F4FC] border border-[#E1DCF5] focus:border-[#5439C7] rounded-xl px-3 py-1.5 text-xs font-bold text-[#1A143E] outline-none placeholder-[#9791BE]"
                />
                <div className="flex items-center justify-between gap-2 border-b border-[#F0EEF8] pb-2">
                  <button
                    type="button"
                    onClick={() => setFilters(prev => ({ ...prev, setores: null }))}
                    className="flex-1 py-1.5 px-2 bg-[#ECE8FC] hover:bg-[#5439C7] text-[#5439C7] hover:text-white rounded-lg text-[10px] font-extrabold uppercase transition-colors"
                  >
                    Marcar Todos
                  </button>
                  <button
                    type="button"
                    onClick={() => setFilters(prev => ({ ...prev, setores: [] }))}
                    className="flex-1 py-1.5 px-2 bg-[#F5F4FC] hover:bg-red-500 text-[#7C74A7] hover:text-white rounded-lg text-[10px] font-extrabold uppercase transition-colors"
                  >
                    Desmarcar Todos
                  </button>
                </div>
                <div className="max-h-56 overflow-y-auto pr-1 space-y-1 custom-scrollbar">
                  {filteredSetoresList.length > 0 ? (
                    filteredSetoresList.map(s => {
                      const checked = isSetorChecked(s);
                      return (
                        <label
                          key={s}
                          className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl cursor-pointer transition-colors text-xs font-bold ${
                            checked ? 'bg-[#F5F4FC] text-[#1A143E]' : 'text-[#8680B0] hover:bg-gray-50'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleSetor(s)}
                            className="w-4 h-4 rounded accent-[#5439C7] cursor-pointer flex-shrink-0"
                          />
                          <span className="truncate uppercase">{s}</span>
                        </label>
                      );
                    })
                  ) : (
                    <p className="text-center text-[10px] font-bold text-[#8680B0] py-3">Nenhum setor encontrado</p>
                  )}
                </div>
              </div>
            )}
          </div>

          <div>
            <label className="block text-[10px] font-bold text-[#7E77A9] uppercase mb-1.5">Status do Curso</label>
            <select
              className="w-full bg-[#F5F4FC] hover:bg-[#EFEBF9] border border-[#E1DCF5] rounded-xl p-2.5 text-xs font-bold text-[#1A143E] outline-none transition-all"
              value={filters.status}
              onChange={e => setFilters({ ...filters, status: e.target.value as any })}
            >
              <option value="">Todos os Status</option>
              {COURSE_STATUS_FILTER_OPTIONS.map(opt => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-[#7E77A9] uppercase mb-1.5">Situação</label>
            <select
              className="w-full bg-[#F5F4FC] hover:bg-[#EFEBF9] border border-[#E1DCF5] rounded-xl p-2.5 text-xs font-bold text-[#1A143E] outline-none transition-all"
              value={filters.situation}
              onChange={e => setFilters({ ...filters, situation: e.target.value as any })}
            >
              <option value="">Todas Situações</option>
              <option value="ATIVO">Ativo</option>
              <option value="AFASTADO">Afastado</option>
              <option value="DEMITIDO">Demitido</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-[#7E77A9] uppercase mb-1.5">Aproveitamento</label>
            <select
              className="w-full bg-[#F5F4FC] hover:bg-[#EFEBF9] border border-[#E1DCF5] rounded-xl p-2.5 text-xs font-bold text-[#1A143E] outline-none transition-all"
              value={filters.realization}
              onChange={e => setFilters({ ...filters, realization: e.target.value as any })}
            >
              <option value="">Todos</option>
              <option value="realizado">Realizado</option>
              <option value="nao_realizado">Não Realizado</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-[#7E77A9] uppercase mb-1.5">Pesquisa Direta</label>
            <input
              type="text"
              className="w-full bg-[#F5F4FC] border border-[#E1DCF5] rounded-xl p-2.5 text-xs font-bold text-[#1A143E] outline-none placeholder-[#9791BE] focus:bg-white focus:border-[#5439C7]"
              placeholder="N°, Nome, RE ou Função..."
              value={filters.search}
              onChange={e => setFilters({ ...filters, search: e.target.value })}
            />
          </div>
        </div>
      </div>

      {/* BARRA DE RESUMO ESTATÍSTICO */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 no-print">
        <div className="bg-white p-4 px-5 rounded-2xl border border-[#ECEAF6] shadow-sm flex flex-col justify-center">
          <p className="text-[9px] font-bold text-[#8680B0] uppercase tracking-wider">Colaboradores</p>
          <p className="text-xl font-black text-[#181236] tabular-nums">{stats.uniqueEmployees}</p>
        </div>
        <div className="bg-white p-4 px-5 rounded-2xl border border-[#ECEAF6] shadow-sm flex flex-col justify-center">
          <p className="text-[9px] font-bold text-[#8680B0] uppercase tracking-wider">Total de Cursos</p>
          <p className="text-xl font-black text-[#181236] tabular-nums">{stats.totalRecords}</p>
        </div>
        <div className="bg-white p-4 px-5 rounded-2xl border border-[#ECEAF6] shadow-sm flex flex-col justify-center border-l-4 border-l-[#5439C7]">
          <p className="text-[9px] font-bold text-[#8680B0] uppercase tracking-wider">Válidos</p>
          <p className="text-xl font-black text-[#5439C7] tabular-nums">{stats.valid}</p>
        </div>
        <div className="bg-white p-4 px-5 rounded-2xl border border-[#ECEAF6] shadow-sm flex flex-col justify-center border-l-4 border-l-[#00D26A]">
          <p className="text-[9px] font-bold text-[#8680B0] uppercase tracking-wider">Próx. a Vencer</p>
          <p className="text-xl font-black text-[#00B058] tabular-nums">{stats.expiring}</p>
        </div>
        <div className="bg-white p-4 px-5 rounded-2xl border border-[#ECEAF6] shadow-sm flex flex-col justify-center border-l-4 border-l-red-500">
          <p className="text-[9px] font-bold text-[#8680B0] uppercase tracking-wider">Vencidos</p>
          <p className="text-xl font-black text-red-600 tabular-nums">{stats.expired}</p>
        </div>
      </div>

      {/* TABELA DE VISUALIZAÇÃO EM TELA (PAGINADA E LEVE) */}
      <div className="bg-white rounded-[2rem] shadow-[0_12px_35px_rgba(0,0,0,0.12)] overflow-hidden border border-[#ECEAF6] no-print">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-[#241E54] text-white font-extrabold uppercase text-[9px] tracking-wider">
              <tr>
                <th className="px-4 py-4">N°</th>
                <th className="px-5 py-4">Empresa</th>
                <th className="px-5 py-4">Colaborador</th>
                <th className="px-5 py-4">Situação</th>
                <th className="px-5 py-4">Treinamento / Setor</th>
                <th className="px-5 py-4">Vencimento</th>
                <th className="px-5 py-4 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0EEF8]">
              {pagedReportData.length > 0 ? (
                pagedReportData.map((item, idx) => (
                  <tr key={`${item.employee.id}-${item.courseId}-${idx}`} className="sst-table-row hover:bg-[#F9F8FD] transition-colors">
                    <td className="px-4 py-4 text-[10px] font-extrabold text-[#7E77A9] tabular-nums">
                      {item.employee.rowNumber ?? '-'}
                    </td>
                    <td className="px-5 py-4 text-[10px] font-bold text-[#553AC8]">{item.employee.company}</td>
                    <td className="px-5 py-4">
                      <p className="font-extrabold text-[#181236] text-xs">{item.employee.name}</p>
                      <p className="text-[9px] text-[#8680B0] font-bold tabular-nums">
                        RE: {item.employee.registration} • {item.employee.role}
                      </p>
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`px-2 py-0.5 rounded text-[8px] font-bold uppercase ${
                          SITUATION_CONFIG[item.employee.situation as EmployeeSituation]?.bg || 'bg-gray-100'
                        } ${SITUATION_CONFIG[item.employee.situation as EmployeeSituation]?.text || 'text-gray-700'}`}
                      >
                        {SITUATION_CONFIG[item.employee.situation as EmployeeSituation]?.label || item.employee.situation}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <p className="font-extrabold text-[#5439C7] text-xs">{COURSE_NAME_MAP[item.courseId] || item.courseId}</p>
                      <p className="text-[9px] text-[#8680B0] font-bold uppercase">{item.employee.setor}</p>
                    </td>
                    <td className="px-5 py-4 text-xs font-bold text-[#181236] tabular-nums">
                      {formatDateBR(item.record.expiryDate)}
                    </td>
                    <td className="px-5 py-4 text-center">
                      <span
                        className={`inline-block px-3 py-1 rounded-xl text-[8px] font-black uppercase tracking-wider whitespace-nowrap ${
                          item.record.status === 'VALID'
                            ? 'bg-[#E6FAF0] text-[#00A850]'
                            : item.record.status === 'EXPIRING'
                              ? 'bg-[#FDF3E7] text-[#C27803]'
                              : item.record.status === 'EXPIRED'
                                ? 'bg-red-100 text-red-700'
                                : 'bg-gray-100 text-gray-600'
                        }`}
                      >
                        {STATUS_CONFIG[item.record.status as TrainingStatus]?.label || item.record.status}
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="px-8 py-16 text-center">
                    <p className="text-[#8680B0] font-bold text-xs uppercase tracking-wider">
                      Nenhum registro encontrado para os filtros aplicados
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* CONTROLES DE PAGINAÇÃO */}
        {totalPages > 1 && (
          <div className="flex flex-col sm:flex-row justify-between items-center px-6 py-4 bg-[#FAF9FE] border-t border-[#ECEAF6] gap-3">
            <p className="text-xs font-semibold text-[#8B85B5] tabular-nums">
              Mostrando <span className="font-bold text-[#181236]">{(currentPage - 1) * pageSize + 1}</span> até{' '}
              <span className="font-bold text-[#181236]">{Math.min(currentPage * pageSize, reportData.length)}</span> de{' '}
              <span className="font-bold text-[#181236]">{reportData.length}</span> registros
            </p>
            <div className="flex items-center gap-2">
              <button
                disabled={currentPage === 1}
                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                className="px-3.5 py-1.5 rounded-xl border border-[#DEDBF2] bg-white hover:bg-[#F2F0FB] disabled:opacity-40 disabled:cursor-not-allowed text-xs font-bold text-[#5439C7] transition-all"
              >
                ◀ Anterior
              </button>
              <span className="text-xs font-extrabold text-[#181236] px-2 tabular-nums">
                {currentPage} / {totalPages}
              </span>
              <button
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                className="px-3.5 py-1.5 rounded-xl border border-[#DEDBF2] bg-white hover:bg-[#F2F0FB] disabled:opacity-40 disabled:cursor-not-allowed text-xs font-bold text-[#5439C7] transition-all"
              >
                Próxima ▶
              </button>
            </div>
          </div>
        )}
      </div>

      {/* VERSÃO DEDICADA DE IMPRESSÃO A4 ALTA DENSIDADE (100% DOS FILTROS APLICADOS, SEM CORTES) */}
      <div className="print-only w-full text-gray-900 bg-white">
        <div className="border-b-2 border-gray-800 pb-1.5 mb-2">
          <div className="flex justify-between items-baseline">
            <h1 className="text-[12px] font-black uppercase tracking-tight text-gray-900">
              ControlSST • Relatório de Auditoria Normativa
            </h1>
            <span className="text-[8px] font-bold text-gray-600 tabular-nums">
              Emitido em {new Date().toLocaleString('pt-BR')}
            </span>
          </div>
          <div className="flex justify-between items-start gap-4 mt-1 text-[8px] leading-tight">
            <p className="font-semibold text-gray-700 break-words max-w-[68%]">
              <span className="font-black uppercase text-gray-900">Filtros:</span> {activeFiltersSummary}
            </p>
            <p className="font-bold text-gray-900 whitespace-nowrap tabular-nums">
              Colabs: {stats.uniqueEmployees} | Reg: {stats.totalRecords} |{' '}
              <span className="text-emerald-800">Vál: {stats.valid}</span> |{' '}
              <span className="text-amber-700">Al: {stats.expiring}</span> |{' '}
              <span className="text-red-700">Venc: {stats.expired}</span>
            </p>
          </div>
        </div>

        <table className="w-full table-fixed border-collapse text-[8.5px] leading-[1.15]">
          <thead className="bg-gray-100 text-gray-900 border-y border-gray-800 font-black uppercase text-[7.5px]">
            <tr>
              <th className="w-[8%] px-1 py-1 text-left">RE</th>
              <th className="w-[24%] px-1 py-1 text-left">Colaborador</th>
              <th className="w-[21%] px-1 py-1 text-left">Empresa / Setor</th>
              <th className="w-[6%] px-1 py-1 text-center">Sit.</th>
              <th className="w-[23%] px-1 py-1 text-left">Treinamento / NR</th>
              <th className="w-[9%] px-1 py-1 text-center">Vencim.</th>
              <th className="w-[9%] px-1 py-1 text-center">Status</th>
            </tr>
          </thead>
          <tbody>
            {reportData.length > 0 ? (
              reportData.map((item, idx) => {
                const st = item.record.status as TrainingStatus;
                const sit = item.employee.situation as EmployeeSituation;
                const statusColor =
                  st === 'VALID'
                    ? 'text-emerald-800'
                    : st === 'EXPIRING'
                      ? 'text-amber-700'
                      : st === 'EXPIRED'
                        ? 'text-red-700'
                        : 'text-gray-500';

                return (
                  <tr
                    key={`${item.employee.id}-${item.courseId}-${idx}`}
                    className={`border-b border-gray-200 ${idx % 2 === 1 ? 'bg-gray-50' : 'bg-white'}`}
                  >
                    <td className="px-1 py-[2.5px] font-bold text-gray-700 truncate tabular-nums">
                      {item.employee.registration}
                    </td>
                    <td className="px-1 py-[2.5px] font-bold text-gray-900 uppercase break-words">
                      {item.employee.name}
                    </td>
                    <td className="px-1 py-[2.5px] text-gray-700 break-words">
                      {item.employee.company} • {item.employee.setor}
                    </td>
                    <td className="px-1 py-[2.5px] text-center font-bold text-gray-700">
                      {SITUATION_SHORT_LABEL[sit] || sit}
                    </td>
                    <td className="px-1 py-[2.5px] font-semibold text-gray-900 break-words">
                      {COURSE_NAME_MAP[item.courseId] || item.courseId}
                    </td>
                    <td className="px-1 py-[2.5px] text-center font-bold text-gray-800 whitespace-nowrap tabular-nums">
                      {formatDateBR(item.record.expiryDate)}
                    </td>
                    <td className={`px-1 py-[2.5px] text-center font-black uppercase whitespace-nowrap ${statusColor}`}>
                      {STATUS_SHORT_LABEL[st] || st}
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-gray-500 font-bold uppercase text-[9px]">
                  Nenhum registro encontrado para os filtros aplicados
                </td>
              </tr>
            )}
          </tbody>
        </table>

        <div className="mt-2 pt-1.5 border-t border-gray-300 flex justify-between text-[7.5px] font-bold text-gray-500 uppercase">
          <span>ControlSST • Sistema de Gestão Normativa SST</span>
          <span>Total Impresso: {reportData.length} registros</span>
        </div>
      </div>
    </div>
  );
};

export default Reports;
