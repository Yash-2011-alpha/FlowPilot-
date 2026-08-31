import React from 'react';
import {
  Cpu,
  Play,
  PlusCircle,
  ShieldCheck,
  Zap,
  Activity,
  Layers,
  Sparkles,
  Bot
} from 'lucide-react';
import { EngineStatus, ExecutionMode } from '../types';
import { FlowPilotLogo } from './FlowPilotLogo';

interface HeaderProps {
  engineStatus: EngineStatus | null;
  onNewMission: () => void;
  onRunDemo: (mode?: ExecutionMode) => void;
  onOpenArchitecture: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  engineStatus,
  onNewMission,
  onRunDemo,
  onOpenArchitecture,
}) => {
  return (
    <header className="h-16 border-b border-slate-200 bg-white px-4 sm:px-6 flex items-center justify-between sticky top-0 z-30 shadow-xs">
      {/* Brand & Logo */}
      <div className="flex items-center gap-3">
        <FlowPilotLogo size="sm" />
        <div>
          <div className="flex items-center gap-2">
            <span className="font-bold text-lg text-slate-900 tracking-tight">FlowPilot</span>
            <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 font-bold tracking-wider">
              Google ADK
            </span>
          </div>
          <p className="text-xs text-slate-500 font-medium">Autonomous AI Workflow Agent</p>
        </div>
      </div>

      {/* System Status Indicators */}
      <div className="hidden lg:flex items-center gap-4 text-xs font-mono">
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
          </span>
          <span className="text-emerald-700 font-medium">Engine Online (Gemini 3.5+)</span>
        </div>

        <div className="flex items-center gap-2 text-slate-600 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200">
          <Activity className="h-3.5 w-3.5 text-blue-600" />
          <span>Active Workers: <strong className="text-slate-900">{engineStatus?.activeWorkers ?? 0}</strong></span>
        </div>

        <div className="flex items-center gap-2 text-slate-600 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200">
          <Zap className="h-3.5 w-3.5 text-amber-600" />
          <span>Pub/Sub Queue: <strong className="text-slate-900">{engineStatus?.queueDepth ?? 0}</strong></span>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex items-center gap-2 sm:gap-3">
        <button
          id="btn-open-arch-panel"
          onClick={onOpenArchitecture}
          className="flex items-center gap-1.5 text-xs px-3 py-2 rounded-lg bg-white hover:bg-slate-50 text-slate-700 hover:text-blue-700 border border-slate-200 hover:border-slate-300 transition-all font-medium cursor-pointer"
          title="Inspect Google Cloud & ADK Stack"
        >
          <Layers className="h-4 w-4 text-blue-600" />
          <span className="hidden sm:inline">ADK Stack</span>
        </button>

        <button
          id="btn-header-run-quick-demo"
          onClick={() => onRunDemo('QUICK')}
          className="hidden md:flex items-center gap-1.5 text-xs px-3 py-2 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 transition-all font-semibold cursor-pointer"
          title="Run instant single-pass Quick Mode demo (<1.5s)"
        >
          <Zap className="h-3.5 w-3.5 text-amber-600 fill-amber-600" />
          <span>Quick Demo</span>
        </button>

        <button
          id="btn-header-run-demo"
          onClick={() => onRunDemo('AUTONOMOUS')}
          className="flex items-center gap-1.5 text-xs px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 transition-all font-medium cursor-pointer"
          title="Run fast Autonomous Multi-Agent demo with parallel subtasks"
        >
          <Play className="h-3.5 w-3.5 fill-slate-700 text-slate-700" />
          <span>Parallel Demo</span>
        </button>

        <button
          id="btn-header-new-mission"
          onClick={onNewMission}
          className="flex items-center gap-1.5 text-xs px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-medium transition-all shadow-xs cursor-pointer"
        >
          <PlusCircle className="h-4 w-4" />
          <span>New Mission</span>
        </button>
      </div>
    </header>
  );
};
