import React from 'react';
import pilotLogoImg from '../assets/pilot-logo.png';

interface PilotLogoProps {
  className?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  showGlow?: boolean;
}

const sizeClasses = {
  xs: 'h-5 w-5',
  sm: 'h-6 w-6',
  md: 'h-8 w-8',
  lg: 'h-10 w-10',
  xl: 'h-14 w-14',
};

export const PilotLogo: React.FC<PilotLogoProps> = ({
  className = '',
  size = 'md',
  showGlow = false,
}) => {
  const dimensionClass = sizeClasses[size] || sizeClasses.md;

  return (
    <div
      className={`relative inline-flex items-center justify-center rounded-full bg-slate-950 p-0.5 shadow-sm ring-1 ring-blue-500/40 overflow-hidden shrink-0 aspect-square select-none ${
        showGlow ? 'shadow-[0_0_12px_rgba(59,130,246,0.5)] ring-blue-400' : ''
      } ${dimensionClass} ${className}`}
      style={{ aspectRatio: '1 / 1' }}
    >
      <img
        src={pilotLogoImg}
        alt="Pilot AI Assistant"
        className="w-full h-full object-cover rounded-full pointer-events-none"
        referrerPolicy="no-referrer"
      />
    </div>
  );
};
