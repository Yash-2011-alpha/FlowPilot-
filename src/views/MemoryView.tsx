import React, { useState } from 'react';
import {
  BrainCircuit,
  Plus,
  Search,
  Tag,
  Sparkles,
  ShieldCheck,
  Zap,
  Wrench,
  X
} from 'lucide-react';
import { AgentMemory } from '../types';

interface MemoryViewProps {
  memories: AgentMemory[];
  onAddMemory: (memory: { title: string; content: string; type: AgentMemory['type']; tags: string[] }) => Promise<void>;
}

export const MemoryView: React.FC<MemoryViewProps> = ({ memories, onAddMemory }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedType, setSelectedType] = useState<string>('ALL');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [newType, setNewType] = useState<AgentMemory['type']>('WORKFLOW_PATTERN');
  const [newTags, setNewTags] = useState('');

  const filteredMemories = memories.filter((m) => {
    const matchesSearch =
      m.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.content.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.tags.some((t) => t.toLowerCase().includes(searchTerm.toLowerCase()));
    const matchesType = selectedType === 'ALL' || m.type === selectedType;
    return matchesSearch && matchesType;
  });

  const getTypeIcon = (type: AgentMemory['type']) => {
    switch (type) {
      case 'RECOVERY_HEURISTIC':
        return <ShieldCheck className="h-4 w-4 text-amber-600" />;
      case 'WORKFLOW_PATTERN':
        return <Sparkles className="h-4 w-4 text-purple-600" />;
      case 'TOOL_INSIGHT':
        return <Wrench className="h-4 w-4 text-blue-600" />;
      default:
        return <Zap className="h-4 w-4 text-indigo-600" />;
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newContent.trim()) return;

    await onAddMemory({
      title: newTitle.trim(),
      content: newContent.trim(),
      type: newType,
      tags: newTags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
    });

    setNewTitle('');
    setNewContent('');
    setNewTags('');
    setIsAddModalOpen(false);
  };

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <BrainCircuit className="h-5 w-5 text-blue-600" />
            Agent Persistent Memory (Firestore)
          </h1>
          <p className="text-xs text-slate-500">
            Learned patterns, error recovery heuristics, and workflow templates recalled during DAG generation
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search memory repository..."
              className="bg-white border border-slate-200 text-xs text-slate-800 pl-9 pr-3 py-2 rounded-lg focus:outline-none focus:border-blue-500 w-48 sm:w-64 font-sans shadow-2xs"
            />
          </div>

          <button
            onClick={() => setIsAddModalOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-all shadow-xs"
          >
            <Plus className="h-4 w-4" />
            <span>Add Memory</span>
          </button>
        </div>
      </div>

      {/* Memory Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredMemories.map((mem) => (
          <div
            key={mem.memoryId}
            className="p-5 rounded-xl bg-white border border-slate-200 hover:border-blue-300 transition-all flex flex-col justify-between space-y-3 shadow-2xs"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {getTypeIcon(mem.type)}
                  <span className="text-xs font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 font-bold">
                    {mem.type.replace('_', ' ')}
                  </span>
                </div>
                <span className="text-[10px] font-mono text-blue-700 font-bold">
                  Relevance: {(mem.relevanceScore * 100).toFixed(0)}%
                </span>
              </div>

              <h3 className="text-sm font-bold text-slate-900">{mem.title}</h3>
              <p className="text-xs text-slate-600 leading-relaxed font-sans">{mem.content}</p>
            </div>

            <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-1.5 items-center">
              <Tag className="h-3 w-3 text-slate-400" />
              {mem.tags.map((tag, idx) => (
                <span
                  key={idx}
                  className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-50 text-slate-600 border border-slate-200"
                >
                  #{tag}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Add Memory Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-slate-900">Add Memory to Agent Knowledge Base</h3>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-3">
              <div>
                <label className="text-[11px] font-bold text-slate-700 block mb-1">Memory Title</label>
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. Distributed Consensus Verification Heuristic"
                  required
                  className="w-full bg-white border border-slate-200 rounded-lg p-2.5 text-xs text-slate-900 focus:outline-none focus:border-blue-500 shadow-2xs"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-700 block mb-1">Type</label>
                <select
                  value={newType}
                  onChange={(e) => setNewType(e.target.value as any)}
                  className="w-full bg-white border border-slate-200 rounded-lg p-2.5 text-xs text-slate-900 focus:outline-none focus:border-blue-500 font-mono shadow-2xs"
                >
                  <option value="WORKFLOW_PATTERN">Workflow Pattern</option>
                  <option value="RECOVERY_HEURISTIC">Recovery Heuristic</option>
                  <option value="TOOL_INSIGHT">Tool Insight</option>
                  <option value="USER_PREFERENCE">User Preference</option>
                </select>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-700 block mb-1">Content / Rule</label>
                <textarea
                  value={newContent}
                  onChange={(e) => setNewContent(e.target.value)}
                  placeholder="Describe the heuristic, pattern, or constraint that agents should adhere to..."
                  rows={3}
                  required
                  className="w-full bg-white border border-slate-200 rounded-lg p-2.5 text-xs text-slate-900 focus:outline-none focus:border-blue-500 resize-none shadow-2xs"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-700 block mb-1">Tags (Comma-separated)</label>
                <input
                  type="text"
                  value={newTags}
                  onChange={(e) => setNewTags(e.target.value)}
                  placeholder="e.g. adk, pubsub, latency, recovery"
                  className="w-full bg-white border border-slate-200 rounded-lg p-2.5 text-xs text-slate-900 focus:outline-none focus:border-blue-500 font-mono shadow-2xs"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-3.5 py-2 rounded-lg text-xs font-bold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs"
                >
                  Save to Firestore
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
