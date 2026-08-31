import fs from 'fs';
import path from 'path';
import {
  Mission,
  Task,
  AgentEvent,
  AgentMemory,
  WorkspaceFile,
  MissionResult
} from '../types.js';

class FirestoreStore {
  private missions: Map<string, Mission> = new Map();
  private tasks: Map<string, Task> = new Map();
  private events: AgentEvent[] = [];
  private memory: Map<string, AgentMemory> = new Map();
  private files: Map<string, WorkspaceFile> = new Map();
  private persistencePath: string;

  constructor() {
    this.persistencePath = path.join(process.cwd(), '.taskpilot_firestore_data.json');
    this.loadFromDisk();
    this.seedDefaultMemory();
  }

  private loadFromDisk(): void {
    try {
      if (fs.existsSync(this.persistencePath)) {
        const raw = fs.readFileSync(this.persistencePath, 'utf-8');
        const data = JSON.parse(raw);
        if (data.missions) this.missions = new Map(Object.entries(data.missions));
        if (data.tasks) this.tasks = new Map(Object.entries(data.tasks));
        if (data.events) this.events = data.events;
        if (data.memory) this.memory = new Map(Object.entries(data.memory));
        if (data.files) this.files = new Map(Object.entries(data.files));
      }
    } catch (err) {
      console.warn('[FirestoreStore] Disk load warning (using fresh in-memory store):', err);
    }
  }

  private saveToDisk(): void {
    try {
      const data = {
        missions: Object.fromEntries(this.missions.entries()),
        tasks: Object.fromEntries(this.tasks.entries()),
        events: this.events.slice(-500), // keep latest 500 events
        memory: Object.fromEntries(this.memory.entries()),
        files: Object.fromEntries(this.files.entries()),
      };
      fs.writeFileSync(this.persistencePath, JSON.stringify(data, null, 2), 'utf-8');
    } catch (err) {
      console.warn('[FirestoreStore] Disk save error:', err);
    }
  }

  private seedDefaultMemory(): void {
    if (this.memory.size > 0) return;

    const defaultMemories: AgentMemory[] = [
      {
        memoryId: 'mem-001',
        type: 'WORKFLOW_PATTERN',
        title: 'Document Intelligence Pipeline',
        content: 'When analyzing document batches, split into extraction -> structural schema mapping -> comparative pattern detection -> cross-validation before final report synthesis.',
        relevanceScore: 0.95,
        tags: ['documents', 'extraction', 'synthesis', 'pattern'],
        createdAt: new Date(Date.now() - 86400000 * 3).toISOString(),
      },
      {
        memoryId: 'mem-002',
        type: 'RECOVERY_HEURISTIC',
        title: 'Schema Parsing Failure Recovery',
        content: 'If Data Agent encounters unparseable or malformed input structures, activate Recovery Agent with intermediate raw text normalization and relaxed JSON regex extraction.',
        relevanceScore: 0.92,
        tags: ['recovery', 'schema', 'fallback', 'resilience'],
        createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
      },
      {
        memoryId: 'mem-003',
        type: 'TOOL_INSIGHT',
        title: 'Web Grounding & Data Verification',
        content: 'When evaluating quantitative market stats or research citations, cross-reference external references using Gemini Grounding before generating final validation artifacts.',
        relevanceScore: 0.88,
        tags: ['research', 'validation', 'tools', 'grounding'],
        createdAt: new Date(Date.now() - 86400000).toISOString(),
      },
      {
        memoryId: 'mem-004',
        type: 'USER_PREFERENCE',
        title: 'Executive Brief Formatting',
        content: 'Generate executive summaries with quantitative KPIs, risk matrices, and actionable recommendations in structured Markdown and CSV exports.',
        relevanceScore: 0.9,
        tags: ['formatting', 'kpi', 'markdown', 'export'],
        createdAt: new Date().toISOString(),
      },
    ];

    for (const mem of defaultMemories) {
      this.memory.set(mem.memoryId, mem);
    }
    this.saveToDisk();
  }

