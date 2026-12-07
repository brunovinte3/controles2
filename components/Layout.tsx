import React, { useState, useEffect } from 'react';
import { StorageService } from '../services/storage';
import { CompanyProfile, AdminProfile, Employee, SyncTelemetry } from '../types';

interface LayoutProps {
  children: React.ReactNode;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  userRole: 'admin' | 'visitor';
  employees?: Employee[];
  onLogout: () => void;
  onRefreshData?: (updatedEmployees?: Employee[]) => void;
}

const Layout: React.FC<LayoutProps> = ({
  children,
  activeTab,
  setActiveTab,
  userRole,
  employees = [],
  onLogout,
  onRefreshData
}) => {
  const isAdmin = userRole === 'admin';
  const [config, setConfig] = useState<{ company: CompanyProfile; admin: AdminProfile }>({
    company: StorageService.getCompanyProfile(),
    admin: StorageService.getAdminProfile()
  });
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncFeedback, setSyncFeedback] = useState<string | null>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [telemetry, setTelemetry] = useState<SyncTelemetry>(() => StorageService.getSyncTelemetry());
  const [globalSearch, setGlobalSearch] = useState('');
  const [showUserMenu, setShowUserMenu] = useState(false);

  useEffect(() => {
    StorageService.getAppSettings().then(cfg => {
      if (cfg) setConfig(cfg);
    });

    const unsub = StorageService.subscribeSyncStatus(next => {
      setTelemetry(next);
    });

    return () => unsub();
  }, []);

  const handleSync = async () => {
    if (isSyncing) return;
    setIsSyncing(true);
    setSyncFeedback(null);
    try {
      const result = await StorageService.forceSync();
      if (result.success) {
        if (onRefreshData) onRefreshData(result.employees);
        const seconds = (result.durationMs / 1000).toFixed(1);
        setSyncFeedback(
          result.source === 'cache'
            ? 'Offline (Cache Local)'
            : `Atualizado (${seconds}s)`
        );
        setTimeout(() => setSyncFeedback(null), 3500);
      }
    } finally {
      setIsSyncing(false);
    }
  };

  const statusIndicator = (() => {
    if (telemetry.state === 'offline') {
      return {
        label:
          telemetry.pendingCount > 0
            ? `Offline - ${telemetry.pendingCount} salvo(s) localmente`
            : 'Offline - Dados salvos localmente',
        shortLabel: 'Offline',
        dotClass: 'bg-amber-400',
        ping: false,
        badgeClass: 'bg-amber-500/15 border-amber-400/40 text-amber-200'
      };
    }
    if (telemetry.state === 'syncing' || isSyncing) {
      return {
        label:
          telemetry.pendingCount > 0
            ? `Sincronizando ${telemetry.pendingCount} pendente${telemetry.pendingCount > 1 ? 's' : ''}...`
            : 'Sincronizando...',
        shortLabel: 'Sincronizando...',
        dotClass: 'bg-[#00D26A]',
        ping: true,
        badgeClass: 'bg-[#553AC8]/40 border-[#7C5DFA]/60 text-white'
      };
    }
    if (telemetry.state === 'error') {
      return {
        label:
          telemetry.pendingCount > 0
            ? `Erro de conexão - Re-tentando (${telemetry.pendingCount})`
            : 'Erro de conexão - Re-tentando',
        shortLabel: 'Re-tentando...',
        dotClass: 'bg-red-500',
        ping: true,
        badgeClass: 'bg-red-500/15 border-red-400/50 text-red-200'
      };
    }
    return {
      label: 'Sincronizado',
      shortLabel: 'Sincronizado',
      dotClass: 'bg-[#00D26A]',
      ping: false,
      badgeClass: 'bg-[#00D26A]/15 border-[#00D26A]/35 text-[#86F7BA]'
    };
  })();

  const allTabs = [
    { id: 'dashboard', label: 'Dashboard', icon: '📊', shortLabel: 'Home', adminOnly: false },
    { id: 'employees', label: 'Colaboradores', icon: '👥', shortLabel: 'Equipe', adminOnly: true },
    { id: 'visitor_search', label: 'Consulta Rápida', icon: '🔍', shortLabel: 'Busca', adminOnly: false, visitorOnly: true },
    { id: 'reports', label: 'Relatórios & Auditoria', icon: '📋', shortLabel: 'Auditoria', adminOnly: false },
    { id: 'matrix', label: 'Matriz de Cursos', icon: '📜', shortLabel: 'Normas NR', adminOnly: false },
    { id: 'config', label: 'Configurações', icon: '⚙️', shortLabel: 'Ajustes', adminOnly: true }
  ];

  const visibleTabs = allTabs.filter(tab => {
    if (tab.adminOnly && !isAdmin) return false;
    if (tab.visitorOnly && isAdmin) return false;
    return true;
  });

  return (
    <div className="min-h-screen bg-[#181436] text-[#181236] font-['Plus_Jakarta_Sans',sans-serif] p-2 md:p-5 lg:p-6 antialiased flex flex-col justify-center print-layout-reset">
      <div className="w-full max-w-[1720px] mx-auto min-h-[96vh] rounded-[2.5rem] bg-gradient-to-br from-[#1e1944] via-[#231d50] to-[#292258] border border-[#372d77]/60 shadow-[0_30px_90px_rgba(10,8,30,0.65)] flex flex-col md:flex-row overflow-hidden relative print-layout-reset">
        {/* Barra Superior Mobile */}
        <div className="md:hidden flex items-center justify-between p-4 bg-[#211B4F] text-white no-print sticky top-0 z-[110] border-b border-[#362D78] gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-full bg-white flex items-center justify-center p-1.5 shadow-md shrink-0">
              <svg viewBox="0 0 40 40" className="w-full h-full">
                <circle cx="20" cy="20" r="18" fill="#181436" />
                <path d="M12 20 C12 14, 20 10, 26 14 C22 15, 17 18, 16 24 Z" fill="#00D26A" />
                <path d="M28 20 C28 26, 20 30, 14 26 C18 25, 23 22, 24 16 Z" fill="#6342E8" />
              </svg>
            </div>
            <div className="min-w-0">
              <span className="font-extrabold text-white text-base tracking-tight leading-none block truncate">ControlSST</span>
              <span className="inline-flex items-center gap-1.5 text-[10px] text-[#B8B2E3] font-semibold mt-0.5 truncate">
                <span className={`w-1.5 h-1.5 rounded-full ${statusIndicator.dotClass}`}></span>
                <span className="truncate">{statusIndicator.shortLabel}</span>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleSync}
              disabled={isSyncing}
              title={statusIndicator.label}
              className="px-2.5 py-2 bg-[#31276C] text-white rounded-xl text-xs font-bold border border-[#44388A] active:scale-95"
            >
              {isSyncing ? '🔄' : '⚡'}
            </button>
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="p-2.5 bg-[#31276C] text-white rounded-xl active:scale-95 transition-transform border border-[#44388A]"
            >
              {isMobileMenuOpen ? '✕' : '☰'}
            </button>
          </div>
        </div>

        {isMobileMenuOpen && (
          <div
            className="md:hidden fixed inset-0 bg-black/60 z-[100] backdrop-blur-sm"
            onClick={() => setIsMobileMenuOpen(false)}
          />
        )}

        {/* Sidebar */}
        <nav
          className={`
          fixed inset-y-0 left-0 z-[105] w-72 md:relative md:w-[260px] lg:w-[280px] bg-[#211B4F] text-white flex flex-col no-print transition-all duration-300 border-r border-[#342A76]/70 md:rounded-l-[2.5rem]
          ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
        `}
        >
          <div className="p-7 pb-6 flex flex-col items-center text-center border-b border-[#322872]/60">
            <div className="relative mb-3 group cursor-pointer">
              <div className="w-16 h-16 rounded-full bg-white flex items-center justify-center p-2 shadow-xl shadow-purple-950/40 transform group-hover:scale-105 transition-transform duration-300">
                <svg viewBox="0 0 100 100" className="w-full h-full">
                  <defs>
                    <linearGradient id="orbitGreen" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#00E676" />
                      <stop offset="100%" stopColor="#00B0FF" />
                    </linearGradient>
                    <linearGradient id="orbitViolet" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#7C4DFF" />
                      <stop offset="100%" stopColor="#536DFE" />
                    </linearGradient>
                  </defs>
                  <circle cx="50" cy="50" r="46" fill="#191538" />
                  <path d="M 28 50 C 28 32, 45 22, 68 28 C 55 33, 40 42, 38 58 Z" fill="url(#orbitGreen)" />
                  <path d="M 72 50 C 72 68, 55 78, 32 72 C 45 67, 60 58, 62 42 Z" fill="url(#orbitViolet)" />
                  <circle cx="50" cy="50" r="8" fill="#FFFFFF" />
                </svg>
              </div>
            </div>
            <h1 className="text-xl font-black tracking-tight text-white flex items-center gap-1">
              <span>{config.company.name || 'ControlSST'}</span>
            </h1>
            <p className="text-[10px] text-[#9E98D0] font-semibold tracking-wider mt-0.5 uppercase">
              Auditoria & Treinamentos
            </p>
          </div>

          <div className="flex-1 py-6 px-4 space-y-2 overflow-y-auto custom-scrollbar">
            {visibleTabs.map(tab => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => {
                    setActiveTab(tab.id);
                    setIsMobileMenuOpen(false);
                  }}
                  className={`w-full text-left px-4 py-3.5 rounded-2xl flex items-center gap-3.5 transition-all duration-200 relative group ${
                    isActive
                      ? 'bg-[#553AC8] text-white shadow-lg shadow-purple-950/40 font-bold'
                      : 'text-[#9E98D0] hover:text-white hover:bg-[#2C2465]/70 font-medium'
                  }`}
                >
                  {isActive && (
                    <span className="absolute left-1 top-1/2 -translate-y-1/2 w-1.5 h-6 bg-[#00D26A] rounded-full shadow-[0_0_10px_#00D26A]" />
                  )}
                  <span className={`text-lg transition-transform duration-200 ${isActive ? 'scale-110' : 'group-hover:scale-110 opacity-90'}`}>
                    {tab.icon}
                  </span>
                  <div className="flex flex-col">
                    <span className="text-xs tracking-wide font-semibold">{tab.label}</span>
                  </div>
                </button>
              );
            })}

            {isAdmin && (
              <div className="pt-6 mt-2 border-t border-[#342A76]/50 space-y-2">
                <button
                  onClick={handleSync}
                  disabled={isSyncing}
                  className={`w-full text-left px-4 py-3 rounded-2xl flex items-center gap-3 transition-all border ${
                    syncFeedback
                      ? 'border-[#00D26A]/60 bg-[#00D26A]/15 text-[#00D26A]'
                      : 'border-[#3E328A] bg-[#271F5E]/60 text-[#B3ADDF] hover:text-white hover:bg-[#553AC8]/40 hover:border-[#553AC8]'
                  } ${isSyncing ? 'animate-pulse' : ''}`}
                >
                  <span className={`text-base ${isSyncing ? 'animate-spin text-[#00D26A]' : ''}`}>
                    {syncFeedback ? '✅' : isSyncing ? '🔄' : '⚡'}
                  </span>
                  <span className="text-[11px] font-bold uppercase tracking-wider whitespace-nowrap">
                    {isSyncing ? 'Sincronizando...' : syncFeedback ? syncFeedback : 'Forçar Sincronia'}
                  </span>
                </button>
              </div>
            )}
          </div>

          <div className="p-4 border-t border-[#322872]/60 space-y-3 bg-[#1C1645]/70 md:rounded-bl-[2.5rem]">
            <div className="flex items-center justify-between px-2 py-1 gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="relative flex h-2 w-2 shrink-0">
                  {statusIndicator.ping && (
                    <span className={`animate-ping absolute inline-flex h-full w-full rounded-full ${statusIndicator.dotClass} opacity-75`}></span>
                  )}
                  <span className={`relative inline-flex rounded-full h-2 w-2 ${statusIndicator.dotClass}`}></span>
                </span>
                <span className="text-[10px] text-[#C8C2F0] font-semibold truncate">{statusIndicator.label}</span>
              </div>
              <span className="text-[9px] text-[#867FB7] font-mono shrink-0">v3.0</span>
            </div>

            <button
              onClick={onLogout}
              className="w-full py-2.5 px-4 bg-red-500/10 hover:bg-red-500/20 text-red-400 hover:text-red-300 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all border border-red-500/20 flex items-center justify-center gap-2"
            >
              <span>Desconectar Sessão</span>
              <span>🚪</span>
            </button>
          </div>
        </nav>

        {/* Área Principal */}
        <main className="flex-1 flex flex-col overflow-x-hidden min-h-full print-layout-reset">
          {/* Top Header */}
          <div className="no-print px-6 md:px-10 pt-7 pb-4 flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4">
            <div className="flex flex-col gap-1.5">
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="text-2xl md:text-3xl font-extrabold text-white tracking-tight">
                  {isAdmin ? 'Olá, Gestor SST!' : 'Portal de Consulta SST'}
                </h2>
                {/* Indicador Visual de Status de Sincronização em Tempo Real */}
                <button
                  type="button"
                  onClick={handleSync}
                  title={telemetry.lastError || `Última sincronização: ${telemetry.lastSync || 'Pendente'}. Clique para sincronizar agora.`}
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-[11px] font-bold tracking-wide transition-all cursor-pointer whitespace-nowrap ${statusIndicator.badgeClass}`}
                >
                  <span className="relative flex h-2 w-2 shrink-0">
                    {statusIndicator.ping && (
                      <span className={`animate-ping absolute inline-flex h-full w-full rounded-full ${statusIndicator.dotClass} opacity-75`}></span>
                    )}
                    <span className={`relative inline-flex rounded-full h-2 w-2 ${statusIndicator.dotClass}`}></span>
                  </span>
                  <span>{statusIndicator.label}</span>
                </button>
              </div>
              <p className="text-xs md:text-sm text-[#A59FD3] font-medium">
                Painel Geral de Conformidade, Validades e Auditoria Normativa
              </p>
            </div>

            <div className="flex items-center gap-3 w-full xl:w-auto justify-end flex-wrap sm:flex-nowrap">
              <div className="relative flex-1 md:w-56 lg:w-64">
                <input
                  type="text"
                  value={globalSearch}
                  onChange={e => setGlobalSearch(e.target.value)}
                  placeholder="Buscar colaborador ou RE..."
                  className="w-full bg-[#2C2465] text-white text-xs placeholder-[#8E88B8] pl-9 pr-4 py-2.5 rounded-2xl border border-[#3E3486] focus:border-[#5E3BEE] focus:outline-none focus:ring-2 focus:ring-[#5E3BEE]/30 transition-all shadow-inner"
                />
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-[#938DBF]">🔍</span>
                {globalSearch.trim().length >= 2 && (
                  <div className="absolute left-0 right-0 mt-2 bg-[#211B4F] border border-[#3E3486] rounded-2xl shadow-2xl z-50 overflow-hidden divide-y divide-[#322872]">
                    {employees
                      .filter(emp => {
                        const q = globalSearch.trim().toLowerCase();
                        return (
                          emp.name.toLowerCase().includes(q) ||
                          String(emp.registration || '').toLowerCase().includes(q) ||
                          String(emp.setor || '').toLowerCase().includes(q)
                        );
                      })
                      .slice(0, 5)
                      .map(emp => (
                        <button
                          key={emp.id}
                          type="button"
                          onClick={() => {
                            setGlobalSearch('');
                            setActiveTab(isAdmin ? 'employees' : 'visitor_search');
                          }}
                          className="w-full px-3.5 py-2.5 text-left hover:bg-[#312872] transition-colors"
                        >
                          <p className="text-xs font-bold text-white truncate">{emp.name}</p>
                          <p className="text-[10px] text-[#A59FD3] truncate tabular-nums">
                            RE: {emp.registration} • {emp.setor}
                          </p>
                        </button>
                      ))}
                    {employees.filter(emp => {
                      const q = globalSearch.trim().toLowerCase();
                      return (
                        emp.name.toLowerCase().includes(q) ||
                        String(emp.registration || '').toLowerCase().includes(q) ||
                        String(emp.setor || '').toLowerCase().includes(q)
                      );
                    }).length === 0 && (
                      <div className="px-3.5 py-3 text-[11px] text-[#A59FD3] text-center">
                        Nenhum colaborador encontrado
                      </div>
                    )}
                  </div>
                )}
              </div>

              <button
                onClick={handleSync}
                disabled={isSyncing}
                title="Forçar sincronia rápida com Banco de Dados e Planilha"
                className={`h-10 px-3.5 rounded-2xl border flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider transition-all active:scale-95 cursor-pointer whitespace-nowrap shrink-0 ${
                  syncFeedback
                    ? 'bg-[#00D26A]/20 border-[#00D26A] text-[#00D26A] shadow-[0_0_15px_rgba(0,210,106,0.25)]'
                    : isSyncing
                      ? 'bg-[#553AC8] border-[#7C5DFA] text-white'
                      : 'bg-[#2C2465] hover:bg-[#553AC8] border-[#3E3486] hover:border-[#7C5DFA] text-white shadow-md'
                }`}
              >
                <span className={`text-sm ${isSyncing ? 'animate-spin' : ''}`}>
                  {syncFeedback ? '✅' : isSyncing ? '🔄' : '⚡'}
                </span>
                <span className="hidden sm:inline">
                  {isSyncing ? 'Sincronizando...' : syncFeedback ? syncFeedback : 'Forçar Sincronia'}
                </span>
              </button>

              <div className="relative">
                <button
                  onClick={() => setShowUserMenu(!showUserMenu)}
                  className="flex items-center gap-2.5 p-1.5 pr-3 bg-[#2C2465] hover:bg-[#392F80] border border-[#3E3486] rounded-2xl transition-all cursor-pointer whitespace-nowrap shrink-0"
                >
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#5E3BEE] to-[#00D26A] flex items-center justify-center text-white font-black text-xs shadow-md">
                    {isAdmin ? 'AD' : 'VI'}
                  </div>
                  <div className="hidden lg:block text-left">
                    <p className="text-xs font-bold text-white leading-tight">
                      {isAdmin ? 'Administrador' : 'Visitante'}
                    </p>
                    <p className="text-[9px] text-[#A59FD3] font-medium leading-none tabular-nums">
                      {telemetry.lastSync ? `Sinc: ${telemetry.lastSync}` : 'Offline-First Ativo'}
                    </p>
                  </div>
                  <span className="text-[10px] text-[#A59FD3]">▾</span>
                </button>

                {showUserMenu && (
                  <div className="absolute right-0 mt-2 w-56 bg-[#211B4F] rounded-2xl border border-[#3C3284] shadow-2xl p-2 z-50 animate-fadeIn">
                    <div className="px-3 py-2 border-b border-[#352B75]/60">
                      <p className="text-xs font-bold text-white">{isAdmin ? 'Administrador SST' : 'Usuário Consulta'}</p>
                      <p className="text-[10px] text-[#9E98D0]">{config.admin.email}</p>
                    </div>
                    {isAdmin && (
                      <button
                        onClick={() => {
                          setActiveTab('config');
                          setShowUserMenu(false);
                        }}
                        className="w-full text-left px-3 py-2 text-xs text-[#B3ADDF] hover:text-white hover:bg-[#332A75] rounded-xl mt-1 transition-colors flex items-center gap-2"
                      >
                        <span>⚙️</span> Configurações
                      </button>
                    )}
                    <button
                      onClick={onLogout}
                      className="w-full text-left px-3 py-2 text-xs text-red-400 hover:bg-red-500/10 rounded-xl transition-colors flex items-center gap-2"
                    >
                      <span>🚪</span> Encerrar Sessão
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="flex-1 p-4 md:p-8 lg:p-10 pt-2 w-full max-w-full overflow-y-auto custom-scrollbar print-layout-reset">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
};

export default Layout;
