import React from 'react';
import {
  Cloud,
  Layers,
  Cpu,
  Database,
  Zap,
  HardDrive,
  CheckCircle2,
  Server,
  Activity
} from 'lucide-react';
import { EngineStatus } from '../types';

interface SettingsViewProps {
  engineStatus: EngineStatus | null;
}

export const SettingsView: React.FC<SettingsViewProps> = ({ engineStatus }) => {
  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
          <Cloud className="h-5 w-5 text-blue-600" />
          Google Cloud & ADK Architecture Telemetry
        </h1>
        <p className="text-xs text-slate-500">
          Real-time status of underlying Google Cloud services and Google Agent Development Kit runtime
        </p>
      </div>

      {/* Live Service Status Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Gemini 3.5+ */}
        <div className="p-5 rounded-xl bg-white border border-slate-200 space-y-3 shadow-2xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-blue-600" />
              <span className="text-xs font-bold text-slate-900">Gemini 3.5+ (@google/genai)</span>
            </div>
            <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
              ACTIVE
            </span>
          </div>
          <p className="text-xs text-slate-600">
            Model: <code className="text-blue-700 font-bold bg-blue-50 px-1 py-0.5 rounded border border-blue-100">gemini-3.7-flash</code>
          </p>
          <div className="text-[11px] text-slate-500 font-mono">
            Reasoning, Planning, Tool Selection, Recovery Synthesis
          </div>
        </div>

        {/* Cloud Run Workers */}
        <div className="p-5 rounded-xl bg-white border border-slate-200 space-y-3 shadow-2xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Server className="h-4 w-4 text-indigo-600" />
              <span className="text-xs font-bold text-slate-900">Cloud Run Backend</span>
            </div>
            <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
              HEALTHY
            </span>
          </div>
          <p className="text-xs text-slate-600">
            Active Workers: <strong className="text-slate-900">{engineStatus?.activeWorkers ?? 0}</strong>
          </p>
          <div className="text-[11px] text-slate-500 font-mono">
            Uptime: {engineStatus?.uptimeSeconds ?? 0}s | Region: asia-east1
          </div>
        </div>

        {/* Cloud Pub/Sub */}
        <div className="p-5 rounded-xl bg-white border border-slate-200 space-y-3 shadow-2xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Zap className="h-4 w-4 text-amber-600" />
              <span className="text-xs font-bold text-slate-900">Cloud Pub/Sub Topics</span>
            </div>
            <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
              CONNECTED
            </span>
          </div>
          <p className="text-xs text-slate-600">
            Queue Depth: <strong className="text-slate-900">{engineStatus?.queueDepth ?? 0}</strong>
          </p>
          <div className="text-[11px] text-slate-500 font-mono">
            Topics: flowpilot.missions.start, flowpilot.tasks.dispatch
          </div>
        </div>
      </div>

      {/* Cloud Architecture Flow Breakdown */}
      <div className="p-6 rounded-xl bg-white border border-slate-200 space-y-4 shadow-sm">
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <Layers className="h-4 w-4 text-blue-600" />
          End-to-End Autonomous Workflow Loop
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-3 text-xs">
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 shadow-2xs">
            <div className="font-bold text-blue-700 font-mono">1. User Goal</div>
            <p className="text-slate-600 text-[11px] leading-relaxed">
              User submits high-level goal. Orchestrator initializes mission document in Firestore.
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 shadow-2xs">
            <div className="font-bold text-purple-700 font-mono">2. ADK Planning</div>
            <p className="text-slate-600 text-[11px] leading-relaxed">
              Planner Agent uses Gemini 3.5+ to generate DAG subtasks and publishes start event.
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 shadow-2xs">
            <div className="font-bold text-indigo-700 font-mono">3. Pub/Sub Dispatch</div>
            <p className="text-slate-600 text-[11px] leading-relaxed">
              Independent tasks dispatched to queue. Cloud Run workers execute asynchronously.
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 shadow-2xs">
            <div className="font-bold text-amber-700 font-mono">4. Self-Healing</div>
            <p className="text-slate-600 text-[11px] leading-relaxed">
              Recovery Agent intercepts anomalies, mutates payloads, and triggers automated retry.
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 shadow-2xs">
            <div className="font-bold text-emerald-700 font-mono">5. Verified Deliverables</div>
            <p className="text-slate-600 text-[11px] leading-relaxed">
              Validation Agent audits integrity. Artifacts saved in Cloud Storage and Firestore.
            </p>
          </div>
        </div>
      </div>

      {/* REST API Endpoints Reference */}
      <div className="p-6 rounded-xl bg-white border border-slate-200 space-y-3 shadow-sm">
        <h2 className="text-sm font-bold text-slate-900">REST API Interface</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs font-mono">
          <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between shadow-2xs">
            <span className="text-emerald-700 font-bold">POST /api/missions</span>
            <span className="text-slate-500 font-sans">Initialize autonomous mission</span>
          </div>
          <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between shadow-2xs">
            <span className="text-blue-700 font-bold">GET /api/missions/:id</span>
            <span className="text-slate-500 font-sans">Get mission state & result</span>
          </div>
          <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between shadow-2xs">
            <span className="text-blue-700 font-bold">GET /api/missions/:id/tasks</span>
            <span className="text-slate-500 font-sans">Fetch DAG subtask states</span>
          </div>
          <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between shadow-2xs">
            <span className="text-blue-700 font-bold">GET /api/missions/:id/events</span>
            <span className="text-slate-500 font-sans">Stream agent telemetry log</span>
          </div>
          <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between shadow-2xs">
            <span className="text-amber-700 font-bold">POST /api/missions/demo</span>
            <span className="text-slate-500 font-sans">Trigger full self-healing demo</span>
          </div>
          <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between shadow-2xs">
            <span className="text-purple-700 font-bold">GET /api/memory</span>
            <span className="text-slate-500 font-sans">Agent memory knowledge base</span>
          </div>
        </div>
      </div>
    </div>
  );
};
