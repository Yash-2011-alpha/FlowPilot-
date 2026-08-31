import { Router, Request, Response } from 'express';
import { firestoreStore } from '../firestore/store.js';
import { cloudStorageService } from '../storage/storage.js';
import { FileProcessor } from '../storage/fileProcessor.js';
import { OrchestratorAgent } from '../agents/orchestrator/orchestratorAgent.js';
import { autonomousEngine } from '../workflows/engine.js';
import { DocumentGenerator } from '../documents/documentGenerator.js';
import { ReportFormatter } from '../documents/reportFormatter.js';
import { PilotService } from '../agents/pilot/pilotService.js';
import { AgentMemory, ExecutionMode, WorkspaceFile } from '../types.js';

export const apiRouter = Router();

// Engine Status & Google Cloud Metrics
apiRouter.get('/engine/status', (req: Request, res: Response) => {
  res.json(autonomousEngine.getEngineStatus());
});

// Recommend execution mode based on goal
apiRouter.post('/missions/recommend-mode', (req: Request, res: Response) => {
  const { goal } = req.body;
  if (!goal || typeof goal !== 'string') {
    return res.json({ mode: 'AUTONOMOUS', reason: 'Defaulting to Autonomous Multi-Agent Mode.' });
  }
  const recommendation = OrchestratorAgent.recommendExecutionMode(goal);
  res.json(recommendation);
});

// List missions
apiRouter.get('/missions', (req: Request, res: Response) => {
  const missions = firestoreStore.getMissions();
  res.json(missions);
});

// Create mission
apiRouter.post('/missions', async (req: Request, res: Response) => {
  try {
    const { goal, executionMode, uploadedFileIds, simulateFailureAndRecovery } = req.body;
    if (!goal || typeof goal !== 'string' || goal.trim().length === 0) {
      return res.status(400).json({ error: 'Goal is required' });
    }

    const mission = await OrchestratorAgent.initializeMission({
      goal: goal.trim(),
      executionMode: executionMode as ExecutionMode,
      uploadedFileIds: uploadedFileIds || [],
      simulateFailureAndRecovery: !!simulateFailureAndRecovery,
    });

    res.status(201).json(mission);
  } catch (err: any) {
    console.error('Error creating mission:', err);
    res.status(500).json({ error: err.message || 'Failed to initialize mission' });
  }
});

