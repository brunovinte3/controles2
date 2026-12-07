import React from 'react';

export type BrigadeCipaCategory =
  | 'CIPA_URBANA'
  | 'CIPATR_RURAL'
  | 'NR23_INDUSTRIAL'
  | 'NR23_QUEIMA'
  | 'NR23_MECANIZADA';

interface IconProps {
  className?: string;
}

/**
 * NR23 Industrial: Capacete vermelho vivo (#D32F2F) com silhueta de fábrica/usina
 */
export const Nr23IndustrialIcon: React.FC<IconProps> = ({ className = 'w-8 h-8' }) => (
  <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
    <rect width="40" height="40" rx="11" fill="#FDECEC" />
    {/* Silhueta de fábrica/usina ao fundo */}
    <path
      d="M7 31V22L12 25V22L17 25V19H21V31H7Z"
      fill="#D32F2F"
      fillOpacity="0.22"
    />
    <rect x="23" y="13" width="3.2" height="10" rx="1" fill="#D32F2F" fillOpacity="0.3" />
    {/* Capacete de Segurança (#D32F2F) */}
    <path
      d="M11 23.5C11 17.7 15.1 13.5 20.5 13.5C25.9 13.5 30 17.7 30 23.5H11Z"
      fill="#D32F2F"
    />
    <path d="M18.8 12.2H22.2V16.8H18.8V12.2Z" fill="#B71C1C" />
    <rect x="9" y="23" width="23" height="3" rx="1.5" fill="#991B1B" />
    {/* Engrenagem/Fábrica em destaque branco sobre o capacete */}
    <path
      d="M15 21.5V18.5L17.8 19.8V18.5L20.5 19.8V17.4H22.6V21.5H15Z"
      fill="#FFFFFF"
    />
  </svg>
);

/**
 * NR23 Queima Controlada: Capacete vermelho alaranjado (#E64A19) com chama estilizada
 */
export const Nr23QueimaIcon: React.FC<IconProps> = ({ className = 'w-8 h-8' }) => (
  <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
    <rect width="40" height="40" rx="11" fill="#FFF0EA" />
    {/* Capacete (#E64A19) */}
    <path
      d="M10.5 24.5C10.5 18.6 14.8 14.5 20 14.5C25.2 14.5 29.5 18.6 29.5 24.5H10.5Z"
      fill="#E64A19"
    />
    <rect x="8.5" y="24" width="23" height="3" rx="1.5" fill="#BF360C" />
    {/* Chama estilizada */}
    <path
      d="M20.4 9.5C21.8 12 24.5 13.8 24.5 17.1C24.5 19.7 22.6 21.8 20 21.8C17.4 21.8 15.5 19.7 15.5 17.1C15.5 15.2 16.5 13.7 17.6 12.5C17.6 14 18.4 14.9 19.3 15.2C18.8 13.4 19.4 11.2 20.4 9.5Z"
      fill="#FFD54F"
      stroke="#FFFFFF"
      strokeWidth="1.2"
      strokeLinejoin="round"
    />
  </svg>
);

/**
 * NR23 Brigada Mecanizada: Capacete vermelho escuro (#8E0000) com trator/colhedora
 */
export const Nr23MecanizadaIcon: React.FC<IconProps> = ({ className = 'w-8 h-8' }) => (
  <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
    <rect width="40" height="40" rx="11" fill="#F7E6E6" />
    {/* Capacete vermelho escuro (#8E0000) */}
    <path
      d="M10.5 21.5C10.5 16 14.8 12 20 12C25.2 12 29.5 16 29.5 21.5H10.5Z"
      fill="#8E0000"
    />
    <rect x="8.5" y="21" width="23" height="2.6" rx="1.3" fill="#5C0000" />
    {/* Trator / Colhedora estilizada abaixo */}
    <rect x="13" y="25.5" width="10" height="4.5" rx="1" fill="#8E0000" />
    <rect x="18" y="23.5" width="5" height="3.2" rx="0.8" fill="#8E0000" />
    <rect x="14.5" y="23.8" width="1.8" height="2" fill="#8E0000" />
    <circle cx="15" cy="31" r="2.7" fill="#5C0000" stroke="#FFFFFF" strokeWidth="1" />
    <circle cx="24" cy="30.2" r="3.4" fill="#5C0000" stroke="#FFFFFF" strokeWidth="1" />
  </svg>
);

/**
 * CIPA Urbana (NR05): Escudo em verde floresta (#1B5E20) com letra "C"
 */
