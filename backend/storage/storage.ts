import fs from 'fs';
import path from 'path';
import { WorkspaceFile } from '../types.js';
import { firestoreStore } from '../firestore/store.js';
import { FileProcessor } from './fileProcessor.js';

class CloudStorageService {
  private storageDir: string;

  constructor() {
    this.storageDir = path.join(process.cwd(), '.taskpilot_storage');
    if (!fs.existsSync(this.storageDir)) {
      try {
        fs.mkdirSync(this.storageDir, { recursive: true });
      } catch (e) {
        console.warn('Storage dir creation warning:', e);
      }
    }
  }

  /**
   * Saves a file artifact (text or binary), persists to disk/Firestore, and executes extraction.
   */
  public async saveAndProcessFile(params: {
    missionId?: string;
    name: string;
    type?: WorkspaceFile['type'];
    mimeType?: string;
    content?: string;
    base64Data?: string;
  }): Promise<WorkspaceFile> {
    const fileId = `file-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const sanitizedName = params.name.replace(/[^a-zA-Z0-9_.-]/g, '_');
    const localFilePath = path.join(this.storageDir, `${fileId}_${sanitizedName}`);

    // Validation
    const validation = FileProcessor.validateFile({
      name: params.name,
      mimeType: params.mimeType,
      base64Data: params.base64Data,
      content: params.content,
    });

    if (!validation.valid) {
      throw new Error(validation.error || 'Invalid file uploaded.');
    }

    const finalMime = validation.sanitizedMimeType;
    let sizeBytes = 0;

    if (params.base64Data) {
      const cleanBase64 = params.base64Data.replace(/^data:[a-zA-Z0-9/.-]+;base64,/, '');
      const buffer = Buffer.from(cleanBase64, 'base64');
      sizeBytes = buffer.length;
      try {
        fs.writeFileSync(localFilePath, buffer);
      } catch (e) {
        console.warn('Failed to write binary file to disk:', e);
      }
    } else if (params.content !== undefined) {
      sizeBytes = Buffer.byteLength(params.content, 'utf-8');
      try {
        fs.writeFileSync(localFilePath, params.content, 'utf-8');
      } catch (e) {
        console.warn('Failed to write text file to disk:', e);
      }
    }

    const fileMeta: WorkspaceFile = {
      fileId,
      missionId: params.missionId,
      name: params.name,
      type: params.type || 'UPLOADED',
      mimeType: finalMime,
      sizeBytes,
      storagePath: `gs://taskpilot-artifacts/${params.missionId || 'general'}/${sanitizedName}`,
      content: params.content,
      base64Data: params.base64Data,
      previewUrl: params.base64Data && finalMime.startsWith('image/')
        ? (params.base64Data.startsWith('data:') ? params.base64Data : `data:${finalMime};base64,${params.base64Data}`)
        : undefined,
      extractionStatus: 'PENDING',
      createdAt: new Date().toISOString(),
    };

    // Save initial record to Firestore
    firestoreStore.saveFile(fileMeta);

    // Run extraction & understanding asynchronously/immediately
    try {
      const extraction = await FileProcessor.processAndExtract(fileMeta);
      fileMeta.extractionStatus = extraction.status;
      fileMeta.extractedText = extraction.extractedText;
      fileMeta.extractedSummary = extraction.extractedSummary;
      fileMeta.detectedQuestions = extraction.detectedQuestions;
      fileMeta.extractedData = extraction.extractedData;
      if (extraction.error) {
        fileMeta.extractionError = extraction.error;
      }
      firestoreStore.saveFile(fileMeta);
    } catch (err: any) {
      console.error(`[CloudStorageService] Extraction failed for file ${fileId}:`, err);
      fileMeta.extractionStatus = 'FAILED';
      fileMeta.extractionError = err.message || String(err);
      firestoreStore.saveFile(fileMeta);
    }

    return fileMeta;
  }

  /**
   * Synchronous / helper artifact saver (e.g. for generated reports from agents)
   */
  public saveArtifact(params: {
    missionId?: string;
    name: string;
    type: WorkspaceFile['type'];
    mimeType: string;
    content?: string;
    base64Data?: string;
    buffer?: Buffer;
  }): WorkspaceFile {
    const fileId = `file-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const sanitizedName = params.name.replace(/[^a-zA-Z0-9_.-]/g, '_');
    const localFilePath = path.join(this.storageDir, `${fileId}_${sanitizedName}`);

    let sizeBytes = 0;
    let base64 = params.base64Data;

    if (params.buffer) {
      sizeBytes = params.buffer.length;
      base64 = params.buffer.toString('base64');
      try {
        fs.writeFileSync(localFilePath, params.buffer);
      } catch (e) {
        console.warn('Failed to write binary artifact to disk:', e);
      }
    } else if (params.base64Data) {
      const cleanBase64 = params.base64Data.replace(/^data:[a-zA-Z0-9/.-]+;base64,/, '');
      const buf = Buffer.from(cleanBase64, 'base64');
      sizeBytes = buf.length;
      try {
        fs.writeFileSync(localFilePath, buf);
      } catch (e) {
        console.warn('Failed to write base64 artifact to disk:', e);
      }
    } else if (params.content !== undefined) {
      sizeBytes = Buffer.byteLength(params.content, 'utf-8');
      try {
        fs.writeFileSync(localFilePath, params.content, 'utf-8');
      } catch (e) {
        console.warn('Failed to write artifact to disk:', e);
      }
    }

    const fileMeta: WorkspaceFile = {
      fileId,
      missionId: params.missionId,
      name: params.name,
      type: params.type,
      mimeType: params.mimeType,
      sizeBytes,
      storagePath: `gs://taskpilot-artifacts/${params.missionId || 'general'}/${sanitizedName}`,
      content: params.content,
      base64Data: base64,
      extractedText: params.content || (params.name.endsWith('.pdf') ? `[Binary PDF Document: ${params.name}]` : params.name.endsWith('.docx') ? `[Binary Microsoft Word Document: ${params.name}]` : undefined),
      extractionStatus: 'EXTRACTED',
      createdAt: new Date().toISOString(),
    };

    firestoreStore.saveFile(fileMeta);
    return fileMeta;
  }

  public getArtifactContent(fileId: string): string | null {
    const fileMeta = firestoreStore.getFile(fileId);
    if (!fileMeta) return null;
    if (fileMeta.content) return fileMeta.content;
    if (fileMeta.extractedText) return fileMeta.extractedText;

    // Check disk
    const sanitizedName = fileMeta.name.replace(/[^a-zA-Z0-9_.-]/g, '_');
    const localFilePath = path.join(this.storageDir, `${fileId}_${sanitizedName}`);
    if (fs.existsSync(localFilePath)) {
      return fs.readFileSync(localFilePath, 'utf-8');
    }
    return null;
  }
}

export const cloudStorageService = new CloudStorageService();
