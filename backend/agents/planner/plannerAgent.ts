import {
  executeResilientGeneration,
  extractJsonFromResponse,
  PRIMARY_GEMINI_MODEL,
} from '../geminiClient.js';
import { AgentMemory, AgentType, DetectedQuestion, Task, WorkspaceFile } from '../../types.js';

export interface PlanGenerationInput {
  missionId: string;
  goal: string;
  filesSummary?: string;
  attachedFiles?: WorkspaceFile[];
  memories?: AgentMemory[];
}

export interface GeneratedPlan {
  planSummary: string;
  tasks: Array<{
    title: string;
    description: string;
    agent: AgentType;
    toolName?: string;
    dependencies: number[]; // indices of prerequisite tasks
    estimatedDurationSec: number;
    initialInput: any;
  }>;
}

export class PlannerAgent {
  public static async generatePlan(input: PlanGenerationInput): Promise<GeneratedPlan> {
    const memoryContext = (input.memories || [])
      .map((m) => `[Memory: ${m.title}] -> ${m.content}`)
      .join('\n');

    // Build rich file context including detected questions & structured data
    let filesDetail = '';
    if (input.attachedFiles && input.attachedFiles.length > 0) {
      filesDetail = input.attachedFiles
        .map((f, idx) => {
          let extra = '';
          if (f.detectedQuestions && f.detectedQuestions.length > 0) {
            extra += `\n  Detected Questions/Problems (${f.detectedQuestions.length}):\n` +
              f.detectedQuestions.map((q) => `    - [Q${q.id}]: ${q.question}`).join('\n');
          }
          if (f.extractedSummary) {
            extra += `\n  Extracted Summary: ${f.extractedSummary}`;
          }
          if (f.extractedText) {
            extra += `\n  Extracted Text Preview: ${f.extractedText.substring(0, 1200)}...`;
          }
          return `[File ${idx + 1}] "${f.name}" (${f.mimeType}, ${f.sizeBytes} bytes, Status: ${f.extractionStatus || 'EXTRACTED'})${extra}`;
        })
        .join('\n\n');
    } else if (input.filesSummary) {
      filesDetail = input.filesSummary;
    }

    const hasDetectedQuestions = input.attachedFiles?.some(
      (f) => f.detectedQuestions && f.detectedQuestions.length > 0
    );

    const prompt = `You are the Lead Planner Agent in FlowPilot, an autonomous multi-agent workflow architecture built on Google ADK.
Your job is to analyze the user's high-level mission goal, leverage relevant past memory and context, and break the goal down into a high-performance directed acyclic graph (DAG) of subtasks.

Parallel Execution Directive:
- Design subtasks to execute in parallel whenever possible!
- Independent subtasks (such as concurrent analytical streams, parallel document section analysis, or concurrent metric calculations) should have \`dependencies: []\` so they run concurrently.
- Only enforce sequential dependencies when a subtask genuinely requires the output of a prior step.

File & Context Handling Directives:
${
  hasDetectedQuestions
    ? `- The user uploaded files containing specific research questions, business inquiries, or operational requirements.
- Create DEDICATED subtasks for each key inquiry/section (or group of related requirements) to investigate and analyze them thoroughly in parallel!
- Then create a synthesis/validation subtask that cross-verifies all findings, data transformations, and constraints before publishing final artifacts.`
    : `- Ingest and analyze any attached files thoroughly. If datasets/CSVs are provided, profile their columns and compute metrics.`
}

Available Agent Roles:
- RESEARCH_ANALYSIS: Deep analysis, document extraction, entity parsing, external grounding, fact discovery, qualitative synthesis.
- DATA_TRANSFORMATION: Structuring raw data, schema transformation, mathematical calculations, table synthesis, solution formatting.
- VALIDATION: Output verification, consistency checking, cross-validation, constraint assertions.
- FINAL_SYNTHESIS: Combines validated outputs from all subtasks into ONE comprehensive, coherent final report grounded in the uploaded file.
- RECOVERY: Self-healing strategy, alternative execution pathing.

Available Tools:
- 'web_grounding_search'
- 'document_analyzer'
- 'data_transformer'
- 'formula_calculator'
- 'schema_validator'
- 'artifact_exporter'

Mission Goal:
"${input.goal}"

Uploaded Files & Extracted Intelligence:
${filesDetail || 'No initial attachments. Use domain knowledge and grounding.'}

Relevant System Memory & Learned Patterns:
${memoryContext || 'Standard autonomous workflow heuristics.'}

Generate an execution plan with 3 to 6 distinct subtasks with optimal concurrency.

Return strictly JSON with the format:
{
  "planSummary": "string describing the overarching plan approach and parallel tracks",
  "tasks": [
    {
      "title": "string concise task title",
      "description": "detailed task description",
      "agent": "RESEARCH_ANALYSIS | DATA_TRANSFORMATION | VALIDATION | RECOVERY",
      "toolName": "web_grounding_search | document_analyzer | data_transformer | formula_calculator | schema_validator | artifact_exporter",
      "dependencies": [0],
      "estimatedDurationSec": 3,
      "initialInput": { "key": "value" }
    }
  ]
}`;

    const res = await executeResilientGeneration({
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        temperature: 0.2,
      },
    });

