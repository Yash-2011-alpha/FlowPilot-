import React, { useState, useEffect } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  StopCircle,
  Clock,
  Sparkles,
  Bot,
  AlertTriangle,
  CheckCircle2,
  FileText,
  Activity,
  Award,
  Layers,
  ChevronRight,
  Zap,
  Cpu,
  FileSpreadsheet,
  Image as ImageIcon,
  HelpCircle,
  Eye,
  FileCode
} from 'lucide-react';
import { AgentType, ExecutionMode, Mission, Task, WorkspaceFile } from '../types';
import { TaskGraph } from '../components/TaskGraph';
import { ExecutionTimeline } from '../components/ExecutionTimeline';
import { AgentActivityStream } from '../components/AgentActivityStream';
import { MissionResultView } from '../components/MissionResultView';
import { TaskDetailModal } from '../components/TaskDetailModal';
import { FileViewerModal } from '../components/FileViewerModal';
import { FlowPilotLogo } from '../components/FlowPilotLogo';

interface MissionControlViewProps {
  mission: Mission | null;
  tasks: Task[];
  events: any[];
  onPause: (id: string) => Promise<void>;
  onResume: (id: string) => Promise<void>;
  onCancel: (id: string) => Promise<void>;
  onNewMission: () => void;
  onRunDemo: (mode?: ExecutionMode) => void;
}

