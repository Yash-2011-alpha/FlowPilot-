import React, { useState, useEffect } from 'react';
import {
  X,
  Sparkles,
  Upload,
  FileText,
  ShieldCheck,
  Zap,
  Bot,
  CheckCircle2,
  Trash2,
  Layers,
  FileSpreadsheet,
  Image as ImageIcon,
  FileCode,
  AlertCircle,
  Loader2,
  Check,
  ChevronDown,
  ChevronUp,
  Plus,
  Sliders
} from 'lucide-react';
import { ExecutionMode, WorkspaceFile } from '../types';

export interface UploadedFileItem {
  fileId?: string;
  name: string;
  sizeBytes: number;
  mimeType: string;
  base64Data?: string;
  content?: string;
  previewUrl?: string;
  status: 'UPLOADING' | 'EXTRACTED' | 'FAILED';
  summary?: string;
  detectedQuestionsCount?: number;
  error?: string;
}

interface MissionComposerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (
    goal: string,
    fileIds: string[],
    simulateRecovery: boolean,
    mode: ExecutionMode
  ) => Promise<void>;
}

export const MissionComposerModal: React.FC<MissionComposerModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
}) => {
  const [goal, setGoal] = useState('');
  const [mode, setMode] = useState<ExecutionMode>('AUTONOMOUS');
  const [simulateRecovery, setSimulateRecovery] = useState(false);
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFileItem[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  // Set default mode to AUTONOMOUS on open
  useEffect(() => {
    if (isOpen) {
      // Keep Autonomous as the default
      if (!mode) setMode('AUTONOMOUS');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const quickPresets = [
    {
      label: '⚡ Instant Cluster Summary',
      prompt: 'Summarize system telemetry logs, extract active worker pods, compute average ingress latency, and list key health stats.',
    },
    {
      label: '⚡ Extract Operational KPIs',
      prompt: 'Extract critical SLA metrics, SLA conformance rates, and error rate percentages into structured tables.',
    },
  ];

  const autonomousPresets = [
    {
      label: '📄 Deep Research & Document Analysis',
      prompt: 'Analyze the attached research document, extract key methodologies and quantitative findings, compare against domain benchmarks, and generate an executive report.',
    },
    {
      label: '📊 Parallel Telemetry & Anomaly DAG',
      prompt: 'Analyze enterprise workflow logs in parallel, extract operational metrics, transform schemas, run cross-validation assertions, and generate an executive report.',
    },
  ];

  // Upload and parse a single file through the backend
  const uploadAndProcessFile = async (file: File) => {
    const initialItem: UploadedFileItem = {
      name: file.name,
      sizeBytes: file.size,
      mimeType: file.type || 'text/plain',
      status: 'UPLOADING',
    };

    setUploadedFiles((prev) => [...prev, initialItem]);

    try {
      const isBinary =
        file.name.endsWith('.pdf') ||
        file.name.endsWith('.docx') ||
        file.name.endsWith('.jpg') ||
        file.name.endsWith('.jpeg') ||
        file.name.endsWith('.png') ||
        file.name.endsWith('.webp') ||
        file.type.startsWith('image/') ||
        file.type === 'application/pdf';

      let base64Data: string | undefined;
      let textContent: string | undefined;

      if (isBinary) {
        base64Data = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
      } else {
        textContent = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = reject;
          reader.readAsText(file);
        });
      }

      const res = await fetch('/api/files/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: file.name,
          mimeType: file.type || (isBinary ? 'application/octet-stream' : 'text/plain'),
          base64Data,
          textContent,
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to process file');
      }

      const processed: WorkspaceFile = await res.json();

      setUploadedFiles((prev) =>
        prev.map((item) =>
          item.name === file.name && item.status === 'UPLOADING'
            ? {
                fileId: processed.fileId,
                name: processed.name,
                sizeBytes: processed.sizeBytes,
                mimeType: processed.mimeType,
                base64Data: processed.base64Data,
                content: processed.content,
                previewUrl: processed.previewUrl,
                status: processed.extractionStatus === 'FAILED' ? 'FAILED' : 'EXTRACTED',
                summary: processed.extractedSummary,
                detectedQuestionsCount: processed.detectedQuestions?.length || 0,
                error: processed.extractionError,
              }
            : item
        )
      );
    } catch (err: any) {
      console.error('File upload error:', err);
      setUploadedFiles((prev) =>
        prev.map((item) =>
          item.name === file.name && item.status === 'UPLOADING'
            ? {
                ...item,
                status: 'FAILED',
                error: err.message || 'Processing failed',
              }
            : item
        )
      );
    }
  };

  const handleFileUpload = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    for (let i = 0; i < fileList.length; i++) {
      uploadAndProcessFile(fileList[i]);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    handleFileUpload(e.dataTransfer.files);
  };

  // Load a rich sample test preset
  const loadSampleWorkflowPreset = async (presetType: 'RESEARCH_BRIEF' | 'TELEMETRY_CSV') => {
    if (presetType === 'RESEARCH_BRIEF') {
      const sampleText = `Autonomous Distributed Systems Architecture - Technical Evaluation & Requirements

1. Research Scope & Evaluation Inquiries:
Requirement 1: Evaluate latency overhead and throughput scaling characteristics when decomposing sequential processing pipelines into parallel Directed Acyclic Graphs (DAGs) across distributed container workers.
Requirement 2: Analyze error-recovery convergence times when applying runtime schema mutation versus full-state rollback mechanisms in fault-tolerant orchestrators.
Requirement 3: Assess resource utilization profiles (CPU, memory, pub/sub queue depth) under burst traffic conditions and establish baseline SLA conformance boundaries.

2. Architecture Constraints:
- State persistence must utilize atomic Firestore document transactions.
- Asynchronous task dispatch must guarantee at-least-once message delivery via Google Cloud Pub/Sub.
- Analytical validation must execute automated schema and metric assertion rules prior to artifact publication.`;

      setGoal('Analyze this distributed architecture research document, execute parallel analytical streams for each requirement, perform cross-validation against SLA constraints, and publish an executive intelligence report.');

      const file = new File([sampleText], 'Distributed_Systems_Architecture_Research_Brief.txt', { type: 'text/plain' });
      await uploadAndProcessFile(file);
    } else if (presetType === 'TELEMETRY_CSV') {
      const sampleCsv = `timestamp,service_name,cpu_percent,memory_mb,latency_ms,error_count,active_threads
2026-08-30T00:00:00Z,ingress-router,45.2,512,12.4,0,32
2026-08-30T00:05:00Z,agent-worker-01,88.4,1420,48.2,1,64
2026-08-30T00:10:00Z,agent-worker-02,92.1,1650,54.1,3,64
2026-08-30T00:15:00Z,firestore-sync,32.0,380,8.1,0,16
2026-08-30T00:20:00Z,pubsub-dispatch,41.5,490,14.5,0,24
2026-08-30T00:25:00Z,agent-worker-03,89.7,1580,51.0,2,64
2026-08-30T00:30:00Z,validator-core,38.1,420,9.6,0,16`;

      setGoal('Analyze this production telemetry dataset, identify throughput bottlenecks and error spikes across worker pods, calculate summary statistics, and generate a validated report.');
      const file = new File([sampleCsv], 'cluster_performance_telemetry.csv', { type: 'text/csv' });
      await uploadAndProcessFile(file);
    }
  };

  const getFileIcon = (mime: string, name: string) => {
    if (name.endsWith('.csv') || mime.includes('csv')) {
      return <FileSpreadsheet className="h-4 w-4 text-emerald-400" />;
    }
    if (mime.startsWith('image/')) {
      return <ImageIcon className="h-4 w-4 text-blue-400" />;
    }
    if (name.endsWith('.pdf') || mime.includes('pdf')) {
      return <FileText className="h-4 w-4 text-rose-400" />;
    }
    if (name.endsWith('.docx') || mime.includes('word')) {
      return <FileText className="h-4 w-4 text-cyan-400" />;
    }
    return <FileCode className="h-4 w-4 text-purple-400" />;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!goal.trim() || isSubmitting) return;

    const readyFileIds = uploadedFiles
      .filter((f) => f.fileId && f.status === 'EXTRACTED')
      .map((f) => f.fileId!);

    try {
      setIsSubmitting(true);
      await onSubmit(goal.trim(), readyFileIds, simulateRecovery, mode);
      setGoal('');
      setUploadedFiles([]);
      onClose();
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const isAnyFileUploading = uploadedFiles.some((f) => f.status === 'UPLOADING');

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-xl w-full p-6 shadow-2xl shadow-cyan-950/40 text-slate-200 animate-in fade-in zoom-in-95 duration-150 max-h-[92vh] flex flex-col">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-800/80 pb-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center text-white shadow-xs">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-100 tracking-tight">Initiate Mission</h2>
            </div>
          </div>
          <button
            id="btn-close-composer-modal"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
            title="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto space-y-4 py-3 pr-0.5">
          <form id="composer-form" onSubmit={handleSubmit} className="space-y-4">
            {/* 1. Large Mission Goal (Primary Visual Focus) */}
            <div className="space-y-2">
              <label
                htmlFor="input-mission-goal"
                className="block text-sm font-semibold text-slate-100"
              >
                What do you want FlowPilot to accomplish?
              </label>
              <textarea
                id="input-mission-goal"
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                placeholder="e.g. Analyze the Q3 sales dataset, identify top growth drivers and anomalies, and generate a validated executive report."
                rows={3}
                required
                autoFocus
                className="w-full rounded-xl bg-slate-950 border border-slate-800 p-3.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20 transition-all resize-none font-sans leading-relaxed shadow-inner"
              />
            </div>

            {/* 2. Add Files (Optional) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <input
                  id="file-input"
                  type="file"
                  multiple
                  accept=".pdf,.docx,.txt,.csv,.tsv,.json,.md,.jpg,.jpeg,.png,.webp"
                  className="hidden"
                  onChange={(e) => handleFileUpload(e.target.files)}
                />
                <button
                  type="button"
                  onClick={() => document.getElementById('file-input')?.click()}
                  onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={handleDrop}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-all cursor-pointer ${
                    dragOver
                      ? 'border-cyan-400 bg-cyan-950/40 text-cyan-200'
                      : 'border-slate-700 hover:border-cyan-500/60 bg-slate-800/80 hover:bg-slate-800 text-slate-200 hover:text-cyan-300'
                  }`}
                >
                  <Plus className="h-3.5 w-3.5 text-cyan-400" />
                  <span>Add Files</span>
                </button>
                <span className="text-[11px] text-slate-500 font-mono">Optional</span>
              </div>

              {/* Uploaded Files Live Feedback */}
              {uploadedFiles.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  {uploadedFiles.map((file, idx) => (
                    <div
                      key={idx}
                      className="p-2 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2.5 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="p-1 rounded-md bg-slate-900 border border-slate-800 shrink-0">
                          {getFileIcon(file.mimeType, file.name)}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold text-slate-200 truncate">{file.name}</span>
                            <span className="text-[10px] font-mono text-slate-500 shrink-0">
                              {(file.sizeBytes / 1024).toFixed(1)} KB
                            </span>
                          </div>

                          {file.status === 'UPLOADING' && (
                            <div className="flex items-center gap-1 text-[10px] text-cyan-400 font-mono mt-0.5">
                              <Loader2 className="h-2.5 w-2.5 animate-spin" />
                              <span>Processing content...</span>
                            </div>
                          )}

                          {file.status === 'EXTRACTED' && (
                            <div className="flex items-center gap-1 text-[10px] text-emerald-400 font-mono mt-0.5">
                              <Check className="h-2.5 w-2.5" />
                              <span>
                                {file.detectedQuestionsCount && file.detectedQuestionsCount > 0
                                  ? `${file.detectedQuestionsCount} requirement(s) detected`
                                  : 'Indexed into workspace'}
                              </span>
                            </div>
                          )}

                          {file.status === 'FAILED' && (
                            <div className="flex items-center gap-1 text-[10px] text-rose-400 font-mono mt-0.5">
                              <AlertCircle className="h-2.5 w-2.5" />
                              <span>{file.error || 'Failed'}</span>
                            </div>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setUploadedFiles(uploadedFiles.filter((_, i) => i !== idx));
                        }}
                        className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-rose-400 transition-colors cursor-pointer"
                        title="Remove File"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 3. Execution Mode Selection */}
            <div className="space-y-2 pt-1">
              <label className="block text-[11px] font-mono uppercase tracking-wider text-slate-400 font-semibold">
                EXECUTION MODE
              </label>

              <div className="grid grid-cols-2 gap-2.5">
                {/* Quick Mode */}
                <button
                  id="mode-card-quick"
                  type="button"
                  onClick={() => setMode('QUICK')}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer relative flex items-center justify-between ${
                    mode === 'QUICK'
                      ? 'border-amber-400 bg-amber-950/30 ring-1 ring-amber-400/50 shadow-xs'
                      : 'border-slate-800 bg-slate-950/60 hover:border-slate-700 text-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className={`p-1 rounded-md ${mode === 'QUICK' ? 'bg-amber-500/20 text-amber-400' : 'bg-slate-800 text-slate-400'}`}>
                      <Zap className="h-4 w-4" />
                    </span>
                    <span className="text-xs font-bold text-slate-100">Quick</span>
                  </div>
                  {mode === 'QUICK' && <CheckCircle2 className="h-4 w-4 text-amber-400" />}
                </button>

                {/* Autonomous Mode (Recommended) */}
                <button
                  id="mode-card-autonomous"
                  type="button"
                  onClick={() => setMode('AUTONOMOUS')}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer relative flex items-center justify-between ${
                    mode === 'AUTONOMOUS'
                      ? 'border-cyan-400 bg-cyan-950/30 ring-1 ring-cyan-400/50 shadow-xs'
                      : 'border-slate-800 bg-slate-950/60 hover:border-slate-700 text-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`p-1 rounded-md ${mode === 'AUTONOMOUS' ? 'bg-cyan-500/20 text-cyan-400' : 'bg-slate-800 text-slate-400'}`}>
                      <Bot className="h-4 w-4" />
                    </span>
                    <div className="truncate">
                      <span className="text-xs font-bold text-slate-100">Autonomous</span>
                      <span className="text-[10px] text-cyan-400 font-normal ml-1 opacity-90">— Recommended</span>
                    </div>
                  </div>
                  {mode === 'AUTONOMOUS' && <CheckCircle2 className="h-4 w-4 text-cyan-400 shrink-0" />}
                </button>
              </div>

              {/* Short Mode Explanation */}
              <p className="text-xs text-slate-400 px-0.5 leading-relaxed">
                {mode === 'QUICK'
                  ? 'Fast single-pass analysis for simple tasks.'
                  : 'FlowPilot plans, executes, validates, and recovers automatically.'}
              </p>
            </div>

            {/* 4. Advanced Options (Expandable Accordion) */}
            <div className="border-t border-slate-800/80 pt-2">
              <button
                type="button"
                onClick={() => setShowAdvanced(!showAdvanced)}
                className="w-full flex items-center justify-between py-1.5 text-xs text-slate-400 hover:text-slate-200 transition-colors cursor-pointer group"
              >
                <span className="flex items-center gap-1.5 font-medium">
                  <Sliders className="h-3.5 w-3.5 text-slate-500 group-hover:text-cyan-400 transition-colors" />
                  Advanced Options
                </span>
                {showAdvanced ? (
                  <ChevronUp className="h-3.5 w-3.5 text-slate-500" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
                )}
              </button>

              {showAdvanced && (
                <div className="space-y-3.5 pt-2 pb-1 animate-in fade-in slide-in-from-top-1 duration-150">
                  {/* Workflow Presets */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-[10px] font-mono uppercase text-slate-400 font-semibold tracking-wider flex items-center gap-1">
                        <Layers className="h-3 w-3 text-slate-400" />
                        Workflow Presets
                      </label>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => loadSampleWorkflowPreset('RESEARCH_BRIEF')}
                          className="text-[10px] px-2 py-0.5 rounded bg-blue-950 hover:bg-blue-900 text-blue-300 border border-blue-800 transition-colors cursor-pointer"
                        >
                          + Research Doc
                        </button>
                        <button
                          type="button"
                          onClick={() => loadSampleWorkflowPreset('TELEMETRY_CSV')}
                          className="text-[10px] px-2 py-0.5 rounded bg-emerald-950 hover:bg-emerald-900 text-emerald-300 border border-emerald-800 transition-colors cursor-pointer"
                        >
                          + Telemetry CSV
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {(mode === 'QUICK' ? quickPresets : autonomousPresets).map((p, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setGoal(p.prompt)}
                          className="text-left p-2 rounded-lg bg-slate-950/70 hover:bg-slate-800/80 border border-slate-800 hover:border-cyan-700/60 text-[11px] text-slate-300 hover:text-cyan-200 transition-all font-medium truncate cursor-pointer"
                          title={p.prompt}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Self-Healing & Anomaly Recovery Simulation */}
                  {mode === 'AUTONOMOUS' && (
                    <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
                        <div>
                          <div className="text-xs font-semibold text-slate-200">Inject Simulated Anomaly</div>
                          <p className="text-[10px] text-slate-400">Tests Recovery Agent diagnosis, strategy synthesis, and retry</p>
                        </div>
                      </div>
                      <label className="relative inline-flex items-center cursor-pointer shrink-0 ml-2">
                        <input
                          id="toggle-recovery-simulation"
                          type="checkbox"
                          checked={simulateRecovery}
                          onChange={(e) => setSimulateRecovery(e.target.checked)}
                          className="sr-only peer"
                        />
                        <div className="w-8 h-4.5 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-cyan-600"></div>
                      </label>
                    </div>
                  )}

                  {/* Architecture Info */}
                  <div className="text-[10px] font-mono text-slate-500 bg-slate-950/50 rounded-lg p-2 border border-slate-800/60 space-y-0.5">
                    <div>• Parallel DAG execution with Google Cloud Pub/Sub event bus</div>
                    <div>• Automated validation assertions & atomic Firestore checkpoints</div>
                  </div>
                </div>
              )}
            </div>
          </form>
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between border-t border-slate-800/80 pt-3 shrink-0">
          <div className="text-[11px] font-mono text-slate-500 truncate mr-2">
            {uploadedFiles.length > 0 ? `${uploadedFiles.length} file(s) attached` : ''}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              id="btn-submit-start-mission"
              type="submit"
              form="composer-form"
              disabled={!goal.trim() || isSubmitting || isAnyFileUploading}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-white text-xs font-bold shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 shadow-cyan-600/30"
            >
              {isSubmitting || isAnyFileUploading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              <span>
                {isSubmitting
                  ? 'Starting...'
                  : isAnyFileUploading
                  ? 'Processing Files...'
                  : 'Start Mission'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