// Run Demo Mission
apiRouter.post('/missions/demo', async (req: Request, res: Response) => {
  try {
    const { mode } = req.body;
    const isQuick = mode === 'QUICK';

    const demoGoal = isQuick
      ? 'Summarize operational metrics from sample cluster logs and list key latency and throughput stats.'
      : 'Analyze this operational dataset, identify three critical performance patterns in parallel, validate findings, and generate a short report.';

    // Create a demo sample artifact in storage
    const sampleDoc = cloudStorageService.saveArtifact({
      name: 'cloudrun_telemetry_batch.log',
      type: 'UPLOADED',
      mimeType: 'text/plain',
      content: `[2026-08-29T07:00:00Z] INFRA_INGRESS: 14,200 req/sec | Latency: 12ms | ErrorRate: 0.002%
[2026-08-29T07:05:00Z] AGENT_CLUSTER: 6 worker pods active on Cloud Run
[2026-08-29T07:10:00Z] PUBSUB_TOPIC: flowpilot.tasks.dispatch backlog 0
[2026-08-29T07:15:00Z] FIRESTORE_STATE: Atomic transaction verified for mission state sync
[2026-08-29T07:20:00Z] BENCHMARK_SCORE: 99.4% SLA conformance`,
    });

    const mission = await OrchestratorAgent.initializeMission({
      goal: demoGoal,
      executionMode: isQuick ? 'QUICK' : 'AUTONOMOUS',
      uploadedFileIds: [sampleDoc.fileId],
      simulateFailureAndRecovery: false,
    });

    res.status(201).json({
      message: `${isQuick ? 'Quick Mode' : 'Autonomous Parallel'} demo initiated`,
      mission,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Demo initialization failed' });
  }
});

// Get specific mission
apiRouter.get('/missions/:id', (req: Request, res: Response) => {
  const mission = firestoreStore.getMission(req.params.id);
  if (!mission) {
    return res.status(404).json({ error: 'Mission not found' });
  }
  res.json(mission);
});

// Pause mission
apiRouter.post('/missions/:id/pause', (req: Request, res: Response) => {
  const mission = firestoreStore.getMission(req.params.id);
  if (!mission) return res.status(404).json({ error: 'Mission not found' });

  const updated = firestoreStore.updateMission(req.params.id, {
    status: 'PAUSED',
    currentObjective: 'Execution paused by user in Mission Control.',
  });
  res.json(updated);
});

// Resume mission
apiRouter.post('/missions/:id/resume', async (req: Request, res: Response) => {
  const mission = firestoreStore.getMission(req.params.id);
  if (!mission) return res.status(404).json({ error: 'Mission not found' });

  const updated = firestoreStore.updateMission(req.params.id, {
    status: 'RUNNING',
    currentObjective: 'Resuming autonomous multi-agent execution...',
  });

  await OrchestratorAgent.dispatchReadyTasks(req.params.id);
  res.json(updated);
});

// Cancel mission
apiRouter.post('/missions/:id/cancel', (req: Request, res: Response) => {
  const mission = firestoreStore.getMission(req.params.id);
  if (!mission) return res.status(404).json({ error: 'Mission not found' });

  const updated = firestoreStore.updateMission(req.params.id, {
    status: 'CANCELLED',
    currentObjective: 'Mission aborted by user.',
  });
  res.json(updated);
});

// Get tasks for mission
apiRouter.get('/missions/:id/tasks', (req: Request, res: Response) => {
  const tasks = firestoreStore.getTasksForMission(req.params.id);
  res.json(tasks);
});

// Get events for mission
apiRouter.get('/missions/:id/events', (req: Request, res: Response) => {
  const events = firestoreStore.getEvents(req.params.id, 200);
  res.json(events);
});

// Get result for mission
apiRouter.get('/missions/:id/result', (req: Request, res: Response) => {
  const mission = firestoreStore.getMission(req.params.id);
  if (!mission) return res.status(404).json({ error: 'Mission not found' });
  if (!mission.result) {
    return res.status(202).json({ message: 'Mission in progress. Result pending completion.' });
  }
  res.json(mission.result);
});

// Export Mission Final Report as PDF
apiRouter.get('/missions/:id/export/pdf', async (req: Request, res: Response) => {
  try {
    const mission = firestoreStore.getMission(req.params.id);
    if (!mission) {
      return res.status(404).json({ error: 'Mission not found.' });
    }
    if (!mission.result || !mission.result.finalReportMarkdown) {
      return res.status(400).json({ error: 'Mission report has not yet completed synthesis.' });
    }

    const safeId = req.params.id.slice(-6);
    const filename = `FlowPilot_Report_${safeId}.pdf`;

    // Check if PDF artifact exists in store
    const pdfArtifact = (mission.result.generatedArtifacts || []).find(
      (f) => f.mimeType === 'application/pdf' || f.name.endsWith('.pdf')
    ) || (mission.result.pdfArtifactId ? firestoreStore.getFile(mission.result.pdfArtifactId) : undefined);

    let pdfBuffer: Buffer;
    if (pdfArtifact?.base64Data) {
      pdfBuffer = Buffer.from(pdfArtifact.base64Data, 'base64');
    } else {
      const formatted = ReportFormatter.parseMarkdownReport({
        title: mission.title || mission.goal,
        markdown: mission.result.finalReportMarkdown,
        keyFindings: mission.result.keyFindings,
        recommendations: mission.result.recommendations,
        validationStatus: mission.result.validationReport?.status,
        validationNotes: mission.result.validationReport?.notes,
      });
      pdfBuffer = DocumentGenerator.generatePdfBuffer(formatted);
    }

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', pdfBuffer.length);
    res.end(pdfBuffer);
  } catch (err: any) {
    console.error('Error exporting PDF:', err);
    res.status(500).json({ error: err.message || 'Failed to generate PDF document.' });
  }
});

// Export Mission Final Report as Word (.docx)
apiRouter.get('/missions/:id/export/docx', async (req: Request, res: Response) => {
  try {
    const mission = firestoreStore.getMission(req.params.id);
    if (!mission) {
      return res.status(404).json({ error: 'Mission not found.' });
    }
    if (!mission.result || !mission.result.finalReportMarkdown) {
      return res.status(400).json({ error: 'Mission report has not yet completed synthesis.' });
    }

    const safeId = req.params.id.slice(-6);
    const filename = `FlowPilot_Report_${safeId}.docx`;

    // Check if DOCX artifact exists in store
    const docxArtifact = (mission.result.generatedArtifacts || []).find(
      (f) => f.name.endsWith('.docx') || f.mimeType.includes('wordprocessingml')
    ) || (mission.result.docxArtifactId ? firestoreStore.getFile(mission.result.docxArtifactId) : undefined);

    let docxBuffer: Buffer;
    if (docxArtifact?.base64Data) {
      docxBuffer = Buffer.from(docxArtifact.base64Data, 'base64');
    } else {
      const formatted = ReportFormatter.parseMarkdownReport({
        title: mission.title || mission.goal,
        markdown: mission.result.finalReportMarkdown,
        keyFindings: mission.result.keyFindings,
        recommendations: mission.result.recommendations,
        validationStatus: mission.result.validationReport?.status,
        validationNotes: mission.result.validationReport?.notes,
      });
      docxBuffer = await DocumentGenerator.generateDocxBuffer(formatted);
    }

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', docxBuffer.length);
    res.end(docxBuffer);
  } catch (err: any) {
    console.error('Error exporting Word document:', err);
    res.status(500).json({ error: err.message || 'Failed to generate Word document.' });
  }
});

// Memory endpoints
apiRouter.get('/memory', (req: Request, res: Response) => {
  const query = req.query.q as string;
  if (query) {
    return res.json(firestoreStore.searchMemory(query));
  }
  res.json(firestoreStore.getMemories());
});

apiRouter.post('/memory', (req: Request, res: Response) => {
  const { title, content, type, tags } = req.body;
  if (!title || !content) {
    return res.status(400).json({ error: 'Title and content are required' });
  }

  const memory: AgentMemory = {
    memoryId: `mem-${Date.now()}`,
    type: type || 'WORKFLOW_PATTERN',
    title,
    content,
    relevanceScore: 0.9,
    tags: tags || ['custom', 'user-defined'],
    createdAt: new Date().toISOString(),
  };

  const saved = firestoreStore.addMemory(memory);
  res.status(201).json(saved);
});

// Workspace Files endpoints
apiRouter.get('/files', (req: Request, res: Response) => {
  const missionId = req.query.missionId as string;
  res.json(firestoreStore.getFiles(missionId));
});

apiRouter.get('/files/:id', (req: Request, res: Response) => {
  const file = firestoreStore.getFile(req.params.id);
  if (!file) return res.status(404).json({ error: 'File not found' });
  const content = cloudStorageService.getArtifactContent(req.params.id);
  res.json({ ...file, content: content || file.content });
});

/**
 * Dedicated robust file upload endpoint supporting PDF, DOCX, CSV, TXT, Images.
 * Validates, stores in CloudStorage and Firestore, runs Gemini & parser extraction, and returns enriched WorkspaceFile.
 */
apiRouter.post('/files/upload', async (req: Request, res: Response) => {
  try {
    const { name, mimeType, base64Data, textContent, content, missionId, type } = req.body;

    if (!name || (base64Data === undefined && textContent === undefined && content === undefined)) {
      return res.status(400).json({ error: 'File name and data are required.' });
    }

    const processedFile = await cloudStorageService.saveAndProcessFile({
      name,
      mimeType,
      base64Data,
      content: textContent !== undefined ? textContent : content,
      missionId,
      type: type || 'UPLOADED',
    });

    res.status(201).json(processedFile);
  } catch (err: any) {
    console.error('File upload & extraction error:', err);
    res.status(400).json({ error: err.message || 'File processing failed.' });
  }
});

// Standard file endpoint (supports both text and binary)
apiRouter.post('/files', async (req: Request, res: Response) => {
  try {
    const { name, content, textContent, base64Data, mimeType, missionId, type } = req.body;
    if (!name || (content === undefined && textContent === undefined && base64Data === undefined)) {
      return res.status(400).json({ error: 'Name and content are required' });
    }

    const file = await cloudStorageService.saveAndProcessFile({
      name,
      content: typeof content === 'string' ? content : (textContent || undefined),
      base64Data,
      mimeType: mimeType || 'text/plain',
      missionId,
      type: type || 'UPLOADED',
    });

    res.status(201).json(file);
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Failed to save file' });
  }
});

// Reprocess / re-extract file
apiRouter.post('/files/:id/reprocess', async (req: Request, res: Response) => {
  try {
    const file = firestoreStore.getFile(req.params.id);
    if (!file) return res.status(404).json({ error: 'File not found' });

    const extraction = await FileProcessor.processAndExtract(file);
    const updated = firestoreStore.saveFile({
      ...file,
      extractionStatus: extraction.status,
      extractedText: extraction.extractedText,
      extractedSummary: extraction.extractedSummary,
      detectedQuestions: extraction.detectedQuestions,
      extractedData: extraction.extractedData,
      extractionError: extraction.error,
    });

    res.json(updated);
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to reprocess file' });
  }
});

// Pilot Context-Aware Assistant Endpoint
apiRouter.post('/pilot/chat', async (req: Request, res: Response) => {
  try {
    const { messages, context } = req.body;
    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: 'Messages array is required' });
    }

    const response = await PilotService.chat({
      messages,
      context: context || {},
    });

    res.json(response);
  } catch (err: any) {
    console.error('Pilot chat handler error:', err);
    res.status(500).json({
      error: err.message || 'Pilot encountered an error generating contextual response',
    });
  }
});
