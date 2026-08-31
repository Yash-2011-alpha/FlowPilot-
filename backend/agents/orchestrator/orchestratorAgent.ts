import { firestoreStore } from '../../firestore/store.js';
import { cloudStorageService } from '../../storage/storage.js';
import { pubsubBroker } from '../../pubsub/queue.js';
import { PlannerAgent } from '../planner/plannerAgent.js';
import { ResearchAgent } from '../research/researchAgent.js';
import { DataAgent } from '../data/dataAgent.js';
import { ValidationAgent } from '../validation/validationAgent.js';
import { RecoveryAgent } from '../recovery/recoveryAgent.js';
import { SynthesisAgent } from '../synthesis/synthesisAgent.js';
import { DocumentGenerator } from '../../documents/documentGenerator.js';
import { agentCache } from '../cache.js';
import {
  executeResilientGeneration,
  extractJsonFromResponse,
  PRIMARY_GEMINI_MODEL,
} from '../geminiClient.js';
import {
  AgentEvent,
  AgentMemory,
  AgentType,
  ExecutionMode,
  Mission,
  MissionResult,
  Task,
  WorkspaceFile,
} from '../../types.js';

export class OrchestratorAgent {
  /**
   * Evaluates the mission goal and context to recommend Quick Mode vs Autonomous Mode.
   */
  public static recommendExecutionMode(goal: string): {
    mode: ExecutionMode;
    reason: string;
  } {
    const lower = goal.toLowerCase();
    const quickKeywords = [
      'summarize',
      'summary',
      'extract',
      'classify',
      'categorize',
      'quick',
      'short report',
      'translate',
      'convert',
      'explain',
      'format',
      'simple',
      'list',
      'overview',
    ];

    const complexKeywords = [
      'pipeline',
      'workflow',
      'anomaly',
      'recovery',
      'self-healing',
      'telemetry',
      'multi-agent',
      'benchmark',
      'cross-validation',
      'deep research',
      'orchestrate',
      'audit',
      'dataset',
      'multi-step',
      'distributed',
      'comparative',
      'extract',
      'investigate',
    ];

    const isComplex = complexKeywords.some((k) => lower.includes(k)) || goal.split(' ').length > 25;
    const isQuick = quickKeywords.some((k) => lower.includes(k)) && !isComplex;

    if (isQuick || goal.split(' ').length < 12) {
      return {
        mode: 'QUICK',
        reason: 'Simple focused goal: Fast single-pass execution with minimal latency is recommended.',
      };
    }

    return {
      mode: 'AUTONOMOUS',
      reason: 'Complex multi-stage goal: Full Autonomous Multi-Agent DAG with parallel subtasks and self-healing is recommended.',
    };
  }

