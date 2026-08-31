export interface ParsedTable {
  headers: string[];
  alignments: ('left' | 'right' | 'center')[];
  rows: string[][];
}

export interface ParsedReportSection {
  title: string;
  type: 'summary' | 'keyFindings' | 'directAnswers' | 'trends' | 'anomalies' | 'recommendations' | 'validation' | 'general';
  paragraphs: string[];
  bullets: string[];
  numberedList: string[];
  callouts: Array<{ title?: string; highlight: string; details?: string }>;
  tables: ParsedTable[];
}

export interface FormattedReportStructure {
  title: string;
  subtitle?: string;
  executiveSummary: string;
  sections: ParsedReportSection[];
  keyFindings: string[];
  directAnswers: Array<{ question?: string; answer: string; details?: string }>;
  trends: string[];
  anomalies: string[];
  recommendations: string[];
  validationNotes: string[];
  validationStatus: 'PASSED' | 'WARNINGS' | 'FAILED';
  allTables: ParsedTable[];
}

export class ReportFormatter {
  /**
   * Parses raw markdown and validated findings into a normalized structured report
   */
  public static parseMarkdownReport(params: {
    title?: string;
    markdown: string;
    keyFindings?: string[];
    recommendations?: string[];
    validationStatus?: 'PASSED' | 'WARNINGS' | 'FAILED';
    validationNotes?: string[];
  }): FormattedReportStructure {
    const lines = params.markdown.split(/\r?\n/);
    let reportTitle = params.title || 'Executive Final Report';

    const sections: ParsedReportSection[] = [];
    let currentSection: ParsedReportSection = {
      title: 'Overview',
      type: 'general',
      paragraphs: [],
      bullets: [],
      numberedList: [],
      callouts: [],
      tables: [],
    };

    let tableBuffer: string[] = [];

    const flushTable = () => {
      if (tableBuffer.length >= 2) {
        const parsed = this.parseMarkdownTable(tableBuffer);
        if (parsed && parsed.headers.length > 0 && parsed.rows.length > 0) {
          currentSection.tables.push(parsed);
        }
      }
      tableBuffer = [];
    };

    const flushSection = () => {
      flushTable();
      if (
        currentSection.paragraphs.length > 0 ||
        currentSection.bullets.length > 0 ||
        currentSection.numberedList.length > 0 ||
        currentSection.callouts.length > 0 ||
        currentSection.tables.length > 0
      ) {
        sections.push(currentSection);
      }
    };

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();

      // Check if table row
      if (line.startsWith('|') && line.endsWith('|')) {
        tableBuffer.push(line);
        continue;
      } else if (tableBuffer.length > 0) {
        flushTable();
      }

      if (!line) {
        continue;
      }

      // Title H1
      if (line.startsWith('# ') && !line.startsWith('## ')) {
        const extracted = line.replace(/^#\s+/, '').trim();
        if (extracted && extracted !== 'Final Report') {
          reportTitle = extracted;
        }
        continue;
      }

      // Section H2
      if (line.startsWith('## ')) {
        flushSection();
        const sectionHeader = line.replace(/^##\s+/, '').trim();
        const type = this.categorizeSection(sectionHeader);
        currentSection = {
          title: sectionHeader,
          type,
          paragraphs: [],
          bullets: [],
          numberedList: [],
          callouts: [],
          tables: [],
        };
        continue;
      }

      // Subsection H3 (Callouts or question answers)
      if (line.startsWith('### ')) {
        const subHeader = line.replace(/^###\s+/, '').trim();
        // Look ahead for bold highlight answer
        let nextHighlight = '';
        if (i + 1 < lines.length && lines[i + 1].trim().startsWith('**')) {
          nextHighlight = lines[i + 1].trim().replace(/^\*\*/, '').replace(/\*\*$/, '').trim();
          i++; // skip next line
        }
        currentSection.callouts.push({
          title: subHeader,
          highlight: nextHighlight || subHeader,
        });
        continue;
      }

      // Numbered list item
      if (/^\d+[\.\)]\s+/.test(line)) {
        const text = line.replace(/^\d+[\.\)]\s+/, '').trim();
        currentSection.numberedList.push(this.cleanMarkdownFormatting(text));
        continue;
      }

      // Bullet item
      if (line.startsWith('- ') || line.startsWith('* ')) {
        const text = line.replace(/^[-*]\s+/, '').trim();
        currentSection.bullets.push(this.cleanMarkdownFormatting(text));
        continue;
      }

      // Bold highlight standalone line
      if (line.startsWith('**') && line.endsWith('**') && line.length < 200) {
        const hl = line.replace(/^\*\*/, '').replace(/\*\*$/, '').trim();
        currentSection.callouts.push({ highlight: hl });
        continue;
      }

      // Regular paragraph
      currentSection.paragraphs.push(this.cleanMarkdownFormatting(line));
    }

    flushSection();

    // Extract structured sections
    const summarySec = sections.find((s) => s.type === 'summary');
    const keyFindingsSec = sections.find((s) => s.type === 'keyFindings');
    const directAnswersSec = sections.find((s) => s.type === 'directAnswers');
    const trendsSec = sections.find((s) => s.type === 'trends');
    const anomaliesSec = sections.find((s) => s.type === 'anomalies');
    const recsSec = sections.find((s) => s.type === 'recommendations');
    const validationSec = sections.find((s) => s.type === 'validation');

    const allTables: ParsedTable[] = [];
    sections.forEach((s) => allTables.push(...s.tables));

    const executiveSummary =
      summarySec?.paragraphs.join('\n\n') ||
      (sections.length > 0 && sections[0].paragraphs.length > 0 ? sections[0].paragraphs[0] : '');

    const keyFindings =
      params.keyFindings && params.keyFindings.length > 0
        ? params.keyFindings
        : keyFindingsSec?.bullets && keyFindingsSec.bullets.length > 0
        ? keyFindingsSec.bullets
        : [];

    const recommendations =
      params.recommendations && params.recommendations.length > 0
        ? params.recommendations
        : recsSec?.numberedList && recsSec.numberedList.length > 0
        ? recsSec.numberedList
        : recsSec?.bullets || [];

    const directAnswers: Array<{ question?: string; answer: string; details?: string }> = [];
    if (directAnswersSec) {
      directAnswersSec.callouts.forEach((c) => {
        directAnswers.push({
          question: c.title,
          answer: c.highlight,
          details: c.details,
        });
      });
      directAnswersSec.paragraphs.forEach((p) => {
        directAnswers.push({ answer: p });
      });
    }

    return {
      title: reportTitle,
      subtitle: 'Authoritative Multi-Agent Executive Synthesis',
      executiveSummary,
      sections,
      keyFindings,
      directAnswers,
      trends: trendsSec?.bullets || [],
      anomalies: anomaliesSec?.bullets || [],
      recommendations,
      validationNotes: params.validationNotes || validationSec?.bullets || [],
      validationStatus: params.validationStatus || 'PASSED',
      allTables,
    };
  }

