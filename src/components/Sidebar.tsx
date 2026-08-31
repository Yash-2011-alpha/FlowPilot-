import React from 'react';
import {
  LayoutDashboard,
  ListTodo,
  FolderGit2,
  BrainCircuit,
  Bot,
  Settings,
  ShieldAlert,
  HelpCircle,
  Database,
  Cloud
} from 'lucide-react';

export type NavTab = 'dashboard' | 'missions' | 'workspace' | 'memory' | 'agents' | 'settings';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  activeMissionCount: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  activeMissionCount,
}) => {
  const navItems: Array<{ id: NavTab; label: string; icon: React.FC<{ className?: string }>; badge?: number | string }> = [
    { id: 'dashboard', label: 'Mission Control', icon: LayoutDashboard, badge: activeMissionCount > 0 ? `${activeMissionCount} Active` : undefined },
    { id: 'missions', label: 'Missions History', icon: ListTodo },
    { id: 'workspace', label: 'Workspace', icon: FolderGit2 },
    { id: 'memory', label: 'Agent Memory', icon: BrainCircuit },
    { id: 'agents', label: 'Multi-Agent Fleet', icon: Bot },
    { id: 'settings', label: 'Agent Settings', icon: Cloud },
  ];

  return (
    <aside className="w-64 bg-[#0f172a] text-slate-300 flex flex-col justify-between shrink-0 h-[calc(100vh-4rem)] sticky top-16 select-none border-r border-slate-800">
      <div className="p-4 space-y-1.5">
        <div className="px-3 py-2 text-[10px] uppercase font-mono tracking-widest text-slate-500 font-bold">
          Navigation
        </div>

        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              id={`nav-item-${item.id}`}
              onClick={() => onSelectTab(item.id)}
              className={`w-full flex items-center justify-between p-3 rounded-lg text-sm transition-colors cursor-pointer ${
                isActive
                  ? 'bg-blue-600/10 text-blue-400 font-medium'
                  : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
              }`}
            >
              <div className="flex items-center gap-3">
                <Icon className={`h-4 w-4 ${isActive ? 'text-blue-400' : 'text-slate-400'}`} />
                <span>{item.label}</span>
              </div>
              {item.badge && (
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 border border-blue-500/40">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Footer System Status */}
      <div className="p-4 border-t border-slate-800 space-y-2">
        <div className="text-[10px] uppercase tracking-widest text-slate-500 font-bold">
          System Status
        </div>
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></span>
          <span className="text-xs text-green-500 font-medium">Engine Online (Gemini 3.5+)</span>
        </div>
        <div className="text-[11px] text-slate-400 leading-relaxed pt-1">
          Google ADK Multi-Agent Orchestration on Cloud Run with Pub/Sub execution.
        </div>
      </div>
    </aside>
  );
};
