import React from 'react';
import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  RotateCcw,
  Lock,
  ArrowRight,
  Bot,
  Wrench,
  Sparkles,
  Search,
  Database,
  ShieldCheck,
  LifeBuoy
} from 'lucide-react';
import { AgentType, Task, TaskStatus } from '../types';

interface TaskGraphProps {
  tasks: Task[];
  onSelectTask: (task: Task) => void;
  selectedTaskId?: string;
}

export const TaskGraph: React.FC<TaskGraphProps> = ({
  tasks,
  onSelectTask,
  selectedTaskId,
}) => {
  const getAgentColor = (agent: AgentType) => {
    switch (agent) {
      case 'PLANNER':
        return 'border-purple-200 text-purple-700 bg-purple-50';
      case 'RESEARCH_ANALYSIS':
        return 'border-blue-200 text-blue-700 bg-blue-50';
      case 'DATA_TRANSFORMATION':
        return 'border-indigo-200 text-indigo-700 bg-indigo-50';
      case 'VALIDATION':
        return 'border-emerald-200 text-emerald-700 bg-emerald-50';
      case 'RECOVERY':
        return 'border-amber-200 text-amber-700 bg-amber-50';
      default:
        return 'border-slate-200 text-slate-700 bg-slate-50';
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

  const getStatusBadge = (status: TaskStatus) => {
    switch (status) {
      case 'COMPLETED':
        return (
          <span className="flex items-center gap-1 text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-700">
            <CheckCircle2 className="h-3 w-3" />
            COMPLETED
          </span>
        );
      case 'RUNNING':
        return (
          <span className="flex items-center gap-1 text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-blue-100 text-blue-700 animate-pulse">
            <span className="h-1.5 w-1.5 rounded-full bg-blue-600 animate-ping"></span>
            IN PROGRESS
          </span>
        );
      case 'RETRYING':
        return (
          <span className="flex items-center gap-1 text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-700">
            <RotateCcw className="h-3 w-3 animate-spin" />
            HEALING
          </span>
        );
      case 'QUEUED':
        return (
          <span className="flex items-center gap-1 text-[10px] font-mono font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
            <Clock className="h-3 w-3" />
            QUEUED
          </span>
        );
      case 'BLOCKED':
        return (
          <span className="flex items-center gap-1 text-[10px] font-mono font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-500 border border-slate-200">
            <Lock className="h-3 w-3" />
            WAITING DEPS
          </span>
        );
      case 'FAILED':
        return (
          <span className="flex items-center gap-1 text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-rose-100 text-rose-700">
            <AlertTriangle className="h-3 w-3" />
            FAILED
          </span>
        );
      default:
        return null;
    }
  };

  if (tasks.length === 0) {
    return (
      <div className="p-8 text-center border border-slate-200 rounded-xl bg-slate-50 text-slate-500 text-sm">
        Planner Agent has not generated subtasks yet. Start a mission to construct the autonomous DAG.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
            Autonomous Task Graph (DAG)
          </span>
          <span className="text-[11px] font-mono text-slate-500">
            • {tasks.length} Subtasks • {tasks.filter((t) => t.status === 'COMPLETED').length} Done
          </span>
        </div>
        <span className="text-[11px] text-slate-500 font-medium hidden sm:inline">
          Click any task node to inspect live input/output telemetry
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {tasks.map((task, index) => {
          const AgentIcon = getAgentIcon(task.agent);
          const isSelected = selectedTaskId === task.taskId;
          const isRunning = task.status === 'RUNNING';
          const isRetrying = task.status === 'RETRYING';
          const isCompleted = task.status === 'COMPLETED';

          return (
            <div
              key={task.taskId}
              id={`task-node-${task.taskId}`}
              onClick={() => onSelectTask(task)}
              className={`p-4 rounded-xl border transition-all cursor-pointer relative overflow-hidden flex flex-col justify-between space-y-3 ${
                isSelected
                  ? 'border-blue-500 bg-blue-50/30 ring-2 ring-blue-200 shadow-md'
                  : isRunning
                  ? 'border-blue-500 bg-blue-50/40 shadow-xs'
                  : isRetrying
                  ? 'border-amber-400 bg-amber-50/40 shadow-xs'
                  : isCompleted
                  ? 'border-slate-200 bg-white hover:border-slate-300 shadow-2xs'
                  : 'border-slate-200 bg-slate-50/80 opacity-80 hover:opacity-100 hover:border-slate-300'
              }`}
            >
              {/* Subtle top indicator bar */}
              <div
                className={`absolute top-0 left-0 right-0 h-0.5 ${
                  isCompleted
                    ? 'bg-emerald-500'
                    : isRunning
                    ? 'bg-blue-600 animate-pulse'
                    : isRetrying
                    ? 'bg-amber-500 animate-pulse'
                    : 'bg-slate-200'
                }`}
              />

              <div>
                {/* Node Header */}
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-mono font-bold text-slate-500">
                      #{index + 1}
                    </span>
                    <span
                      className={`flex items-center gap-1 text-[10px] font-mono font-semibold px-2 py-0.5 rounded-md border ${getAgentColor(
                        task.agent
                      )}`}
                    >
                      <AgentIcon className="h-3 w-3" />
                      {task.agent.replace('_', ' ')}
                    </span>
                  </div>
                  {getStatusBadge(task.status)}
                </div>

                {/* Task Title & Description */}
                <h4 className="text-sm font-bold text-slate-900 line-clamp-1">
                  {task.title}
                </h4>
                <p className="text-xs text-slate-600 line-clamp-2 mt-1 leading-relaxed">
                  {task.description}
                </p>
              </div>

              {/* Node Footer: Tool & Dependencies */}
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] font-mono text-slate-500">
                {task.toolName ? (
                  <span className="flex items-center gap-1 text-slate-700">
                    <Wrench className="h-3 w-3 text-blue-600" />
                    <code className="text-[10px] bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
                      {task.toolName}
                    </code>
                  </span>
                ) : (
                  <span className="text-slate-500">Autonomous Reasoning</span>
                )}

                {task.dependencies.length > 0 && (
                  <span className="text-[10px] text-slate-500 font-semibold">
                    Prereqs: {task.dependencies.length}
                  </span>
                )}
              </div>

              {/* Recovery Banner if retrying/healed */}
              {task.recoveryStrategy && (
                <div className="p-2 rounded-lg bg-amber-50 border border-amber-200 text-[10px] text-amber-900">
                  <span className="font-bold">Self-Healing Applied:</span> {task.recoveryStrategy}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
