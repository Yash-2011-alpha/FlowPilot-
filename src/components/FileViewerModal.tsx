import React, { useState } from 'react';
import {
  X,
  FileText,
  Copy,
  Check,
  Download,
  FileSpreadsheet,
  Image as ImageIcon,
  HelpCircle,
  RefreshCw,
  Eye,
  Database,
  Sparkles,
  AlertCircle
} from 'lucide-react';
import { WorkspaceFile } from '../types';

interface FileViewerModalProps {
  file: WorkspaceFile | null;
  onClose: () => void;
  onFileUpdated?: (updated: WorkspaceFile) => void;
}

export const FileViewerModal: React.FC<FileViewerModalProps> = ({ file, onClose, onFileUpdated }) => {
  const [activeTab, setActiveTab] = useState<'EXTRACTED' | 'QUESTIONS' | 'TABLE' | 'RAW'>('EXTRACTED');
  const [copied, setCopied] = useState(false);
  const [isReprocessing, setIsReprocessing] = useState(false);

  if (!file) return null;

  const isImage = file.mimeType.startsWith('image/') || !!file.base64Data?.startsWith('data:image');
  const isCsv = file.name.endsWith('.csv') || file.mimeType.includes('csv');
  const hasQuestions = (file.detectedQuestions && file.detectedQuestions.length > 0);
  const isPdf = file.name.endsWith('.pdf') || file.mimeType.includes('pdf');
  const isDocx = file.name.endsWith('.docx') || file.mimeType.includes('word');

  const textToDisplay = file.extractedText || file.content || '';

  const handleCopy = () => {
    navigator.clipboard.writeText(textToDisplay);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    let blob: Blob;
    if (file.base64Data) {
      try {
        const base64Clean = file.base64Data.includes(';base64,')
          ? file.base64Data.split(';base64,')[1]
          : file.base64Data;
        const raw = window.atob(base64Clean);
        const uInt8Array = new Uint8Array(raw.length);
        for (let i = 0; i < raw.length; ++i) {
          uInt8Array[i] = raw.charCodeAt(i);
        }
        blob = new Blob([uInt8Array], { type: file.mimeType || 'application/octet-stream' });
      } catch {
        blob = new Blob([textToDisplay], { type: file.mimeType || 'text/plain' });
      }
    } else {
      blob = new Blob([textToDisplay], { type: file.mimeType || 'text/plain' });
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleReprocess = async () => {
    try {
      setIsReprocessing(true);
      const res = await fetch(`/api/files/${file.fileId}/reprocess`, { method: 'POST' });
      if (res.ok) {
        const updated = await res.json();
        if (onFileUpdated) onFileUpdated(updated);
      }
    } catch (e) {
      console.error('Reprocess error:', e);
    } finally {
      setIsReprocessing(false);
    }
  };

  // Parse CSV rows if CSV
  let csvHeaders: string[] = [];
  let csvRows: string[][] = [];
  if (isCsv && textToDisplay) {
    const lines = textToDisplay.trim().split('\n');
    if (lines.length > 0) {
      csvHeaders = lines[0].split(',').map((h) => h.trim().replace(/^"|"$/g, ''));
      csvRows = lines.slice(1).map((line) => line.split(',').map((c) => c.trim().replace(/^"|"$/g, '')));
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-4xl w-full p-6 shadow-2xl space-y-4 text-slate-200 animate-in fade-in zoom-in-95 duration-200 max-h-[90vh] flex flex-col">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-cyan-950 border border-cyan-800/80 flex items-center justify-center text-cyan-400">
              {isImage ? (
                <ImageIcon className="h-5 w-5" />
              ) : isCsv ? (
                <FileSpreadsheet className="h-5 w-5" />
              ) : (
                <FileText className="h-5 w-5" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-slate-100">{file.name}</h3>
                <span className={`text-[10px] px-2 py-0.5 rounded font-mono uppercase font-semibold ${
                  file.extractionStatus === 'EXTRACTED'
                    ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-800/60'
                    : file.extractionStatus === 'FAILED'
                    ? 'bg-rose-950/80 text-rose-300 border border-rose-800/60'
                    : 'bg-cyan-950/80 text-cyan-300 border border-cyan-800/60'
                }`}>
                  {file.extractionStatus || 'INGESTED'}
                </span>
              </div>
              <p className="text-[11px] font-mono text-slate-400 mt-0.5">
                {file.mimeType} • {(file.sizeBytes / 1024).toFixed(1)} KB • Path: {file.storagePath}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleReprocess}
              disabled={isReprocessing}
              title="Reprocess with Gemini Document Extraction"
              className="flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isReprocessing ? 'animate-spin' : ''}`} />
              <span>{isReprocessing ? 'Extracting...' : 'Re-extract'}</span>
            </button>
            <button
              onClick={handleCopy}
              className="flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
            <button
              onClick={handleDownload}
              className="flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-lg bg-cyan-950 hover:bg-cyan-900 border border-cyan-800 text-cyan-300 transition-colors"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-slate-200 transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Intelligence Summary Banner */}
        {file.extractedSummary && (
          <div className="p-3 rounded-xl bg-cyan-950/30 border border-cyan-800/40 text-xs text-cyan-200 flex items-start gap-2.5 shrink-0">
            <Sparkles className="h-4 w-4 text-cyan-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold text-cyan-300">Gemini Document Intelligence: </span>
              <span>{file.extractedSummary}</span>
            </div>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 border-b border-slate-800 pb-2 shrink-0">
          <button
            onClick={() => setActiveTab('EXTRACTED')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
              activeTab === 'EXTRACTED'
                ? 'bg-cyan-600 text-white shadow-md'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            Extracted Content & Preview
          </button>

          {hasQuestions && (
            <button
              onClick={() => setActiveTab('QUESTIONS')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                activeTab === 'QUESTIONS'
                  ? 'bg-blue-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
              }`}
            >
              <HelpCircle className="h-3.5 w-3.5" />
              Inquiries & Requirements ({file.detectedQuestions?.length})
            </button>
          )}

          {isCsv && csvRows.length > 0 && (
            <button
              onClick={() => setActiveTab('TABLE')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                activeTab === 'TABLE'
                  ? 'bg-emerald-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
              }`}
            >
              <Database className="h-3.5 w-3.5" />
              Tabular Dataset Preview ({csvRows.length} rows)
            </button>
          )}

          <button
            onClick={() => setActiveTab('RAW')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
              activeTab === 'RAW'
                ? 'bg-slate-700 text-white shadow-md'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
            }`}
          >
            Raw Stream / Artifact
          </button>
        </div>

        {/* Tab Contents */}
        <div className="flex-1 overflow-y-auto min-h-[300px] rounded-xl border border-slate-800 bg-slate-950 p-4 font-mono text-xs">
          {activeTab === 'EXTRACTED' && (
            <div className="space-y-4 font-sans">
              {/* Image Preview if applicable */}
              {isImage && (file.base64Data || file.previewUrl) && (
                <div className="rounded-xl overflow-hidden border border-slate-800 bg-slate-900/50 p-2 flex justify-center">
                  <img
                    src={file.base64Data || file.previewUrl}
                    alt={file.name}
                    className="max-h-72 object-contain rounded-lg shadow-lg"
                  />
                </div>
              )}

              {/* Text content preview */}
              <div className="font-mono text-xs text-slate-300 leading-relaxed whitespace-pre-wrap select-text">
                {textToDisplay || 'No text extracted. Binary file stored safely in Cloud Storage.'}
              </div>
            </div>
          )}

          {activeTab === 'QUESTIONS' && (
            <div className="space-y-3 font-sans">
              <p className="text-xs text-slate-400 mb-2">
                FlowPilot identified the following structured inquiries and requirements from this document. Each is dispatched to parallel analytical agent streams.
              </p>
              {(file.detectedQuestions || []).map((q) => (
                <div
                  key={q.id}
                  className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 hover:border-cyan-700/60 transition-all space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="px-2 py-0.5 rounded bg-blue-950 border border-blue-800 text-[11px] font-bold text-blue-300 font-mono">
                      Requirement #{q.id}
                    </span>
                    <span className="text-[10px] text-slate-500 font-mono">Parallel DAG Ready</span>
                  </div>
                  <p className="text-sm font-semibold text-slate-100 font-sans leading-relaxed">
                    {q.question}
                  </p>
                  {q.context && (
                    <p className="text-xs text-slate-400 font-mono mt-1 pt-1 border-t border-slate-800">
                      Context: {q.context}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}

          {activeTab === 'TABLE' && (
            <div className="overflow-x-auto font-sans">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-900/80">
                    {csvHeaders.map((h, i) => (
                      <th key={i} className="p-2 font-mono text-[11px] font-bold text-cyan-300 uppercase">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {csvRows.slice(0, 50).map((row, rIdx) => (
                    <tr key={rIdx} className="hover:bg-slate-900/40">
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="p-2 font-mono text-slate-300">
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              {csvRows.length > 50 && (
                <p className="text-[11px] font-mono text-slate-500 mt-2 text-center">
                  Showing first 50 of {csvRows.length} rows
                </p>
              )}
            </div>
          )}

          {activeTab === 'RAW' && (
            <pre className="text-xs text-slate-300 font-mono whitespace-pre-wrap select-text">
              {JSON.stringify(
                {
                  fileId: file.fileId,
                  name: file.name,
                  sizeBytes: file.sizeBytes,
                  mimeType: file.mimeType,
                  type: file.type,
                  extractionStatus: file.extractionStatus,
                  extractedSummary: file.extractedSummary,
                  storagePath: file.storagePath,
                  createdAt: file.createdAt,
                  detectedQuestions: file.detectedQuestions,
                },
                null,
                2
              )}
            </pre>
          )}
        </div>

        {/* Modal Footer */}
        <div className="border-t border-slate-800 pt-2 flex items-center justify-between text-[11px] font-mono text-slate-500 shrink-0">
          <span>Persisted in Cloud Storage ({file.storagePath})</span>
          <span>Created: {new Date(file.createdAt).toLocaleString()}</span>
        </div>
      </div>
    </div>
  );
};
