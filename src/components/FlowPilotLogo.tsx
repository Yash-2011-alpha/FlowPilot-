import React from 'react';
import logoImg from '../assets/flowpilot-logo.png';

interface FlowPilotLogoProps {
  className?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  variant?: 'icon-only' | 'with-text';
  showBadge?: boolean;
}

const sizeClasses = {
  xs: 'h-6 w-6',
  sm: 'h-8 w-8',
  md: 'h-10 w-10',
  lg: 'h-14 w-14',
  xl: 'h-20 w-20',
};

export const FlowPilotLogo: React.FC<FlowPilotLogoProps> = ({
  className = '',
  size = 'sm',
  variant = 'icon-only',
  showBadge = false,
}) => {
  const dimensionClass = sizeClasses[size] || sizeClasses.sm;

  const iconElement = (
    <div
      className={`relative inline-flex items-center justify-center rounded-xl bg-slate-950 p-1 shadow-sm ring-1 ring-slate-800/80 overflow-hidden shrink-0 aspect-square ${dimensionClass} ${className}`}
      style={{ aspectRatio: '1 / 1' }}
    >
      <img
        src={logoImg}
        alt="FlowPilot Logo"
        className="w-full h-full object-contain rounded-lg select-none pointer-events-none"
        referrerPolicy="no-referrer"
      />
    </div>
  );

  if (variant === 'icon-only') {
    return iconElement;
  }

  return (
    <div className="flex items-center gap-3">
      {iconElement}
      <div>
        <div className="flex items-center gap-2">
          <span className="font-bold text-lg text-slate-900 tracking-tight">FlowPilot</span>
          {showBadge && (
            <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 font-bold tracking-wider">
              Google ADK
            </span>
          )}
        </div>
        <p className="text-xs text-slate-500 font-medium">Autonomous AI Workflow Agent</p>
      </div>
    </div>
  );
};
