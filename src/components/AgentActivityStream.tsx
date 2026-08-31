import React, { useState } from 'react';
import {
  Terminal,
  Filter,
  Bot,
  Sparkles,
  Search,
  Database,
  ShieldCheck,
  LifeBuoy,
  FileCode,
  CheckCircle2,
  AlertTriangle,
  RotateCcw
} from 'lucide-react';
import { AgentEvent, AgentType } from '../types';

interface AgentActivityStreamProps {
  events: AgentEvent[];
}

export const AgentActivityStream: React.FC<AgentActivityStreamProps> = ({ events }) => {
  const [selectedAgent, setSelectedAgent] = useState<string>('ALL');

  const filteredEvents = events.filter((e) => {
    if (selectedAgent === 'ALL') return true;
    return e.agent === selectedAgent;
  });

  const getEventBadge = (event: AgentEvent) => {
    switch (event.eventType) {
      case 'ANOMALY_DETECTED':
        return (
          <span className="flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded bg-rose-950/80 text-rose-300 border border-rose-800">
            <AlertTriangle className="h-3 w-3" />
            ANOMALY
          </span>
        );
      case 'RECOVERY_TRIGGERED':
      case 'TASK_RETRIED':
        return (
          <span className="flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded bg-amber-950/80 text-amber-300 border border-amber-800">
            <RotateCcw className="h-3 w-3" />
            SELF-HEAL
          </span>
        );
      case 'ARTIFACT_CREATED':
        return (
          <span className="flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded bg-blue-950/80 text-blue-300 border border-blue-800">
            <FileCode className="h-3 w-3" />
            ARTIFACT
          </span>
        );
      case 'VALIDATION_PASSED':
      case 'MISSION_COMPLETED':
        return (
          <span className="flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-950/80 text-emerald-300 border border-emerald-800">
            <CheckCircle2 className="h-3 w-3" />
            VERIFIED
          </span>
        );
      default:
        return (
          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
            {event.eventType.replace('_', ' ')}
          </span>
        );
    }
  };

  const getAgentIcon = (agent: AgentType) => {
    switch (agent) {
      case 'PLANNER':
        return Sparkles;
      case 'RESEARCH_ANALYSIS':
        return Search;
      case 'DATA_TRANSFORMATION':
        return Database;
      case 'VALIDATION':
        return ShieldCheck;
      case 'RECOVERY':
        return LifeBuoy;
      default:
        return Bot;
    }
  };

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900 p-4 sm:p-5 flex flex-col h-[400px] shadow-sm text-slate-200">
      {/* Stream Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-800 shrink-0">
        <div className="flex items-center gap-2">
          <Terminal className="h-4 w-4 text-blue-400" />
          <h3 className="text-xs font-mono uppercase text-slate-200 font-bold tracking-wider">
            Agent Activity & Telemetry Stream
          </h3>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-800 text-blue-400 border border-slate-700 font-bold">
            {events.length} Events
          </span>
        </div>

        {/* Filter Dropdown */}
        <div className="flex items-center gap-1.5 text-xs">
          <Filter className="h-3.5 w-3.5 text-slate-400" />
          <select
            value={selectedAgent}
            onChange={(e) => setSelectedAgent(e.target.value)}
            className="bg-slate-950 border border-slate-700 text-slate-200 text-[11px] rounded-lg px-2.5 py-1 focus:outline-none focus:border-blue-500 font-mono"
          >
            <option value="ALL">All Agents</option>
            <option value="ORCHESTRATOR">Orchestrator</option>
            <option value="PLANNER">Planner</option>
            <option value="RESEARCH_ANALYSIS">Research/Analysis</option>
            <option value="DATA_TRANSFORMATION">Data Transformation</option>
            <option value="VALIDATION">Validation</option>
            <option value="RECOVERY">Recovery</option>
          </select>
        </div>
      </div>

      {/* Events List */}
      <div className="flex-1 overflow-y-auto space-y-2 pt-3 pr-1 text-xs font-mono">
        {filteredEvents.length === 0 ? (
          <div className="h-full flex items-center justify-center text-slate-500 text-xs font-mono">
            No agent activity events recorded yet.
          </div>
        ) : (
          filteredEvents.map((evt) => {
            const AgentIcon = getAgentIcon(evt.agent);
            const timeStr = new Date(evt.timestamp).toLocaleTimeString();

            return (
              <div
                key={evt.eventId}
                className="p-2.5 rounded-lg bg-slate-950/70 hover:bg-slate-950 border border-slate-800 hover:border-slate-700 transition-colors space-y-1.5"
              >
                <div className="flex items-center justify-between text-[11px]">
                  <div className="flex items-center gap-2">
                    <span className="text-slate-500">{timeStr}</span>
                    <span className="flex items-center gap-1 text-blue-400 font-semibold">
                      <AgentIcon className="h-3 w-3" />
                      {evt.agent}
                    </span>
                  </div>
                  {getEventBadge(evt)}
                </div>
                <p className="text-slate-300 font-sans leading-relaxed text-xs pl-0.5">
                  {evt.message}
                </p>
                {evt.details && typeof evt.details === 'object' && Object.keys(evt.details).length > 0 && (
                  <pre className="text-[10px] text-slate-400 bg-slate-900 p-2 rounded overflow-x-auto border border-slate-800 max-h-24 font-mono">
                    {JSON.stringify(evt.details, null, 2)}
                  </pre>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
