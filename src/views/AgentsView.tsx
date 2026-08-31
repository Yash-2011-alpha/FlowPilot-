import React, { useState } from 'react';
import {
  Bot,
  Sparkles,
  Search,
  Database,
  ShieldCheck,
  LifeBuoy,
  Layers,
  Wrench,
  Cpu,
  CheckCircle2,
  Zap,
  ArrowRight
} from 'lucide-react';
import { AgentType } from '../types';

export const AgentsView: React.FC = () => {
  const [selectedAgentKey, setSelectedAgentKey] = useState<AgentType>('ORCHESTRATOR');

  const agents: Array<{
    type: AgentType;
    name: string;
    role: string;
    description: string;
    icon: React.FC<{ className?: string }>;
    color: string;
    tools: string[];
    capabilities: string[];
    adkPattern: string;
  }> = [
    {
      type: 'ORCHESTRATOR',
      name: 'Orchestrator Agent',
      role: 'Master Lifecycle & Asynchronous Task Dispatcher',
      description:
        'Coordinates the end-to-end mission lifecycle. Dispatches high-level goals to the Planner Agent, enqueues subtasks onto Google Cloud Pub/Sub topics, listens for completion events, and synthesizes final executive deliverables.',
      icon: Bot,
      color: 'border-blue-200 text-blue-700 bg-blue-50',
      tools: ['pubsub_task_dispatch', 'firestore_atomic_sync', 'mission_finalizer'],
      capabilities: [
        'Mission initialization and state lifecycle management',
        'Decoupled Pub/Sub event coordination',
        'Topological task queue resolution',
        'Multi-agent deliverable aggregation and synthesis',
      ],
      adkPattern: 'Central Orchestration Loop (Hierarchical Multi-Agent Pattern)',
    },
    {
      type: 'PLANNER',
      name: 'Planner Agent',
      role: 'Goal Decomposition & DAG Architecture Generator',
      description:
        'Decomposes arbitrary user goals into Directed Acyclic Graphs (DAGs) of discrete subtasks with explicit dependencies, assigned specialized agent capabilities, and tool requirements.',
      icon: Sparkles,
      color: 'border-purple-200 text-purple-700 bg-purple-50',
      tools: ['gemini_dag_reasoner', 'memory_heuristic_retriever', 'tool_selector'],
      capabilities: [
        'Goal intent semantic decomposition',
        'Dynamic subtask dependency ordering (DAG)',
        'Cognitive tool assignment & argument formulation',
        'Contextual memory recall from Firestore',
      ],
      adkPattern: 'Dynamic Decomposition & Planning Pattern',
    },
    {
      type: 'RESEARCH_ANALYSIS',
      name: 'Research & Analysis Agent',
      role: 'Document Ingestion, Web Grounding & Telemetry Extraction',
      description:
        'Analyzes uploaded documents, telemetry logs, and web information to extract quantitative metrics, operational insights, and structured entity intelligence.',
      icon: Search,
      color: 'border-blue-200 text-blue-700 bg-blue-50',
      tools: ['web_search_grounding', 'document_analyzer', 'telemetry_extractor'],
      capabilities: [
        'Multi-document semantic parsing',
        'Log telemetry metric computation',
        'Web search grounding and fact verification',
        'Entity relationship mapping',
      ],
      adkPattern: 'Information Retrieval & Analysis Pattern',
    },
    {
      type: 'DATA_TRANSFORMATION',
      name: 'Data Transformation Agent',
      role: 'Normalization, Matrix Generation & Schema Structuring',
      description:
        'Transforms raw text and heterogeneous log data into structured JSON schemas, normalized CSV metric matrices, and clean tabular datasets saved directly into Cloud Storage.',
      icon: Database,
      color: 'border-emerald-200 text-emerald-700 bg-emerald-50',
      tools: ['data_transformer', 'csv_matrix_builder', 'cloud_storage_persister'],
      capabilities: [
        'Heterogeneous data normalization',
        'CSV/JSON metric matrix synthesis',
        'Cloud Storage artifact generation',
        'Schema format compliance enforcement',
      ],
      adkPattern: 'Data Transformation & Storage Worker Pattern',
    },
    {
      type: 'VALIDATION',
      name: 'Validation Agent',
      role: 'Integrity Auditing, Schema Conformance & Verification',
      description:
        'Audits intermediate task deliverables against goal constraints, schema rules, and operational metrics to ensure high-fidelity outputs before mission finalization.',
      icon: ShieldCheck,
      color: 'border-emerald-200 text-emerald-700 bg-emerald-50',
      tools: ['data_integrity_validator', 'schema_conformance_auditor', 'sla_verifier'],
      capabilities: [
        'Zero-trust result integrity auditing',
        'Schema validity and boundary condition checking',
        'Fact-grounding consistency verification',
        'Anomaly detection and flag generation',
      ],
      adkPattern: 'Zero-Trust Verification & Quality Gate Pattern',
    },
    {
      type: 'RECOVERY',
      name: 'Recovery Agent (Self-Healing)',
      role: 'Failure Diagnosis, Payload Mutation & Re-Execution',
      description:
        'Monitors task errors and schema anomalies. Synthesizes mitigation strategies, alters task input arguments, and re-enqueues retries to achieve autonomous self-healing without user intervention.',
      icon: LifeBuoy,
      color: 'border-amber-200 text-amber-700 bg-amber-50',
      tools: ['error_diagnostician', 'heuristic_mitigation_engine', 'task_re_scheduler'],
      capabilities: [
        'Root cause error classification',
        'Dynamic parameter payload mutation',
        'Heuristic retry dispatching',
        'Memory persistence of novel failure resolutions',
      ],
      adkPattern: 'Autonomous Self-Healing & Resilience Loop',
    },
  ];

  const currentAgent = agents.find((a) => a.type === selectedAgentKey) || agents[0];
  const CurrentIcon = currentAgent.icon;

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
          <Layers className="h-5 w-5 text-blue-600" />
          Google ADK Multi-Agent Fleet
        </h1>
        <p className="text-xs text-slate-500">
          Specialized autonomous agents collaborating asynchronously over Google Cloud Pub/Sub
        </p>
      </div>

      {/* Agents Selection Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {agents.map((agent) => {
          const Icon = agent.icon;
          const isSelected = selectedAgentKey === agent.type;

          return (
            <button
              key={agent.type}
              onClick={() => setSelectedAgentKey(agent.type)}
              className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between space-y-3 shadow-2xs ${
                isSelected
                  ? 'border-blue-500 bg-blue-50/40 ring-2 ring-blue-200'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className={`p-2 rounded-lg border w-fit ${agent.color}`}>
                <Icon className="h-4 w-4" />
              </div>
              <div>
                <div className="text-xs font-bold text-slate-900">{agent.name.split(' ')[0]}</div>
                <div className="text-[10px] font-mono text-slate-500 truncate">{agent.type}</div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Agent Detailed View */}
      <div className="p-6 rounded-xl bg-white border border-slate-200 space-y-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
          <div className="flex items-center gap-3.5">
            <div className={`p-3 rounded-xl border ${currentAgent.color}`}>
              <CurrentIcon className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono font-bold text-blue-700">
                  {currentAgent.type}
                </span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 font-bold">
                  Google ADK Agent
                </span>
              </div>
              <h2 className="text-lg font-bold text-slate-900 mt-0.5">{currentAgent.name}</h2>
            </div>
          </div>

          <div className="text-xs font-mono text-slate-600 bg-slate-50 p-3 rounded-xl border border-slate-200">
            <span className="text-slate-400 block text-[10px] font-bold">DESIGN PATTERN</span>
            <span className="text-slate-900 font-bold">{currentAgent.adkPattern}</span>
          </div>
        </div>

        {/* Description */}
        <div className="space-y-2">
          <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
            Role & Behavioral Mandate
          </h3>
          <p className="text-sm text-slate-700 leading-relaxed font-sans">
            {currentAgent.description}
          </p>
        </div>

        {/* Capabilities & Tools Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Capabilities */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
            <h3 className="text-xs font-mono uppercase text-slate-700 font-bold flex items-center gap-1.5">
              <Zap className="h-3.5 w-3.5 text-amber-600" />
              Core Capabilities
            </h3>
            <ul className="space-y-1.5 text-xs text-slate-700">
              {currentAgent.capabilities.map((cap, i) => (
                <li key={i} className="flex items-start gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-blue-600 shrink-0 mt-0.5" />
                  <span>{cap}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Assigned Tools */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
            <h3 className="text-xs font-mono uppercase text-slate-700 font-bold flex items-center gap-1.5">
              <Wrench className="h-3.5 w-3.5 text-blue-600" />
              Attached Tools & Functions
            </h3>
            <div className="flex flex-wrap gap-2">
              {currentAgent.tools.map((tool, i) => (
                <div
                  key={i}
                  className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 font-mono text-xs text-slate-800 flex items-center gap-1.5 shadow-2xs font-semibold"
                >
                  <Cpu className="h-3 w-3 text-purple-600" />
                  <span>{tool}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