  private static categorizeSection(header: string): ParsedReportSection['type'] {
    const h = header.toLowerCase();
    if (h.includes('summary') || h.includes('overview') || h.includes('executive')) return 'summary';
    if (h.includes('key finding') || h.includes('findings')) return 'keyFindings';
    if (h.includes('direct answer') || h.includes('question') || h.includes('inquir')) return 'directAnswers';
    if (h.includes('trend') || h.includes('pattern') || h.includes('performance')) return 'trends';
    if (h.includes('anomal') || h.includes('outlier') || h.includes('observation')) return 'anomalies';
    if (h.includes('recommend') || h.includes('action') || h.includes('next step')) return 'recommendations';
    if (h.includes('validat') || h.includes('audit') || h.includes('integrity')) return 'validation';
    return 'general';
  }

  public static parseMarkdownTable(lines: string[]): ParsedTable | null {
    if (lines.length < 2) return null;

    const parseRow = (line: string): string[] => {
      const trimmed = line.replace(/^\|/, '').replace(/\|$/, '');
      return trimmed.split('|').map((c) => c.trim());
    };

    const headers = parseRow(lines[0]);
    const separatorRow = parseRow(lines[1]);

    if (headers.length === 0) return null;

    // Detect alignments
    const alignments: ('left' | 'right' | 'center')[] = separatorRow.map((sep) => {
      const s = sep.trim();
      if (s.startsWith(':') && s.endsWith(':')) return 'center';
      if (s.endsWith(':')) return 'right';
      return 'left';
    });

    // Ensure alignments array matches headers length
    while (alignments.length < headers.length) {
      alignments.push('left');
    }

    const rows: string[][] = [];
    for (let i = 2; i < lines.length; i++) {
      const rowCells = parseRow(lines[i]);
      if (rowCells.length > 0 && rowCells.some((c) => c.length > 0)) {
        // Pad or truncate to match header length
        const rowPadded: string[] = [];
        for (let j = 0; j < headers.length; j++) {
          rowPadded.push(rowCells[j] !== undefined ? rowCells[j] : '');
        }
        rows.push(rowPadded);
      }
    }

    return {
      headers,
      alignments,
      rows,
    };
  }

  private static cleanMarkdownFormatting(text: string): string {
    return text
      .replace(/\*\*([^*]+)\*\*/g, '$1') // remove bold asterisks for clean text extract
      .replace(/`([^`]+)`/g, '$1') // remove backticks
      .trim();
  }
}
