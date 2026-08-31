import {
  executeResilientGeneration,
  extractJsonFromResponse,
} from '../geminiClient.js';
import { ToolRegistry } from '../../tools/registry.js';
import { DataProfiler } from '../../tools/dataProfiler.js';
import { Task, WorkspaceFile } from '../../types.js';

export class DataAgent {
  public static async executeTask(
    task: Task,
    context: {
      missionGoal: string;
      priorOutputs: Record<string, any>;
      attachedFiles?: WorkspaceFile[];
    }
  ): Promise<{ output: any; artifacts?: WorkspaceFile[] }> {
    const toolName = task.toolName || 'data_transformer';

    // Compile file context and compute profile
    let filesContext = '';
    let combinedDataProfileSummary = '';

    if (context.attachedFiles && context.attachedFiles.length > 0) {
      filesContext = context.attachedFiles
        .map((f) => {
          let questionsStr = '';
          if (f.detectedQuestions && f.detectedQuestions.length > 0) {
            questionsStr = '\nQuestions:\n' + f.detectedQuestions.map((q) => `Q${q.id}: ${q.question}`).join('\n');
          }
          const text = f.extractedText || f.content || '';
          const profile = DataProfiler.profileContent(text, f.name);
          if (profile.isTabular) {
            combinedDataProfileSummary += `\nProfile for ${f.name}:\n${profile.formattedSummary}\n`;
          }
          return `[File: ${f.name} (${f.mimeType})]\nSummary: ${f.extractedSummary || 'N/A'}${questionsStr}\nContent:\n${text.substring(0, 25000)}`;
        })
        .join('\n\n---\n\n');
    }

    const mergedInput = {
      ...task.input,
      priorContext: context.priorOutputs,
      filesContext,
    };

    const toolResult = await ToolRegistry.executeTool(
      toolName,
      mergedInput,
      { missionId: task.missionId, taskId: task.taskId }
    );

    const prompt = `You are the Data Transformation Agent in FlowPilot.
Mission Goal: "${context.missionGoal}"
Task: "${task.title}"
Task Description: "${task.description}"
Attached Files & Content:
"""
${filesContext || 'No attached files.'}
"""

Computed Statistical Profile:
${combinedDataProfileSummary || 'No tabular data profile.'}

Prior Outputs: ${JSON.stringify(context.priorOutputs)}
Tool Output: ${JSON.stringify(toolResult.output)}

CRITICAL INSTRUCTIONS:
1. Synthesize accurate calculations, grouped metrics (e.g., month-by-month totals, averages, peaks), and tabular transformations.
2. Directly answer mathematical questions in the user mission (e.g. which period/month had the highest value, growth rates).
3. Do NOT use generic placeholder text like "Data normalized...". Use real numbers and specific column names.

Synthesize clean structured models and solutions in JSON format with keys:
"transformSummary": "detailed summary of data transforms, formulas computed, and concrete findings with numbers",
"keyFindings": ["specific mathematical and data findings derived from the dataset"],
"schemaValidation": "PASS" | "NEEDS_REFINEMENT",
"computedKpis": Record<string, any>,
"tablesGenerated": string[]`;

    // Dynamic data-grounded fallback
    const primaryFile = context.attachedFiles?.[0];
    const primaryText = primaryFile?.extractedText || primaryFile?.content || '';
    const fileProfile = DataProfiler.profileContent(primaryText, primaryFile?.name);

    let fallbackSummary = `Processed ${fileProfile.rowCount} records across ${fileProfile.columns.length} columns: [${fileProfile.columns.join(', ')}].`;
    if (fileProfile.groupedByTimeOrCategory?.highestGroup) {
      fallbackSummary += ` Highest ${fileProfile.groupedByTimeOrCategory.highestGroup.metric} was recorded in ${fileProfile.groupedByTimeOrCategory.highestGroup.group} with ${fileProfile.groupedByTimeOrCategory.highestGroup.value.toLocaleString()}.`;
    }

    const fallbackAnalytics = {
      transformSummary: fallbackSummary,
      keyFindings: fileProfile.keyTrends.length > 0 ? fileProfile.keyTrends : [
        `Computed baseline metrics across ${fileProfile.rowCount} records.`,
      ],
      schemaValidation: 'PASS',
      computedKpis: {
        totalRecords: fileProfile.rowCount,
        ...fileProfile.aggregates,
        peakGroup: fileProfile.groupedByTimeOrCategory?.highestGroup,
      },
      tablesGenerated: fileProfile.columns,
    };

    const res = await executeResilientGeneration({
      contents: prompt,
      config: { responseMimeType: 'application/json' },
    });

    const parsed = res?.text
      ? extractJsonFromResponse(res.text, fallbackAnalytics)
      : fallbackAnalytics;

    return {
      output: {
        ...toolResult.output,
        dataAnalytics: parsed,
        dataProfile: fileProfile.isTabular ? fileProfile : undefined,
      },
      artifacts: toolResult.artifacts,
    };
  }
}

