export type ExecutionMode = 'QUICK' | 'AUTONOMOUS';

export type AgentType =
  | 'ORCHESTRATOR'
  | 'PLANNER'
  | 'RESEARCH_ANALYSIS'
  | 'DATA_TRANSFORMATION'
  | 'VALIDATION'
  | 'RECOVERY'
  | 'FINAL_SYNTHESIS';

export type MissionStatus =
  | 'IDLE'
  | 'PLANNING'
  | 'RUNNING'
  | 'PAUSED'
  | 'RECOVERING'
  | 'COMPLETED'
  | 'FAILED'
  | 'CANCELLED';

export type TaskStatus =
  | 'QUEUED'
  | 'RUNNING'
  | 'COMPLETED'
  | 'FAILED'
  | 'RETRYING'
  | 'BLOCKED'
  | 'CANCELLED';

export type EventType =
  | 'MISSION_INITIALIZED'
  | 'PLAN_CREATED'
  | 'TASK_QUEUED'
  | 'TASK_STARTED'
  | 'TOOL_INVOKED'
  | 'OUTPUT_GENERATED'
  | 'ANOMALY_DETECTED'
  | 'RECOVERY_TRIGGERED'
  | 'TASK_RETRIED'
  | 'VALIDATION_PASSED'
  | 'VALIDATION_FAILED'
  | 'ARTIFACT_CREATED'
  | 'MEMORY_SAVED'
  | 'MISSION_COMPLETED'
  | 'MISSION_FAILED';

export interface Task {
  taskId: string;
  missionId: string;
  parentTaskId?: string;
  title: string;
  description: string;
  agent: AgentType;
  status: TaskStatus;
  dependencies: string[]; // List of taskId prerequisites
  toolName?: string;
  input?: any;
  output?: any;
  error?: string;
  recoveryStrategy?: string;
  retryCount: number;
  maxRetries: number;
  startedAt?: string;
  completedAt?: string;
  order: number;
}

export interface AgentEvent {
  eventId: string;
  missionId: string;
  taskId?: string;
  agent: AgentType;
  eventType: EventType;
  message: string;
  details?: any;
  timestamp: string;
}

export interface AgentMemory {
  memoryId: string;
  type: 'WORKFLOW_PATTERN' | 'RECOVERY_HEURISTIC' | 'USER_PREFERENCE' | 'MISSION_SUMMARY' | 'TOOL_INSIGHT';
  title: string;
  content: string;
  relevanceScore: number;
  missionId?: string;
  tags: string[];
  createdAt: string;
}

export interface DetectedQuestion {
  id: number;
  question: string;
  category?: string;
  context?: string;
  expectedFormat?: string;
}

export interface WorkspaceFile {
  fileId: string;
  missionId?: string;
  name: string;
  type: 'UPLOADED' | 'GENERATED_REPORT' | 'STRUCTURED_DATA' | 'RAW_ANALYSIS' | 'CODE_ARTIFACT';
  mimeType: string;
  sizeBytes: number;
  storagePath: string;
  content?: string;
  base64Data?: string;
  previewUrl?: string;
  extractionStatus?: 'PENDING' | 'EXTRACTED' | 'FAILED';
  extractedText?: string;
  extractedSummary?: string;
  extractedData?: any;
  detectedQuestions?: DetectedQuestion[];
  extractionError?: string;
  createdAt: string;
}

export interface MissionStats {
  totalTasks: number;
  completedTasks: number;
  failedTasks: number;
  retriedTasks: number;
  executionTimeMs: number;
}

export interface MissionValidationReport {
  status: 'PASSED' | 'FAILED' | 'WARNINGS';
  checksPassed: number;
  totalChecks: number;
  notes: string[];
}

export interface MissionResult {
  missionId: string;
  summary: string;
  finalReportMarkdown?: string;
  finalReportArtifactId?: string;
  pdfArtifactId?: string;
  docxArtifactId?: string;
  keyFindings: string[];
  structuredData?: any;
  recommendations: string[];
  validationReport: MissionValidationReport;
  executionStats: MissionStats;
  generatedArtifacts: WorkspaceFile[];
}

export interface Mission {
  missionId: string;
  title: string;
  goal: string;
  executionMode?: ExecutionMode;
  status: MissionStatus;
  createdAt: string;
  updatedAt: string;
  startedAt?: string;
  completedAt?: string;
  progress: number; // 0 to 100
  planSummary?: string;
  currentAgent?: AgentType;
  currentObjective?: string;
  error?: string;
  uploadedFileIds: string[];
  generatedArtifactIds: string[];
  stats: MissionStats;
  tasks?: Task[];
  result?: MissionResult;
}

export interface EngineStatus {
  online: boolean;
  activeWorkers: number;
  queueDepth: number;
  activeMissions: number;
  totalMissions: number;
  uptimeSeconds: number;
  googleCloud: {
    cloudRun: { status: 'ONLINE'; region: string };
    firestore: { status: 'ONLINE'; collectionCount: number };
    pubsub: { status: 'ONLINE'; topics: string[] };
    cloudStorage: { status: 'ONLINE'; bucket: string };
    gemini: { status: 'ONLINE'; model: string };
  };
}
