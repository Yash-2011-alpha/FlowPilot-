import React from 'react';
import {
  CheckCircle2,
  Circle,
  Clock,
  RotateCcw,
  Sparkles,
  ShieldCheck,
  Flag,
  Play
} from 'lucide-react';
import { Mission, Task } from '../types';

interface ExecutionTimelineProps {
  mission: Mission;
  tasks: Task[];
}

export const ExecutionTimeline: React.FC<ExecutionTimelineProps> = ({
  mission,
  tasks,
}) => {
  const isPlanning = mission.status === 'PLANNING';
  const isCompleted = mission.status === 'COMPLETED';

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4 shadow-sm">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
          <Clock className="h-4 w-4 text-blue-600" />
          Autonomous Execution Timeline
        </h3>
        <span className="text-[11px] font-mono text-blue-700 font-bold">
          {mission.status} ({mission.progress}%)
        </span>
      </div>

      <div className="relative pl-6 space-y-4 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
        {/* Step 1: Mission Initialized */}
        <div className="relative flex items-start gap-3">
          <div className="absolute -left-6 mt-0.5 h-5 w-5 rounded-full bg-emerald-500 text-white flex items-center justify-center ring-4 ring-emerald-100 shadow-2xs">
            <CheckCircle2 className="h-3 w-3" />
          </div>
          <div>
            <div className="text-xs font-bold text-slate-900">Mission Initialized</div>
            <p className="text-[11px] text-slate-500">Goal registered and dispatched to Orchestrator Agent</p>
          </div>
        </div>

        {/* Step 2: Goal Analyzed & Plan Generated */}
        <div className="relative flex items-start gap-3">
          <div
            className={`absolute -left-6 mt-0.5 h-5 w-5 rounded-full flex items-center justify-center ${
              tasks.length > 0 || isCompleted
                ? 'bg-emerald-500 text-white ring-4 ring-emerald-100'
                : isPlanning
                ? 'bg-purple-600 text-white ring-4 ring-purple-100 animate-pulse'
                : 'bg-white border-2 border-slate-300 text-slate-400'
            }`}
          >
            {tasks.length > 0 || isCompleted ? (
              <CheckCircle2 className="h-3 w-3" />
            ) : isPlanning ? (
              <Sparkles className="h-3 w-3 animate-spin" />
            ) : (
              <Circle className="h-2.5 w-2.5" />
            )}
          </div>
          <div>
            <div className="text-xs font-bold text-slate-900">Goal Analyzed & Plan Generated</div>
            <p className="text-[11px] text-slate-500">
              {tasks.length > 0
                ? `Planner Agent decomposed goal into ${tasks.length} subtasks with dependency DAG`
                : 'Gemini 3.5 reasoning model mapping subtasks and required agent capabilities'}
            </p>
          </div>
        </div>

        {/* Step 3: Subtasks Loop */}
        {tasks.map((task, idx) => {
          const isDone = task.status === 'COMPLETED';
          const isRunning = task.status === 'RUNNING';
          const isRetrying = task.status === 'RETRYING';
          const isWaiting = task.status === 'QUEUED' || task.status === 'BLOCKED';

          return (
            <div key={task.taskId} className="relative flex items-start gap-3">
              <div
                className={`absolute -left-6 mt-0.5 h-5 w-5 rounded-full flex items-center justify-center ${
                  isDone
                    ? 'bg-emerald-500 text-white ring-4 ring-emerald-100'
                    : isRunning
                    ? 'bg-blue-600 text-white ring-4 ring-blue-100 animate-pulse'
                    : isRetrying
                    ? 'bg-amber-500 text-white ring-4 ring-amber-100 animate-pulse'
                    : 'bg-white border-2 border-slate-300 text-slate-400'
                }`}
              >
                {isDone ? (
                  <CheckCircle2 className="h-3 w-3" />
                ) : isRunning ? (
                  <Play className="h-2 w-2 fill-white text-white" />
                ) : isRetrying ? (
                  <RotateCcw className="h-2.5 w-2.5 animate-spin text-white" />
                ) : (
                  <Circle className="h-2 w-2" />
                )}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-900">
                    Task {idx + 1}: {task.title}
                  </span>
                  <span className="text-[10px] font-mono font-semibold text-blue-700 bg-blue-50 px-1.5 py-0.2 rounded border border-blue-200">
                    {task.agent}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 line-clamp-1">{task.description}</p>
                {task.recoveryStrategy && (
                  <div className="mt-1 flex items-center gap-1 text-[10px] text-amber-800 font-mono bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                    <RotateCcw className="h-2.5 w-2.5" />
                    <span>Recovery: {task.recoveryStrategy}</span>
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {/* Step 4: Mission Completed */}
        <div className="relative flex items-start gap-3">
          <div
            className={`absolute -left-6 mt-0.5 h-5 w-5 rounded-full flex items-center justify-center ${
              isCompleted
                ? 'bg-emerald-600 text-white ring-4 ring-emerald-100 shadow-sm'
                : 'bg-white border-2 border-slate-300 text-slate-400'
            }`}
          >
            {isCompleted ? <Flag className="h-3 w-3" /> : <Circle className="h-2 w-2" />}
          </div>
          <div>
            <div className={`text-xs font-bold ${isCompleted ? 'text-emerald-700 font-bold' : 'text-slate-500'}`}>
              Final Result & Artifact Publication
            </div>
            <p className="text-[11px] text-slate-500">
              {isCompleted
                ? 'Executive summary, structured datasets, and validation reports persisted in Cloud Storage'
                : 'Awaiting completion of all upstream subtasks'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