export const CipaUrbanaIcon: React.FC<IconProps> = ({ className = 'w-8 h-8' }) => (
  <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
    <rect width="40" height="40" rx="11" fill="#E8F5E9" />
    <path
      d="M20 7L30 11.2V19.6C30 25.8 25.7 30.8 20 33C14.3 30.8 10 25.8 10 19.6V11.2L20 7Z"
      fill="#1B5E20"
    />
    <path
      d="M20 9.4L27.6 12.6V19.4C27.6 24.4 24.3 28.4 20 30.3V9.4Z"
      fill="#2E7D32"
      fillOpacity="0.45"
    />
    <text
      x="20"
      y="24.2"
      textAnchor="middle"
      fill="#FFFFFF"
      fontSize="13.5"
      fontWeight="900"
      fontFamily="Plus Jakarta Sans, sans-serif"
    >
      C
    </text>
  </svg>
);

/**
 * CIPATR / Rural (NR31.5): Verde claro vibrante (#4CAF50) com letras "CR" e ramo de folha
 */
export const CipatrRuralIcon: React.FC<IconProps> = ({ className = 'w-8 h-8' }) => (
  <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
    <rect width="40" height="40" rx="11" fill="#ECFDF0" />
    <path
      d="M20 7.5L30.5 11.6V19.8C30.5 25.8 26 30.8 20 33C14 30.8 9.5 25.8 9.5 19.8V11.6L20 7.5Z"
      fill="#4CAF50"
    />
    {/* Ramo de folha no topo direito */}
    <path
      d="M25.5 11.5C28.8 11.2 31.2 13 31.5 16C28.3 16.4 26 14.5 25.5 11.5Z"
      fill="#A5D6A7"
      stroke="#1B5E20"
      strokeWidth="0.9"
    />
    <text
      x="20"
      y="23.8"
      textAnchor="middle"
      fill="#FFFFFF"
      fontSize="10.8"
      fontWeight="900"
      fontFamily="Plus Jakarta Sans, sans-serif"
    >
      CR
    </text>
  </svg>
);

export const CATEGORY_META: Record<
  BrigadeCipaCategory,
  {
    id: BrigadeCipaCategory;
    courseId: string;
    label: string;
    shortLabel: string;
    color: string;
    bgSoft: string;
    textColor: string;
    borderColor: string;
    Icon: React.FC<IconProps>;
  }
> = {
  CIPA_URBANA: {
    id: 'CIPA_URBANA',
    courseId: 'NR05',
    label: 'CIPA Urbana (NR 05)',
    shortLabel: 'CIPA Urbana',
    color: '#1B5E20',
    bgSoft: 'bg-[#E8F5E9]',
    textColor: 'text-[#1B5E20]',
    borderColor: 'border-[#A5D6A7]',
    Icon: CipaUrbanaIcon
  },
  CIPATR_RURAL: {
    id: 'CIPATR_RURAL',
    courseId: 'NR315',
    label: 'CIPATR / Rural (NR 31.5)',
    shortLabel: 'CIPATR Rural',
    color: '#4CAF50',
    bgSoft: 'bg-[#ECFDF0]',
    textColor: 'text-[#2E7D32]',
    borderColor: 'border-[#81C784]',
    Icon: CipatrRuralIcon
  },
  NR23_INDUSTRIAL: {
    id: 'NR23_INDUSTRIAL',
    courseId: 'NR23',
    label: 'NR23 Brigada Industrial',
    shortLabel: 'Brigada Industrial',
    color: '#D32F2F',
    bgSoft: 'bg-[#FDECEC]',
    textColor: 'text-[#C62828]',
    borderColor: 'border-[#EF9A9A]',
    Icon: Nr23IndustrialIcon
  },
  NR23_QUEIMA: {
    id: 'NR23_QUEIMA',
    courseId: 'NR23QC',
    label: 'NR23 Queima Controlada',
    shortLabel: 'Brigada Queima',
    color: '#E64A19',
    bgSoft: 'bg-[#FFF0EA]',
    textColor: 'text-[#D84315]',
    borderColor: 'border-[#FFAB91]',
    Icon: Nr23QueimaIcon
  },
  NR23_MECANIZADA: {
    id: 'NR23_MECANIZADA',
    courseId: 'NR23MEC',
    label: 'NR23 Brigada Mecanizada',
    shortLabel: 'Brigada Mecanizada',
    color: '#8E0000',
    bgSoft: 'bg-[#F7E6E6]',
    textColor: 'text-[#8E0000]',
    borderColor: 'border-[#E57373]',
    Icon: Nr23MecanizadaIcon
  }
};
