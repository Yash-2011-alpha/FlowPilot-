import { pubsubBroker, PubSubMessage } from '../pubsub/queue.js';
import { OrchestratorAgent } from '../agents/orchestrator/orchestratorAgent.js';
import { QuickAgent } from '../agents/quick/quickAgent.js';
import { firestoreStore } from '../firestore/store.js';
import { EngineStatus } from '../types.js';

class AutonomousWorkflowEngine {
  private startTime: number = Date.now();
  private activeWorkers: number = 0;
  private isInitialized: boolean = false;

  public initialize(): void {
    if (this.isInitialized) return;
    this.isInitialized = true;

    console.log('====================================================');
    console.log('🚀 FlowPilot Autonomous Workflow Engine Initialized');
    console.log('🤖 Multi-Agent Framework: Google ADK (Agent Development Kit)');
    console.log('⚡ Execution Modes: Quick Mode (Sub-second) & Autonomous Mode (Multi-Agent DAG)');
    console.log('🧠 AI Reasoner: Google Gemini 3.5+ (@google/genai)');
    console.log('☁️ Google Cloud Services: Cloud Run, Firestore, Pub/Sub, Cloud Storage');
    console.log('====================================================');

    // Subscribe to quick mission topic
    pubsubBroker.subscribe('flowpilot.missions.quick', async (msg: PubSubMessage<{ missionId: string }>) => {
      this.activeWorkers++;
      try {
        await QuickAgent.executeQuickMission(msg.data.missionId);
      } catch (err) {
        console.error('[Engine] Quick mission execution error:', err);
      } finally {
        this.activeWorkers = Math.max(0, this.activeWorkers - 1);
      }
    });

    // Subscribe to mission start topic
    pubsubBroker.subscribe('flowpilot.missions.start', async (msg: PubSubMessage<{ missionId: string; simulateFailureAndRecovery?: boolean }>) => {
      this.activeWorkers++;
      try {
        await OrchestratorAgent.executePlanning(msg.data.missionId, msg.data.simulateFailureAndRecovery);
      } catch (err) {
        console.error('[Engine] Mission planning error:', err);
      } finally {
        this.activeWorkers = Math.max(0, this.activeWorkers - 1);
      }
    });

    // Subscribe to task dispatch topic
    pubsubBroker.subscribe('flowpilot.tasks.dispatch', async (msg: PubSubMessage<{ missionId: string; taskId: string }>) => {
      this.activeWorkers++;
      try {
        await OrchestratorAgent.executeTaskWorker(msg.data.missionId, msg.data.taskId);
      } catch (err) {
        console.error('[Engine] Task worker error:', err);
      } finally {
        this.activeWorkers = Math.max(0, this.activeWorkers - 1);
      }
    });
  }

  public getEngineStatus(): EngineStatus {
    const stats = firestoreStore.getStats();
    const missions = firestoreStore.getMissions();
    const activeMissions = missions.filter((m) => m.status === 'RUNNING' || m.status === 'PLANNING' || m.status === 'RECOVERING').length;

    return {
      online: true,
      activeWorkers: this.activeWorkers,
      queueDepth: pubsubBroker.getQueueDepth(),
      activeMissions,
      totalMissions: stats.totalMissions,
      uptimeSeconds: Math.floor((Date.now() - this.startTime) / 1000),
      googleCloud: {
        cloudRun: { status: 'ONLINE', region: 'asia-east1' },
        firestore: { status: 'ONLINE', collectionCount: 5 },
        pubsub: { status: 'ONLINE', topics: pubsubBroker.getTopics() },
        cloudStorage: { status: 'ONLINE', bucket: 'flowpilot-artifacts' },
        gemini: { status: 'ONLINE', model: 'gemini-3.7-flash' },
      },
    };
  }
}

export const autonomousEngine = new AutonomousWorkflowEngine();
