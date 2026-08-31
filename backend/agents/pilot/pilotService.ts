import { getGeminiClient, PRIMARY_GEMINI_MODEL, FALLBACK_GEMINI_MODELS } from '../geminiClient.js';

export interface PilotChatMessage {
  role: 'user' | 'assistant' | 'model';
  content: string;
}

export interface PilotPageContext {
  activeTab?: string;
  currentMission?: {
    missionId: string;
    title: string;
    goal: string;
    status: string;
    progress: number;
    executionMode?: string;
    currentAgent?: string;
    currentObjective?: string;
    startedAt?: string;
    completedAt?: string;
    stats?: {
      totalTasks: number;
      completedTasks: number;
      failedTasks: number;
      retriedTasks: number;
      executionTimeMs: number;
    };
    tasks?: Array<{
      taskId: string;
      title: string;
      agent: string;
      status: string;
      dependencies?: string[];
      outputSummary?: string;
      error?: string;
      recoveryStrategy?: string;
    }>;
    result?: {
      summary?: string;
      keyFindings?: string[];
      recommendations?: string[];
      validationReport?: {
        status: string;
        checksPassed: number;
        totalChecks: number;
        notes: string[];
      };
      finalReportMarkdown?: string;
      structuredData?: any;
      generatedArtifacts?: Array<{
        name: string;
        type: string;
        mimeType: string;
        sizeBytes: number;
      }>;
    };
  };
  attachedFiles?: Array<{
    fileId: string;
    name: string;
    type: string;
    mimeType: string;
    sizeBytes: number;
    extractedSummary?: string;
    detectedQuestions?: Array<{ question: string; category?: string }>;
    extractedTextSnippet?: string;
    extractedDataSnippet?: any;
  }>;
  activeFile?: {
    fileId: string;
    name: string;
    type: string;
    mimeType: string;
    sizeBytes: number;
    extractedSummary?: string;
    extractedText?: string;
    detectedQuestions?: Array<{ question: string }>;
    extractedData?: any;
  };
  memories?: Array<{
    title: string;
    content: string;
    type: string;
    tags: string[];
  }>;
  engineStatus?: {
    online: boolean;
    activeWorkers: number;
    queueDepth: number;
    activeMissions: number;
    uptimeSeconds: number;
    googleCloud?: any;
  };
  extraUiContext?: string;
}

export interface PilotChatRequest {
  messages: PilotChatMessage[];
  context: PilotPageContext;
}

export interface PilotChatResponse {
  reply: string;
  groundedContextSummary: string;
  detectedContextType: 'MISSION' | 'REPORT' | 'FILE' | 'WORKSPACE' | 'MEMORY' | 'GENERAL';
}