    if (res?.text) {
      const parsed = extractJsonFromResponse<GeneratedPlan | null>(res.text, null);
      if (parsed?.tasks && parsed.tasks.length > 0) {
        return parsed;
      }
    }

    // Dynamic intelligent fallback plan
    return this.createDynamicFallbackPlan(input.goal, input.attachedFiles);
  }

  private static createDynamicFallbackPlan(goal: string, attachedFiles?: WorkspaceFile[]): GeneratedPlan {
    const allQuestions: DetectedQuestion[] = [];
    attachedFiles?.forEach((f) => {
      if (f.detectedQuestions) {
        allQuestions.push(...f.detectedQuestions);
      }
    });

    if (allQuestions.length > 0) {
      // Parallel analytical DAG addressing extracted inquiries/requirements concurrently
      const analysisTasks = allQuestions.slice(0, 3).map((q, idx) => ({
        title: `Parallel Stream ${idx + 1}: Analyze Requirement #${q.id}`,
        description: `Perform in-depth analysis and data extraction for: "${q.question}"`,
        agent: 'RESEARCH_ANALYSIS' as AgentType,
        toolName: 'document_analyzer',
        dependencies: [] as number[], // Runs in parallel!
        estimatedDurationSec: 2,
        initialInput: { questionId: q.id, query: q.question, context: q.context },
      }));

      const analysisTaskIndices = analysisTasks.map((_, i) => i);

      return {
        planSummary: `Parallel analytical DAG addressing ${allQuestions.length} extracted requirement(s) concurrently with formal cross-validation.`,
        tasks: [
          ...analysisTasks,
          {
            title: 'Synthesize & Aggregate Cross-Stream Intelligence',
            description: 'Consolidate individual analytical findings, unify data models, and format structured tables.',
            agent: 'DATA_TRANSFORMATION' as AgentType,
            toolName: 'data_transformer',
            dependencies: analysisTaskIndices,
            estimatedDurationSec: 2,
            initialInput: { format: 'StructuredSynthesis' },
          },
          {
            title: 'Rigorous Quality & Constraint Validation',
            description: 'Validation Agent verifies schema conformity, factual consistency, and requirement alignment.',
            agent: 'VALIDATION' as AgentType,
            toolName: 'schema_validator',
            dependencies: [analysisTasks.length],
            estimatedDurationSec: 2,
            initialInput: { rules: ['SchemaConformity', 'FactVerification', 'NullSafety'] },
          },
          {
            title: 'Final Unified Report Synthesis',
            description: 'Consolidate validated subtask findings into ONE comprehensive, coherent final report artifact.',
            agent: 'FINAL_SYNTHESIS' as AgentType,
            toolName: 'artifact_exporter',
            dependencies: [analysisTasks.length + 1],
            estimatedDurationSec: 2,
            initialInput: { title: `Executive Brief: ${goal.substring(0, 50)}` },
          },
        ],
      };
    }

    const isDocRelated = goal.toLowerCase().includes('document') || goal.toLowerCase().includes('report') || goal.toLowerCase().includes('file') || goal.toLowerCase().includes('log') || (attachedFiles && attachedFiles.length > 0);

    return {
      planSummary: `High-throughput parallel decomposition for: "${goal.substring(0, 80)}..."`,
      tasks: [
        {
          title: 'Parallel Stream A: Context Extraction & Grounding',
          description: 'Extract core entities, qualitative insights, and fact assertions.',
          agent: 'RESEARCH_ANALYSIS',
          toolName: isDocRelated ? 'document_analyzer' : 'web_grounding_search',
          dependencies: [], // Runs in parallel
          estimatedDurationSec: 2,
          initialInput: { query: goal, focus: 'core extraction' },
        },
        {
          title: 'Parallel Stream B: Statistical Profiling & KPI Metrics',
          description: 'Ingest numerical metrics, calculate baseline distributions, and map parameters concurrently.',
          agent: 'DATA_TRANSFORMATION',
          toolName: 'formula_calculator',
          dependencies: [], // Runs in parallel with Stream A!
          estimatedDurationSec: 2,
          initialInput: { focusAreas: ['Metrics', 'Statistical Distribution', 'KPIs'] },
        },
        {
          title: 'Synthesize & Transform Integrated Schema',
          description: 'Unify parallel research streams into structured tabular models and normalized records.',
          agent: 'DATA_TRANSFORMATION',
          toolName: 'data_transformer',
          dependencies: [0, 1], // Depends on both parallel branches
          estimatedDurationSec: 2,
          initialInput: { targetSchema: 'NormalizedMissionMetrics' },
        },
        {
          title: 'Autonomous Quality Validation & Assertion Checking',
          description: 'Validate findings against requirements, check data constraints, and verify assertions.',
          agent: 'VALIDATION',
          toolName: 'schema_validator',
          dependencies: [2],
          estimatedDurationSec: 2,
          initialInput: { rules: ['SchemaConformity', 'FactVerification', 'NullSafety'] },
        },
        {
          title: 'Final Unified Report Synthesis',
          description: 'Synthesize all validated subtask findings into ONE authoritative final report artifact.',
          agent: 'FINAL_SYNTHESIS',
          toolName: 'artifact_exporter',
          dependencies: [3],
          estimatedDurationSec: 2,
          initialInput: { title: `Executive Brief: ${goal.substring(0, 60)}` },
        },
      ],
    };
  }
}