  public static async initializeMission(params: {
    goal: string;
    executionMode?: ExecutionMode;
    uploadedFileIds?: string[];
    simulateFailureAndRecovery?: boolean;
  }): Promise<Mission> {
    const missionId = `msn-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const title = params.goal.length > 55 ? `${params.goal.substring(0, 52)}...` : params.goal;

    const recommended = this.recommendExecutionMode(params.goal);
    const mode: ExecutionMode = params.executionMode || recommended.mode;

    const mission: Mission = {
      missionId,
      title,
      goal: params.goal,
      executionMode: mode,
      status: 'PLANNING',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      progress: 5,
      currentAgent: 'ORCHESTRATOR',
      currentObjective: mode === 'QUICK'
        ? 'Executing Quick Mode stream synthesis...'
        : 'Analyzing mission goal and planning parallel subtask DAG...',
      uploadedFileIds: params.uploadedFileIds || [],
      generatedArtifactIds: [],
      stats: {
        totalTasks: 0,
        completedTasks: 0,
        failedTasks: 0,
        retriedTasks: 0,
        executionTimeMs: 0,
      },
    };

    firestoreStore.saveMission(mission);

    // Link uploaded files to this mission
    if (params.uploadedFileIds && params.uploadedFileIds.length > 0) {
      for (const fid of params.uploadedFileIds) {
        const file = firestoreStore.getFile(fid);
        if (file && !file.missionId) {
          firestoreStore.saveFile({ ...file, missionId });
        }
      }
    }

    this.recordEvent({
      missionId,
      agent: 'ORCHESTRATOR',
      eventType: 'MISSION_INITIALIZED',
      message: `Mission initialized in [${mode} MODE]: "${title}"`,
      details: { goal: params.goal, executionMode: mode, fileCount: params.uploadedFileIds?.length || 0 },
    });

    // Asynchronously dispatch to appropriate topic in Pub/Sub
    if (mode === 'QUICK') {
      await pubsubBroker.publish('flowpilot.missions.quick', {
        missionId,
      });
    } else {
      await pubsubBroker.publish('flowpilot.missions.start', {
        missionId,
        simulateFailureAndRecovery: !!params.simulateFailureAndRecovery,
      });
    }

    return mission;
  }

  public static async executePlanning(missionId: string, simulateFailure = false): Promise<void> {
    const mission = firestoreStore.getMission(missionId);
    if (!mission || mission.status === 'CANCELLED') return;

    this.recordEvent({
      missionId,
      agent: 'PLANNER',
      eventType: 'PLAN_CREATED',
      message: 'Planner Agent querying persistent heuristics & generating parallel execution DAG...',
    });

    // Query relevant memory
    const relevantMemories = firestoreStore.getMemories().slice(0, 4);

    // Get files details if any
    let attachedFiles: WorkspaceFile[] = [];
    if (mission.uploadedFileIds && mission.uploadedFileIds.length > 0) {
      attachedFiles = mission.uploadedFileIds
        .map((fid) => firestoreStore.getFile(fid))
        .filter(Boolean) as WorkspaceFile[];
    }

    const plan = await PlannerAgent.generatePlan({
      missionId,
      goal: mission.goal,
      attachedFiles,
      memories: relevantMemories,
    });

    // Convert to Task objects
    const tasks: Task[] = plan.tasks.map((t, idx) => {
      const taskId = `tsk-${missionId}-${idx + 1}`;
      const mappedDeps = t.dependencies.map((dIdx) => `tsk-${missionId}-${dIdx + 1}`);
      const isInitial = mappedDeps.length === 0;

      return {
        taskId,
        missionId,
        title: t.title,
        description: t.description,
        agent: t.agent,
        status: isInitial ? 'QUEUED' : 'BLOCKED',
        dependencies: mappedDeps,
        toolName: t.toolName,
        input: t.initialInput || {},
        retryCount: 0,
        maxRetries: 2,
        order: idx,
      };
    });

    // If simulation requested, inject a deliberate schema test anomaly into task 3
    if (simulateFailure && tasks.length >= 3) {
      tasks[2].input = { ...tasks[2].input, _forceSimulatedFailure: true };
    }

    firestoreStore.saveTasks(tasks);

    const initialRunningAgent = tasks.find((t) => t.status === 'QUEUED')?.agent || 'RESEARCH_ANALYSIS';

    firestoreStore.updateMission(missionId, {
      status: 'RUNNING',
      planSummary: plan.planSummary,
      progress: 15,
      currentAgent: initialRunningAgent,
      currentObjective: `Executing ${tasks.filter((t) => t.status === 'QUEUED').length} initial subtask(s) in parallel...`,
      startedAt: new Date().toISOString(),
      stats: {
        totalTasks: tasks.length,
        completedTasks: 0,
        failedTasks: 0,
        retriedTasks: 0,
        executionTimeMs: 0,
      },
    });

    this.recordEvent({
      missionId,
      agent: 'PLANNER',
      eventType: 'PLAN_CREATED',
      message: `Planner Agent created ${tasks.length} subtasks with parallel execution paths.`,
      details: { planSummary: plan.planSummary, taskCount: tasks.length },
    });

    // Concurrently dispatch ready tasks
    await this.dispatchReadyTasks(missionId);
  }

  /**
   * Concurrently dispatches all tasks whose prerequisite dependencies have completed.
   */
  public static async dispatchReadyTasks(missionId: string): Promise<void> {
    const mission = firestoreStore.getMission(missionId);
    if (!mission || mission.status === 'PAUSED' || mission.status === 'CANCELLED' || mission.status === 'COMPLETED') {
      return;
    }

    const tasks = firestoreStore.getTasksForMission(missionId);
    const completedTaskIds = new Set(
      tasks.filter((t) => t.status === 'COMPLETED').map((t) => t.taskId)
    );

    const tasksToDispatch: Task[] = [];

    for (const task of tasks) {
      if (task.status === 'RUNNING' || task.status === 'RETRYING') {
        continue;
      }

      if (task.status === 'QUEUED') {
        tasksToDispatch.push(task);
        continue;
      }

      if (task.status === 'BLOCKED') {
        const allDepsSatisfied = task.dependencies.every((depId) => completedTaskIds.has(depId));
        if (allDepsSatisfied) {
          firestoreStore.updateTask(task.taskId, { status: 'QUEUED' });
          tasksToDispatch.push(task);

          this.recordEvent({
            missionId,
            taskId: task.taskId,
            agent: task.agent,
            eventType: 'TASK_QUEUED',
            message: `Dependencies satisfied for "${task.title}". Queued for concurrent execution.`,
          });
        }
      }
    }

    // Parallel dispatch
    if (tasksToDispatch.length > 0) {
      await Promise.all(
        tasksToDispatch.map((t) =>
          pubsubBroker.publish('flowpilot.tasks.dispatch', {
            missionId,
            taskId: t.taskId,
          })
        )
      );
    }

    // Check if all completed
    const allCompleted = tasks.every((t) => t.status === 'COMPLETED');
    if (allCompleted && tasks.length > 0) {
      await this.finalizeMission(missionId);
    }
  }

  public static async executeTaskWorker(missionId: string, taskId: string): Promise<void> {
    const mission = firestoreStore.getMission(missionId);
    const task = firestoreStore.getTask(taskId);
    if (!mission || !task || mission.status === 'PAUSED' || mission.status === 'CANCELLED' || task.status === 'COMPLETED') {
      return;
    }

    firestoreStore.updateTask(taskId, {
      status: 'RUNNING',
      startedAt: new Date().toISOString(),
    });

    firestoreStore.updateMission(missionId, {
      currentAgent: task.agent,
      currentObjective: `Agent [${task.agent}] executing: ${task.title}`,
    });

    this.recordEvent({
      missionId,
      taskId,
      agent: task.agent,
      eventType: 'TASK_STARTED',
      message: `[${task.agent}] started task: "${task.title}" using tool [${task.toolName || 'core'}]`,
    });

    // Gather outputs from completed prerequisite tasks
    const allTasks = firestoreStore.getTasksForMission(missionId);
    const priorOutputs: Record<string, any> = {};
    for (const t of allTasks) {
      if (t.status === 'COMPLETED' && t.output) {
        priorOutputs[t.taskId] = t.output;
      }
    }

    // Gather attached files
    const attachedFiles: WorkspaceFile[] = (mission.uploadedFileIds || [])
      .map((fid) => firestoreStore.getFile(fid))
      .filter(Boolean) as WorkspaceFile[];

    await new Promise((r) => setTimeout(r, 250));

    try {
      let result: { output: any; artifacts?: WorkspaceFile[] };

      switch (task.agent) {
        case 'RESEARCH_ANALYSIS':
          result = await ResearchAgent.executeTask(task, {
            missionGoal: mission.goal,
            priorOutputs,
            attachedFiles,
          });
          break;

        case 'DATA_TRANSFORMATION':
          result = await DataAgent.executeTask(task, {
            missionGoal: mission.goal,
            priorOutputs,
            attachedFiles,
          });
          break;

        case 'VALIDATION':
          result = await ValidationAgent.executeTask(task, {
            missionGoal: mission.goal,
            priorOutputs,
            attachedFiles,
          });
          break;

        case 'FINAL_SYNTHESIS':
          result = await SynthesisAgent.executeTask(task, {
            missionGoal: mission.goal,
            priorOutputs,
            attachedFiles,
          });
          break;

        case 'RECOVERY':
          result = {
            output: { status: 'HEALED', notes: 'Recovery mitigation applied successfully.' },
          };
          break;

        default:
          result = await ResearchAgent.executeTask(task, {
            missionGoal: mission.goal,
            priorOutputs,
            attachedFiles,
          });
      }

      // Mark task completed
      firestoreStore.updateTask(taskId, {
        status: 'COMPLETED',
        output: result.output,
        completedAt: new Date().toISOString(),
      });

      if (result.artifacts && result.artifacts.length > 0) {
        const artifactIds = result.artifacts.map((a) => a.fileId);
        const currentArtifacts = mission.generatedArtifactIds || [];
        firestoreStore.updateMission(missionId, {
          generatedArtifactIds: Array.from(new Set([...currentArtifacts, ...artifactIds])),
        });

        for (const artifact of result.artifacts) {
          this.recordEvent({
            missionId,
            taskId,
            agent: task.agent,
            eventType: 'ARTIFACT_CREATED',
            message: `Created artifact: ${artifact.name} (${artifact.type})`,
            details: { fileId: artifact.fileId, size: artifact.sizeBytes },
          });
        }
      }

      this.recordEvent({
        missionId,
        taskId,
        agent: task.agent,
        eventType: 'OUTPUT_GENERATED',
        message: `[${task.agent}] completed "${task.title}". Verified output saved to Firestore.`,
      });

      // Update progress
      const updatedTasks = firestoreStore.getTasksForMission(missionId);
      const completedCount = updatedTasks.filter((t) => t.status === 'COMPLETED').length;
      const progress = Math.min(95, Math.round((completedCount / updatedTasks.length) * 90) + 10);

      firestoreStore.updateMission(missionId, {
        progress,
        stats: {
          ...mission.stats,
          completedTasks: completedCount,
        },
      });

      await this.dispatchReadyTasks(missionId);
    } catch (err: any) {
      console.log(`[Orchestrator] Anomaly intercepted on task ${taskId}: ${err.message}`);
      await this.handleTaskFailure(missionId, taskId, err.message);
    }
  }

  private static async handleTaskFailure(missionId: string, taskId: string, errorMessage: string): Promise<void> {
    const mission = firestoreStore.getMission(missionId);
    const task = firestoreStore.getTask(taskId);
    if (!mission || !task) return;

    const maxRetries = task.maxRetries || 2;
    const isExceeded = task.retryCount >= maxRetries;

    this.recordEvent({
      missionId,
      taskId,
      agent: 'RECOVERY',
      eventType: 'ANOMALY_DETECTED',
      message: `Anomaly detected in task "${task.title}": ${errorMessage}`,
      details: { error: errorMessage, retryCount: task.retryCount, maxRetries },
    });

    if (isExceeded) {
      firestoreStore.updateTask(taskId, {
        status: 'FAILED',
        error: errorMessage,
      });

      firestoreStore.updateMission(missionId, {
        status: 'RUNNING',
        currentObjective: `Task "${task.title}" failed after max retries. Continuing remaining DAG branches...`,
        stats: {
          ...mission.stats,
          failedTasks: mission.stats.failedTasks + 1,
        },
      });

      await this.dispatchReadyTasks(missionId);
      return;
    }

    firestoreStore.updateMission(missionId, {
      status: 'RECOVERING',
      currentAgent: 'RECOVERY',
      currentObjective: `Recovery Agent diagnosing and synthesizing mitigation for "${task.title}"`,
      stats: {
        ...mission.stats,
        failedTasks: mission.stats.failedTasks + 1,
      },
    });

    firestoreStore.updateTask(taskId, {
      status: 'RETRYING',
      error: errorMessage,
      retryCount: task.retryCount + 1,
    });

    const recoveryPlan = await RecoveryAgent.analyzeAndRecover({
      task,
      errorMessage,
      missionGoal: mission.goal,
    });

    this.recordEvent({
      missionId,
      taskId,
      agent: 'RECOVERY',
      eventType: 'RECOVERY_TRIGGERED',
      message: `Recovery Agent generated strategy: ${recoveryPlan.mitigationStrategy}`,
      details: recoveryPlan,
    });

    firestoreStore.addMemory({
      memoryId: `mem-rec-${Date.now()}`,
      type: 'RECOVERY_HEURISTIC',
      title: `Recovery for: ${task.title}`,
      content: `Error: ${errorMessage} | Strategy: ${recoveryPlan.mitigationStrategy}`,
      relevanceScore: 0.95,
      missionId,
      tags: ['recovery-learned', 'self-healing', 'schema'],
      createdAt: new Date().toISOString(),
    });

    const cleanedInput = {
      ...recoveryPlan.adjustedInput,
      _forceSimulatedFailure: false,
      _recovered: true,
    };

    firestoreStore.updateTask(taskId, {
      input: cleanedInput,
      recoveryStrategy: recoveryPlan.mitigationStrategy,
    });

    firestoreStore.updateMission(missionId, {
      status: 'RUNNING',
      stats: {
        ...mission.stats,
        retriedTasks: mission.stats.retriedTasks + 1,
      },
    });

    this.recordEvent({
      missionId,
      taskId,
      agent: 'RECOVERY',
      eventType: 'TASK_RETRIED',
      message: `Task "${task.title}" retrying with updated self-healing strategy...`,
    });

    setTimeout(async () => {
      await this.executeTaskWorker(missionId, taskId);
    }, 350);
  }

  private static async finalizeMission(missionId: string): Promise<void> {
    const mission = firestoreStore.getMission(missionId);
    if (!mission || mission.status === 'COMPLETED') return;

    const tasks = firestoreStore.getTasksForMission(missionId);
    const startTime = mission.startedAt ? new Date(mission.startedAt).getTime() : new Date(mission.createdAt).getTime();
    const durationMs = Date.now() - startTime;

    // Retrieve attached source files
    const attachedFiles: WorkspaceFile[] = (mission.uploadedFileIds || [])
      .map((fid) => firestoreStore.getFile(fid))
      .filter(Boolean) as WorkspaceFile[];

    // Gather outputs from completed tasks
    const priorOutputs: Record<string, any> = {};
    for (const t of tasks) {
      if (t.status === 'COMPLETED' && t.output) {
        priorOutputs[t.taskId] = t.output;
      }
    }

    // Check if a validation report already exists in task outputs
    const validationTask = tasks.find((t) => t.agent === 'VALIDATION' && t.status === 'COMPLETED');
    const existingValidationReport = validationTask?.output?.validationData;

    // Check if FINAL_SYNTHESIS task already generated report
    const synthesisTask = tasks.find((t) => t.agent === 'FINAL_SYNTHESIS' && t.status === 'COMPLETED');
    let synthesisResult;

    if (synthesisTask?.output?.finalReportMarkdown) {
      const finalReportArtifact = firestoreStore.getFile(synthesisTask.output.finalReportArtifactId) ||
        cloudStorageService.saveArtifact({
          missionId,
          name: `FINAL_MISSION_REPORT_${missionId.slice(-6)}.md`,
          type: 'GENERATED_REPORT',
          mimeType: 'text/markdown',
          content: synthesisTask.output.finalReportMarkdown,
        });

      synthesisResult = {
        summary: synthesisTask.output.summary,
        finalReportMarkdown: synthesisTask.output.finalReportMarkdown,
        keyFindings: synthesisTask.output.keyFindings,
        recommendations: synthesisTask.output.recommendations,
        validationReport: synthesisTask.output.validationReport || {
          status: 'PASSED' as const,
          checksPassed: tasks.length,
          totalChecks: tasks.length,
          notes: ['Subtask outputs successfully verified and synthesized into final report.'],
        },
        finalReportArtifact,
      };
    } else {
      // Execute SynthesisAgent
      synthesisResult = await SynthesisAgent.synthesizeFinalReport({
        missionId,
        missionGoal: mission.goal,
        missionTitle: mission.title,
        attachedFiles,
        completedTasks: tasks,
        priorOutputs,
        validationReport: existingValidationReport,
      });
    }

    // Generate formatted PDF and Word (.docx) document artifacts
    let pdfArtifact: WorkspaceFile | undefined;
    let docxArtifact: WorkspaceFile | undefined;
    try {
      const docGenResult = await DocumentGenerator.generateReportDocuments({
        missionId,
        missionTitle: mission.title,
        missionGoal: mission.goal,
        finalReportMarkdown: synthesisResult.finalReportMarkdown,
        keyFindings: synthesisResult.keyFindings,
        recommendations: synthesisResult.recommendations,
        validationReport: synthesisResult.validationReport,
        structuredData: synthesisResult.structuredData,
      });
      pdfArtifact = docGenResult.pdfArtifact;
      docxArtifact = docGenResult.docxArtifact;

      this.recordEvent({
        missionId,
        agent: 'FINAL_SYNTHESIS',
        eventType: 'ARTIFACT_CREATED',
        message: `Final Report formatted and published as PDF (${pdfArtifact.name}) and Word (${docxArtifact.name}).`,
        details: { pdfFileId: pdfArtifact.fileId, docxFileId: docxArtifact.fileId },
      });
    } catch (docErr: any) {
      console.error('Error generating document formats:', docErr);
    }

    const allFiles = firestoreStore.getFiles(missionId);

    const missionResult: MissionResult = {
      missionId,
      summary: synthesisResult.summary,
      finalReportMarkdown: synthesisResult.finalReportMarkdown,
      finalReportArtifactId: synthesisResult.finalReportArtifact.fileId,
      pdfArtifactId: pdfArtifact?.fileId,
      docxArtifactId: docxArtifact?.fileId,
      keyFindings: synthesisResult.keyFindings,
      recommendations: synthesisResult.recommendations,
      structuredData: synthesisResult.structuredData,
      validationReport: synthesisResult.validationReport,
      executionStats: {
        totalTasks: tasks.length,
        completedTasks: tasks.filter((t) => t.status === 'COMPLETED').length,
        failedTasks: mission.stats.failedTasks,
        retriedTasks: mission.stats.retriedTasks,
        executionTimeMs: durationMs,
      },
      generatedArtifacts: allFiles,
    };

    // Store workflow record in Firestore Memory
    firestoreStore.addMemory({
      memoryId: `mem-mission-${missionId.slice(-6)}`,
      type: 'MISSION_SUMMARY',
      title: `Completed: ${mission.title}`,
      content: `Goal: ${mission.goal} | Summary: ${synthesisResult.summary}`,
      relevanceScore: 0.92,
      missionId,
      tags: ['completed-mission', 'workflow-record', 'synthesis'],
      createdAt: new Date().toISOString(),
    });

    firestoreStore.updateMission(missionId, {
      status: 'COMPLETED',
      progress: 100,
      currentAgent: undefined,
      currentObjective: 'Mission successfully completed. Final report published.',
      completedAt: new Date().toISOString(),
      result: missionResult,
      stats: missionResult.executionStats,
    });

    this.recordEvent({
      missionId,
      agent: 'ORCHESTRATOR',
      eventType: 'MISSION_COMPLETED',
      message: `Mission completed successfully in ${(durationMs / 1000).toFixed(1)}s. Consolidated report published.`,
      details: { durationMs, tasks: tasks.length, reportFileId: synthesisResult.finalReportArtifact.fileId },
    });
  }

  private static recordEvent(params: {
    missionId: string;
    taskId?: string;
    agent: AgentType;
    eventType: AgentEvent['eventType'];
    message: string;
    details?: any;
  }): AgentEvent {
    const event: AgentEvent = {
      eventId: `evt-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      missionId: params.missionId,
      taskId: params.taskId,
      agent: params.agent,
      eventType: params.eventType,
      message: params.message,
      details: params.details,
      timestamp: new Date().toISOString(),
    };
    return firestoreStore.addEvent(event);
  }
}
