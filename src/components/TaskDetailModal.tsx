import React from 'react';
import {
  X,
  Bot,
  Wrench,
  Clock,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  FileCode,
  ArrowRight
} from 'lucide-react';
import { Task } from '../types';

interface TaskDetailModalProps {
  task: Task | null;
  onClose: () => void;
}

export const TaskDetailModal: React.FC<TaskDetailModalProps> = ({ task, onClose }) => {
  if (!task) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-5 text-slate-200 animate-in fade-in zoom-in-95 duration-200 max-h-[90vh] flex flex-col">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-cyan-950 border border-cyan-800 flex items-center justify-center text-cyan-400 font-mono text-sm font-bold">
              #{task.order + 1}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                  {task.agent}
                </span>
                <span className="text-xs font-mono font-semibold text-cyan-400">
                  Status: {task.status}
                </span>
              </div>
              <h3 className="text-base font-bold text-slate-100 mt-0.5">{task.title}</h3>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-slate-200 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="space-y-4 overflow-y-auto flex-1 pr-1">
          {/* Description */}
          <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-300 leading-relaxed">
            <span className="font-semibold text-slate-400 font-mono uppercase block mb-1">
              Objective & Instructions:
            </span>
            {task.description}
          </div>

          {/* Tool & Execution Meta */}
          <div className="grid grid-cols-2 gap-3 text-xs font-mono">
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
              <span className="text-slate-500">Tool Attached:</span>
              <div className="flex items-center gap-1.5 text-slate-200 font-semibold">
                <Wrench className="h-3.5 w-3.5 text-cyan-400" />
                <span>{task.toolName || 'Core Gemini Reasoner'}</span>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
              <span className="text-slate-500">Dependencies:</span>
              <div className="text-slate-200">
                {task.dependencies.length > 0
                  ? `${task.dependencies.length} prerequisite task(s)`
                  : 'Root Task (No prerequisites)'}
              </div>
            </div>
          </div>

          {/* Self-Healing Recovery Section if applicable */}
          {task.recoveryStrategy && (
            <div className="p-3.5 rounded-xl bg-amber-950/40 border border-amber-800/80 space-y-2 text-xs">
              <div className="flex items-center gap-2 text-amber-400 font-bold font-mono">
                <RotateCcw className="h-4 w-4" />
                <span>Self-Healing Recovery Diagnostics</span>
              </div>
              {task.error && (
                <div className="text-rose-400 text-[11px] font-mono bg-rose-950/40 p-2 rounded border border-rose-900/60">
                  Detected Error: {task.error}
                </div>
              )}
              <p className="text-amber-200 leading-relaxed">
                <strong>Mitigation Strategy Applied:</strong> {task.recoveryStrategy}
              </p>
              <div className="text-[10px] text-amber-400 font-mono">
                Retry Count: {task.retryCount} / {task.maxRetries}
              </div>
            </div>
          )}

          {/* Task Input Payload */}
          {task.input && (
            <div className="space-y-1">
              <span className="text-xs font-mono uppercase text-slate-400 font-semibold flex items-center gap-1.5">
                <FileCode className="h-3.5 w-3.5 text-cyan-400" />
                Input Payload
              </span>
              <pre className="text-[11px] font-mono text-slate-300 bg-slate-950 p-3 rounded-xl border border-slate-800 max-h-36 overflow-y-auto">
                {JSON.stringify(task.input, null, 2)}
              </pre>
            </div>
          )}

          {/* Task Output Payload */}
          {task.output && (
            <div className="space-y-1">
              <span className="text-xs font-mono uppercase text-slate-400 font-semibold flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                Output & Synthesis Results
              </span>
              <pre className="text-[11px] font-mono text-emerald-300/90 bg-slate-950 p-3 rounded-xl border border-slate-800 max-h-48 overflow-y-auto">
                {JSON.stringify(task.output, null, 2)}
              </pre>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-slate-800 pt-3 flex items-center justify-end shrink-0">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
