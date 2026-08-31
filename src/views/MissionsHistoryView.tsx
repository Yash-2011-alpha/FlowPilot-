import React, { useState } from 'react';
import {
  ListTodo,
  CheckCircle2,
  Clock,
  RotateCcw,
  Sparkles,
  ArrowUpRight,
  AlertTriangle,
  Search,
  Filter
} from 'lucide-react';
import { Mission } from '../types';

interface MissionsHistoryViewProps {
  missions: Mission[];
  onSelectMission: (mission: Mission) => void;
}

export const MissionsHistoryView: React.FC<MissionsHistoryViewProps> = ({
  missions,
  onSelectMission,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('ALL');

  const filteredMissions = missions.filter((m) => {
    const matchesSearch =
      m.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.goal.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesFilter = filterStatus === 'ALL' || m.status === filterStatus;
    return matchesSearch && matchesFilter;
  });

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <ListTodo className="h-5 w-5 text-blue-600" />
            Autonomous Missions History
          </h1>
          <p className="text-xs text-slate-500">
            Persistent execution audit log and historical intelligence records in Firestore
          </p>
        </div>

        {/* Search & Filter */}
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search missions..."
              className="bg-white border border-slate-200 text-xs text-slate-800 pl-9 pr-3 py-2 rounded-lg focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 w-48 sm:w-64 font-sans shadow-2xs"
            />
          </div>

          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="bg-white border border-slate-200 text-xs text-slate-700 px-3 py-2 rounded-lg focus:outline-none focus:border-blue-500 font-mono shadow-2xs"
          >
            <option value="ALL">All Statuses</option>
            <option value="COMPLETED">Completed</option>
            <option value="RUNNING">Running</option>
            <option value="PLANNING">Planning</option>
            <option value="RECOVERING">Recovering</option>
            <option value="PAUSED">Paused</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </div>
      </div>

      {/* Missions Grid/List */}
      {filteredMissions.length === 0 ? (
        <div className="p-12 text-center border border-slate-200 rounded-xl bg-white text-slate-500 space-y-3 shadow-2xs">
          <ListTodo className="h-10 w-10 text-slate-400 mx-auto" />
          <div className="text-sm font-bold text-slate-800">No missions found</div>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Run a demo mission or start a new autonomous goal to record state in Firestore.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredMissions.map((m) => {
            const isDone = m.status === 'COMPLETED';
            const isRunning = m.status === 'RUNNING' || m.status === 'PLANNING' || m.status === 'RECOVERING';
            const durationSec = m.stats.executionTimeMs ? (m.stats.executionTimeMs / 1000).toFixed(1) : '—';

            return (
              <div
                key={m.missionId}
                onClick={() => onSelectMission(m)}
                className="p-5 rounded-xl bg-white hover:bg-slate-50/70 border border-slate-200 hover:border-blue-400 transition-all cursor-pointer space-y-3 group shadow-2xs"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span
                      className={`text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full border ${
                        isDone
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : isRunning
                          ? 'bg-blue-50 text-blue-700 border-blue-200 animate-pulse'
                          : 'bg-slate-100 text-slate-700 border-slate-200'
                      }`}
                    >
                      {m.status}
                    </span>
                    <span className="text-xs font-mono text-slate-500">ID: {m.missionId}</span>
                    <span className="text-xs font-mono text-slate-400">
                      {new Date(m.createdAt).toLocaleString()}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 text-xs text-blue-600 font-bold group-hover:translate-x-1 transition-transform">
                    <span>Open in Mission Control</span>
                    <ArrowUpRight className="h-4 w-4" />
                  </div>
                </div>

                <div className="space-y-1">
                  <h3 className="text-base font-bold text-slate-900 group-hover:text-blue-600 transition-colors">
                    {m.title}
                  </h3>
                  <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">{m.goal}</p>
                </div>

                {/* Metrics Footer */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-slate-100 text-xs font-mono text-slate-600">
                  <div>
                    <span className="text-slate-400 text-[10px] block">TOTAL TASKS</span>
                    <span className="text-slate-900 font-bold">{m.stats.totalTasks || m.tasks?.length || 0} Subtasks</span>
                  </div>

                  <div>
                    <span className="text-slate-400 text-[10px] block">COMPLETED</span>
                    <span className="text-emerald-700 font-bold">{m.stats.completedTasks || 0}</span>
                  </div>

                  <div>
                    <span className="text-slate-400 text-[10px] block">AUTONOMOUS RETRIES</span>
                    <span className="text-amber-700 font-bold">{m.stats.retriedTasks || 0}</span>
                  </div>

                  <div>
                    <span className="text-slate-400 text-[10px] block">EXECUTION TIME</span>
                    <span className="text-blue-700 font-bold">{durationSec}s</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
