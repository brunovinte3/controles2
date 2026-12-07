import React, { useMemo, useState } from 'react';
import { NR_COURSES, IDENTIFICATION_COLUMNS } from '../constants';

const MatrixView: React.FC = () => {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');

  const filteredCourses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return NR_COURSES.filter(course => {
      if (selectedCategory !== 'ALL' && course.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        course.id.toLowerCase().includes(q) ||
        course.name.toLowerCase().includes(q) ||
        (course.description || '').toLowerCase().includes(q)
      );
    });
  }, [search, selectedCategory]);

  const categories = [
    { id: 'ALL', label: `Todos (${NR_COURSES.length})` },
    { id: 'CIPA', label: 'CIPA / CIPATR' },
    { id: 'BRIGADA', label: 'Brigada NR23' },
    { id: 'NR', label: 'Normas NRs' },
    { id: 'EQUIPAMENTO', label: 'Equipamentos' },
    { id: 'OPERACIONAL', label: 'Operacionais' }
  ];

  return (
    <div className="space-y-6 pb-20 animate-fadeIn">
      {/* Header */}
      <div className="bg-[#251F56]/60 backdrop-blur-md p-4 px-6 rounded-2xl border border-[#3A307E]/70 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h2 className="text-2xl font-black text-white tracking-tight flex items-center gap-2">
            <span>Matriz Técnica de Cursos & NRs</span>
            <span className="text-xs bg-[#5439C7] text-white px-2.5 py-0.5 rounded-full font-bold tabular-nums">
              {NR_COURSES.length} Colunas Oficiais
            </span>
          </h2>
          <p className="text-xs text-[#A59FD3] font-medium mt-0.5">
            Dicionário completo de colunas do banco de dados, cargas horárias e validades normativas
          </p>
        </div>
      </div>

      {/* Dicionário de Campos de Identificação */}
      <div className="bg-white p-5 px-6 rounded-[1.75rem] border border-[#ECEAF6] shadow-sm space-y-3">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
          <span className="text-xs font-black text-[#181236] uppercase tracking-wider">
            Campos Oficiais de Identificação / Cadastro
          </span>
          <span className="text-[10px] font-bold text-[#7E77A9] uppercase">
            Mapeamento automático de planilhas & banco de dados
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          {IDENTIFICATION_COLUMNS.map(col => (
            <span
              key={col.key}
              className="px-3 py-1.5 rounded-xl bg-[#F5F4FC] border border-[#E1DCF5] text-xs font-extrabold text-[#5439C7]"
            >
              {col.header}
            </span>
          ))}
        </div>
      </div>

      {/* Barra de Filtro da Matriz */}
      <div className="bg-white p-5 rounded-[1.75rem] border border-[#ECEAF6] shadow-sm flex flex-col lg:flex-row gap-3 justify-between items-stretch lg:items-center">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 custom-scrollbar">
          {categories.map(cat => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap border shrink-0 ${
                selectedCategory === cat.id
                  ? 'bg-[#5439C7] text-white border-[#5439C7]'
                  : 'bg-[#F5F4FC] text-[#5B5487] border-[#E4DFF6] hover:bg-[#ECE8FA]'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
        <div className="relative lg:w-72">
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Filtrar curso por código ou nome..."
            className="w-full bg-[#F5F4FC] border border-[#E1DCF5] focus:border-[#5439C7] rounded-xl pl-9 pr-3 py-2 text-xs font-bold text-[#181236] outline-none"
          />
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-[#8E88B8]">🔍</span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {filteredCourses.map(course => (
          <div
            key={course.id}
            className="bg-white p-6 rounded-[2rem] shadow-[0_10px_30px_rgba(0,0,0,0.08)] border border-[#ECEAF6] flex flex-col hover:shadow-xl hover:border-[#5439C7]/30 transition-all group"
          >
            <div className="flex justify-between items-start mb-4">
              <div className="bg-[#ECE8FC] text-[#5439C7] px-3.5 py-1.5 rounded-xl font-extrabold text-xs group-hover:bg-[#5439C7] group-hover:text-white transition-colors">
                {course.id}
              </div>
              <div className="text-right">
                <span className="block text-[9px] font-bold text-[#8680B0] uppercase">Validade</span>
                <span className="font-extrabold text-[#181236] text-xs tabular-nums">
                  {course.validityYears
                    ? `${course.validityYears} ${course.validityYears > 1 ? 'Anos' : 'Ano'}`
                    : 'Pontual (Sem Exp.)'}
                </span>
              </div>
            </div>

            <h3 className="text-base font-extrabold text-[#181236] mb-2 leading-tight">{course.name}</h3>

            <p className="text-xs text-[#716A9E] font-medium leading-relaxed mb-5 flex-1">
              {course.description ||
                'Treinamento regulamentado pelo Ministério do Trabalho e Emprego para conformidade legal.'}
            </p>

            <div className="pt-4 border-t border-[#F0EEF8] flex justify-between items-center">
              <div>
                <span className="block text-[8px] font-bold text-[#8680B0] uppercase tracking-wider">Carga Horária</span>
                <span className="font-extrabold text-[#5439C7] text-xs tabular-nums">{course.workload || 'Conforme Norma'}</span>
              </div>
              <div className="bg-[#E6FAF0] text-[#00A850] px-2.5 py-1 rounded-full text-[8px] font-bold uppercase tracking-wider">
                ● Norma Vigente
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Banner de Chamado SESMT */}
      <div className="bg-[#241E54] text-white p-8 rounded-[2rem] shadow-2xl border border-[#3C3284] flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="flex-1">
          <h4 className="text-xl font-black mb-1.5 tracking-tight flex items-center gap-2">
            <span>Necessita de Treinamento Customizado?</span>
            <span>⛑️</span>
          </h4>
          <p className="text-[#A59FD3] text-xs font-medium max-w-2xl">
            As validades e cargas horárias acima seguem rigorosamente a legislação ministerial de SST. Para treinamentos
            in-company, reciclagens ou integrações especiais, contate o setor de SESMT.
          </p>
        </div>
      </div>
    </div>
  );
};

export default MatrixView;
