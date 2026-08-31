import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Header } from './components/Header';
import { Sidebar, NavTab } from './components/Sidebar';
import { MissionControlView } from './views/MissionControlView';
import { MissionsHistoryView } from './views/MissionsHistoryView';
import { WorkspaceView } from './views/WorkspaceView';
import { MemoryView } from './views/MemoryView';
import { AgentsView } from './views/AgentsView';
import { SettingsView } from './views/SettingsView';
import { MissionComposerModal } from './components/MissionComposerModal';
import { ArchitectureModal } from './components/ArchitectureModal';
import { PilotAssistant } from './components/PilotAssistant';
import {
  Mission,
  Task,
  AgentEvent,
  WorkspaceFile,
  AgentMemory,
  EngineStatus,
  ExecutionMode
} from './types';

export function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [engineStatus, setEngineStatus] = useState<EngineStatus | null>(null);
  const [missions, setMissions] = useState<Mission[]>([]);
  const [activeMissionId, setActiveMissionId] = useState<string | null>(null);
  const [activeMission, setActiveMission] = useState<Mission | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [events, setEvents] = useState<AgentEvent[]>([]);
  const [files, setFiles] = useState<WorkspaceFile[]>([]);
  const [memories, setMemories] = useState<AgentMemory[]>([]);

  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const [isArchModalOpen, setIsArchModalOpen] = useState(false);

  // Fetch engine status
  const fetchEngineStatus = async () => {
    try {
      const res = await fetch('/api/engine/status');
      if (res.ok) {
        const data = await res.json();
        setEngineStatus(data);
      }
    } catch (err) {
      console.error('Failed to fetch engine status', err);
    }
  };

  // Fetch all missions
  const fetchMissions = async () => {
    try {
      const res = await fetch('/api/missions');
      if (res.ok) {
        const data: Mission[] = await res.json();
        setMissions(data);

        // If no active mission selected and missions exist, pick the most recent one
        if (!activeMissionId && data.length > 0) {
          setActiveMissionId(data[0].missionId);
        }
      }
    } catch (err) {
      console.error('Failed to fetch missions', err);
    }
  };

  // Fetch active mission detail, tasks, and events
  const fetchActiveMissionData = useCallback(async () => {
    if (!activeMissionId) {
      setActiveMission(null);
      setTasks([]);
      setEvents([]);
      return;
    }

    try {
      const [mRes, tRes, eRes] = await Promise.all([
        fetch(`/api/missions/${activeMissionId}`),
        fetch(`/api/missions/${activeMissionId}/tasks`),
        fetch(`/api/missions/${activeMissionId}/events`),
      ]);

      if (mRes.ok) {
        const mData: Mission = await mRes.json();
        setActiveMission(mData);
      }
      if (tRes.ok) {
        const tData: Task[] = await tRes.json();
        setTasks(tData);
      }
      if (eRes.ok) {
        const eData: AgentEvent[] = await eRes.json();
        setEvents(eData);
      }
    } catch (err) {
      console.error('Failed to fetch active mission data', err);
    }
  }, [activeMissionId]);

  // Fetch workspace files
  const fetchFiles = async () => {
    try {
      const res = await fetch('/api/files');
      if (res.ok) {
        const data: WorkspaceFile[] = await res.json();
        setFiles(data);
      }
    } catch (err) {
      console.error('Failed to fetch workspace files', err);
    }
  };

  // Fetch memories
  const fetchMemories = async () => {
    try {
      const res = await fetch('/api/memory');
      if (res.ok) {
        const data: AgentMemory[] = await res.json();
        setMemories(data);
      }
    } catch (err) {
      console.error('Failed to fetch memories', err);
    }
  };

  // Adaptive polling loop: fast 600ms stream when active, 2000ms when idle
  const isMissionActive = activeMission && (
    activeMission.status === 'RUNNING' ||
    activeMission.status === 'PLANNING' ||
    activeMission.status === 'RECOVERING'
  );

  useEffect(() => {
    fetchEngineStatus();
    fetchMissions();
    fetchFiles();
    fetchMemories();
  }, []);

  useEffect(() => {
    fetchActiveMissionData();
    const intervalTime = isMissionActive ? 600 : 2000;
    const interval = setInterval(() => {
      fetchEngineStatus();
      fetchMissions();
      fetchActiveMissionData();
      fetchFiles();
    }, intervalTime);

    return () => clearInterval(interval);
  }, [fetchActiveMissionData, isMissionActive]);

  // Handle New Mission Submit
  const handleStartMission = async (
    goal: string,
    fileIds: string[],
    simulateRecovery: boolean,
    mode: ExecutionMode
  ) => {
    const res = await fetch('/api/missions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        goal,
        executionMode: mode,
        uploadedFileIds: fileIds,
        simulateFailureAndRecovery: simulateRecovery,
      }),
    });

    if (res.ok) {
      const mission: Mission = await res.json();
      setActiveMissionId(mission.missionId);
      setActiveMission(mission);
      setActiveTab('dashboard');
      fetchMissions();
      fetchActiveMissionData();
    }
  };

  // Handle Run Demo Mission (Quick Mode or Autonomous Parallel Mode)
  const handleRunDemo = async (mode?: ExecutionMode) => {
    try {
      const res = await fetch('/api/missions/demo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: mode || 'AUTONOMOUS' }),
      });
      if (res.ok) {
        const data = await res.json();
        setActiveMissionId(data.mission.missionId);
        setActiveMission(data.mission);
        setActiveTab('dashboard');
        fetchMissions();
        fetchActiveMissionData();
      }
    } catch (err) {
      console.error('Failed to run demo', err);
    }
  };

  // Handle Pause
  const handlePause = async (missionId: string) => {
    await fetch(`/api/missions/${missionId}/pause`, { method: 'POST' });
    fetchActiveMissionData();
  };

  // Handle Resume
  const handleResume = async (missionId: string) => {
    await fetch(`/api/missions/${missionId}/resume`, { method: 'POST' });
    fetchActiveMissionData();
  };

  // Handle Cancel
  const handleCancel = async (missionId: string) => {
    await fetch(`/api/missions/${missionId}/cancel`, { method: 'POST' });
    fetchActiveMissionData();
  };

  // Handle Manual File Upload
  const handleUploadFile = async (name: string, content: string, type: WorkspaceFile['type']) => {
    await fetch('/api/files', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, content, type, missionId: activeMissionId }),
    });
    fetchFiles();
  };

  // Handle Add Memory
  const handleAddMemory = async (mem: { title: string; content: string; type: AgentMemory['type']; tags: string[] }) => {
    await fetch('/api/memory', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(mem),
    });
    fetchMemories();
  };

  const activeMissionsCount = missions.filter(
    (m) => m.status === 'RUNNING' || m.status === 'PLANNING' || m.status === 'RECOVERING'
  ).length;

  return (
    <div className="min-h-screen bg-[#f1f5f9] text-slate-900 flex flex-col font-sans selection:bg-blue-500/20 selection:text-blue-900">
      {/* Header */}
      <Header
        engineStatus={engineStatus}
        onNewMission={() => setIsComposerOpen(true)}
        onRunDemo={handleRunDemo}
        onOpenArchitecture={() => setIsArchModalOpen(true)}
      />

      {/* Main App Layout */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Navigation Sidebar */}
        <Sidebar
          activeTab={activeTab}
          onSelectTab={(tab) => setActiveTab(tab)}
          activeMissionCount={activeMissionsCount}
        />

        {/* Dynamic View Area & Footer */}
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          <main className="flex-1 overflow-y-auto bg-[#f1f5f9]">
            {activeTab === 'dashboard' && (
              <MissionControlView
                mission={activeMission}
                tasks={tasks}
                events={events}
                onPause={handlePause}
                onResume={handleResume}
                onCancel={handleCancel}
                onNewMission={() => setIsComposerOpen(true)}
                onRunDemo={handleRunDemo}
              />
            )}

            {activeTab === 'missions' && (
              <MissionsHistoryView
                missions={missions}
                onSelectMission={(m) => {
                  setActiveMissionId(m.missionId);
                  setActiveTab('dashboard');
                }}
              />
            )}

            {activeTab === 'workspace' && (
              <WorkspaceView files={files} onUploadFile={handleUploadFile} />
            )}

            {activeTab === 'memory' && (
              <MemoryView memories={memories} onAddMemory={handleAddMemory} />
            )}

            {activeTab === 'agents' && <AgentsView />}

            {activeTab === 'settings' && <SettingsView engineStatus={engineStatus} />}
          </main>

          {/* Professional Polish Footer */}
          <footer className="h-12 bg-white border-t border-slate-200 px-6 flex items-center justify-between text-[10px] text-slate-400 font-bold tracking-widest uppercase shrink-0">
            <div className="flex gap-6 sm:gap-8 flex-wrap">
              <span>⚡ Quick Mode (&lt;1.5s)</span>
              <span>🤖 Parallel Autonomous DAG</span>
              <span>Google ADK Multi-Agent</span>
              <span>Cloud Run Workers</span>
            </div>
            <div className="hidden sm:flex gap-4 text-blue-600">
              <span>Pub/Sub Ingress</span>
              <span>Firestore State Sync</span>
            </div>
          </footer>
        </div>
      </div>

      {/* Pilot Contextual Assistant (Fixed Floating Component) */}
      <PilotAssistant
        activeTab={activeTab}
        activeMission={activeMission}
        tasks={tasks}
        files={files}
        memories={memories}
        engineStatus={engineStatus}
      />

      {/* Mission Composer Modal */}
      <MissionComposerModal
        isOpen={isComposerOpen}
        onClose={() => setIsComposerOpen(false)}
        onSubmit={handleStartMission}
      />

      {/* Architecture & Tech Stack Modal */}
      <ArchitectureModal
        isOpen={isArchModalOpen}
        onClose={() => setIsArchModalOpen(false)}
        engineStatus={engineStatus}
      />
    </div>
  );
}

export default App;
