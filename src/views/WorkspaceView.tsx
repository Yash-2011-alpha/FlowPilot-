import React, { useState } from 'react';
import {
  FolderGit2,
  FileText,
  Upload,
  Download,
  Eye,
  FileSpreadsheet,
  FileCode,
  Image as ImageIcon,
  Search,
  Check,
  Sparkles,
  HelpCircle,
  Loader2
} from 'lucide-react';
import { WorkspaceFile } from '../types';
import { FileViewerModal } from '../components/FileViewerModal';

interface WorkspaceViewProps {
  files: WorkspaceFile[];
  onUploadFile: (name: string, content: string, type: WorkspaceFile['type']) => Promise<void>;
  onRefresh?: () => void;
}

export const WorkspaceView: React.FC<WorkspaceViewProps> = ({ files, onUploadFile, onRefresh }) => {
  const [selectedFile, setSelectedFile] = useState<WorkspaceFile | null>(null);
  const [filterType, setFilterType] = useState<string>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  const handleFileUpload = async (uploadedFiles: FileList | null) => {
    if (!uploadedFiles || uploadedFiles.length === 0) return;
    setIsUploading(true);
    for (let i = 0; i < uploadedFiles.length; i++) {
      const f = uploadedFiles[i];
      const isBinary = f.name.endsWith('.pdf') ||
        f.name.endsWith('.docx') ||
        f.name.endsWith('.jpg') ||
        f.name.endsWith('.jpeg') ||
        f.name.endsWith('.png') ||
        f.name.endsWith('.webp') ||
        f.type.startsWith('image/') ||
        f.type === 'application/pdf';

      if (isBinary) {
        const reader = new FileReader();
        reader.onload = async (e) => {
          const base64Data = e.target?.result as string;
          try {
            await fetch('/api/files/upload', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                name: f.name,
                mimeType: f.type,
                base64Data,
                type: 'UPLOADED',
              }),
            });
            if (onRefresh) onRefresh();
          } catch (err) {
            console.error('Upload failed:', err);
          }
        };
        reader.readAsDataURL(f);
      } else {
        const reader = new FileReader();
        reader.onload = async (e) => {
          const text = e.target?.result as string;
          try {
            await fetch('/api/files/upload', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                name: f.name,
                mimeType: f.type || 'text/plain',
                textContent: text,
                type: 'UPLOADED',
              }),
            });
            if (onRefresh) onRefresh();
          } catch (err) {
            console.error('Upload failed:', err);
          }
        };
        reader.readAsText(f);
      }
    }
    setIsUploading(false);
  };

  const filteredFiles = files.filter((f) => {
    const matchesSearch = f.name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesType = filterType === 'ALL' || f.type === filterType;
    return matchesSearch && matchesType;
  });

  const getFileIcon = (file: WorkspaceFile) => {
    if (file.mimeType.startsWith('image/')) {
      return <ImageIcon className="h-5 w-5 text-blue-500" />;
    }
    if (file.name.endsWith('.csv') || file.type === 'STRUCTURED_DATA') {
      return <FileSpreadsheet className="h-5 w-5 text-emerald-600" />;
    }
    if (file.type === 'GENERATED_REPORT' || file.name.endsWith('.md')) {
      return <FileText className="h-5 w-5 text-cyan-600" />;
    }
    if (file.name.endsWith('.pdf') || file.mimeType.includes('pdf')) {
      return <FileText className="h-5 w-5 text-rose-500" />;
    }
    return <FileCode className="h-5 w-5 text-purple-600" />;
  };

  const handleDownload = (file: WorkspaceFile) => {
    const blob = new Blob([file.extractedText || file.content || ''], { type: file.mimeType || 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <FolderGit2 className="h-5 w-5 text-blue-600" />
            Workspace & Cloud Storage Artifacts
          </h1>
          <p className="text-xs text-slate-500">
            Uploaded homework files (PDF/DOCX/Images/CSV), generated executive reports, and structured datasets
          </p>
        </div>

        {/* Search & Filter */}
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search files..."
              className="bg-white border border-slate-200 text-xs text-slate-800 pl-9 pr-3 py-2 rounded-lg focus:outline-none focus:border-blue-500 w-48 sm:w-64 font-sans shadow-2xs"
            />
          </div>

          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="bg-white border border-slate-200 text-xs text-slate-700 px-3 py-2 rounded-lg focus:outline-none focus:border-blue-500 font-mono shadow-2xs"
          >
            <option value="ALL">All Types</option>
            <option value="GENERATED_REPORT">Generated Reports</option>
            <option value="STRUCTURED_DATA">Structured Datasets</option>
            <option value="UPLOADED">Uploaded Homework & Files</option>
          </select>
        </div>
      </div>

      {/* Upload Dropzone */}
      <div
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => { e.preventDefault(); setDragOver(false); handleFileUpload(e.dataTransfer.files); }}
        className={`border-2 border-dashed rounded-xl p-6 text-center transition-all cursor-pointer ${
          dragOver ? 'border-blue-500 bg-blue-50/50' : 'border-slate-300 hover:border-blue-400 bg-white shadow-2xs'
        }`}
        onClick={() => document.getElementById('workspace-file-input')?.click()}
      >
        <input
          id="workspace-file-input"
          type="file"
          multiple
          accept=".pdf,.docx,.txt,.csv,.tsv,.json,.md,.jpg,.jpeg,.png,.webp"
          className="hidden"
          onChange={(e) => handleFileUpload(e.target.files)}
        />
        {isUploading ? (
          <Loader2 className="h-8 w-8 text-blue-600 mx-auto mb-2 animate-spin" />
        ) : (
          <Upload className="h-8 w-8 text-blue-600 mx-auto mb-2" />
        )}
        <div className="text-sm font-bold text-slate-900">
          {isUploading ? 'Uploading and Extracting File Intelligence...' : 'Upload Homework or Context Files to Cloud Storage'}
        </div>
        <p className="text-xs text-slate-500 mt-1">
          Supports PDF, Word DOCX, Images, CSV datasets, and Text files. Gemini Document Intelligence will auto-extract questions and text.
        </p>
      </div>

      {/* Files Grid */}
      {filteredFiles.length === 0 ? (
        <div className="p-12 text-center border border-slate-200 rounded-xl bg-white text-slate-500 space-y-2 shadow-2xs">
          <FileText className="h-10 w-10 text-slate-400 mx-auto" />
          <div className="text-sm font-bold text-slate-800">No artifacts found</div>
          <p className="text-xs text-slate-500">Run an autonomous mission or upload files to populate workspace.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredFiles.map((file) => (
            <div
              key={file.fileId}
              className="p-4 rounded-xl bg-white border border-slate-200 hover:border-blue-300 transition-all flex flex-col justify-between space-y-3 shadow-2xs"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2 truncate">
                    {getFileIcon(file)}
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 font-semibold uppercase">
                      {file.type}
                    </span>
                  </div>
                  <span className="text-[10px] font-mono text-slate-500">
                    {(file.sizeBytes / 1024).toFixed(1)} KB
                  </span>
                </div>

                <h3 className="text-sm font-bold text-slate-900 truncate" title={file.name}>
                  {file.name}
                </h3>

                {/* Extraction Badge */}
                {file.detectedQuestions && file.detectedQuestions.length > 0 && (
                  <div className="mt-1.5 flex items-center gap-1 text-[11px] text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200 font-medium">
                    <HelpCircle className="h-3 w-3 text-blue-600" />
                    <span>{file.detectedQuestions.length} Question(s) Understood</span>
                  </div>
                )}

                {file.extractedSummary && !file.detectedQuestions?.length && (
                  <p className="text-[11px] text-slate-600 truncate mt-1">
                    {file.extractedSummary}
                  </p>
                )}

                <p className="text-[10px] font-mono text-slate-400 truncate mt-1">
                  {file.storagePath}
                </p>
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="text-[10px] text-slate-500 font-mono">
                  {new Date(file.createdAt).toLocaleDateString()}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setSelectedFile(file)}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-slate-900 transition-colors font-medium text-xs cursor-pointer"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>View</span>
                  </button>
                  <button
                    onClick={() => handleDownload(file)}
                    className="p-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 transition-colors cursor-pointer"
                    title="Download"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal */}
      <FileViewerModal
        file={selectedFile}
        onClose={() => setSelectedFile(null)}
        onFileUpdated={(updated) => {
          setSelectedFile(updated);
          if (onRefresh) onRefresh();
        }}
      />
    </div>
  );
};
