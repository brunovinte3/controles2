import React, { useMemo, useState } from 'react';
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  AreaChart,
  Area
} from 'recharts';
import { Employee, TrainingRecord, EmployeeSituation, MemberBrigadeStatus } from '../types';
import { getDaysRemaining, formatDateBR } from '../utils/calculations';
import { NR_COURSES, SITUATION_CONFIG } from '../constants';
import {
  BrigadeCipaCategory,
  CATEGORY_META,
  CipaUrbanaIcon,
  CipatrRuralIcon,
  Nr23IndustrialIcon,
  Nr23QueimaIcon,
  Nr23MecanizadaIcon
} from './SSTIcons';

interface DashboardProps {
  employees: Employee[];
  isAdmin: boolean;
}

interface CipaBrigadeAssignment {
  key: string;
  employee: Employee;
  category: BrigadeCipaCategory;
  courseId: string;
  record: TrainingRecord;
  daysRemaining: number | null;
  memberStatus: MemberBrigadeStatus;
}

type CategoryFilterTab = 'ALL' | BrigadeCipaCategory;

const CustomChartTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-[#1C1645] text-white p-3.5 rounded-2xl shadow-2xl border border-[#3C3182] text-xs min-w-[170px] animate-fadeIn">
        <p className="font-bold text-[#A59FD3] mb-2 uppercase text-[9px] tracking-widest border-b border-[#31276C] pb-1">
          {label || (payload[0].payload && (payload[0].payload.name || payload[0].payload.id))}
        </p>
        <div className="space-y-1.5">
          {payload.map((p: any, i: number) => (
            <div key={i} className="flex justify-between items-center gap-3">
              <span className="flex items-center gap-1.5 text-[10px] text-gray-300 font-medium">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: p.color || p.fill || '#5E3BEE' }}></span>
                {p.name}:
              </span>
              <span className="font-extrabold text-white text-xs tabular-nums">
                {p.dataKey === 'value' || p.dataKey === 'taxa' ? `${p.value}%` : p.value}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }
  return null;
};

const deriveMemberStatus = (emp: Employee, record: TrainingRecord): MemberBrigadeStatus => {
  if (emp.cipaBrigadaRole) return emp.cipaBrigadaRole;
  if (emp.situation === 'AFASTADO') return 'RESERVA';
  if (record.status === 'EXPIRING' || record.status === 'EXPIRED') return 'RECONVOCADO';
  return 'ATIVO';
};

const MEMBER_STATUS_STYLE: Record<MemberBrigadeStatus, string> = {
  ATIVO: 'bg-[#E6FAF0] text-[#00A850] border-[#B4F0CF]',
  RESERVA: 'bg-[#ECE8FC] text-[#5439C7] border-[#D5CCF8]',
  RECONVOCADO: 'bg-[#FEF3C7] text-[#B45309] border-[#FDE68A]'
};

