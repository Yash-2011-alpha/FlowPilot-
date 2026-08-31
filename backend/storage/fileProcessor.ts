import fs from 'fs';
import path from 'path';
import mammoth from 'mammoth';
import {
  executeResilientGeneration,
  extractJsonFromResponse,
  PRIMARY_GEMINI_MODEL,
} from '../agents/geminiClient.js';
import { WorkspaceFile } from '../types.js';

export interface FileValidationResult {
  valid: boolean;
  error?: string;
  sanitizedMimeType: string;
  isBinary: boolean;
}

export interface FileExtractionResult {
  status: 'EXTRACTED' | 'FAILED';
  extractedText: string;
  extractedSummary: string;
  extractedData?: any;
  detectedQuestions?: Array<{
    id: number;
    question: string;
    category?: string;
    context?: string;
    expectedFormat?: string;
  }>;
  error?: string;
}

export class FileProcessor {
  private static MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024; // 20 MB

  private static SUPPORTED_MIME_TYPES: Record<string, { isBinary: boolean; category: string }> = {
    // PDF
    'application/pdf': { isBinary: true, category: 'PDF' },
    // Word DOCX
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': {
      isBinary: true,
      category: 'DOCX',
    },
    'application/msword': { isBinary: true, category: 'DOCX' },
    // Images
    'image/jpeg': { isBinary: true, category: 'IMAGE' },
    'image/jpg': { isBinary: true, category: 'IMAGE' },
    'image/png': { isBinary: true, category: 'IMAGE' },
    'image/webp': { isBinary: true, category: 'IMAGE' },
    // Data & Text
    'text/csv': { isBinary: false, category: 'CSV' },
    'text/tab-separated-values': { isBinary: false, category: 'CSV' },
    'text/plain': { isBinary: false, category: 'TEXT' },
    'text/markdown': { isBinary: false, category: 'TEXT' },
    'application/json': { isBinary: false, category: 'JSON' },
    'application/x-yaml': { isBinary: false, category: 'TEXT' },
    'text/yaml': { isBinary: false, category: 'TEXT' },
  };

  /**
   * Validates file size, MIME type, extension, and content structure.
   */
  public static validateFile(params: {
    name: string;
    mimeType?: string;
    sizeBytes?: number;
    base64Data?: string;
    content?: string;
  }): FileValidationResult {
    const ext = path.extname(params.name).toLowerCase();

    // Deduce MIME type from extension if missing or generic
    let mime = params.mimeType || '';
    if (!mime || mime === 'application/octet-stream' || mime === 'text/plain') {
      if (ext === '.pdf') mime = 'application/pdf';
      else if (ext === '.docx') mime = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
      else if (ext === '.doc') mime = 'application/msword';
      else if (ext === '.csv') mime = 'text/csv';
      else if (ext === '.tsv') mime = 'text/tab-separated-values';
      else if (ext === '.json') mime = 'application/json';
      else if (ext === '.png') mime = 'image/png';
      else if (ext === '.jpg' || ext === '.jpeg') mime = 'image/jpeg';
      else if (ext === '.webp') mime = 'image/webp';
      else if (ext === '.md' || ext === '.txt') mime = 'text/plain';
    }

    const typeConfig = this.SUPPORTED_MIME_TYPES[mime];

    if (!typeConfig) {
      // If extension is a known text/document type, allow as plain text
      const allowedExts = ['.pdf', '.docx', '.doc', '.csv', '.tsv', '.json', '.txt', '.md', '.png', '.jpg', '.jpeg', '.webp'];
      if (!allowedExts.includes(ext)) {
        return {
          valid: false,
          error: `Unsupported file format "${ext}". Supported formats: PDF, DOCX, CSV, TXT, MD, JSON, PNG, JPG, JPEG, WEBP.`,
          sanitizedMimeType: mime || 'application/octet-stream',
          isBinary: false,
        };
      }
    }

    // Size limit check
    const size = params.sizeBytes || (params.content ? params.content.length : (params.base64Data ? (params.base64Data.length * 3) / 4 : 0));
    if (size > this.MAX_FILE_SIZE_BYTES) {
      return {
        valid: false,
        error: `File size exceeds the 20MB maximum limit (${(size / (1024 * 1024)).toFixed(1)} MB).`,
        sanitizedMimeType: mime,
        isBinary: typeConfig?.isBinary || false,
      };
    }

    return {
      valid: true,
      sanitizedMimeType: mime || 'text/plain',
      isBinary: typeConfig?.isBinary || false,
    };
  }

  /**
   * End-to-end extraction and understanding pipeline for all supported formats.
   */
  public static async processAndExtract(file: WorkspaceFile): Promise<FileExtractionResult> {
    try {
      const mime = file.mimeType || 'text/plain';
      const name = file.name.toLowerCase();

      // 1. PDF Processing
      if (mime === 'application/pdf' || name.endsWith('.pdf')) {
        return await this.extractPdf(file);
      }

      // 2. DOCX Processing
      if (
        mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
        mime === 'application/msword' ||
        name.endsWith('.docx') ||
        name.endsWith('.doc')
      ) {
        return await this.extractDocx(file);
      }

      // 3. Image (Multimodal Vision) Processing
      if (mime.startsWith('image/') || name.endsWith('.jpg') || name.endsWith('.jpeg') || name.endsWith('.png') || name.endsWith('.webp')) {
        return await this.extractImage(file);
      }

      // 4. CSV & Tabular Data Processing
      if (mime === 'text/csv' || mime === 'text/tab-separated-values' || name.endsWith('.csv') || name.endsWith('.tsv')) {
        return await this.extractCsv(file);
      }

      // 5. JSON & Structured Configurations
      if (mime === 'application/json' || name.endsWith('.json')) {
        return await this.extractJson(file);
      }

      // 6. Default: Text & Markdown
      return await this.extractText(file);
    } catch (err: any) {
      console.error(`[FileProcessor] Extraction error on ${file.name}:`, err);
      return {
        status: 'FAILED',
        extractedText: file.content || '',
        extractedSummary: `Failed to extract content from ${file.name}: ${err.message}`,
        error: err.message || 'Unknown extraction error',
      };
    }
  }

  /**
   * PDF extraction using pdf-parse and multimodal Gemini document understanding.
   */
  private static async extractPdf(file: WorkspaceFile): Promise<FileExtractionResult> {
    let localText = '';

    // Attempt local pdf parsing if buffer available
    if (file.base64Data) {
      try {
        const cleanBase64 = file.base64Data.replace(/^data:application\/pdf;base64,/, '');
        const buffer = Buffer.from(cleanBase64, 'base64');
        
        // Dynamically require or import pdf-parse safely
        try {
          const pdfParseModule: any = await import('pdf-parse');
          const pdfParseFn = pdfParseModule.default || pdfParseModule;
          if (typeof pdfParseFn === 'function') {
            const parsed = await pdfParseFn(buffer);
            localText = parsed.text || '';
          }
        } catch (e) {
          // If pdf-parse import has issues, Gemini multimodal will handle it
        }
      } catch (err) {
        console.warn(`[FileProcessor] pdf-parse notice for ${file.name}:`, err);
      }
    }

    // Use Gemini Multimodal PDF understanding for deep analysis (including math, questions, layout)
    let understanding: {
      summary: string;
      fullText: string;
      questions?: any[];
      structuredData?: any;
    };

    if (file.base64Data) {
      understanding = await this.analyzePdfWithGemini(file.name, file.base64Data, localText);
    } else {
      understanding = await this.analyzeDocumentIntelligence(file.name, localText, 'PDF');
    }

    const finalText = understanding.fullText || localText;

    return {
      status: 'EXTRACTED',
      extractedText: finalText,
      extractedSummary: understanding.summary,
      detectedQuestions: understanding.questions,
      extractedData: understanding.structuredData,
    };
  }

  /**
   * Multimodal Image extraction (JPG, PNG, WEBP) using Gemini Vision OCR & homework solver.
   */
  private static async extractImage(file: WorkspaceFile): Promise<FileExtractionResult> {
    if (!file.base64Data) {
      return {
        status: 'EXTRACTED',
        extractedText: `[Image artifact: ${file.name}]`,
        extractedSummary: `Image file ${file.name} saved in Cloud Storage.`,
      };
    }

    // Extract base64 payload
    const mimeMatch = file.base64Data.match(/^data:(image\/[a-zA-Z+]+);base64,(.+)$/);
    const mimeType = mimeMatch ? mimeMatch[1] : (file.mimeType || 'image/png');
    const cleanBase64 = mimeMatch ? mimeMatch[2] : file.base64Data.replace(/^data:image\/[a-zA-Z]+;base64,/, '');

    const prompt = `You are the Lead Multimodal Document Intelligence Agent in FlowPilot.
Thoroughly examine this image.
1. Transcribe ALL visible text, formulas, technical diagrams, tables, and labels accurately.
2. If this image contains key questions, requirements, or technical specifications:
   - Identify each distinct query or requirement.
   - Transcribe the exact question statement, parameters, and constraints.
3. If this image is a chart, screenshot, or diagram:
   - Describe all visual trends, axes, data points, and legends.

Return strictly JSON with the format:
{
  "summary": "2-3 sentence overview of what the image depicts",
  "transcribedText": "full verbatim transcription of all text and equations",
  "documentType": "Technical Diagram | Chart | Screenshot | Document | General Image",
  "detectedQuestions": [
    {
      "id": 1,
      "question": "Full transcribed question or requirement statement",
      "category": "Analysis | Technical | Operational | General",
      "context": "Any given variables or diagram notes"
    }
  ],
  "visualEntities": ["diagram", "chart", "table"]
}`;

    const fallback = {
      summary: `Image "${file.name}" ingested into workspace.`,
      transcribedText: `Visual document: ${file.name}`,
      documentType: 'General Image',
      detectedQuestions: [],
      visualEntities: ['image'],
    };

    const res = await executeResilientGeneration({
      contents: [
        {
          role: 'user',
          parts: [
            {
              inlineData: {
                mimeType,
                data: cleanBase64,
              },
            },
            {
              text: prompt,
            },
          ],
        },
      ],
      config: {
        responseMimeType: 'application/json',
      },
    });

    const parsed = res?.text ? extractJsonFromResponse(res.text, fallback) : fallback;

    return {
      status: 'EXTRACTED',
      extractedText: parsed.transcribedText || `[Image: ${file.name}]`,
      extractedSummary: parsed.summary,
      detectedQuestions: parsed.detectedQuestions,
      extractedData: {
        visualEntities: parsed.visualEntities,
        documentType: parsed.documentType,
      },
    };
  }

  /**
   * Word DOCX extraction using mammoth and Gemini intelligence.
   */
  private static async extractDocx(file: WorkspaceFile): Promise<FileExtractionResult> {
    let rawText = '';

    if (file.base64Data) {
      try {
        const cleanBase64 = file.base64Data.replace(/^data:application\/[a-zA-Z.-]+;base64,/, '');
        const buffer = Buffer.from(cleanBase64, 'base64');
        const result = await mammoth.extractRawText({ buffer });
        rawText = result.value || '';
      } catch (err) {
        console.warn(`[FileProcessor] Mammoth extraction note for ${file.name}:`, err);
      }
    } else if (file.content) {
      rawText = file.content;
    }

    const understanding = await this.analyzeDocumentIntelligence(file.name, rawText, 'Word DOCX');

    return {
      status: 'EXTRACTED',
      extractedText: rawText || understanding.fullText || `[DOCX Document: ${file.name}]`,
      extractedSummary: understanding.summary,
      detectedQuestions: understanding.questions,
      extractedData: understanding.structuredData,
    };
  }

  /**
   * CSV extraction: parsing rows, columns, headers, anomalies, and statistics.
   */
  private static async extractCsv(file: WorkspaceFile): Promise<FileExtractionResult> {
    const rawContent = file.content || (file.base64Data ? Buffer.from(file.base64Data.split(',')[1] || file.base64Data, 'base64').toString('utf-8') : '');

    const lines = rawContent.trim().split('\n').filter((l) => l.trim().length > 0);
    if (lines.length === 0) {
      return {
        status: 'EXTRACTED',
        extractedText: rawContent,
        extractedSummary: `Empty CSV file: ${file.name}`,
        extractedData: { rowCount: 0, columns: [] },
      };
    }

    const headers = lines[0].split(',').map((h) => h.trim().replace(/^"|"$/g, ''));
    const rowCount = lines.length - 1;

    // Parse sample rows for profiling
    const sampleRows = lines.slice(1, 11).map((line) => {
      const vals = line.split(',').map((v) => v.trim().replace(/^"|"$/g, ''));
      const obj: Record<string, any> = {};
      headers.forEach((h, idx) => {
        obj[h] = vals[idx] !== undefined ? vals[idx] : '';
      });
      return obj;
    });

    const summary = `CSV dataset "${file.name}" with ${rowCount} records across ${headers.length} columns: [${headers.join(', ')}].`;

    return {
      status: 'EXTRACTED',
      extractedText: rawContent,
      extractedSummary: summary,
      extractedData: {
        rowCount,
        columnCount: headers.length,
        columns: headers,
        sampleRows,
      },
    };
  }

  /**
   * JSON dataset extraction.
   */
  private static async extractJson(file: WorkspaceFile): Promise<FileExtractionResult> {
    const raw = file.content || '';
    let parsed: any = null;
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = null;
    }

    const isArray = Array.isArray(parsed);
    const count = isArray ? parsed.length : (parsed ? Object.keys(parsed).length : 0);
    const summary = `JSON data file "${file.name}" containing ${isArray ? `${count} records` : `${count} root keys`}.`;

    return {
      status: 'EXTRACTED',
      extractedText: raw,
      extractedSummary: summary,
      extractedData: {
        isArray,
        recordCount: count,
        structure: isArray && parsed.length > 0 ? Object.keys(parsed[0]) : (parsed ? Object.keys(parsed) : []),
      },
    };
  }

  /**
   * Plain text and Markdown extraction.
   */
  private static async extractText(file: WorkspaceFile): Promise<FileExtractionResult> {
    const raw = file.content || '';
    const lines = raw.split('\n');

    // Run intelligence extraction to check for structured questions/requirements
    const understanding = await this.analyzeDocumentIntelligence(file.name, raw, 'Text');

    return {
      status: 'EXTRACTED',
      extractedText: raw,
      extractedSummary: understanding.summary || `Text file "${file.name}" containing ${lines.length} lines (${raw.length} characters).`,
      detectedQuestions: understanding.questions,
      extractedData: {
        lineCount: lines.length,
        charCount: raw.length,
        ...understanding.structuredData,
      },
    };
  }

  /**
   * Gemini Multimodal PDF analysis.
   */
  private static async analyzePdfWithGemini(
    fileName: string,
    base64Data: string,
    extractedLocalText?: string
  ): Promise<{
    summary: string;
    fullText: string;
    questions?: any[];
    structuredData?: any;
  }> {
    const cleanBase64 = base64Data.replace(/^data:application\/pdf;base64,/, '');

    const prompt = `You are the Lead Document Intelligence Agent in FlowPilot.
Thoroughly analyze this PDF document "${fileName}".
1. Extract and transcribe all usable text, structural headers, formulas, instructions, and data tables.
2. If this document outlines research questions, operational requirements, business objectives, or key specifications:
   - Identify every distinct question or requirement item.
   - Extract the full statement, formulas, given parameters, and expected format.
3. Provide a clear executive summary of the document.

Return strictly JSON with keys:
{
  "summary": "concise overview of document purpose and contents",
  "fullText": "complete extracted text representation of the document",
  "documentType": "Research Document | Technical Spec | Business Report | Operations Guide | General Document",
  "detectedQuestions": [
    {
      "id": 1,
      "question": "Full requirement or inquiry statement with parameters and constraints",
      "category": "Research | Engineering | Operations | Financial | General",
      "context": "Given constraints or notes"
    }
  ],
  "keyTopics": ["topic1", "topic2"]
}`;

    const fallback = {
      summary: `PDF document "${fileName}" successfully extracted into workspace.`,
      fullText: extractedLocalText || `Content extracted from ${fileName}.`,
      documentType: 'General Document',
      detectedQuestions: [],
      keyTopics: ['General Document'],
    };

    const res = await executeResilientGeneration({
      contents: [
        {
          role: 'user',
          parts: [
            {
              inlineData: {
                mimeType: 'application/pdf',
                data: cleanBase64,
              },
            },
            {
              text: prompt,
            },
          ],
        },
      ],
      config: {
        responseMimeType: 'application/json',
      },
    });

    const parsed = res?.text ? extractJsonFromResponse(res.text, fallback) : fallback;

    return {
      summary: parsed.summary || fallback.summary,
      fullText: parsed.fullText || extractedLocalText || fallback.fullText,
      questions: parsed.detectedQuestions,
      structuredData: {
        documentType: parsed.documentType,
        keyTopics: parsed.keyTopics,
      },
    };
  }

  /**
   * General document intelligence analyzer for text and docx files.
   */
  private static async analyzeDocumentIntelligence(
    fileName: string,
    textContent: string,
    fileType: string
  ): Promise<{
    summary: string;
    fullText: string;
    questions?: any[];
    structuredData?: any;
  }> {
    const preview = textContent.substring(0, 4000);

    const prompt = `Analyze this ${fileType} document "${fileName}".
Identify key research questions, business requirements, data specifications, and core sections.

Document Content Preview:
"""
${preview}
"""

Return strictly JSON with format:
{
  "summary": "2-sentence summary of document contents",
  "documentType": "Technical Document | Research Paper | Specification | Report | General",
  "detectedQuestions": [
    {
      "id": 1,
      "question": "Full verbatim question or requirement text",
      "category": "Analysis | Technical | Operational | General",
      "context": "Context or given data"
    }
  ],
  "mainSections": ["Section 1", "Section 2"]
}`;

    const fallback = {
      summary: `${fileType} file "${fileName}" indexed with ${textContent.length} characters.`,
      fullText: textContent,
      documentType: 'General Document',
      detectedQuestions: [],
      mainSections: [],
    };

    const res = await executeResilientGeneration({
      contents: prompt,
      config: { responseMimeType: 'application/json' },
    });

    if (res?.text) {
      const parsed = extractJsonFromResponse(res.text, fallback);
      return {
        summary: parsed.summary || fallback.summary,
        fullText: textContent,
        questions: parsed.detectedQuestions,
        structuredData: {
          documentType: parsed.documentType,
          sections: parsed.mainSections,
        },
      };
    }

    return fallback;
  }
}