export class PilotService {
  /**
   * Generates a context-aware answer from Pilot.
   */
  public static async chat(request: PilotChatRequest): Promise<PilotChatResponse> {
    const { messages, context } = request;
    const latestUserMessage = messages[messages.length - 1]?.content || 'What is on this page?';

    // 1. Determine detected context type and build human-readable summary
    const { contextType, contextSummary, structuredContextBlock } = this.buildContextPayload(context);

    // 2. Prepare System Instruction
    const systemInstruction = `You are "Pilot", the intelligent, context-aware AI assistant inside FlowPilot.
FlowPilot is an autonomous multi-agent workflow platform (Planner, Research, Data Transformation, Validation, Self-Healing Recovery, Final Synthesis).

YOUR CORE RESPONSIBILITY:
You must assist the user by reading, understanding, and answering questions about the EXACT FlowPilot content currently visible on their screen.

CRITICAL GROUNDING RULES:
1. GROUNDED FACTUAL ACCURACY: Always base answers directly on the live page context, mission data, uploaded files, reports, validation results, or metrics provided below.
2. NO INVENTED NUMBERS: When discussing numbers, performance stats, SLA rates, latencies, check counts, or table rows, ONLY use the actual numbers from the provided context. Never fabricate or extrapolate metrics unless explicitly requested as a mathematical estimation.
3. THREE-TIER CLARITY: Clearly distinguish between:
   - [Direct Facts / Data]: Direct statements found in the screen context or source files.
   - [Logical Inference]: Practical deductions or patterns logically derived from that data.
   - [Unknown / Not in View]: If the user asks about something not present on the current page, state clearly and politely: "That detail is not present in the current view/dataset" rather than guessing.
4. TONE & STYLE: Professional, concise, executive, friendly, and structured. Use Markdown (bold key terms, bullet points, concise tables if helpful). Avoid fluff or conversational filler.
5. CODE & TABLES: When explaining tables or data structures, summarize the key takeaways, top/bottom performers, and notable anomalies.

CURRENT LIVE PAGE CONTEXT:
${structuredContextBlock}
`;

    // 3. Attempt Gemini generation with resilient fallback
    const ai = getGeminiClient();
    if (ai) {
      try {
        // Format conversation history for Gemini
        // Convert user/assistant messages to Gemini format
        const formattedContents = messages.map((m) => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: m.content }],
        }));

        // Ensure first message has role 'user' if history starts with model greeting
        const validContents = formattedContents.filter((c, idx) => {
          if (idx === 0 && c.role === 'model') return false;
          return true;
        });

        if (validContents.length === 0) {
          validContents.push({
            role: 'user',
            parts: [{ text: latestUserMessage }],
          });
        }

        const modelsToTry = [PRIMARY_GEMINI_MODEL, ...FALLBACK_GEMINI_MODELS];

        for (const model of modelsToTry) {
          try {
            const response = await ai.models.generateContent({
              model,
              contents: validContents,
              config: {
                systemInstruction,
                temperature: 0.2, // Low temperature for high factual grounding
                topP: 0.95,
              },
            });

            const replyText = response.text?.trim();
            if (replyText) {
              return {
                reply: replyText,
                groundedContextSummary: contextSummary,
                detectedContextType: contextType,
              };
            }
          } catch (modelErr: any) {
            const errStr = String(modelErr?.message || modelErr);
            // If quota limit or rate limit, fail over quietly without alarming warning logs
            if (!errStr.includes('429') && !errStr.includes('RESOURCE_EXHAUSTED')) {
              console.warn(`[PilotService] Model ${model} generation failed, trying next:`, errStr);
            }
          }
        }
      } catch (err: any) {
        const errStr = String(err?.message || err);
        if (!errStr.includes('429') && !errStr.includes('RESOURCE_EXHAUSTED')) {
          console.warn('[PilotService] Gemini API execution failed, using grounded local fallback:', errStr);
        }
      }
    }

    // 4. Deterministic Local Fallback (if Gemini client is unavailable or offline)
    const fallbackReply = this.generateLocalFallbackResponse(latestUserMessage, context, contextType);

    return {
      reply: fallbackReply,
      groundedContextSummary: contextSummary,
      detectedContextType: contextType,
    };
  }

  /**
   * Builds the formatted context text for the model prompt.
   */
  private static buildContextPayload(context: PilotPageContext): {
    contextType: 'MISSION' | 'REPORT' | 'FILE' | 'WORKSPACE' | 'MEMORY' | 'GENERAL';
    contextSummary: string;
    structuredContextBlock: string;
  } {
    const lines: string[] = [];
    let contextType: 'MISSION' | 'REPORT' | 'FILE' | 'WORKSPACE' | 'MEMORY' | 'GENERAL' = 'GENERAL';
    let contextSummary = 'FlowPilot Platform';

    // Check for Active File inspection
    if (context.activeFile) {
      contextType = 'FILE';
      contextSummary = `File: ${context.activeFile.name}`;
      lines.push(`=== ACTIVE INSPECTED FILE ===`);
      lines.push(`Name: ${context.activeFile.name}`);
      lines.push(`Type: ${context.activeFile.type} (${context.activeFile.mimeType})`);
      lines.push(`Size: ${(context.activeFile.sizeBytes / 1024).toFixed(1)} KB`);
      if (context.activeFile.extractedSummary) {
        lines.push(`Summary: ${context.activeFile.extractedSummary}`);
      }
      if (context.activeFile.detectedQuestions && context.activeFile.detectedQuestions.length > 0) {
        lines.push(`Detected Structured Questions/Directives:`);
        context.activeFile.detectedQuestions.forEach((q, i) => {
          lines.push(`  ${i + 1}. ${q.question}`);
        });
      }
      if (context.activeFile.extractedText) {
        // Provide up to 4000 characters of file snippet for immediate context
        const snippet = context.activeFile.extractedText.slice(0, 4000);
        lines.push(`\nFile Content / Extracted Text:\n${snippet}`);
      }
    }

    // Check for Mission / Report
    if (context.currentMission) {
      const m = context.currentMission;
      lines.push(`\n=== CURRENT MISSION CONTEXT ===`);
      lines.push(`Mission ID: ${m.missionId}`);
      lines.push(`Title: ${m.title}`);
      lines.push(`User Goal: ${m.goal}`);
      lines.push(`Status: ${m.status} (Progress: ${m.progress}%)`);
      lines.push(`Execution Mode: ${m.executionMode || 'AUTONOMOUS'}`);
      if (m.currentAgent) lines.push(`Current Active Agent: ${m.currentAgent}`);
      if (m.currentObjective) lines.push(`Current Objective: ${m.currentObjective}`);

      if (m.result) {
        contextType = 'REPORT';
        contextSummary = `Mission Report: ${m.title}`;
        lines.push(`\n=== FINAL MISSION REPORT & RESULTS ===`);
        if (m.result.summary) lines.push(`Executive Summary: ${m.result.summary}`);
        if (m.result.keyFindings && m.result.keyFindings.length > 0) {
          lines.push(`Key Findings:`);
          m.result.keyFindings.forEach((kf) => lines.push(`  - ${kf}`));
        }
        if (m.result.recommendations && m.result.recommendations.length > 0) {
          lines.push(`Recommendations:`);
          m.result.recommendations.forEach((r, i) => lines.push(`  ${i + 1}. ${r}`));
        }
        if (m.result.validationReport) {
          const v = m.result.validationReport;
          lines.push(`Validation Status: ${v.status} (${v.checksPassed}/${v.totalChecks} checks passed)`);
          if (v.notes && v.notes.length > 0) {
            lines.push(`Validation Notes:`);
            v.notes.forEach((n) => lines.push(`  ✓ ${n}`));
          }
        }
        if (m.result.finalReportMarkdown) {
          lines.push(`\nFull Report Markdown:\n${m.result.finalReportMarkdown.slice(0, 5000)}`);
        }
        if (m.result.structuredData) {
          lines.push(`\nStructured Data Payload:\n${JSON.stringify(m.result.structuredData, null, 2).slice(0, 3000)}`);
        }
      } else {
        if (!context.activeFile) {
          contextType = 'MISSION';
          contextSummary = `Mission: ${m.title} (${m.status})`;
        }
      }

      if (m.tasks && m.tasks.length > 0) {
        lines.push(`\n=== MISSION TASKS (${m.tasks.length} total) ===`);
        m.tasks.forEach((t) => {
          lines.push(`- Task [${t.taskId}] "${t.title}" | Agent: ${t.agent} | Status: ${t.status}`);
          if (t.outputSummary) lines.push(`  Output: ${t.outputSummary}`);
          if (t.error) lines.push(`  Error: ${t.error}`);
          if (t.recoveryStrategy) lines.push(`  Recovery Strategy: ${t.recoveryStrategy}`);
        });
      }
    }

    // Check for Attached Files
    if (context.attachedFiles && context.attachedFiles.length > 0) {
      lines.push(`\n=== ATTACHED WORKSPACE FILES (${context.attachedFiles.length}) ===`);
      context.attachedFiles.forEach((f) => {
        lines.push(`- File: ${f.name} (${f.mimeType}, ${(f.sizeBytes / 1024).toFixed(1)} KB)`);
        if (f.extractedSummary) lines.push(`  Summary: ${f.extractedSummary}`);
        if (f.extractedTextSnippet) lines.push(`  Text Sample: ${f.extractedTextSnippet.slice(0, 1000)}`);
      });
    }

    // Active Navigation Tab
    if (context.activeTab) {
      lines.push(`\nActive Navigation View: ${context.activeTab.toUpperCase()}`);
      if (context.activeTab === 'workspace' && !context.currentMission) {
        contextType = 'WORKSPACE';
        contextSummary = 'Workspace Files & Artifacts';
      } else if (context.activeTab === 'memory' && !context.currentMission) {
        contextType = 'MEMORY';
        contextSummary = 'Learned Memory Heuristics';
      }
    }

    // Memory items
    if (context.memories && context.memories.length > 0) {
      lines.push(`\n=== PERSISTENT MEMORY / HEURISTICS (${context.memories.length}) ===`);
      context.memories.slice(0, 5).forEach((mem) => {
        lines.push(`- [${mem.type}] "${mem.title}": ${mem.content.slice(0, 200)}`);
      });
    }

    // Engine Status
    if (context.engineStatus) {
      lines.push(`\n=== ENGINE STATUS ===`);
      lines.push(`Online: ${context.engineStatus.online}, Active Workers: ${context.engineStatus.activeWorkers}, Active Missions: ${context.engineStatus.activeMissions}`);
    }

    if (context.extraUiContext) {
      lines.push(`\nAdditional UI Context: ${context.extraUiContext}`);
    }

    return {
      contextType,
      contextSummary,
      structuredContextBlock: lines.join('\n'),
    };
  }

  /**
   * Deterministic local fallback generator for offline or mock scenarios.
   */
  private static generateLocalFallbackResponse(
    query: string,
    context: PilotPageContext,
    contextType: string
  ): string {
    const q = query.toLowerCase();
    const mission = context.currentMission;
    const file = context.activeFile || (context.attachedFiles && context.attachedFiles[0]);

    if (q.includes('summarize') || q.includes('summary')) {
      if (mission?.result?.summary) {
        return `**Executive Summary from Current Report:**\n\n${mission.result.summary}\n\n*Key Findings:* \n${mission.result.keyFindings.map((f) => `• ${f}`).join('\n')}`;
      }
      if (file?.extractedSummary) {
        return `**Summary of ${file.name}:**\n\n${file.extractedSummary}\n\n*Size:* ${(file.sizeBytes / 1024).toFixed(1)} KB | *Type:* ${file.mimeType}`;
      }
      if (mission) {
        return `**Mission Summary:**\n• **Title:** ${mission.title}\n• **Goal:** ${mission.goal}\n• **Status:** ${mission.status} (${mission.progress}%)\n• **Tasks:** ${mission.tasks?.length || 0} scheduled.`;
      }
      return `You are currently viewing the **${context.activeTab || 'Mission Control'}** section of FlowPilot.`;
    }

    if (q.includes('validation') || q.includes('pass') || q.includes('check')) {
      if (mission?.result?.validationReport) {
        const v = mission.result.validationReport;
        return `**Validation Analysis:**\n• **Status:** \`${v.status}\`\n• **Checks Passed:** ${v.checksPassed} of ${v.totalChecks} checks verified\n• **Verification Notes:**\n${v.notes.map((n) => `  ✓ ${n}`).join('\n')}`;
      }
      return `No validation report is currently generated for this view. Validation runs automatically after analytical tasks complete.`;
    }

    if (q.includes('explain') || q.includes('what does this mean') || q.includes('simple')) {
      if (mission?.result) {
        return `**Plain-Language Explanation:**\n\nThe autonomous multi-agent system completed the goal: *"${mission.goal}"*.\n\n• **Outcome:** Synthesized ${mission.tasks?.filter((t) => t.status === 'COMPLETED').length || 0} completed tasks into validated findings.\n• **Recommendations:**\n${mission.result.recommendations.map((r, i) => `${i + 1}. ${r}`).join('\n')}`;
      }
      if (mission) {
        return `**Current Execution State:**\nThe mission *"${mission.title}"* is currently **${mission.status}** with ${mission.progress}% progress. The **${mission.currentAgent || 'Orchestrator'}** agent is currently executing: *${mission.currentObjective || 'Autonomous task sequence'}*.`;
      }
    }

    if (q.includes('next') || q.includes('what should i do')) {
      if (mission?.status === 'COMPLETED') {
        return `**Recommended Next Steps:**\n1. Review the Key Findings and Recommendations above.\n2. Export the final synthesized report as **PDF** or **Word (.docx)** using the top export buttons.\n3. Inspect individual task artifacts in the DAG Task Graph or launch a new custom mission.`;
      }
      if (mission?.status === 'RUNNING' || mission?.status === 'PLANNING') {
        return `**Current Status:**\nThe autonomous multi-agent pipeline is executing in parallel. You can observe the live DAG and activity stream, or pause the mission if you need to adjust parameters.`;
      }
      return `You can define a new custom mission using the **+ New Mission** button, try an instant demo, or upload datasets to the Workspace.`;
    }

    if (q.includes('recommend') || q.includes('suggestion') || q.includes('action')) {
      if (mission?.result?.recommendations && mission.result.recommendations.length > 0) {
        return `**Executive Action Recommendations:**\n\n${mission.result.recommendations.map((r, i) => `${i + 1}. **${r}**`).join('\n\n')}`;
      }
    }

    if (q.includes('finding') || q.includes('insight') || q.includes('key finding') || q.includes('takeaway')) {
      if (mission?.result?.keyFindings && mission.result.keyFindings.length > 0) {
        return `**Key Findings & Analytical Insights:**\n\n${mission.result.keyFindings.map((f) => `• ${f}`).join('\n')}`;
      }
    }

    if (q.includes('task') || q.includes('step') || q.includes('dag') || q.includes('progress')) {
      if (mission?.tasks && mission.tasks.length > 0) {
        const completed = mission.tasks.filter((t) => t.status === 'COMPLETED').length;
        const running = mission.tasks.filter((t) => t.status === 'RUNNING').length;
        const failed = mission.tasks.filter((t) => t.status === 'FAILED').length;
        return `**Task Graph Status (${completed}/${mission.tasks.length} Completed):**\n\n${mission.tasks
          .map((t) => `• **[${t.status}]** ${t.title} *(Agent: ${t.agent})*${t.outputSummary ? ` — ${t.outputSummary}` : ''}`)
          .join('\n')}\n\n*Summary:* ${completed} done, ${running} active, ${failed} failed.`;
      }
    }

    if (q.includes('anomaly') || q.includes('fail') || q.includes('recovery') || q.includes('heal')) {
      const recoveredTasks = mission?.tasks?.filter((t) => t.recoveryStrategy || t.status === 'RETRYING');
      if (recoveredTasks && recoveredTasks.length > 0) {
        return `**Anomaly Detection & Recovery Log:**\n\n${recoveredTasks
          .map((t) => `• **Task ${t.title}:**\n  - Error: ${t.error || 'Transient fault'}\n  - Recovery Strategy: ${t.recoveryStrategy || 'Self-healing retry initiated'}`)
          .join('\n')}`;
      }
      return `**Self-Healing Status:** All current tasks are operating normally with zero unrecovered failures.`;
    }

    // Default grounded overview
    return `**Pilot Contextual Overview:**\n\nI am monitoring your current view (**${context.activeTab || 'Mission Control'}**).\n\n${mission ? `• **Active Mission:** ${mission.title} (\`${mission.status}\` - ${mission.progress}%)\n• **Goal:** ${mission.goal}` : '• No active mission is currently selected.'}\n${file ? `• **Loaded File:** ${file.name} (${(file.sizeBytes / 1024).toFixed(1)} KB)` : ''}\n\nFeel free to ask specific questions about the data, tasks, report findings, or validation checks!`;
  }
}