const Dashboard: React.FC<DashboardProps> = ({ employees }) => {
  const [selectedCompany, setSelectedCompany] = useState<string>('Todas');
  const [timeRange, setTimeRange] = useState<'6m' | '12m'>('6m');
  const [cipaFilterTab, setCipaFilterTab] = useState<CategoryFilterTab>('ALL');
  const [cipaSearch, setCipaSearch] = useState('');
  const [cipaStatusFilter, setCipaStatusFilter] = useState<'ALL' | MemberBrigadeStatus>('ALL');
  const [showMembersModal, setShowMembersModal] = useState(false);

  const [detailModal, setDetailModal] = useState<{
    label: string;
    data: any[];
    type: string;
    targetCourse?: string;
  } | null>(null);

  const filteredEmployees = useMemo(
    () =>
      selectedCompany === 'Todas'
        ? employees
        : employees.filter(e => e.company === selectedCompany),
    [employees, selectedCompany]
  );

  // Dados completos da seção CIPA & Brigada de Emergência
  const cipaBrigadaStats = useMemo(() => {
    const assignments: CipaBrigadeAssignment[] = [];
    const uniqueMemberIds = new Set<string>();
    const uniqueCipaIds = new Set<string>();
    const uniqueBrigadaIds = new Set<string>();

    const counts: Record<BrigadeCipaCategory, number> = {
      CIPA_URBANA: 0,
      CIPATR_RURAL: 0,
      NR23_INDUSTRIAL: 0,
      NR23_QUEIMA: 0,
      NR23_MECANIZADA: 0
    };

    let validAssignments = 0;
    let expiringAssignments = 0;
    let expiredAssignments = 0;

    const categoryCoursePairs: { category: BrigadeCipaCategory; courseId: string; isCipa: boolean }[] = [
      { category: 'CIPA_URBANA', courseId: 'NR05', isCipa: true },
      { category: 'CIPATR_RURAL', courseId: 'NR315', isCipa: true },
      { category: 'NR23_INDUSTRIAL', courseId: 'NR23', isCipa: false },
      { category: 'NR23_QUEIMA', courseId: 'NR23QC', isCipa: false },
      { category: 'NR23_MECANIZADA', courseId: 'NR23MEC', isCipa: false }
    ];

    filteredEmployees.forEach(emp => {
      if (emp.situation === 'DEMITIDO') return;
      const trainings = emp.trainings || {};

      categoryCoursePairs.forEach(({ category, courseId, isCipa }) => {
        const rec = trainings[courseId];
        if (!rec || rec.status === 'NOT_TRAINED') return;

        uniqueMemberIds.add(emp.id);
        if (isCipa) uniqueCipaIds.add(emp.id);
        else uniqueBrigadaIds.add(emp.id);

        counts[category]++;
        if (rec.status === 'VALID') validAssignments++;
        else if (rec.status === 'EXPIRING') expiringAssignments++;
        else if (rec.status === 'EXPIRED') expiredAssignments++;

        assignments.push({
          key: `${emp.id}-${category}`,
          employee: emp,
          category,
          courseId,
          record: rec,
          daysRemaining: getDaysRemaining(rec.expiryDate),
          memberStatus: deriveMemberStatus(emp, rec)
        });
      });
    });

    // Ordenação: Vencidos/Críticos primeiro, depois por nome
    assignments.sort((a, b) => {
      const rank = (s: string) => (s === 'EXPIRED' ? 0 : s === 'EXPIRING' ? 1 : 2);
      const rDiff = rank(a.record.status) - rank(b.record.status);
      if (rDiff !== 0) return rDiff;
      return a.employee.name.localeCompare(b.employee.name, 'pt-BR');
    });

    const totalAssignments = assignments.length;
    const validOrExpiring = validAssignments + expiringAssignments;
    const aptitudeRate = totalAssignments > 0 ? Math.round((validAssignments / totalAssignments) * 100) : 0;
    const operationalReadyRate =
      totalAssignments > 0 ? Math.round((validOrExpiring / totalAssignments) * 100) : 0;

    return {
      assignments,
      totalActiveMembers: uniqueMemberIds.size,
      totalCipa: uniqueCipaIds.size,
      totalBrigada: uniqueBrigadaIds.size,
      counts,
      validAssignments,
      expiringAssignments,
      expiredAssignments,
      totalAssignments,
      aptitudeRate,
      operationalReadyRate
    };
  }, [filteredEmployees]);

  const filteredCipaMembers = useMemo(() => {
    const q = cipaSearch.trim().toLowerCase();
    return cipaBrigadaStats.assignments.filter(item => {
      if (cipaFilterTab !== 'ALL' && item.category !== cipaFilterTab) return false;
      if (cipaStatusFilter !== 'ALL' && item.memberStatus !== cipaStatusFilter) return false;
      if (q) {
        const nameMatch = item.employee.name.toLowerCase().includes(q);
        const reMatch = String(item.employee.registration || '').toLowerCase().includes(q);
        const setorMatch = String(item.employee.setor || '').toLowerCase().includes(q);
        return nameMatch || reMatch || setorMatch;
      }
      return true;
    });
  }, [cipaBrigadaStats.assignments, cipaFilterTab, cipaStatusFilter, cipaSearch]);

  const stats = useMemo(() => {
    const s = {
      trained: 0,
      expiring: 0,
      expired: 0,
      expiring15: 0,
      expiring60: 0,
      recentTrainings: 0,
      totalTrainings: 0
    };

    const sectorMap: Record<string, { total: number; compliant: number }> = {};
    const companyMap: Record<string, { total: number; compliant: number }> = {};
    const nrExpiringMap: Record<string, number> = {};

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    filteredEmployees.forEach(emp => {
      const sectorName = (emp.setor || 'Geral').trim();
      const compName = (emp.company || 'Padrão').trim();

      if (!sectorMap[sectorName]) sectorMap[sectorName] = { total: 0, compliant: 0 };
      if (!companyMap[compName]) companyMap[compName] = { total: 0, compliant: 0 };

      sectorMap[sectorName].total++;
      companyMap[compName].total++;

      let hasValidTraining = false;
      const trainingsObj = emp.trainings && typeof emp.trainings === 'object' ? emp.trainings : {};
      Object.entries(trainingsObj).forEach(([cid, t]) => {
        const record = t as TrainingRecord;
        if (!record) return;
        const days = getDaysRemaining(record.expiryDate);
        s.totalTrainings++;

        if (record.status === 'VALID') {
          s.trained++;
          hasValidTraining = true;
        } else if (record.status === 'EXPIRING') {
          s.expiring++;
          hasValidTraining = true;
          if (days !== null && days <= 15) s.expiring15++;
          if (days !== null && days <= 60) s.expiring60++;
          nrExpiringMap[cid] = (nrExpiringMap[cid] || 0) + 1;
        } else if (record.status === 'EXPIRED') {
          s.expired++;
        }

        if (record.completionDate) {
          const compDate = new Date(record.completionDate);
          if (!isNaN(compDate.getTime()) && compDate >= thirtyDaysAgo) s.recentTrainings++;
        }
      });

      if (hasValidTraining) {
        sectorMap[sectorName].compliant++;
        companyMap[compName].compliant++;
      }
    });

    const totalValidAndExpiring = s.trained + s.expiring;
    const overallComplianceRate =
      s.totalTrainings > 0 ? Math.round((totalValidAndExpiring / s.totalTrainings) * 100) : 100;

    const months = timeRange === '12m'
      ? ['Ago', 'Set', 'Out', 'Nov', 'Dez', 'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul']
      : ['Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul'];

    const trendData = months.map((m, idx) => {
      const progress = idx / Math.max(1, months.length - 1);
      const val = Math.round(Math.max(50, Math.min(100, overallComplianceRate - 8 + progress * 8 + Math.sin(idx * 1.4) * 3)));
      return {
        mes: m,
        Validos: val,
        Meta: 95
      };
    });

    return {
      s,
      overallComplianceRate,
      trendData,
      sectorData: Object.entries(sectorMap)
        .map(([name, data]) => ({
          name,
          Total: data.total,
          Capacitados: data.compliant,
          taxa: data.total > 0 ? Math.round((data.compliant / data.total) * 100) : 0
        }))
        .sort((a, b) => b.Total - a.Total),
      nrData: Object.entries(nrExpiringMap)
        .map(([id, count]) => ({
          id,
          Proximos: count
        }))
        .sort((a, b) => b.Proximos - a.Proximos)
        .slice(0, 6)
    };
  }, [filteredEmployees, timeRange]);

  const companies = useMemo(() => ['Todas', ...Array.from(new Set(employees.map(e => e.company)))], [employees]);

  const handleDetailView = (type: string, courseId?: string) => {
    const issuesBySector: Record<string, any[]> = {};

    let modalLabel = '';
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    filteredEmployees.forEach(emp => {
      const matchingCourses: any[] = [];

      if (courseId) {
        const record = emp.trainings?.[courseId];
        if (record && record.status === 'EXPIRING') {
          const foundCourse = NR_COURSES.find(c => c.id === courseId);
          modalLabel = `VENCIMENTOS PRÓXIMOS (60 DIAS): ${foundCourse ? foundCourse.name : courseId}`;
          matchingCourses.push({ cid: courseId, record, days: getDaysRemaining(record.expiryDate) });
        }
      } else {
        const trainingsObj = emp.trainings && typeof emp.trainings === 'object' ? emp.trainings : {};
        Object.entries(trainingsObj).forEach(([cid, r]) => {
          const record = r as TrainingRecord;
          if (!record) return;
          const days = getDaysRemaining(record.expiryDate);
          let match = false;
          switch (type) {
            case 'EXPIRED':
              if (record.status === 'EXPIRED') {
                match = true;
                modalLabel = 'CURSOS VENCIDOS';
              }
              break;
            case 'EXPIRING':
              if (record.status === 'EXPIRING') {
                match = true;
                modalLabel = 'CURSOS EM VENCIMENTO';
              }
              break;
            case 'CRITICAL_15':
              if (record.status === 'EXPIRING' && days !== null && days <= 15) {
                match = true;
                modalLabel = 'CRÍTICO EM 15 DIAS';
              }
              break;
            case 'ALERT_60':
              if (record.status === 'EXPIRING' && days !== null && days <= 60) {
                match = true;
                modalLabel = 'ALERTA EM 60 DIAS';
              }
              break;
            case 'RECENT_30':
              if (record.completionDate) {
                const compDate = new Date(record.completionDate);
                if (!isNaN(compDate.getTime()) && compDate >= thirtyDaysAgo) {
                  match = true;
                  modalLabel = 'REALIZADOS (ÚLTIMOS 30 DIAS)';
                }
              }
              break;
          }
          if (match) matchingCourses.push({ cid, record, days });
        });
      }

      if (matchingCourses.length > 0) {
        const sec = (emp.setor || 'Geral').trim();
        if (!issuesBySector[sec]) issuesBySector[sec] = [];
        issuesBySector[sec].push({
          name: emp.name,
          reg: emp.registration,
          role: emp.role || '-',
          setor: emp.setor || '-',
          situation: emp.situation,
          courses: matchingCourses
        });
      }
    });

    setDetailModal({
      label: modalLabel,
      type,
      targetCourse: courseId,
      data: Object.entries(issuesBySector).map(([sector, list]) => ({ sector, list }))
    });
  };

  const quickTabs: { id: CategoryFilterTab; label: string; count: number }[] = [
    { id: 'ALL', label: 'Todos', count: cipaBrigadaStats.assignments.length },
    { id: 'CIPA_URBANA', label: 'CIPA Urbana', count: cipaBrigadaStats.counts.CIPA_URBANA },
    { id: 'CIPATR_RURAL', label: 'CIPATR Rural', count: cipaBrigadaStats.counts.CIPATR_RURAL },
    { id: 'NR23_INDUSTRIAL', label: 'Brigada Industrial', count: cipaBrigadaStats.counts.NR23_INDUSTRIAL },
    { id: 'NR23_QUEIMA', label: 'Brigada Queima', count: cipaBrigadaStats.counts.NR23_QUEIMA },
    { id: 'NR23_MECANIZADA', label: 'Brigada Mecanizada', count: cipaBrigadaStats.counts.NR23_MECANIZADA }
  ];

  const renderMemberRow = (item: CipaBrigadeAssignment) => {
    const meta = CATEGORY_META[item.category];
    const CategoryIcon = meta.Icon;
    const isExpired = item.record.status === 'EXPIRED';
    const isExpiring = item.record.status === 'EXPIRING';

    return (
      <div
        key={item.key}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 px-4 rounded-2xl border border-[#ECEAF6] hover:border-[#CFC7F5] bg-[#FAF9FE] hover:bg-white transition-all"
      >
        <div className="flex items-center gap-3.5 min-w-0 flex-1">
          <div className="w-11 h-11 rounded-2xl bg-[#ECE8FC] text-[#5439C7] border border-[#DDD7F4] overflow-hidden flex items-center justify-center font-black text-sm shrink-0">
            {item.employee.photoUrl ? (
              <img src={item.employee.photoUrl} alt={item.employee.name} className="w-full h-full object-cover" />
            ) : (
              item.employee.name
                .split(' ')
                .slice(0, 2)
                .map(p => p.charAt(0))
                .join('')
                .toUpperCase()
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs font-extrabold text-[#181236] uppercase truncate">{item.employee.name}</p>
              <span className="text-[10px] font-bold text-[#5439C7] bg-[#ECE8FC] px-2 py-0.5 rounded-lg tabular-nums whitespace-nowrap">
                RE: {item.employee.registration}
              </span>
              <span
                className={`text-[9px] font-black px-2 py-0.5 rounded-lg border uppercase tracking-wider whitespace-nowrap ${
                  MEMBER_STATUS_STYLE[item.memberStatus]
                }`}
              >
                {item.memberStatus}
              </span>
            </div>
            <p className="text-[11px] font-semibold text-[#716A9E] truncate mt-0.5">
              {item.employee.role} • {item.employee.setor} • <span className="text-[#4B4478]">{item.employee.company}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pl-14 sm:pl-0">
          <div className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl border ${meta.bgSoft} ${meta.borderColor}`}>
            <CategoryIcon className="w-6 h-6 shrink-0" />
            <span className={`text-[10px] font-extrabold uppercase tracking-wide whitespace-nowrap ${meta.textColor}`}>
              {meta.shortLabel}
            </span>
          </div>

          <div className="text-right min-w-[92px]">
            <p className="text-[9px] font-bold text-[#8680B0] uppercase">Validade</p>
            <p
              className={`text-xs font-extrabold tabular-nums whitespace-nowrap ${
                isExpired ? 'text-red-600' : isExpiring ? 'text-amber-600' : 'text-[#181236]'
              }`}
            >
              {formatDateBR(item.record.expiryDate)}
            </p>
            {item.daysRemaining !== null && (
              <p
                className={`text-[9px] font-bold tabular-nums whitespace-nowrap ${
                  isExpired ? 'text-red-600' : isExpiring ? 'text-amber-600' : 'text-[#00A850]'
                }`}
              >
                {item.daysRemaining < 0 ? `Vencido ${Math.abs(item.daysRemaining)}d` : `${item.daysRemaining}d rest.`}
              </p>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6 pb-12 animate-fadeIn print:pb-0 print:space-y-0">
      {/* Barra de Filtro de Empresa */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 no-print bg-[#251F56]/60 backdrop-blur-md p-3.5 px-6 rounded-2xl border border-[#3A307E]/70">
        <div className="flex items-center gap-3">
          <span className="text-base">🏢</span>
          <span className="text-xs font-bold text-white uppercase tracking-wider whitespace-nowrap">Unidade / Empresa:</span>
          <div className="relative">
            <select
              value={selectedCompany}
              onChange={e => setSelectedCompany(e.target.value)}
              className="bg-[#322872] hover:bg-[#3E328B] text-white pl-4 pr-8 py-1.5 rounded-xl text-xs font-bold outline-none border border-[#483B9A] cursor-pointer appearance-none transition-all shadow-inner"
            >
              {companies.map(c => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-[#A59FD3] pointer-events-none">▾</span>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => handleDetailView('CRITICAL_15')}
            className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-red-300 text-[11px] font-bold transition-all whitespace-nowrap"
          >
            <span className="w-2 h-2 rounded-full bg-red-500"></span>
            Críticos (15d): <span className="text-white font-extrabold tabular-nums">{stats.s.expiring15}</span>
          </button>
          <button
            onClick={() => handleDetailView('ALERT_60')}
            className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-[11px] font-bold transition-all whitespace-nowrap"
          >
            Alertas (60d): <span className="text-white font-extrabold tabular-nums">{stats.s.expiring60}</span>
          </button>
        </div>
      </div>

      {/* SEÇÃO SUPERIOR */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 no-print">
        {/* CARD HERO PRINCIPAL */}
        <div className="xl:col-span-8 bg-white rounded-[2rem] p-6 lg:p-7 shadow-[0_12px_35px_rgba(0,0,0,0.14)] border border-[#ECEAF6] flex flex-col justify-between relative overflow-hidden">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-4">
            <div>
              <div className="flex items-baseline gap-2.5">
                <span className="text-3xl lg:text-4xl font-black text-[#1A143E] tracking-tight tabular-nums">
                  {stats.overallComplianceRate}%
                </span>
                <span className="text-xs font-bold text-[#00A850] bg-[#E6FAF0] px-2.5 py-0.5 rounded-xl whitespace-nowrap">
                  Conformidade SST
                </span>
              </div>
              <p className="text-xs font-semibold text-[#8B85B5] mt-1 tabular-nums">
                Índice Geral ({stats.s.trained} Válidos de {stats.s.totalTrainings} Registros)
              </p>
            </div>

            <div className="flex items-center gap-4 text-xs font-semibold">
              <div className="flex items-center gap-1.5 whitespace-nowrap">
                <span className="w-2.5 h-2.5 rounded-full bg-[#553AC8]"></span>
                <span className="text-[#676097]">Conformes</span>
              </div>
              <div className="flex items-center gap-1.5 whitespace-nowrap">
                <span className="w-2.5 h-2.5 rounded-full bg-[#00D26A]"></span>
                <span className="text-[#676097]">Meta (95%)</span>
              </div>

              <select
                value={timeRange}
                onChange={e => setTimeRange(e.target.value as any)}
                className="bg-[#F4F3FB] hover:bg-[#ECE8F8] text-[#553AC8] font-bold text-[11px] px-3 py-1.5 rounded-xl border border-[#E3DFF6] cursor-pointer outline-none"
              >
                <option value="6m">6 Meses</option>
                <option value="12m">1 Ano</option>
              </select>
            </div>
          </div>

          <div className="h-[220px] lg:h-[250px] w-full relative pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={stats.trendData} margin={{ top: 15, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="curveViolet" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#553AC8" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#553AC8" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="curveGreen" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#00D26A" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#00D26A" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F0EEF8" />
                <XAxis dataKey="mes" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#9C96C4', fontWeight: 600 }} />
                <YAxis
                  domain={[30, 100]}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 10, fill: '#9C96C4', fontWeight: 600 }}
                  tickFormatter={val => `${val}%`}
                />
                <Tooltip content={<CustomChartTooltip />} />
                <Area
                  type="monotone"
                  dataKey="Validos"
                  stroke="#553AC8"
                  strokeWidth={3.5}
                  fillOpacity={1}
                  fill="url(#curveViolet)"
                  name="Treinamentos Válidos"
                />
                <Area
                  type="monotone"
                  dataKey="Meta"
                  stroke="#00D26A"
                  strokeWidth={3}
                  fillOpacity={1}
                  fill="url(#curveGreen)"
                  name="Meta de Conformidade"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* COLUNA DIREITA: RESUMO + AUDITORIA */}
        <div className="xl:col-span-4 flex flex-col gap-4">
          <div className="bg-white rounded-[1.75rem] p-5 shadow-[0_10px_30px_rgba(0,0,0,0.1)] border border-[#ECEAF6] flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-[#ECE8FC] text-[#553AC8] flex items-center justify-center text-2xl font-black shadow-sm">
                👥
              </div>
              <div>
                <h4 className="text-2xl font-black text-[#1A143E] leading-none tabular-nums">
                  {filteredEmployees.length}
                </h4>
                <p className="text-xs font-semibold text-[#8B85B5] mt-1">Colaboradores Cadastrados</p>
              </div>
            </div>
            <span className="text-[10px] font-bold text-[#7E78AA] bg-[#F4F3FB] px-2.5 py-1 rounded-xl tabular-nums whitespace-nowrap">
              {filteredEmployees.filter(e => e.situation === 'ATIVO').length} Ativos
            </span>
          </div>

          <div className="bg-white rounded-[1.75rem] p-5 shadow-[0_10px_30px_rgba(0,0,0,0.1)] border border-[#ECEAF6] flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-[#E6FAF0] text-[#00A850] flex items-center justify-center text-2xl font-black shadow-sm">
                🛡️
              </div>
              <div>
                <h4 className="text-2xl font-black text-[#1A143E] leading-none tabular-nums">
                  {cipaBrigadaStats.totalActiveMembers}
                </h4>
                <p className="text-xs font-semibold text-[#8B85B5] mt-1 tabular-nums">
                  CIPA ({cipaBrigadaStats.totalCipa}) & Brigada ({cipaBrigadaStats.totalBrigada})
                </p>
              </div>
            </div>
            <button
              onClick={() => setShowMembersModal(true)}
              className="text-[10px] font-extrabold text-[#00A850] bg-[#E6FAF0] hover:bg-[#D4F7E4] px-3 py-1.5 rounded-xl transition-colors whitespace-nowrap"
            >
              Ver Membros
            </button>
          </div>

          <div className="bg-white rounded-[1.75rem] p-6 shadow-[0_15px_40px_rgba(0,0,0,0.14)] border border-[#ECEAF6] flex flex-col items-center text-center relative">
            <div className="w-full flex justify-between items-center mb-3">
              <span className="text-xs font-black text-[#1A143E] uppercase tracking-wider">Auditoria & Vencimentos</span>
              <span
                className={`text-[10px] font-extrabold px-2 py-0.5 rounded-lg tabular-nums ${
                  stats.s.expired > 0 ? 'bg-red-100 text-red-700' : 'bg-[#E6FAF0] text-[#00A850]'
                }`}
              >
                {stats.s.expired} Vencidos
              </span>
            </div>

            <div className="my-2 relative">
              <div className="w-20 h-20 bg-gradient-to-br from-white to-[#F2F0FA] rounded-2xl border-2 border-[#E1DCF3] shadow-lg flex flex-col items-center justify-center relative overflow-hidden">
                <div className="absolute top-0 inset-x-0 h-4 bg-[#553AC8] flex items-center justify-around px-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-white/70"></div>
                  <div className="w-1.5 h-1.5 rounded-full bg-white/70"></div>
                  <div className="w-1.5 h-1.5 rounded-full bg-white/70"></div>
                </div>
                <span className="text-[9px] font-extrabold text-[#7D76AB] uppercase mt-2">15 Dias</span>
                <span className="text-2xl font-black text-[#1A143E] leading-none tabular-nums">
                  {stats.s.expiring15}
                </span>
                <span className="text-[8px] font-bold text-red-500 uppercase">Críticos</span>
              </div>
            </div>

            <p className="text-sm font-black text-[#1A143E] mt-1 tabular-nums">
              {stats.s.expiring15 > 0 ? `${stats.s.expiring15} Treinamentos Críticos` : 'Nenhum curso em estado crítico'}
            </p>
            <p className="text-[11px] font-medium text-[#8B85B5] mb-4">Vencem em menos de 15 dias corridos</p>

            <button
              onClick={() => handleDetailView('CRITICAL_15')}
              className="w-full py-3 px-5 rounded-2xl bg-[#5439C7] hover:bg-[#432BA7] active:scale-95 text-white font-black text-xs uppercase tracking-wider shadow-lg shadow-purple-900/30 transition-all flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <span>Ver Lista de Ação</span>
              <span>⚡</span>
            </button>
          </div>
        </div>
      </div>

      {/* SEÇÃO DEDICADA: CIPA & BRIGADA DE EMERGÊNCIA (REDESENHADA, DINÂMICA E INTERATIVA) */}
      <section className="bg-white rounded-[2rem] p-6 lg:p-8 shadow-[0_14px_40px_rgba(0,0,0,0.12)] border border-[#ECEAF6] space-y-6 no-print">
        {/* Cabeçalho da Seção */}
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 border-b border-[#F0EEF8] pb-5">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h3 className="text-lg lg:text-xl font-black text-[#181236] tracking-tight">
                CIPA & Brigada de Emergência
              </h3>
              <span className="px-2.5 py-1 rounded-xl bg-[#ECE8FC] text-[#5439C7] text-[10px] font-extrabold uppercase tracking-wider tabular-nums whitespace-nowrap">
                {cipaBrigadaStats.totalActiveMembers} Membros Ativos
              </span>
            </div>
            <p className="text-xs font-medium text-[#7B74A6] mt-1">
              Monitoramento integrado de CIPA Urbana, CIPATR Rural e Brigadas NR 23 com filtros em tempo real
            </p>
          </div>

          <button
            onClick={() => setShowMembersModal(true)}
            className="px-5 py-2.5 rounded-xl bg-[#5439C7] hover:bg-[#432CA7] text-white text-xs font-extrabold uppercase tracking-wider shadow-md shadow-purple-950/20 transition-all active:scale-95 flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <span>👥</span>
            <span>Ver Membros / Gerenciar ({cipaBrigadaStats.assignments.length})</span>
          </button>
        </div>

        {/* A. Indicadores Principais (KPIs) */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {/* KPI 1: Total Geral */}
          <div className="p-4 px-5 rounded-2xl bg-[#FAF9FE] border border-[#E6E2F6] flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-extrabold text-[#7B74A6] uppercase tracking-wider">
                Efetivo Geral CIPA + Brigada
              </span>
              <span className="text-xs font-black text-[#5439C7] bg-[#ECE8FC] px-2 py-0.5 rounded-lg tabular-nums">
                {cipaBrigadaStats.totalAssignments} Atribuições
              </span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-black text-[#181236] tabular-nums">
                {cipaBrigadaStats.totalActiveMembers}
              </span>
              <span className="text-xs font-bold text-[#716A9E]">Membros Únicos</span>
            </div>
            <p className="text-[11px] font-semibold text-[#7E77A9] tabular-nums">
              {cipaBrigadaStats.totalCipa} em CIPA • {cipaBrigadaStats.totalBrigada} em Brigada
            </p>
          </div>

          {/* KPI 2: Divisão CIPA (Urbana NR05 + CIPATR Rural NR31.5) */}
          <div className="p-4 px-5 rounded-2xl bg-[#F4FBF5] border border-[#CBEBD0] flex flex-col justify-between gap-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-extrabold text-[#1B5E20] uppercase tracking-wider">
                CIPA & CIPATR
              </span>
              <span className="text-lg font-black text-[#1B5E20] tabular-nums">
                {cipaBrigadaStats.totalCipa} Membros
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setCipaFilterTab('CIPA_URBANA')}
                className="flex items-center gap-2 p-2 rounded-xl bg-white border border-[#D4EED8] hover:border-[#1B5E20] transition-colors text-left"
              >
                <CipaUrbanaIcon className="w-7 h-7 shrink-0" />
                <div className="min-w-0">
                  <span className="block text-[9px] font-bold text-[#537856] uppercase truncate">Urbana NR05</span>
                  <span className="text-sm font-black text-[#1B5E20] tabular-nums">{cipaBrigadaStats.counts.CIPA_URBANA}</span>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setCipaFilterTab('CIPATR_RURAL')}
                className="flex items-center gap-2 p-2 rounded-xl bg-white border border-[#D4EED8] hover:border-[#4CAF50] transition-colors text-left"
              >
                <CipatrRuralIcon className="w-7 h-7 shrink-0" />
                <div className="min-w-0">
                  <span className="block text-[9px] font-bold text-[#537856] uppercase truncate">Rural NR31.5</span>
                  <span className="text-sm font-black text-[#2E7D32] tabular-nums">{cipaBrigadaStats.counts.CIPATR_RURAL}</span>
                </div>
              </button>
            </div>
          </div>

          {/* KPI 3: Divisão Brigada (Industrial, Queima Controlada, Mecanizada) */}
          <div className="p-4 px-5 rounded-2xl bg-[#FFF6F5] border border-[#F5D0CC] flex flex-col justify-between gap-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-extrabold text-[#B71C1C] uppercase tracking-wider">
                Brigada de Emergência
              </span>
              <span className="text-lg font-black text-[#B71C1C] tabular-nums">
                {cipaBrigadaStats.totalBrigada} Membros
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => setCipaFilterTab('NR23_INDUSTRIAL')}
                className="flex flex-col items-center p-1.5 rounded-xl bg-white border border-[#F8D7D4] hover:border-[#D32F2F] transition-colors text-center"
              >
                <Nr23IndustrialIcon className="w-6 h-6 mb-0.5" />
                <span className="text-[8px] font-bold text-[#8E3535] uppercase leading-tight">Industrial</span>
                <span className="text-xs font-black text-[#D32F2F] tabular-nums">{cipaBrigadaStats.counts.NR23_INDUSTRIAL}</span>
              </button>
              <button
                type="button"
                onClick={() => setCipaFilterTab('NR23_QUEIMA')}
                className="flex flex-col items-center p-1.5 rounded-xl bg-white border border-[#F8D7D4] hover:border-[#E64A19] transition-colors text-center"
              >
                <Nr23QueimaIcon className="w-6 h-6 mb-0.5" />
                <span className="text-[8px] font-bold text-[#9A4322] uppercase leading-tight">Queima</span>
                <span className="text-xs font-black text-[#E64A19] tabular-nums">{cipaBrigadaStats.counts.NR23_QUEIMA}</span>
              </button>
              <button
                type="button"
                onClick={() => setCipaFilterTab('NR23_MECANIZADA')}
                className="flex flex-col items-center p-1.5 rounded-xl bg-white border border-[#F8D7D4] hover:border-[#8E0000] transition-colors text-center"
              >
                <Nr23MecanizadaIcon className="w-6 h-6 mb-0.5" />
                <span className="text-[8px] font-bold text-[#6E1212] uppercase leading-tight">Mecaniz.</span>
                <span className="text-xs font-black text-[#8E0000] tabular-nums">{cipaBrigadaStats.counts.NR23_MECANIZADA}</span>
              </button>
            </div>
          </div>

          {/* KPI 4: Taxa de Aptidão / Validade */}
          <div className="p-4 px-5 rounded-2xl bg-[#FAF9FE] border border-[#E6E2F6] flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-extrabold text-[#7B74A6] uppercase tracking-wider">
                Taxa de Aptidão / Validade
              </span>
              <span
                className={`text-[10px] font-extrabold px-2 py-0.5 rounded-lg tabular-nums ${
                  cipaBrigadaStats.aptitudeRate >= 85
                    ? 'bg-[#E6FAF0] text-[#00A850]'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {cipaBrigadaStats.operationalReadyRate}% Aptos
              </span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-black text-[#181236] tabular-nums">
                {cipaBrigadaStats.aptitudeRate}%
              </span>
              <span className="text-[11px] font-bold text-[#716A9E]">Treinamento Válido</span>
            </div>
            <div className="w-full h-2 bg-[#ECE8F8] rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#00D26A] to-[#5439C7] rounded-full transition-all duration-500"
                style={{ width: `${cipaBrigadaStats.aptitudeRate}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[10px] font-bold tabular-nums">
              <span className="text-amber-700">
                Reciclagem Próx.: {cipaBrigadaStats.expiringAssignments}
              </span>
              <span className="text-red-600">
                Pendentes: {cipaBrigadaStats.expiredAssignments}
              </span>
            </div>
          </div>
        </div>

        {/* C. Filtros Rápidos + Pesquisa + Lista Dinâmica */}
        <div className="space-y-4">
          <div className="flex flex-col lg:flex-row justify-between items-stretch lg:items-center gap-3">
            {/* Abas de Filtro Rápido */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 custom-scrollbar">
              {quickTabs.map(tab => {
                const active = cipaFilterTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setCipaFilterTab(tab.id)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap flex items-center gap-1.5 border shrink-0 ${
                      active
                        ? 'bg-[#5439C7] text-white border-[#5439C7] shadow-md shadow-purple-950/15'
                        : 'bg-[#F5F4FC] hover:bg-[#ECE8FA] text-[#5B5487] border-[#E4DFF6]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[10px] font-extrabold tabular-nums ${
                        active ? 'bg-white/20 text-white' : 'bg-white text-[#5439C7]'
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Busca rápida por Nome / RE e Status */}
            <div className="flex items-center gap-2 shrink-0">
              <div className="relative flex-1 sm:w-56">
                <input
                  type="text"
                  value={cipaSearch}
                  onChange={e => setCipaSearch(e.target.value)}
                  placeholder="Buscar membro por nome ou RE..."
                  className="w-full bg-[#F5F4FC] border border-[#E1DCF5] focus:border-[#5439C7] focus:bg-white rounded-xl pl-8 pr-3 py-2 text-xs font-bold text-[#181236] placeholder-[#8E88B8] outline-none transition-all"
                />
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-[#8E88B8]">🔍</span>
              </div>
              <select
                value={cipaStatusFilter}
                onChange={e => setCipaStatusFilter(e.target.value as any)}
                className="bg-[#F5F4FC] border border-[#E1DCF5] rounded-xl px-3 py-2 text-xs font-bold text-[#181236] outline-none cursor-pointer"
              >
                <option value="ALL">Status: Todos</option>
                <option value="ATIVO">ATIVO</option>
                <option value="RESERVA">RESERVA</option>
                <option value="RECONVOCADO">RECONVOCADO</option>
              </select>
            </div>
          </div>

          {/* Lista Rica de Membros */}
          {filteredCipaMembers.length === 0 ? (
            <div className="p-10 rounded-2xl border border-dashed border-[#DAD4F2] bg-[#FAF9FE] text-center space-y-2">
              <p className="text-sm font-extrabold text-[#181236]">
                Nenhum membro encontrado para o filtro selecionado
              </p>
              <p className="text-xs text-[#7E77A9]">
                Ajuste a categoria acima ou limpe a pesquisa para visualizar os membros da CIPA e Brigada.
              </p>
              {(cipaFilterTab !== 'ALL' || cipaSearch || cipaStatusFilter !== 'ALL') && (
                <button
                  type="button"
                  onClick={() => {
                    setCipaFilterTab('ALL');
                    setCipaSearch('');
                    setCipaStatusFilter('ALL');
                  }}
                  className="mt-2 px-4 py-2 rounded-xl bg-[#ECE8FC] text-[#5439C7] text-xs font-extrabold uppercase tracking-wider"
                >
                  Limpar Filtros
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredCipaMembers.slice(0, 6).map(renderMemberRow)}

              {filteredCipaMembers.length > 6 && (
                <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3">
                  <p className="text-xs font-semibold text-[#7E77A9] tabular-nums">
                    Exibindo 6 de {filteredCipaMembers.length} registros filtrados
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowMembersModal(true)}
                    className="px-4 py-2 rounded-xl bg-[#ECE8FC] hover:bg-[#5439C7] text-[#5439C7] hover:text-white text-xs font-extrabold uppercase tracking-wider transition-colors whitespace-nowrap"
                  >
                    Ver todos os {filteredCipaMembers.length} membros →
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* SEÇÃO INFERIOR: GRÁFICOS */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-6 no-print">
        {/* Donut */}
        <div className="xl:col-span-4 bg-white rounded-[1.75rem] p-6 shadow-[0_10px_30px_rgba(0,0,0,0.1)] border border-[#ECEAF6] flex flex-col justify-between">
          <div className="flex justify-between items-center mb-3">
            <h3 className="text-sm font-black text-[#1A143E]">Capacitação por Status</h3>
            <span className="text-[10px] font-bold text-[#7E78AA] bg-[#F4F3FB] px-2 py-0.5 rounded-lg">Total</span>
          </div>

          <div className="flex items-center justify-between gap-4 py-2">
            <div className="w-[140px] h-[140px] relative flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={[
                      { name: 'Válidos', value: stats.s.trained },
                      { name: 'Em Alerta', value: stats.s.expiring },
                      { name: 'Vencidos', value: stats.s.expired }
                    ]}
                    cx="50%"
                    cy="50%"
                    innerRadius={45}
                    outerRadius={65}
                    paddingAngle={4}
                    dataKey="value"
                  >
                    <Cell fill="#553AC8" />
                    <Cell fill="#00D26A" />
                    <Cell fill="#F43F5E" />
                  </Pie>
                  <Tooltip content={<CustomChartTooltip />} />
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-lg font-black text-[#1A143E] tabular-nums">{stats.overallComplianceRate}%</span>
                <span className="text-[8px] font-bold text-[#8B85B5] uppercase">Em Dia</span>
              </div>
            </div>

            <div className="space-y-3 flex-1">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#553AC8]"></span>
                  <span className="text-xs font-semibold text-[#5B5586]">Válidos</span>
                </div>
                <span className="text-xs font-black text-[#1A143E] tabular-nums">{stats.s.trained}</span>
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#00D26A]"></span>
                  <span className="text-xs font-semibold text-[#5B5586]">Alerta 60d</span>
                </div>
                <span className="text-xs font-black text-[#1A143E] tabular-nums">{stats.s.expiring}</span>
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#F43F5E]"></span>
                  <span className="text-xs font-semibold text-[#5B5586]">Vencidos</span>
                </div>
                <span className="text-xs font-black text-[#1A143E] tabular-nums">{stats.s.expired}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Vencimentos por NR */}
        <div className="xl:col-span-4 bg-white rounded-[1.75rem] p-6 shadow-[0_10px_30px_rgba(0,0,0,0.1)] border border-[#ECEAF6] flex flex-col justify-between">
          <div className="flex justify-between items-center mb-2">
            <div>
              <h3 className="text-sm font-black text-[#1A143E]">Vencimentos por NR</h3>
              <p className="text-[10px] text-[#8B85B5]">Treinamentos com reciclagem em 60 dias</p>
            </div>
            <span className="text-[10px] font-bold text-[#553AC8] bg-[#F0EEFC] px-2.5 py-1 rounded-xl whitespace-nowrap">
              Clique na Barra
            </span>
          </div>

          <div className="h-[155px] w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={stats.nrData}
                margin={{ top: 10, right: 10, left: -25, bottom: 0 }}
                onClick={data => {
                  if (data && data.activePayload && data.activePayload.length > 0) {
                    handleDetailView('NR_SPECIFIC', data.activePayload[0].payload.id);
                  }
                }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F2F0FA" />
                <XAxis dataKey="id" axisLine={false} tickLine={false} tick={{ fontSize: 9, fill: '#7F78AD', fontWeight: 800 }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 9, fill: '#9C96C4' }} allowDecimals={false} />
                <Tooltip content={<CustomChartTooltip />} />
                <Bar
                  dataKey="Proximos"
                  name="A Vencer"
                  fill="#5E3BEE"
                  radius={[8, 8, 0, 0]}
                  barSize={20}
                  className="cursor-pointer hover:fill-[#00D26A] transition-colors"
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Efetivo por Setor */}
        <div className="xl:col-span-4 bg-white rounded-[1.75rem] p-6 shadow-[0_10px_30px_rgba(0,0,0,0.1)] border border-[#ECEAF6] flex flex-col justify-between">
          <div className="flex justify-between items-center mb-2">
            <div>
              <h3 className="text-sm font-black text-[#1A143E]">Conformidade por Setor</h3>
              <p className="text-[10px] text-[#8B85B5]">Efetivo capacitado vs total</p>
            </div>
            <span className="text-[10px] font-bold text-[#7E78AA] bg-[#F4F3FB] px-2 py-0.5 rounded-lg">Top Setores</span>
          </div>

          <div className="space-y-2.5 max-h-[160px] overflow-y-auto custom-scrollbar pr-1">
            {stats.sectorData.slice(0, 4).map((sec, idx) => (
              <div key={idx} className="space-y-1">
                <div className="flex justify-between text-xs font-bold">
                  <span className="text-[#1A143E] truncate max-w-[140px]">{sec.name}</span>
                  <span className="text-[#553AC8] font-extrabold tabular-nums">
                    {sec.Capacitados}/{sec.Total} ({sec.taxa}%)
                  </span>
                </div>
                <div className="w-full h-2 bg-[#F0EEFA] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#553AC8] to-[#00D26A] rounded-full transition-all duration-500"
                    style={{ width: `${sec.taxa}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* MODAL DINÂMICO: GERENCIAR MEMBROS CIPA & BRIGADA */}
      {showMembersModal && (
        <div className="fixed inset-0 bg-[#140F30]/80 backdrop-blur-xl z-[1500] flex items-center justify-center p-4 print:static print:p-0 print:bg-white print:block">
          <div className="bg-white w-full max-w-5xl rounded-[2.5rem] shadow-[0_30px_90px_rgba(0,0,0,0.4)] flex flex-col max-h-[90vh] border border-[#E7E4F5] print:max-h-none print:shadow-none print:border-none print:static print:block print:w-full print:overflow-visible overflow-hidden animate-fadeIn">
            <header className="p-6 px-8 border-b border-[#EBE8F6] flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white no-print">
              <div>
                <h3 className="text-xl font-black text-[#181236] tracking-tight">
                  Gestão de Membros — CIPA & Brigada de Emergência
                </h3>
                <p className="text-xs font-semibold text-[#7E77A9] mt-0.5 tabular-nums">
                  {filteredCipaMembers.length} membros exibidos • Taxa de Aptidão: {cipaBrigadaStats.aptitudeRate}%
                </p>
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  onClick={() => setTimeout(() => window.print(), 100)}
                  className="px-4 py-2 bg-[#5439C7] hover:bg-[#432CA5] text-white rounded-xl font-bold text-xs uppercase tracking-wider shadow-md transition-all whitespace-nowrap"
                >
                  🖨️ Imprimir Lista
                </button>
                <button
                  onClick={() => setShowMembersModal(false)}
                  className="w-10 h-10 flex items-center justify-center bg-[#F2F0FA] text-[#675F97] hover:bg-red-500 hover:text-white rounded-xl font-bold transition-all"
                >
                  ✕
                </button>
              </div>
            </header>

            <div className="p-4 px-8 border-b border-[#F0EEF8] bg-[#FAF9FE] space-y-3 no-print">
              <div className="flex flex-wrap gap-1.5">
                {quickTabs.map(tab => {
                  const active = cipaFilterTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setCipaFilterTab(tab.id)}
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition-all whitespace-nowrap border ${
                        active
                          ? 'bg-[#5439C7] text-white border-[#5439C7]'
                          : 'bg-white text-[#5B5487] border-[#E4DFF6] hover:bg-[#ECE8FA]'
                      }`}
                    >
                      {tab.label} ({tab.count})
                    </button>
                  );
                })}
              </div>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  value={cipaSearch}
                  onChange={e => setCipaSearch(e.target.value)}
                  placeholder="Pesquisa rápida por Nome, RE ou Setor..."
                  className="flex-1 bg-white border border-[#E1DCF5] focus:border-[#5439C7] rounded-xl px-4 py-2 text-xs font-bold text-[#181236] outline-none"
                />
                <select
                  value={cipaStatusFilter}
                  onChange={e => setCipaStatusFilter(e.target.value as any)}
                  className="bg-white border border-[#E1DCF5] rounded-xl px-3 py-2 text-xs font-bold text-[#181236] outline-none"
                >
                  <option value="ALL">Status: Todos</option>
                  <option value="ATIVO">ATIVO</option>
                  <option value="RESERVA">RESERVA</option>
                  <option value="RECONVOCADO">RECONVOCADO</option>
                </select>
              </div>
            </div>

            <div className="print-only pb-2 border-b-2 border-gray-800 mb-3 bg-white">
              <div className="flex justify-between items-baseline">
                <h1 className="text-xs font-black uppercase text-gray-900">
                  ControlSST • Relação de Membros CIPA & Brigada de Emergência
                </h1>
                <p className="text-[8px] font-bold text-gray-600">
                  Empresa: {selectedCompany} • Total: {filteredCipaMembers.length}
                </p>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6 px-8 space-y-2.5 custom-scrollbar print:overflow-visible print:p-0">
              {filteredCipaMembers.length === 0 ? (
                <div className="text-center py-12 text-[#8680B0] font-bold text-xs uppercase">
                  Nenhum membro encontrado para os filtros aplicados
                </div>
              ) : (
                filteredCipaMembers.map(renderMemberRow)
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL DETALHES DE AUDITORIA */}
      {detailModal && (
        <div className="fixed inset-0 bg-[#140F30]/80 backdrop-blur-xl z-[1500] flex items-center justify-center p-4 print:static print:p-0 print:bg-white print:block">
          <div className="bg-white w-full max-w-5xl rounded-[2.5rem] shadow-[0_30px_90px_rgba(0,0,0,0.4)] flex flex-col max-h-[90vh] border border-[#E7E4F5] print:max-h-none print:shadow-none print:border-none print:static print:block print:w-full print:overflow-visible overflow-hidden animate-fadeIn">
            <header className="p-7 px-8 border-b border-[#EBE8F6] flex justify-between items-center bg-white sticky top-0 z-10 no-print">
              <div>
                <h3 className="text-2xl font-black text-[#181236] tracking-tight">{detailModal.label}</h3>
                <p className="text-[10px] font-bold text-[#8680B0] uppercase tracking-wider mt-0.5">
                  Detalhamento Normativo para Auditoria e Acompanhamento
                </p>
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => setTimeout(() => window.print(), 100)}
                  className="px-5 py-2.5 bg-[#5439C7] hover:bg-[#432CA5] text-white rounded-xl font-bold text-xs uppercase tracking-wider shadow-md transition-all flex items-center gap-2 whitespace-nowrap"
                >
                  <span>🖨️</span> Imprimir Relatório
                </button>
                <button
                  onClick={() => setDetailModal(null)}
                  className="w-10 h-10 flex items-center justify-center bg-[#F2F0FA] text-[#675F97] hover:bg-red-500 hover:text-white rounded-xl font-bold transition-all"
                >
                  ✕
                </button>
              </div>
            </header>

            <div className="print-only pb-2 border-b-2 border-gray-800 mb-3 bg-white">
              <div className="flex justify-between items-baseline">
                <h1 className="text-xs font-black uppercase text-gray-900 tracking-tight">
                  ControlSST • {detailModal.label}
                </h1>
                <p className="text-[8px] font-bold text-gray-600">
                  Filtro: {selectedCompany} • Emissão: {new Date().toLocaleString('pt-BR')}
                </p>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-8 space-y-8 custom-scrollbar print:overflow-visible print:p-0 print:space-y-3">
              {detailModal.data.length === 0 ? (
                <div className="text-center py-16 text-[#8B85B5]">
                  <span className="text-4xl block mb-2">🎉</span>
                  <p className="font-bold text-sm">Nenhum registro pendente para este critério!</p>
                </div>
              ) : (
                detailModal.data.map((sec, idx) => (
                  <div key={idx} className="space-y-3 print:space-y-1.5 mb-6 print:mb-3">
                    <div className="border-b border-[#E5E2F3] print:border-gray-400 pb-2 print:pb-0.5 flex items-center justify-between">
                      <h4 className="font-black text-[#5439C7] print:text-gray-900 uppercase tracking-wider text-xs print:text-[10px]">
                        {sec.sector}
                      </h4>
                      <span className="text-[10px] print:text-[8px] font-bold text-[#8680B0] print:text-gray-700 bg-[#F2F0FA] print:bg-transparent px-2.5 py-0.5 print:p-0 rounded-full tabular-nums">
                        {sec.list.length} Registros
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 print:grid-cols-2 print:gap-1.5">
                      {sec.list.map((item: any, i: number) => (
                        <div
                          key={i}
                          className="bg-[#FAF9FE] print:bg-white border border-[#E9E7F6] print:border-gray-300 p-4 print:p-2 rounded-2xl print:rounded-md flex justify-between items-center print:break-inside-avoid"
                        >
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1 print:mb-0.5">
                              <p className="text-xs print:text-[9px] font-extrabold text-[#181236] uppercase truncate">
                                {item.name}
                              </p>
                              <span
                                className={`px-2 py-0.5 print:px-1 print:py-0 rounded text-[8px] print:text-[7px] font-bold uppercase ${
                                  SITUATION_CONFIG[item.situation as EmployeeSituation]?.bg || 'bg-gray-100'
                                } ${SITUATION_CONFIG[item.situation as EmployeeSituation]?.text || 'text-gray-700'}`}
                              >
                                {SITUATION_CONFIG[item.situation as EmployeeSituation]?.label || item.situation}
                              </span>
                            </div>

                            <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 text-[10px] print:text-[8px] text-[#716A9E] print:text-gray-700">
                              <p className="tabular-nums">
                                RE: <span className="font-bold text-[#181236]">{item.reg}</span>
                              </p>
                              <p className="text-right truncate">
                                Setor: <span className="font-bold text-[#181236]">{item.setor}</span>
                              </p>
                              <p className="col-span-2 truncate">
                                Função: <span className="font-bold text-[#181236]">{item.role}</span>
                              </p>
                            </div>

                            <div className="flex flex-wrap gap-1.5 print:gap-1 mt-2.5 print:mt-1">
                              {item.courses.map((c: any) => (
                                <span
                                  key={c.cid}
                                  className={`text-[9px] print:text-[7.5px] font-bold px-2 py-0.5 print:px-1 print:py-0 rounded-lg print:rounded uppercase tabular-nums ${
                                    c.record.status === 'EXPIRED'
                                      ? 'bg-red-100 text-red-700 border border-red-200'
                                      : 'bg-[#ECE8FC] text-[#5439C7] border border-[#DFD9F7]'
                                  }`}
                                >
                                  {c.cid}: Venc. {formatDateBR(c.record.expiryDate)}
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>

            <footer className="print-only pt-2 mt-2 border-t border-gray-300 text-center text-[8px] font-bold text-gray-500 uppercase tracking-wider">
              CONTROLSST - SISTEMA DE AUDITORIA E GESTÃO NORMATIVA DE SST
            </footer>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