export const MissionControlView: React.FC<MissionControlViewProps> = ({
  mission,
  tasks,
  events,
  onPause,
  onResume,
  onCancel,
  onNewMission,
  onRunDemo,
}) => {
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [selectedFile, setSelectedFile] = useState<WorkspaceFile | null>(null);
  const [elapsedTime, setElapsedTime] = useState<string>('00:00');
  const [attachedFiles, setAttachedFiles] = useState<WorkspaceFile[]>([]);

  // Fetch attached files when mission changes
  useEffect(() => {
    if (mission?.missionId) {
      fetch(`/api/files?missionId=${mission.missionId}`)
        .then((res) => res.json())
        .then((data) => {
          if (Array.isArray(data)) {
            setAttachedFiles(data.filter((f) => f.type === 'UPLOADED'));
          }
        })
        .catch((e) => console.error(e));
    } else {
      setAttachedFiles([]);
    }
  }, [mission?.missionId, mission?.uploadedFileIds]);

  // Elapsed time counter
  useEffect(() => {
    if (!mission?.startedAt) {
      setElapsedTime('00:00');
      return;
    }

    const interval = setInterval(() => {
      const start = new Date(mission.startedAt!).getTime();
      const end = mission.completedAt ? new Date(mission.completedAt).getTime() : Date.now();
      const diffSec = Math.max(0, Math.floor((end - start) / 1000));
      const mins = Math.floor(diffSec / 60)
        .toString()
        .padStart(2, '0');
      const secs = (diffSec % 60).toString().padStart(2, '0');
      setElapsedTime(`${mins}:${secs}`);
    }, 1000);

    return () => clearInterval(interval);
  }, [mission?.startedAt, mission?.completedAt]);

  const getAgentBadgeColor = (agent?: AgentType) => {
    switch (agent) {
      case 'PLANNER':
        return 'bg-purple-50 text-purple-700 border-purple-200';
      case 'RESEARCH_ANALYSIS':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'DATA_TRANSFORMATION':
        return 'bg-indigo-50 text-indigo-700 border-indigo-200';
      case 'VALIDATION':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'RECOVERY':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      default:
        return 'bg-slate-50 text-slate-700 border-slate-200';
    }
  };

  const getStatusBadge = (status?: string) => {
    switch (status) {
      case 'RUNNING':
        return (
          <span className="flex items-center gap-1 text-[10px] font-mono font-bold px-2.5 py-1 rounded bg-blue-100 text-blue-700 uppercase">
            <span className="h-1.5 w-1.5 rounded-full bg-blue-600 animate-ping"></span>
            IN PROGRESS
          </span>
        );
      case 'PLANNING':
        return (
          <span className="flex items-center gap-1 text-[10px] font-mono font-bold px-2.5 py-1 rounded bg-purple-100 text-purple-700 uppercase">
            <Sparkles className="h-3 w-3 animate-spin" />
            PLANNING
          </span>
        );
      case 'RECOVERING':
        return (
          <span className="flex items-center gap-1 text-[10px] font-mono font-bold px-2.5 py-1 rounded bg-amber-100 text-amber-700 uppercase">
            <RotateCcw className="h-3 w-3 animate-spin" />
            SELF-HEALING
          </span>
        );
      case 'COMPLETED':
        return (
          <span className="flex items-center gap-1 text-[10px] font-mono font-bold px-2.5 py-1 rounded bg-emerald-100 text-emerald-700 uppercase">
            <CheckCircle2 className="h-3 w-3" />
            COMPLETED
          </span>
        );
      case 'PAUSED':
        return (
          <span className="flex items-center gap-1 text-[10px] font-mono font-bold px-2.5 py-1 rounded bg-slate-100 text-slate-700 uppercase">
            <Pause className="h-3 w-3" />
            PAUSED
          </span>
        );
      case 'CANCELLED':
        return (
          <span className="flex items-center gap-1 text-[10px] font-mono font-bold px-2.5 py-1 rounded bg-rose-100 text-rose-700 uppercase">
            <StopCircle className="h-3 w-3" />
            ABORTED
          </span>
        );
      default:
        return null;
    }
  };

  const getFileIcon = (mime: string, name: string) => {
    if (name.endsWith('.csv') || mime.includes('csv')) {
      return <FileSpreadsheet className="h-4 w-4 text-emerald-600" />;
    }
    if (mime.startsWith('image/')) {
      return <ImageIcon className="h-4 w-4 text-blue-600" />;
    }
    if (name.endsWith('.pdf') || mime.includes('pdf')) {
      return <FileText className="h-4 w-4 text-rose-600" />;
    }
    if (name.endsWith('.docx') || mime.includes('word')) {
      return <FileText className="h-4 w-4 text-cyan-600" />;
    }
    return <FileCode className="h-4 w-4 text-purple-600" />;
  };

  // If no mission active/created yet, show operational launchpad
  if (!mission) {
    return (
      <div className="p-6 max-w-5xl mx-auto space-y-6">
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center space-y-5 shadow-sm">
          <FlowPilotLogo size="lg" className="mx-auto" />

          <div className="space-y-2 max-w-xl mx-auto">
            <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
              FlowPilot Mission Control
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Autonomous multi-agent execution powered by Gemini 3.5+, Google ADK orchestration, parallel task concurrency, robust end-to-end file handling, and instant Quick Mode.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              id="btn-control-start-quick-demo"
              onClick={() => onRunDemo('QUICK')}
              className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 font-semibold text-xs transition-all cursor-pointer"
            >
              <Zap className="h-4 w-4 fill-amber-600 text-amber-600" />
              <span>Run Instant Quick Demo (⚡ &lt;1.5s)</span>
            </button>

            <button
              id="btn-control-start-demo"
              onClick={() => onRunDemo('AUTONOMOUS')}
              className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 font-semibold text-xs transition-all cursor-pointer"
            >
              <Play className="h-4 w-4 fill-slate-800 text-slate-800" />
              <span>Run Parallel Autonomous Demo</span>
            </button>

            <button
              id="btn-control-new-mission"
              onClick={onNewMission}
              className="flex items-center gap-2 px-6 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs shadow-sm transition-all cursor-pointer"
            >
              <Sparkles className="h-4 w-4" />
              <span>Define Custom Mission</span>
            </button>
          </div>
        </div>

        {/* Quick Capabilities Overview */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-5 rounded-xl bg-white border border-slate-200 shadow-sm space-y-2">
            <div className="text-xs font-mono font-bold text-amber-700 uppercase tracking-wider flex items-center gap-1.5">
              <Zap className="h-4 w-4" />
              1. Two Execution Modes
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Choose Quick Mode for sub-second single-pass analysis or Autonomous Mode for deep multi-agent planning.
            </p>
          </div>

          <div className="p-5 rounded-xl bg-white border border-slate-200 shadow-sm space-y-2">
            <div className="text-xs font-mono font-bold text-blue-700 uppercase tracking-wider flex items-center gap-1.5">
              <Activity className="h-4 w-4" />
              2. Multimodal Document Intelligence
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Upload PDF, DOCX, CSV, and Images. FlowPilot extracts structured requirements and data, dispatching parallel analytical streams.
            </p>
          </div>

          <div className="p-5 rounded-xl bg-white border border-slate-200 shadow-sm space-y-2">
            <div className="text-xs font-mono font-bold text-emerald-700 uppercase tracking-wider flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4" />
              3. Self-Healing & Memory
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Recovery Agent intercepts anomalies, mutates payloads, and saves learned workflow heuristics in persistent Firestore.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const isRunning = mission.status === 'RUNNING' || mission.status === 'RECOVERING' || mission.status === 'PLANNING';
  const isPaused = mission.status === 'PAUSED';
  const isCompleted = mission.status === 'COMPLETED';
  const runningTasksCount = tasks.filter((t) => t.status === 'RUNNING').length;

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6">
      {/* Active Mission Header Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5 shadow-sm">
        {/* Top bar: Status, Title, Actions */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="flex items-center gap-2.5 flex-wrap">
              {/* Mode Badge */}
              <span
                className={`flex items-center gap-1 text-[10px] font-mono font-bold px-2.5 py-1 rounded border uppercase ${
                  mission.executionMode === 'QUICK'
                    ? 'bg-amber-50 text-amber-800 border-amber-300'
                    : 'bg-cyan-50 text-cyan-800 border-cyan-300'
                }`}
              >
                {mission.executionMode === 'QUICK' ? <Zap className="h-3 w-3 fill-amber-600" /> : <Bot className="h-3 w-3 text-cyan-600" />}
                {mission.executionMode || 'AUTONOMOUS'} MODE
              </span>

              {getStatusBadge(mission.status)}
              <span className="text-xs font-mono text-slate-400">
                ID: <code className="text-slate-600 font-semibold">{mission.missionId}</code>
              </span>
              <span className="text-xs font-mono text-slate-400">
                Created: {new Date(mission.createdAt).toLocaleTimeString()}
              </span>
            </div>
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight mt-1">
              Active Mission: {mission.title}
            </h1>
            <p className="text-xs text-slate-600 leading-relaxed font-sans">{mission.goal}</p>
          </div>

          {/* Control Actions */}
          <div className="flex items-center gap-4 shrink-0">
            <div className="text-right">
              <div className="text-[10px] uppercase text-slate-400 font-bold tracking-wider">Elapsed Time</div>
              <div className="text-sm font-mono text-slate-900 font-bold flex items-center gap-1 justify-end">
                <Clock className="h-3.5 w-3.5 text-blue-600" />
                {elapsedTime}
              </div>
            </div>

            <div className="flex items-center gap-2">
              {isRunning && (
                <button
                  id="btn-mission-pause"
                  onClick={() => onPause(mission.missionId)}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-md bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-medium transition-colors cursor-pointer"
                  title="Pause Execution"
                >
                  <Pause className="h-3.5 w-3.5" />
                  <span>Pause</span>
                </button>
              )}

              {isPaused && (
                <button
                  id="btn-mission-resume"
                  onClick={() => onResume(mission.missionId)}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors cursor-pointer"
                  title="Resume Execution"
                >
                  <Play className="h-3.5 w-3.5 fill-white" />
                  <span>Resume</span>
                </button>
              )}

              {!isCompleted && mission.status !== 'CANCELLED' && (
                <button
                  id="btn-mission-cancel"
                  onClick={() => onCancel(mission.missionId)}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-md bg-slate-900 hover:bg-rose-700 text-white text-xs font-medium transition-colors cursor-pointer shadow-xs"
                  title="Emergency Stop"
                >
                  <StopCircle className="h-3.5 w-3.5" />
                  <span>Emergency Stop</span>
                </button>
              )}

              <button
                onClick={onNewMission}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-medium transition-colors cursor-pointer"
              >
                <span>+ New</span>
              </button>
            </div>
          </div>
        </div>

        {/* Live Telemetry Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono pt-3 border-t border-slate-100">
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
            <span className="text-slate-400 block text-[10px] font-bold uppercase tracking-wider">CURRENT AGENT</span>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 mt-1 rounded text-[11px] font-semibold border ${getAgentBadgeColor(
                mission.currentAgent
              )}`}
            >
              <Bot className="h-3 w-3" />
              {mission.currentAgent || 'Awaiting Task'}
            </span>
          </div>

          <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
            <span className="text-slate-400 block text-[10px] font-bold uppercase tracking-wider">CONCURRENCY & PROGRESS</span>
            <span className="text-slate-900 font-bold text-sm mt-1 block">
              {runningTasksCount > 1 ? (
                <span className="text-blue-600 flex items-center gap-1">
                  <Activity className="h-3.5 w-3.5 animate-pulse" />
                  {runningTasksCount} Running in Parallel
                </span>
              ) : (
                `${mission.progress}%`
              )}
            </span>
          </div>

          <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
            <span className="text-slate-400 block text-[10px] font-bold uppercase tracking-wider">ELAPSED TIME</span>
            <span className="text-blue-600 font-bold text-sm mt-1 block font-mono">
              {elapsedTime}
            </span>
          </div>

          <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
            <span className="text-slate-400 block text-[10px] font-bold uppercase tracking-wider">TASKS COMPLETED</span>
            <span className="text-emerald-700 font-bold text-sm mt-1 block">
              {tasks.filter((t) => t.status === 'COMPLETED').length} / {tasks.length || '—'}
            </span>
          </div>
        </div>

        {/* Dynamic Progress Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-mono">
            <span className="text-slate-500 flex items-center gap-1.5">
              <Activity className="h-3 w-3 text-blue-600 animate-pulse" />
              {mission.currentObjective || 'Autonomous workflow active...'}
            </span>
            <span className="text-blue-700 font-bold">{mission.progress}%</span>
          </div>
          <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden border border-slate-200">
            <div
              className={`h-full transition-all duration-500 rounded-full ${
                mission.executionMode === 'QUICK' ? 'bg-amber-500' : 'bg-blue-600'
              }`}
              style={{ width: `${mission.progress}%` }}
            />
          </div>
        </div>
      </div>

      {/* Attached Files & Document Intelligence Card (When files are linked to this mission) */}
      {attachedFiles.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-mono font-bold uppercase text-slate-700 flex items-center gap-1.5">
              <FileText className="h-4 w-4 text-blue-600" />
              Attached Input Files & Extracted Document Intelligence ({attachedFiles.length})
            </h3>
            <span className="text-[11px] text-emerald-600 font-mono font-semibold">
              ✓ Ingested by ADK Multi-Agent System
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {attachedFiles.map((file) => (
              <div
                key={file.fileId}
                className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between gap-3 text-xs"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="p-1.5 rounded bg-white border border-slate-200 shrink-0">
                    {getFileIcon(file.mimeType, file.name)}
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 truncate">{file.name}</div>
                    {file.detectedQuestions && file.detectedQuestions.length > 0 ? (
                      <div className="text-[11px] text-blue-700 flex items-center gap-1 mt-0.5">
                        <HelpCircle className="h-3 w-3" />
                        <span>{file.detectedQuestions.length} Structured Requirement(s) Dispatched</span>
                      </div>
                    ) : (
                      <div className="text-[11px] text-slate-500 truncate mt-0.5">
                        {file.extractedSummary || `${(file.sizeBytes / 1024).toFixed(1)} KB • Ingested`}
                      </div>
                    )}
                  </div>
                </div>

                <button
                  onClick={() => setSelectedFile(file)}
                  className="px-2.5 py-1 rounded bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 font-medium text-xs flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <Eye className="h-3 w-3" />
                  <span>Inspect</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Final Result View when completed */}
      {isCompleted && mission.result && (
        <MissionResultView
          result={mission.result}
          onPreviewFile={(file) => setSelectedFile(file)}
        />
      )}

      {/* Visual Task Graph (DAG) */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm space-y-4">
        <TaskGraph
          tasks={tasks}
          onSelectTask={(task) => setSelectedTask(task)}
          selectedTaskId={selectedTask?.taskId}
        />
      </div>

      {/* Grid: Execution Timeline & Agent Activity Stream */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ExecutionTimeline mission={mission} tasks={tasks} />
        <AgentActivityStream events={events} />
      </div>

      {/* Modals */}
      <TaskDetailModal task={selectedTask} onClose={() => setSelectedTask(null)} />
      <FileViewerModal file={selectedFile} onClose={() => setSelectedFile(null)} />
    </div>
  );
};
