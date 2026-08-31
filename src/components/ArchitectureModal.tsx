import React from 'react';
import {
  X,
  Cpu,
  Layers,
  Cloud,
  Database,
  Zap,
  HardDrive,
  ShieldCheck,
  CheckCircle2,
  ExternalLink
} from 'lucide-react';
import { EngineStatus } from '../types';

interface ArchitectureModalProps {
  isOpen: boolean;
  onClose: () => void;
  engineStatus: EngineStatus | null;
}

export const ArchitectureModal: React.FC<ArchitectureModalProps> = ({
  isOpen,
  onClose,
  engineStatus,
}) => {
  if (!isOpen) return null;

  const stackComponents = [
    {
      title: 'Gemini 3.5+ AI Model',
      tech: '@google/genai (gemini-3.7-flash)',
      role: 'Reasoning, Goal Decomposition, Tool Selection & Synthesis',
      description:
        'Acts as the cognitive reasoning engine for the Planner Agent, Research Agent, and Recovery Agent. Dynamically constructs subtask dependency graphs and evaluates recovery heuristics.',
      icon: Cpu,
      status: 'ONLINE',
      color: 'border-cyan-500/40 text-cyan-400 bg-cyan-950/30',
    },
    {
      title: 'Google ADK Agent Framework',
      tech: 'Agent Development Kit Architecture',
      role: 'Multi-Agent Orchestration & Self-Healing',
      description:
        'Coordinates 6 specialized autonomous agents (Orchestrator, Planner, Research, Data, Validation, Recovery) with autonomous failure recovery loops and state handoffs.',
      icon: Layers,
      status: 'ONLINE',
      color: 'border-purple-500/40 text-purple-400 bg-purple-950/30',
    },
    {
      title: 'Google Cloud Run',
      tech: 'Serverless Container Runtime',
      role: 'Backend API & Asynchronous Worker Cluster',
      description:
        'Executes the Express backend and background task worker loop. Handles concurrent subtask processing without client blocking.',
      icon: Cloud,
      status: 'ONLINE',
      color: 'border-blue-500/40 text-blue-400 bg-blue-950/30',
    },
    {
      title: 'Google Cloud Pub/Sub',
      tech: 'Asynchronous Event Broker',
      role: 'Decoupled Messaging & Queue Backlog',
      description:
        'Manages task dispatch topics (flowpilot.missions.start, flowpilot.tasks.dispatch, flowpilot.tasks.recovery) ensuring user can disconnect while workers continue executing.',
      icon: Zap,
      status: 'ONLINE',
      color: 'border-amber-500/40 text-amber-400 bg-amber-950/30',
    },
    {
      title: 'Google Cloud Firestore',
      tech: 'NoSQL Document State Store',
      role: 'Atomic State, Execution History & Agent Memory',
      description:
        'Stores mission state, task progress, event logs, and persistent agent memory heuristics across 5 collections.',
      icon: Database,
      status: 'ONLINE',
      color: 'border-emerald-500/40 text-emerald-400 bg-emerald-950/30',
    },
    {
      title: 'Google Cloud Storage',
      tech: 'Artifact & Document Bucket',
      role: 'Persistent File Uploads & Generated Outputs',
      description:
        'Stores uploaded documents, generated Markdown executive briefs, CSV metrics matrices, and JSON schemas.',
      icon: HardDrive,
      status: 'ONLINE',
      color: 'border-rose-500/40 text-rose-400 bg-rose-950/30',
    },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-3xl w-full p-6 shadow-2xl space-y-6 text-slate-200 animate-in fade-in zoom-in-95 duration-200 max-h-[90vh] flex flex-col">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center text-white shadow-lg shadow-cyan-500/20">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-100 tracking-tight">
                Taskmaster Track — Google Tech Architecture
              </h2>
              <p className="text-xs text-slate-400">
                End-to-End Google Cloud & Google ADK Multi-Agent Architecture
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-slate-200 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Stack Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 overflow-y-auto flex-1 pr-1">
          {stackComponents.map((item, idx) => {
            const Icon = item.icon;
            return (
              <div
                key={idx}
                className="p-4 rounded-xl bg-slate-950 border border-slate-800/80 flex flex-col justify-between space-y-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-2">
                      <div className={`p-1.5 rounded-lg border ${item.color}`}>
                        <Icon className="h-4 w-4" />
                      </div>
                      <span className="text-xs font-bold text-slate-200">{item.title}</span>
                    </div>
                    <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-400 border border-emerald-800">
                      {item.status}
                    </span>
                  </div>

                  <div className="text-[11px] font-mono text-cyan-400 mb-1">{item.tech}</div>
                  <p className="text-xs text-slate-400 leading-relaxed">{item.description}</p>
                </div>

                <div className="pt-2 border-t border-slate-900 text-[10px] font-mono text-slate-500 flex items-center justify-between">
                  <span>Role: {item.role}</span>
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                </div>
              </div>
            );
          })}
        </div>

        {/* Deployment Config Reference */}
        <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono space-y-1 shrink-0">
          <div className="text-slate-400 font-semibold uppercase text-[10px]">
            Cloud Environment & Credentials
          </div>
          <div className="text-slate-300">
            GEMINI_API_KEY: <span className="text-emerald-400">Attached in Server-Side Secrets</span> | Runtime:{' '}
            <span className="text-cyan-400">Cloud Run / Node.js 22</span>
          </div>
        </div>

        {/* Footer */}
        <div className="border-t border-slate-800 pt-3 flex items-center justify-between shrink-0">
          <span className="text-xs text-slate-500">Autonomous Engine Version 3.5.0-ADK</span>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 transition-colors"
          >
            Close Overview
          </button>
        </div>
      </div>
    </div>
  );
};
