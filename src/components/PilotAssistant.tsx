import React, { useState, useEffect, useRef, useMemo } from 'react';
import Markdown from 'react-markdown';
import {
  Sparkles,
  Bot,
  X,
  Send,
  Minimize2,
  Maximize2,
  RotateCcw,
  HelpCircle,
  FileText,
  Activity,
  CheckCircle2,
  ShieldCheck,
  Zap,
  Layers,
  ArrowRight,
  Database,
  Info,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { Mission, Task, WorkspaceFile, AgentMemory, EngineStatus } from '../types';
import { PilotLogo } from './PilotLogo';

export interface PilotChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  groundedSummary?: string;
  isError?: boolean;
}

interface PilotAssistantProps {
  activeTab: string;
  activeMission: Mission | null;
  tasks: Task[];
  files: WorkspaceFile[];
  memories: AgentMemory[];
  engineStatus: EngineStatus | null;
  activeInspectedFile?: WorkspaceFile | null;
}

export const PilotAssistant: React.FC<PilotAssistantProps> = ({
  activeTab,
  activeMission,
  tasks,
  files,
  memories,
  engineStatus,
  activeInspectedFile,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showContextDetails, setShowContextDetails] = useState(false);

  const [messages, setMessages] = useState<PilotChatMessage[]>([
    {
      id: 'greeting',
      role: 'assistant',
      content: 'I can help you understand this page. Ask me anything about the active mission, numerical results, uploaded files, or validation status.',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Auto-scroll to bottom of message list on new message
  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen, isLoading]);

  // Focus input when opened
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        inputRef.current?.focus();
      }, 100);
    }
  }, [isOpen]);

  // Gather current context snapshot only when needed for prompt
  const buildCurrentContext = () => {
    // Attached files for the current mission
    const missionFiles = files.filter(
      (f) => f.missionId === activeMission?.missionId || f.type === 'UPLOADED'
    );

    return {
      activeTab,
      currentMission: activeMission
        ? {
            missionId: activeMission.missionId,
            title: activeMission.title,
            goal: activeMission.goal,
            status: activeMission.status,
            progress: activeMission.progress,
            executionMode: activeMission.executionMode,
            currentAgent: activeMission.currentAgent,
            currentObjective: activeMission.currentObjective,
            startedAt: activeMission.startedAt,
            completedAt: activeMission.completedAt,
            stats: activeMission.stats,
            tasks: tasks.map((t) => ({
              taskId: t.taskId,
              title: t.title,
              agent: t.agent,
              status: t.status,
              dependencies: t.dependencies,
              outputSummary:
                typeof t.output === 'string'
                  ? t.output.slice(0, 300)
                  : t.output
                  ? JSON.stringify(t.output).slice(0, 300)
                  : undefined,
              error: t.error,
              recoveryStrategy: t.recoveryStrategy,
            })),
            result: activeMission.result
              ? {
                  summary: activeMission.result.summary,
                  keyFindings: activeMission.result.keyFindings,
                  recommendations: activeMission.result.recommendations,
                  validationReport: activeMission.result.validationReport,
                  finalReportMarkdown: activeMission.result.finalReportMarkdown,
                  structuredData: activeMission.result.structuredData,
                  generatedArtifacts: (activeMission.result.generatedArtifacts || []).map((a) => ({
                    name: a.name,
                    type: a.type,
                    mimeType: a.mimeType,
                    sizeBytes: a.sizeBytes,
                  })),
                }
              : undefined,
          }
        : undefined,
      attachedFiles: missionFiles.map((f) => ({
        fileId: f.fileId,
        name: f.name,
        type: f.type,
        mimeType: f.mimeType,
        sizeBytes: f.sizeBytes,
        extractedSummary: f.extractedSummary,
        detectedQuestions: f.detectedQuestions,
        extractedTextSnippet: f.extractedText ? f.extractedText.slice(0, 2000) : undefined,
      })),
      activeFile: activeInspectedFile
        ? {
            fileId: activeInspectedFile.fileId,
            name: activeInspectedFile.name,
            type: activeInspectedFile.type,
            mimeType: activeInspectedFile.mimeType,
            sizeBytes: activeInspectedFile.sizeBytes,
            extractedSummary: activeInspectedFile.extractedSummary,
            extractedText: activeInspectedFile.extractedText
              ? activeInspectedFile.extractedText.slice(0, 3500)
              : undefined,
            detectedQuestions: activeInspectedFile.detectedQuestions,
            extractedData: activeInspectedFile.extractedData,
          }
        : undefined,
      memories: memories.slice(0, 5).map((m) => ({
        title: m.title,
        content: m.content,
        type: m.type,
        tags: m.tags,
      })),
      engineStatus: engineStatus
        ? {
            online: engineStatus.online,
            activeWorkers: engineStatus.activeWorkers,
            queueDepth: engineStatus.queueDepth,
            activeMissions: engineStatus.activeMissions,
            uptimeSeconds: engineStatus.uptimeSeconds,
          }
        : undefined,
    };
  };

  // Compute smart contextual suggestions based on the currently displayed view
  const contextualSuggestions = useMemo(() => {
    if (activeInspectedFile) {
      return [
        `Summarize ${activeInspectedFile.name}`,
        'What requirements were detected in this file?',
        'Explain this data in simple terms',
        'What should I do next with this file?',
      ];
    }

    if (activeMission) {
      if (activeMission.status === 'COMPLETED' && activeMission.result) {
        return [
          'Summarize this report',
          'Explain the key findings',
          'Why did the validation pass?',
          'Analyze the numerical data',
          'What should I do next?',
        ];
      }

      if (activeMission.status === 'RUNNING' || activeMission.status === 'PLANNING') {
        return [
          'Explain current progress',
          'What are the active agent tasks?',
          'Were any anomalies recovered?',
          'What should I expect next?',
        ];
      }

      if (activeMission.status === 'FAILED' || activeMission.status === 'RECOVERING') {
        return [
          'Why did this task fail?',
          'Explain the self-healing strategy',
          'What should I do next?',
        ];
      }
    }

    if (activeTab === 'workspace') {
      return [
        'Summarize files in workspace',
        'Which file contains raw telemetry?',
        'How do I upload new documents?',
        'What should I do next?',
      ];
    }

    if (activeTab === 'memory') {
      return [
        'Explain saved memory heuristics',
        'What patterns has FlowPilot learned?',
        'How does self-healing memory work?',
      ];
    }

    if (activeTab === 'agents') {
      return [
        'Explain the ADK multi-agent architecture',
        'How do parallel DAG agents execute?',
        'What is Quick Mode vs Autonomous Mode?',
      ];
    }

    // Default suggestions
    return [
      'Summarize this page',
      'Explain this in simple language',
      'What should I do next?',
      'How does FlowPilot work?',
    ];
  }, [activeTab, activeMission, activeInspectedFile]);

  // Context pill label
  const contextBadgeLabel = useMemo(() => {
    if (activeInspectedFile) return `File: ${activeInspectedFile.name}`;
    if (activeMission?.result) return `Report: ${activeMission.title}`;
    if (activeMission) return `Mission: ${activeMission.title} (${activeMission.status})`;
    switch (activeTab) {
      case 'dashboard':
        return 'Mission Control';
      case 'missions':
        return 'Mission History';
      case 'workspace':
        return 'Workspace Files';
      case 'memory':
        return 'Agent Memory';
      case 'agents':
        return 'ADK Multi-Agent';
      case 'settings':
        return 'Settings & Infrastructure';
      default:
        return 'FlowPilot Context';
    }
  }, [activeTab, activeMission, activeInspectedFile]);

  // Handle Send Message
  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend || inputValue).trim();
    if (!text || isLoading) return;

    const userMsgId = `user-${Date.now()}`;
    const newMessages: PilotChatMessage[] = [
      ...messages,
      {
        id: userMsgId,
        role: 'user',
        content: text,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ];

    setMessages(newMessages);
    setInputValue('');
    setIsLoading(true);

    try {
      const contextPayload = buildCurrentContext();

      const response = await fetch('/api/pilot/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: newMessages.map((m) => ({
            role: m.role,
            content: m.content,
          })),
          context: contextPayload,
        }),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || `Server responded with status ${response.status}`);
      }

      const data = await response.json();
      const assistantMsg: PilotChatMessage = {
        id: `pilot-${Date.now()}`,
        role: 'assistant',
        content: data.reply || 'I processed your request, but received an empty response.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        groundedSummary: data.groundedContextSummary,
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err: any) {
      console.error('Pilot message failure:', err);
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          content: `⚠️ **Unable to connect to Pilot:** ${err.message || 'Network error occurred'}.\n\nPlease ensure your request is grounded in current data and try again.`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          isError: true,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleClearHistory = () => {
    setMessages([
      {
        id: `greeting-${Date.now()}`,
        role: 'assistant',
        content: 'Session cleared. I am monitoring your active page context. What would you like to know?',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
  };

  return (
    <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end pointer-events-none">
      {/* Pilot Assistant Panel */}
      {isOpen && (
        <div
          id="pilot-assistant-panel"
          className={`pointer-events-auto bg-white rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden transition-all duration-200 mb-3 sm:w-[430px] w-[calc(100vw-2.5rem)] max-w-lg ${
            isExpanded ? 'h-[680px]' : 'h-[520px]'
          }`}
        >
          {/* Header */}
          <div className="bg-slate-900 text-white px-4 py-3 flex items-center justify-between border-b border-slate-800 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <PilotLogo size="md" showGlow />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-sm text-white tracking-tight">Pilot</h3>
                  <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-400/30 uppercase">
                    Context AI
                  </span>
                </div>
                <div className="text-[11px] text-slate-400 truncate">
                  Contextual AI Assistant
                </div>
              </div>
            </div>

            {/* Header Actions */}
            <div className="flex items-center gap-1 text-slate-400">
              <button
                id="btn-pilot-clear"
                onClick={handleClearHistory}
                className="p-1.5 hover:text-white hover:bg-slate-800 rounded-md transition-colors cursor-pointer"
                title="Clear Conversation"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              <button
                id="btn-pilot-expand"
                onClick={() => setIsExpanded(!isExpanded)}
                className="p-1.5 hover:text-white hover:bg-slate-800 rounded-md transition-colors cursor-pointer hidden sm:block"
                title={isExpanded ? 'Collapse Size' : 'Expand Height'}
              >
                {isExpanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
              </button>
              <button
                id="btn-pilot-close"
                onClick={() => setIsOpen(false)}
                className="p-1.5 hover:text-white hover:bg-slate-800 rounded-md transition-colors cursor-pointer"
                title="Close Pilot"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Context Banner */}
          <div className="bg-slate-50 border-b border-slate-200 px-3.5 py-2 text-xs flex items-center justify-between text-slate-600 shrink-0">
            <div className="flex items-center gap-1.5 truncate">
              <span className="h-2 w-2 rounded-full bg-emerald-500 shrink-0"></span>
              <span className="font-mono text-[11px] text-slate-500 uppercase tracking-wider">Grounding:</span>
              <span className="font-semibold text-slate-800 truncate" title={contextBadgeLabel}>
                {contextBadgeLabel}
              </span>
            </div>

            <button
              onClick={() => setShowContextDetails(!showContextDetails)}
              className="text-[11px] font-mono text-blue-600 hover:text-blue-700 flex items-center gap-0.5 shrink-0 ml-2 cursor-pointer font-medium"
            >
              <span>{showContextDetails ? 'Hide' : 'Details'}</span>
              {showContextDetails ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
            </button>
          </div>

          {/* Collapsible Context Breakdown */}
          {showContextDetails && (
            <div className="bg-blue-50/70 border-b border-blue-100 p-3 text-[11px] text-slate-700 space-y-1.5 shrink-0 max-h-36 overflow-y-auto">
              <div className="font-bold text-slate-900 flex items-center gap-1">
                <Info className="h-3 w-3 text-blue-600" />
                Live Context Ingested:
              </div>
              <ul className="space-y-1 list-disc list-inside text-slate-600">
                {activeMission && (
                  <li>
                    <strong>Mission:</strong> {activeMission.title} ({activeMission.status} - {activeMission.progress}%)
                  </li>
                )}
                {activeMission?.result && (
                  <li>
                    <strong>Report:</strong> Synthesis Complete ({activeMission.result.keyFindings?.length || 0} findings, Validation:{' '}
                    {activeMission.result.validationReport?.status || 'N/A'})
                  </li>
                )}
                {activeInspectedFile && (
                  <li>
                    <strong>Active File:</strong> {activeInspectedFile.name} ({(activeInspectedFile.sizeBytes / 1024).toFixed(1)} KB)
                  </li>
                )}
                {tasks.length > 0 && (
                  <li>
                    <strong>Tasks DAG:</strong> {tasks.filter((t) => t.status === 'COMPLETED').length} / {tasks.length} completed
                  </li>
                )}
                {files.length > 0 && !activeInspectedFile && (
                  <li>
                    <strong>Workspace:</strong> {files.length} artifacts available
                  </li>
                )}
              </ul>
            </div>
          )}

          {/* Messages Scroll Area */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[#fafbfc]">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.role === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div className="flex items-center gap-1.5 text-[10px] font-mono text-slate-400 mb-1 px-1">
                  {msg.role === 'assistant' && <PilotLogo size="xs" />}
                  <span className={msg.role === 'assistant' ? 'font-semibold text-slate-700' : ''}>
                    {msg.role === 'user' ? 'You' : 'Pilot'}
                  </span>
                  <span>•</span>
                  <span>{msg.timestamp}</span>
                </div>

                <div
                  className={`rounded-2xl px-4 py-3 text-xs leading-relaxed max-w-[88%] shadow-xs break-words ${
                    msg.role === 'user'
                      ? 'bg-blue-600 text-white rounded-br-xs'
                      : msg.isError
                      ? 'bg-rose-50 text-rose-900 border border-rose-200 rounded-bl-xs'
                      : 'bg-white text-slate-800 border border-slate-200 rounded-bl-xs'
                  }`}
                >
                  {msg.role === 'user' ? (
                    <div className="whitespace-pre-wrap">{msg.content}</div>
                  ) : (
                    <div className="markdown-body prose prose-xs prose-slate max-w-none [&>p]:mb-2 [&>p:last-child]:mb-0 [&>ul]:list-disc [&>ul]:pl-4 [&>ul]:mb-2 [&>ol]:list-decimal [&>ol]:pl-4 [&>ol]:mb-2 [&>h1]:text-sm [&>h1]:font-bold [&>h2]:text-xs [&>h2]:font-bold [&>table]:w-full [&>table]:border-collapse [&>table]:my-2 [&>table]:text-[11px] [&_th]:border [&_th]:border-slate-300 [&_th]:bg-slate-100 [&_th]:p-1 [&_td]:border [&_td]:border-slate-200 [&_td]:p-1">
                      <Markdown>{msg.content}</Markdown>
                    </div>
                  )}
                </div>
              </div>
            ))}

            {/* Loading Thinking Indicator */}
            {isLoading && (
              <div className="flex flex-col items-start">
                <div className="flex items-center gap-1.5 text-[10px] font-mono text-slate-400 mb-1 px-1">
                  <PilotLogo size="xs" className="animate-pulse" />
                  <span className="font-semibold text-slate-700">Pilot</span>
                  <span>•</span>
                  <span>Analyzing context...</span>
                </div>
                <div className="rounded-2xl rounded-bl-xs px-4 py-3 bg-white text-slate-800 border border-slate-200 shadow-xs flex items-center gap-2">
                  <div className="flex gap-1 items-center">
                    <span className="h-2 w-2 rounded-full bg-blue-600 animate-bounce"></span>
                    <span className="h-2 w-2 rounded-full bg-blue-600 animate-bounce [animation-delay:0.2s]"></span>
                    <span className="h-2 w-2 rounded-full bg-blue-600 animate-bounce [animation-delay:0.4s]"></span>
                  </div>
                  <span className="text-xs text-slate-500 font-medium">Grounded reasoning in progress...</span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Contextual Suggestions Chips */}
          <div className="bg-slate-50 border-t border-slate-200 p-2.5 shrink-0">
            <div className="text-[10px] font-mono uppercase text-slate-400 font-bold mb-1.5 px-1 flex items-center justify-between">
              <span>Suggested Inquiries</span>
              <span className="text-[9px] text-blue-600 font-medium">Click to ask</span>
            </div>
            <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              {contextualSuggestions.map((suggestion, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSendMessage(suggestion)}
                  disabled={isLoading}
                  className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-blue-50 text-slate-700 hover:text-blue-700 border border-slate-200 hover:border-blue-300 text-[11px] font-medium whitespace-nowrap transition-all shadow-2xs shrink-0 cursor-pointer disabled:opacity-50"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>

          {/* Input Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            className="p-3 bg-white border-t border-slate-200 flex items-center gap-2 shrink-0"
          >
            <input
              ref={inputRef}
              id="input-pilot-query"
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Ask Pilot anything about this page..."
              disabled={isLoading}
              className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all placeholder:text-slate-400"
            />
            <button
              id="btn-pilot-send"
              type="submit"
              disabled={!inputValue.trim() || isLoading}
              className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-blue-600 text-white text-xs font-bold transition-colors disabled:opacity-40 disabled:hover:bg-slate-900 flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <span>Send</span>
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      )}

      {/* Floating Toggle Button (Always visible in bottom-right) */}
      <button
        id="btn-pilot-toggle"
        onClick={() => setIsOpen(!isOpen)}
        className="pointer-events-auto flex items-center gap-2 px-3 py-2 rounded-full bg-slate-950 hover:bg-slate-900 text-white shadow-xl hover:shadow-2xl border border-slate-800 transition-all duration-200 transform hover:scale-105 active:scale-95 cursor-pointer group"
        title="Open Pilot Contextual Assistant"
      >
        <div className="relative flex items-center justify-center">
          <PilotLogo size="sm" showGlow={!isOpen} />
          <span className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-emerald-400 ring-2 ring-slate-950"></span>
        </div>

        <div className="flex flex-col items-start text-left">
          <span className="font-bold text-xs tracking-wide">Pilot</span>
        </div>

        {isOpen ? (
          <X className="h-3.5 w-3.5 text-slate-400 group-hover:text-white" />
        ) : (
          <span className="text-[10px] font-mono text-blue-300 font-semibold uppercase px-1.5 py-0.5 rounded bg-blue-500/20">
            Ask AI
          </span>
        )}
      </button>
    </div>
  );
};