  // --- Missions ---
  public getMissions(): Mission[] {
    return Array.from(this.missions.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  public getMission(missionId: string): Mission | undefined {
    const mission = this.missions.get(missionId);
    if (!mission) return undefined;
    const tasks = this.getTasksForMission(missionId);
    return { ...mission, tasks };
  }

  public saveMission(mission: Mission): Mission {
    mission.updatedAt = new Date().toISOString();
    this.missions.set(mission.missionId, mission);
    this.saveToDisk();
    return mission;
  }

  public updateMission(missionId: string, partial: Partial<Mission>): Mission | undefined {
    const existing = this.missions.get(missionId);
    if (!existing) return undefined;
    const updated = {
      ...existing,
      ...partial,
      updatedAt: new Date().toISOString(),
    };
    this.missions.set(missionId, updated);
    this.saveToDisk();
    return updated;
  }

  public deleteMission(missionId: string): boolean {
    const deleted = this.missions.delete(missionId);
    // remove tasks
    for (const [taskId, task] of this.tasks.entries()) {
      if (task.missionId === missionId) {
        this.tasks.delete(taskId);
      }
    }
    this.saveToDisk();
    return deleted;
  }

  // --- Tasks ---
  public getTasksForMission(missionId: string): Task[] {
    return Array.from(this.tasks.values())
      .filter((t) => t.missionId === missionId)
      .sort((a, b) => a.order - b.order);
  }

  public getTask(taskId: string): Task | undefined {
    return this.tasks.get(taskId);
  }

  public saveTask(task: Task): Task {
    this.tasks.set(task.taskId, task);
    this.saveToDisk();
    return task;
  }

  public saveTasks(tasks: Task[]): Task[] {
    for (const task of tasks) {
      this.tasks.set(task.taskId, task);
    }
    this.saveToDisk();
    return tasks;
  }

  public updateTask(taskId: string, partial: Partial<Task>): Task | undefined {
    const existing = this.tasks.get(taskId);
    if (!existing) return undefined;
    const updated = { ...existing, ...partial };
    this.tasks.set(taskId, updated);
    this.saveToDisk();
    return updated;
  }

  // --- Events ---
  public addEvent(event: AgentEvent): AgentEvent {
    this.events.push(event);
    this.saveToDisk();
    return event;
  }

  public getEvents(missionId?: string, limit = 100): AgentEvent[] {
    let filtered = this.events;
    if (missionId) {
      filtered = filtered.filter((e) => e.missionId === missionId);
    }
    return filtered.slice(-limit);
  }

  // --- Memory ---
  public getMemories(): AgentMemory[] {
    return Array.from(this.memory.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  public addMemory(memory: AgentMemory): AgentMemory {
    this.memory.set(memory.memoryId, memory);
    this.saveToDisk();
    return memory;
  }

  public searchMemory(query: string): AgentMemory[] {
    const q = query.toLowerCase();
    return Array.from(this.memory.values()).filter(
      (m) =>
        m.title.toLowerCase().includes(q) ||
        m.content.toLowerCase().includes(q) ||
        m.tags.some((t) => t.toLowerCase().includes(q))
    );
  }

  // --- Workspace Files ---
  public getFiles(missionId?: string): WorkspaceFile[] {
    const list = Array.from(this.files.values());
    if (missionId) {
      return list.filter((f) => f.missionId === missionId);
    }
    return list.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  public getFile(fileId: string): WorkspaceFile | undefined {
    return this.files.get(fileId);
  }

  public saveFile(file: WorkspaceFile): WorkspaceFile {
    this.files.set(file.fileId, file);
    this.saveToDisk();
    return file;
  }

  public getStats() {
    return {
      totalMissions: this.missions.size,
      totalTasks: this.tasks.size,
      totalEvents: this.events.length,
      totalMemoryCount: this.memory.size,
      totalFiles: this.files.size,
    };
  }
}

export const firestoreStore = new FirestoreStore();
