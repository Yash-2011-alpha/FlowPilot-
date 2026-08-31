import React, { useState } from 'react';
import Markdown from 'react-markdown';
import {
  CheckCircle2,
  FileText,
  Download,
  Eye,
  ShieldCheck,
  Zap,
  Sparkles,
  TrendingUp,
  Award,
  Copy,
  Check,
  BookOpen,
  Loader2,
  AlertCircle,
  FileDown
} from 'lucide-react';
import { MissionResult, WorkspaceFile } from '../types';

interface MissionResultViewProps {
  result: MissionResult;
  onPreviewFile: (file: WorkspaceFile) => void;
}

export const MissionResultView: React.FC<MissionResultViewProps> = ({
  result,
  onPreviewFile,
}) => {
  const [copied, setCopied] = useState(false);
  const [viewMode, setViewMode] = useState<'report' | 'structured'>('report');
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [isDownloadingDocx, setIsDownloadingDocx] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const safeId = result.missionId.slice(-6);
  const reportText = result.finalReportMarkdown || `# Autonomous Mission Report\n\n${result.summary}\n\n## Key Findings\n${result.keyFindings.map((f) => `- ${f}`).join('\n')}\n\n## Recommendations\n${result.recommendations.map((r) => `1. ${r}`).join('\n')}`;

  const triggerBlobDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadPdf = async () => {
    try {
      setIsDownloadingPdf(true);
      setDownloadError(null);

      // Check if PDF artifact exists in generatedArtifacts with base64 data
      const pdfArtifact = result.generatedArtifacts?.find(
        (a) => a.mimeType === 'application/pdf' || a.name.endsWith('.pdf')
      );

      if (pdfArtifact?.base64Data) {
        const raw = window.atob(pdfArtifact.base64Data);
        const uInt8Array = new Uint8Array(raw.length);
        for (let i = 0; i < raw.length; ++i) {
          uInt8Array[i] = raw.charCodeAt(i);
        }
        const blob = new Blob([uInt8Array], { type: 'application/pdf' });
        triggerBlobDownload(blob, `FlowPilot_Report_${safeId}.pdf`);
        return;
      }

      // Fetch from API export endpoint
      const response = await fetch(`/api/missions/${result.missionId}/export/pdf`);
      if (!response.ok) {
        const errJson = await response.json().catch(() => ({}));
        throw new Error(errJson.error || `Server responded with ${response.status}`);
      }

      const blob = await response.blob();
      if (blob.size === 0) {
        throw new Error('Generated PDF file was empty.');
      }
      triggerBlobDownload(blob, `FlowPilot_Report_${safeId}.pdf`);
    } catch (err: any) {
      console.error('Failed to download PDF:', err);
      setDownloadError(`PDF generation error: ${err.message || 'Unable to create PDF file.'}`);
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  const handleDownloadDocx = async () => {
    try {
      setIsDownloadingDocx(true);
      setDownloadError(null);

      // Check if Word artifact exists in generatedArtifacts with base64 data
      const docxArtifact = result.generatedArtifacts?.find(
        (a) => a.name.endsWith('.docx') || a.mimeType?.includes('wordprocessingml')
      );

      if (docxArtifact?.base64Data) {
        const raw = window.atob(docxArtifact.base64Data);
        const uInt8Array = new Uint8Array(raw.length);
        for (let i = 0; i < raw.length; ++i) {
          uInt8Array[i] = raw.charCodeAt(i);
        }
        const blob = new Blob([uInt8Array], {
          type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        });
        triggerBlobDownload(blob, `FlowPilot_Report_${safeId}.docx`);
        return;
      }

      // Fetch from API export endpoint
      const response = await fetch(`/api/missions/${result.missionId}/export/docx`);
      if (!response.ok) {
        const errJson = await response.json().catch(() => ({}));
        throw new Error(errJson.error || `Server responded with ${response.status}`);
      }

      const blob = await response.blob();
      if (blob.size === 0) {
        throw new Error('Generated Word file was empty.');
      }
      triggerBlobDownload(blob, `FlowPilot_Report_${safeId}.docx`);
    } catch (err: any) {
      console.error('Failed to download Word document:', err);
      setDownloadError(`Word export error: ${err.message || 'Unable to create Word document.'}`);
    } finally {
      setIsDownloadingDocx(false);
    }
  };

  const handleDownloadArtifact = (file: WorkspaceFile) => {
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
        const blob = new Blob([uInt8Array], { type: file.mimeType || 'application/octet-stream' });
        triggerBlobDownload(blob, file.name);
        return;
      } catch {
        // Fallback to text
      }
    }

    const blob = new Blob([file.content || ''], { type: file.mimeType || 'text/plain' });
    triggerBlobDownload(blob, file.name);
  };

  const handleDownloadMarkdown = () => {
    const blob = new Blob([reportText], { type: 'text/markdown' });
    triggerBlobDownload(blob, `Final_Report_${safeId}.md`);
  };

  const handleCopyReport = async () => {
    try {
      await navigator.clipboard.writeText(reportText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore copy error
    }
  };

  return (
    <div id="mission-result-view" className="rounded-xl border border-emerald-200 bg-white p-6 space-y-6 shadow-sm">
      {/* Header Banner */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-5">
        <div className="flex items-center gap-3">
          <div className="h-12 w-12 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shadow-xs shrink-0">
            <Award className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-mono font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                MISSION COMPLETED
              </span>
              <span className="text-xs font-mono text-slate-500">
                Executed in {(result.executionStats.executionTimeMs / 1000).toFixed(1)}s
              </span>
            </div>
            <h2 className="text-xl font-bold text-slate-900 mt-1">Autonomous Final Synthesis Report</h2>
          </div>
        </div>

        {/* Validation Score & Download Options */}
        <div className="flex items-center flex-wrap gap-2.5">
          <div className="flex items-center gap-2.5 bg-slate-50 border border-slate-200 px-3.5 py-2 rounded-xl">
            <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
            <div className="text-right">
              <div className="text-[10px] text-slate-500 font-mono uppercase">Validation</div>
              <div className="text-xs font-bold text-emerald-700">
                {result.validationReport.status} ({result.validationReport.checksPassed}/{result.validationReport.totalChecks})
              </div>
            </div>
          </div>

          {/* Download PDF Button */}
          <button
            id="download-pdf-report-btn"
            onClick={handleDownloadPdf}
            disabled={isDownloadingPdf}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-xs transition-colors disabled:opacity-50"
            title="Download Professionally Formatted PDF Document"
          >
            {isDownloadingPdf ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <FileDown className="h-3.5 w-3.5" />
            )}
            <span>Download PDF</span>
          </button>

          {/* Download Word Button */}
          <button
            id="download-word-report-btn"
            onClick={handleDownloadDocx}
            disabled={isDownloadingDocx}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition-colors disabled:opacity-50"
            title="Download Microsoft Word (.docx) Document"
          >
            {isDownloadingDocx ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <FileText className="h-3.5 w-3.5" />
            )}
            <span>Download Word</span>
          </button>

          {/* Secondary Actions: Copy and MD */}
          <div className="flex items-center gap-1.5">
            <button
              id="copy-final-report-btn"
              onClick={handleCopyReport}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-medium transition-colors"
              title="Copy Markdown Report to Clipboard"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>

            <button
              id="download-markdown-report-btn"
              onClick={handleDownloadMarkdown}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-medium transition-colors"
              title="Download Raw Markdown (.md)"
            >
              <Download className="h-3.5 w-3.5" />
              <span>.MD</span>
            </button>
          </div>
        </div>
      </div>

      {/* Download Error Banner if any */}
      {downloadError && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
            <span>{downloadError}</span>
          </div>
          <button
            onClick={() => setDownloadError(null)}
            className="text-xs underline hover:no-underline font-medium"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* View Mode Toggle */}
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
          <button
            id="view-report-mode-btn"
            onClick={() => setViewMode('report')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              viewMode === 'report'
                ? 'bg-white text-blue-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            Full Synthesis Report
          </button>
          <button
            id="view-structured-mode-btn"
            onClick={() => setViewMode('structured')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              viewMode === 'structured'
                ? 'bg-white text-blue-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <TrendingUp className="h-3.5 w-3.5" />
            Key Findings & KPIs
          </button>
        </div>

        <span className="text-[11px] font-mono text-slate-400">
          Source-Grounded Final Deliverable
        </span>
      </div>

      {/* Main Report View */}
      {viewMode === 'report' ? (
        <div className="space-y-4">
          <div className="p-6 rounded-xl bg-slate-50 border border-slate-200">
            <div className="prose prose-slate max-w-none text-slate-800 text-sm leading-relaxed space-y-4">
              <Markdown>{reportText}</Markdown>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Summary Box */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <h3 className="text-xs font-mono uppercase text-blue-700 font-bold flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-blue-600" />
              Executive Summary
            </h3>
            <p className="text-sm text-slate-800 leading-relaxed font-sans">
              {result.summary}
            </p>
          </div>

          {/* Key Findings & Recommendations Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Key Findings */}
            <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-2xs space-y-2.5">
              <h3 className="text-xs font-mono uppercase text-slate-700 font-bold flex items-center gap-1.5">
                <TrendingUp className="h-3.5 w-3.5 text-blue-600" />
                Key Findings & KPIs
              </h3>
              <ul className="space-y-2 text-xs text-slate-700">
                {result.keyFindings.map((finding, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span className="leading-relaxed">{finding}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Recommendations */}
            <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-2xs space-y-2.5">
              <h3 className="text-xs font-mono uppercase text-slate-700 font-bold flex items-center gap-1.5">
                <Zap className="h-3.5 w-3.5 text-amber-600" />
                Strategic Action Items
              </h3>
              <ul className="space-y-2 text-xs text-slate-700">
                {result.recommendations.map((rec, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="h-4 w-4 rounded-full bg-blue-100 text-blue-700 border border-blue-200 flex items-center justify-center text-[10px] font-mono font-bold shrink-0 mt-0.5">
                      {i + 1}
                    </span>
                    <span className="leading-relaxed">{rec}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Generated Artifacts Section */}
      <div className="space-y-3 pt-2">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
            <FileText className="h-3.5 w-3.5 text-blue-600" />
            Generated Deliverables & Documents
          </h3>
          <span className="text-[11px] font-mono text-slate-500 font-semibold">
            {result.generatedArtifacts.length} File(s)
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {result.generatedArtifacts.map((art) => {
            const isPdf = art.name.endsWith('.pdf') || art.mimeType === 'application/pdf';
            const isDocx = art.name.endsWith('.docx') || art.mimeType?.includes('wordprocessingml');

            return (
              <div
                key={art.fileId}
                id={`artifact-card-${art.fileId}`}
                className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3 hover:border-blue-300 transition-all shadow-2xs"
              >
                <div className="flex items-center gap-2.5 truncate">
                  <div className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${
                    isPdf
                      ? 'bg-rose-100 text-rose-700'
                      : isDocx
                      ? 'bg-blue-100 text-blue-700'
                      : 'bg-slate-200 text-slate-700'
                  }`}>
                    {isPdf ? (
                      <FileDown className="h-4 w-4" />
                    ) : (
                      <FileText className="h-4 w-4" />
                    )}
                  </div>
                  <div className="truncate">
                    <div className="text-xs font-bold text-slate-900 truncate">{art.name}</div>
                    <div className="text-[10px] font-mono text-slate-500">
                      {isPdf ? 'PDF Document' : isDocx ? 'Microsoft Word' : art.type} • {(art.sizeBytes / 1024).toFixed(1)} KB
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    id={`preview-artifact-${art.fileId}`}
                    onClick={() => onPreviewFile(art)}
                    className="p-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 hover:text-blue-700 transition-colors"
                    title="Inspect Artifact Content"
                  >
                    <Eye className="h-3.5 w-3.5" />
                  </button>
                  <button
                    id={`download-artifact-${art.fileId}`}
                    onClick={() => handleDownloadArtifact(art)}
                    className="p-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 transition-colors"
                    title="Download File"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
