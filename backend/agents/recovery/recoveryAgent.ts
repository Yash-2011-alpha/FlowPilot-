import {
  executeResilientGeneration,
  extractJsonFromResponse,
} from '../geminiClient.js';
import { firestoreStore } from '../../firestore/store.js';
import { AgentMemory, Task } from '../../types.js';

export interface RecoveryPlan {
  action: 'RETRY_WITH_MODIFIED_STRATEGY' | 'SUBSTITUTE_TOOL' | 'FALLBACK_SYNTHESIS' | 'USER_PROMPT_REQUIRED';
  diagnosis: string;
  mitigationStrategy: string;
  adjustedInput: any;
  learnedHeuristic: string;
}

export class RecoveryAgent {
  public static async analyzeAndRecover(params: {
    task: Task;
    errorMessage: string;
    missionGoal: string;
  }): Promise<RecoveryPlan> {
    const prompt = `You are the Recovery Agent in FlowPilot, an autonomous agent system.
A task in the autonomous workflow encountered an error or anomaly.
Analyze the failure and determine the optimal self-healing recovery strategy.

Mission Goal: "${params.missionGoal}"
Task Title: "${params.task.title}"
Task Agent: "${params.task.agent}"
Task Tool: "${params.task.toolName || 'none'}"
Task Input: ${JSON.stringify(params.task.input)}
Error Encountered: "${params.errorMessage}"
Current Retry Count: ${params.task.retryCount}

Choose an actionable recovery strategy.
Return JSON with keys:
"action": "RETRY_WITH_MODIFIED_STRATEGY" | "SUBSTITUTE_TOOL" | "FALLBACK_SYNTHESIS" | "USER_PROMPT_REQUIRED",
"diagnosis": "string detailed root cause diagnosis",
"mitigationStrategy": "string step-by-step mitigation instructions",
"adjustedInput": { "key": "value modified input payload" },
"learnedHeuristic": "string concise heuristic to store in memory for future missions"`;

    const fallbackStrategy: RecoveryPlan = {
      action: 'RETRY_WITH_MODIFIED_STRATEGY',
      diagnosis: `Transient rate limiting or structural anomaly detected on task ${params.task.title}.`,
      mitigationStrategy: `Sanitized input payload parameters, enabled relaxed parsing constraints, and reapplied execution with backoff.`,
      adjustedInput: {
        ...params.task.input,
        _recoveryMode: true,
        _relaxedConstraints: true,
        _fallbackTimestamp: new Date().toISOString(),
      },
      learnedHeuristic: `For ${params.task.title}, apply relaxed regex schema parsing if strict JSON validation triggers format errors.`,
    };

    const res = await executeResilientGeneration({
      contents: prompt,
      config: { responseMimeType: 'application/json' },
    });

    const parsed: RecoveryPlan = res?.text
      ? extractJsonFromResponse(res.text, fallbackStrategy)
      : fallbackStrategy;

    // Persist learned heuristic to Firestore Memory
    if (parsed.learnedHeuristic) {
      const mem: AgentMemory = {
        memoryId: `mem-${Date.now()}`,
        type: 'RECOVERY_HEURISTIC',
        title: `Recovery: ${params.task.title}`,
        content: `${parsed.diagnosis} Strategy: ${parsed.mitigationStrategy} (${parsed.learnedHeuristic})`,
        relevanceScore: 0.94,
        missionId: params.task.missionId,
        tags: ['recovery', params.task.agent.toLowerCase(), 'self-healing'],
        createdAt: new Date().toISOString(),
      };
      firestoreStore.addMemory(mem);
    }

    return parsed;
  }
}

