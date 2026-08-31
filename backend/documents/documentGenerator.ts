import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  Table,
  TableRow,
  TableCell,
  HeadingLevel,
  AlignmentType,
  WidthType,
  BorderStyle,
  Header,
  Footer,
  PageNumber,
  ShadingType,
  PageOrientation,
  ISectionOptions,
} from 'docx';
import { FormattedReportStructure, ReportFormatter } from './reportFormatter.js';
import { cloudStorageService } from '../storage/storage.js';
import { firestoreStore } from '../firestore/store.js';
import { MissionValidationReport, WorkspaceFile } from '../types.js';

export interface DocumentGenerationResult {
  pdfArtifact: WorkspaceFile;
  docxArtifact: WorkspaceFile;
  pdfBuffer: Buffer;
  docxBuffer: Buffer;
}

export class DocumentGenerator {
  /**
   * Generates both PDF and DOCX binary buffers and persists them as downloadable artifacts
   */
  public static async generateReportDocuments(params: {
    missionId: string;
    missionTitle?: string;
    missionGoal: string;
    finalReportMarkdown: string;
    keyFindings?: string[];
    recommendations?: string[];
    validationReport?: MissionValidationReport;
    structuredData?: any;
  }): Promise<DocumentGenerationResult> {
    const formatted = ReportFormatter.parseMarkdownReport({
      title: params.missionTitle || params.missionGoal,
      markdown: params.finalReportMarkdown,
      keyFindings: params.keyFindings,
      recommendations: params.recommendations,
      validationStatus: params.validationReport?.status || 'PASSED',
      validationNotes: params.validationReport?.notes || [],
    });

    const pdfBuffer = this.generatePdfBuffer(formatted);
    const docxBuffer = await this.generateDocxBuffer(formatted);

    const safeId = params.missionId.slice(-6);

    // Persist PDF artifact
    const pdfArtifact = cloudStorageService.saveArtifact({
      missionId: params.missionId,
      name: `FINAL_REPORT_${safeId}.pdf`,
      type: 'GENERATED_REPORT',
      mimeType: 'application/pdf',
      base64Data: pdfBuffer.toString('base64'),
    });

    // Persist DOCX artifact
    const docxArtifact = cloudStorageService.saveArtifact({
      missionId: params.missionId,
      name: `FINAL_REPORT_${safeId}.docx`,
      type: 'GENERATED_REPORT',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      base64Data: docxBuffer.toString('base64'),
    });

    return {
      pdfArtifact,
      docxArtifact,
      pdfBuffer,
      docxBuffer,
    };
  }

  /**
   * Generates a high-fidelity, professional executive PDF
   */
  public static generatePdfBuffer(report: FormattedReportStructure): Buffer {
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'pt',
      format: 'a4',
    });

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 44;
    const contentWidth = pageWidth - margin * 2;
    let y = margin;

    const checkPageBreak = (neededHeight: number) => {
      if (y + neededHeight > pageHeight - 50) {
        doc.addPage();
        y = margin + 15;
      }
    };

    // 1. Top Decorative Brand Accent Bar
    doc.setFillColor(30, 41, 59); // Slate 800
    doc.rect(margin, y, contentWidth, 3, 'F');
    y += 14;

    // 2. Document Super-title Badge
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(37, 99, 235); // Blue 600
    doc.text('FLOWPILOT EXECUTIVE BRIEF', margin, y);
    y += 16;

    // 3. Document Main Title
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.setTextColor(15, 23, 42); // Slate 900
    const titleLines = doc.splitTextToSize(report.title || 'Executive Report', contentWidth);
    doc.text(titleLines, margin, y);
    y += titleLines.length * 22 + 4;

    // Divider line
    doc.setDrawColor(226, 232, 240); // Slate 200
    doc.setLineWidth(0.75);
    doc.line(margin, y, margin + contentWidth, y);
    y += 16;

    // Helper for Section Headings
    const renderSectionHeader = (title: string) => {
      checkPageBreak(38);
      y += 6;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12.5);
      doc.setTextColor(30, 41, 59); // Slate 800
      doc.text(title, margin, y);
      y += 4;
      doc.setDrawColor(203, 213, 225); // Slate 300
      doc.setLineWidth(0.5);
      doc.line(margin, y, margin + contentWidth, y);
      y += 14;
    };

    // Helper for Paragraph Text
    const renderParagraph = (text: string) => {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(51, 65, 85); // Slate 700
      const lines = doc.splitTextToSize(text, contentWidth);
      checkPageBreak(lines.length * 13 + 6);
      doc.text(lines, margin, y);
      y += lines.length * 13 + 8;
    };

    // Helper for Table Rendering
    const renderTable = (headers: string[], alignments: ('left' | 'right' | 'center')[], rows: string[][]) => {
      checkPageBreak(60);

      const colStyles: Record<number, any> = {};
      alignments.forEach((align, idx) => {
        colStyles[idx] = { halign: align };
      });

      autoTable(doc, {
        startY: y,
        head: [headers],
        body: rows,
        margin: { left: margin, right: margin },
        theme: 'grid',
        headStyles: {
          fillColor: [30, 41, 59],
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          fontSize: 9,
          cellPadding: 5.5,
        },
        alternateRowStyles: {
          fillColor: [248, 250, 252],
        },
        bodyStyles: {
          font: 'helvetica',
          fontSize: 8.5,
          textColor: [51, 65, 85],
          cellPadding: 5,
        },
        columnStyles: colStyles,
        tableLineColor: [226, 232, 240],
        tableLineWidth: 0.5,
      });

      const finalY = (doc as any).lastAutoTable?.finalY;
      y = (finalY ? finalY : y + 60) + 14;
    };

    // 4. Executive Summary
    if (report.executiveSummary) {
      renderSectionHeader('Executive Summary');
      renderParagraph(report.executiveSummary);
    }

    // 5. Key Findings
    if (report.keyFindings && report.keyFindings.length > 0) {
      renderSectionHeader('Key Findings');
      report.keyFindings.forEach((kf) => {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.5);
        doc.setTextColor(51, 65, 85);
        const bulletText = `•  ${kf}`;
        const lines = doc.splitTextToSize(bulletText, contentWidth - 10);
        checkPageBreak(lines.length * 13 + 4);
        doc.text(lines, margin + 4, y);
        y += lines.length * 13 + 5;
      });
      y += 6;
    }

    // 6. Direct Answers
    if (report.directAnswers && report.directAnswers.length > 0) {
      renderSectionHeader('Direct Answers');
      report.directAnswers.forEach((da) => {
        const textToDisplay = da.question ? `${da.question}\n${da.answer}` : da.answer;
        const lines = doc.splitTextToSize(textToDisplay, contentWidth - 24);
        const cardHeight = Math.max(34, lines.length * 14 + 14);

        checkPageBreak(cardHeight + 10);

        // Callout card background
        doc.setFillColor(248, 250, 252);
        doc.roundedRect(margin, y, contentWidth, cardHeight, 4, 4, 'F');

        // Blue left accent bar
        doc.setFillColor(37, 99, 235);
        doc.roundedRect(margin, y, 3.5, cardHeight, 1, 1, 'F');

        // Answer text
        let textY = y + 14;
        if (da.question) {
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(9);
          doc.setTextColor(71, 85, 105);
          doc.text(da.question, margin + 12, textY);
          textY += 12;
        }

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.5);
        doc.setTextColor(15, 23, 42);
        const ansLines = doc.splitTextToSize(da.answer, contentWidth - 24);
        doc.text(ansLines, margin + 12, textY);

        y += cardHeight + 10;
      });
    }

    // 7. Render Parsed Sections & Tables
    report.sections.forEach((sec) => {
      if (sec.type === 'summary' || sec.type === 'keyFindings' || sec.type === 'directAnswers') {
        // Already handled specifically
        return;
      }

      if (sec.type === 'validation') {
        // Handled at the end
        return;
      }

      renderSectionHeader(sec.title);

      sec.paragraphs.forEach((p) => renderParagraph(p));

      sec.bullets.forEach((b) => {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.5);
        doc.setTextColor(51, 65, 85);
        const lines = doc.splitTextToSize(`•  ${b}`, contentWidth - 10);
        checkPageBreak(lines.length * 13 + 4);
        doc.text(lines, margin + 4, y);
        y += lines.length * 13 + 5;
      });

      sec.numberedList.forEach((n, idx) => {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.5);
        doc.setTextColor(51, 65, 85);
        const lines = doc.splitTextToSize(`${idx + 1}.  ${n}`, contentWidth - 10);
        checkPageBreak(lines.length * 13 + 4);
        doc.text(lines, margin + 4, y);
        y += lines.length * 13 + 5;
      });

      sec.tables.forEach((t) => {
        renderTable(t.headers, t.alignments, t.rows);
      });
    });

    // 8. Recommendations (if not rendered above)
    const recsRendered = report.sections.some((s) => s.type === 'recommendations');
    if (!recsRendered && report.recommendations && report.recommendations.length > 0) {
      renderSectionHeader('Recommendations');
      report.recommendations.forEach((r, idx) => {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.5);
        doc.setTextColor(51, 65, 85);
        const lines = doc.splitTextToSize(`${idx + 1}.  ${r}`, contentWidth - 10);
        checkPageBreak(lines.length * 13 + 4);
        doc.text(lines, margin + 4, y);
        y += lines.length * 13 + 5;
      });
      y += 6;
    }

    // 9. Validation
    renderSectionHeader('Validation');
    checkPageBreak(35);

    // Validation Status Badge
    const isPassed = report.validationStatus === 'PASSED';
    doc.setFillColor(isPassed ? 240 : 254, isPassed ? 253 : 243, isPassed ? 244 : 199);
    doc.roundedRect(margin, y, 75, 18, 3, 3, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(isPassed ? 22 : 180, isPassed ? 101 : 83, isPassed ? 52 : 9);
    doc.text(`STATUS: ${report.validationStatus}`, margin + 8, y + 12);
    y += 26;

    if (report.validationNotes && report.validationNotes.length > 0) {
      report.validationNotes.forEach((vn) => {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(71, 85, 105);
        const lines = doc.splitTextToSize(`✓  ${vn}`, contentWidth - 10);
        checkPageBreak(lines.length * 12 + 4);
        doc.text(lines, margin + 4, y);
        y += lines.length * 12 + 4;
      });
    }

    // 10. Page numbering footers on all pages
    const totalPages = doc.getNumberOfPages();
    for (let p = 1; p <= totalPages; p++) {
      doc.setPage(p);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(148, 163, 184); // Slate 400
      doc.text('FlowPilot Autonomous Executive Report', margin, pageHeight - 24);
      doc.text(`Page ${p} of ${totalPages}`, pageWidth - margin - 50, pageHeight - 24);
    }

    return Buffer.from(doc.output('arraybuffer'));
  }

  /**
   * Generates a clean, professionally formatted Microsoft Word (.docx) document
   */
  public static async generateDocxBuffer(report: FormattedReportStructure): Promise<Buffer> {
    const makeSectionHeading = (title: string): Paragraph => {
      return new Paragraph({
        text: title,
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 280, after: 120 },
      });
    };

    const calculateDocxColumnWidths = (
      headers: string[],
      alignments: ('left' | 'right' | 'center')[],
      rows: string[][],
      totalWidthDxa: number
    ): number[] => {
      const colCount = headers.length;
      if (colCount === 0) return [];
      if (colCount === 1) return [totalWidthDxa];

      // 1. Calculate max character lengths per column
      const maxLens: number[] = headers.map((h, i) => {
        let len = (h || '').trim().length;
        for (const r of rows) {
          if (r && r[i]) {
            len = Math.max(len, r[i].trim().length);
          }
        }
        return len;
      });

      // 2. Compute weights per column (give entity/description columns room to wrap, bounded room for metrics)
      const weights: number[] = maxLens.map((len, idx) => {
        const isNumeric = alignments[idx] === 'right';
        const baseWeight = Math.max(8, len);
        if (isNumeric) {
          return Math.min(baseWeight, 22);
        } else if (idx === 0) {
          return Math.max(baseWeight, 18);
        }
        return Math.min(baseWeight, 45);
      });

      const totalWeight = weights.reduce((acc, w) => acc + w, 0);

      // Minimum column width so content wraps cleanly
      const minColWidth = Math.min(1000, Math.floor(totalWidthDxa / colCount));

      // Initial proportional widths in dxa
      const colWidths = weights.map((w) =>
        Math.max(minColWidth, Math.floor((w / totalWeight) * totalWidthDxa))
      );

      // Adjust sum of column widths to match totalWidthDxa exactly
      const currentTotal = colWidths.reduce((acc, w) => acc + w, 0);
      const diff = totalWidthDxa - currentTotal;
      colWidths[colWidths.length - 1] += diff;

      return colWidths;
    };

    const makeDocxTable = (
      headers: string[],
      alignments: ('left' | 'right' | 'center')[],
      rows: string[][],
      isLandscape: boolean
    ): Table => {
      // Landscape content width: 15840 - 1440 = 14400 dxa; Portrait content width: 12240 - 1440 = 10800 dxa
      const totalTableWidthDxa = isLandscape ? 14400 : 10800;
      const colWidths = calculateDocxColumnWidths(headers, alignments, rows, totalTableWidthDxa);

      const numCols = headers.length;
      const headerFontSize = numCols >= 6 ? 17 : numCols >= 4 ? 18 : 19;
      const bodyFontSize = numCols >= 6 ? 17 : numCols >= 4 ? 18 : 19;

      const headerRow = new TableRow({
        tableHeader: true, // Automatically repeats header row across pages
        cantSplit: true,   // Prevents row splitting across page breaks
        children: headers.map((h, idx) => {
          const align =
            alignments[idx] === 'right'
              ? AlignmentType.RIGHT
              : alignments[idx] === 'center'
              ? AlignmentType.CENTER
              : AlignmentType.LEFT;

          return new TableCell({
            width: { size: colWidths[idx], type: WidthType.DXA },
            shading: { type: ShadingType.CLEAR, fill: '1E293B' },
            margins: { top: 110, bottom: 110, left: 130, right: 130 },
            children: [
              new Paragraph({
                alignment: align,
                children: [
                  new TextRun({
                    text: h,
                    bold: true,
                    color: 'FFFFFF',
                    size: headerFontSize,
                  }),
                ],
              }),
            ],
          });
        }),
      });

      const bodyRows = rows.map((row, rIdx) => {
        const isEven = rIdx % 2 === 0;
        return new TableRow({
          cantSplit: true, // Keeps table rows intact across page breaks
          children: row.map((cellText, cIdx) => {
            const align =
              alignments[cIdx] === 'right'
                ? AlignmentType.RIGHT
                : alignments[cIdx] === 'center'
                ? AlignmentType.CENTER
                : AlignmentType.LEFT;

            return new TableCell({
              width: { size: colWidths[cIdx], type: WidthType.DXA },
              shading: isEven ? { type: ShadingType.CLEAR, fill: 'F8FAFC' } : undefined,
              margins: { top: 85, bottom: 85, left: 130, right: 130 },
              children: [
                new Paragraph({
                  alignment: align,
                  children: [
                    new TextRun({
                      text: cellText,
                      size: bodyFontSize,
                      color: '334155',
                    }),
                  ],
                }),
              ],
            });
          }),
        });
      });

      return new Table({
        width: { size: totalTableWidthDxa, type: WidthType.DXA },
        columnWidths: colWidths,
        alignment: AlignmentType.CENTER,
        borders: {
          top: { style: BorderStyle.SINGLE, size: 6, color: '94A3B8' },
          bottom: { style: BorderStyle.SINGLE, size: 6, color: '94A3B8' },
          left: { style: BorderStyle.SINGLE, size: 6, color: '94A3B8' },
          right: { style: BorderStyle.SINGLE, size: 6, color: '94A3B8' },
          insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: 'E2E8F0' },
          insideVertical: { style: BorderStyle.SINGLE, size: 4, color: 'E2E8F0' },
        },
        rows: [headerRow, ...bodyRows],
      });
    };

    const isSectionWide = (sec: { tables: Array<{ headers: string[]; rows: string[][] }> }): boolean => {
      return sec.tables.some(
        (t) =>
          t.headers.length >= 4 ||
          t.headers.join('').length > 38 ||
          t.rows.some((r) => r.join('').length > 55)
      );
    };

    const createHeader = () =>
      new Header({
        children: [
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            children: [new TextRun({ text: 'FlowPilot Executive Report', size: 16, color: '94A3B8' })],
          }),
        ],
      });

    const createFooter = () =>
      new Footer({
        children: [
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            children: [
              new TextRun({ text: 'Page ', size: 16, color: '94A3B8' }),
              new TextRun({ children: [PageNumber.CURRENT], size: 16, color: '94A3B8' }),
              new TextRun({ text: ' of ', size: 16, color: '94A3B8' }),
              new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 16, color: '94A3B8' }),
            ],
          }),
        ],
      });

    const createSectionProperties = (isLandscape: boolean) => ({
      page: {
        size: isLandscape
          ? {
              orientation: PageOrientation.LANDSCAPE,
              width: 15840,
              height: 12240,
            }
          : {
              orientation: PageOrientation.PORTRAIT,
              width: 12240,
              height: 15840,
            },
        margin: {
          top: 720,
          bottom: 720,
          left: 720,
          right: 720,
        },
      },
    });

    const documentSections: ISectionOptions[] = [];
    let currentChildren: (Paragraph | Table)[] = [];
    let currentIsLandscape = false;

    const flushCurrentSection = (nextIsLandscape: boolean) => {
      if (currentChildren.length > 0) {
        documentSections.push({
          properties: createSectionProperties(currentIsLandscape),
          headers: { default: createHeader() },
          footers: { default: createFooter() },
          children: currentChildren,
        });
        currentChildren = [];
      }
      currentIsLandscape = nextIsLandscape;
    };

    // 1. Initial Title & Header (Portrait)
    currentChildren.push(
      new Paragraph({
        children: [
          new TextRun({
            text: 'FLOWPILOT EXECUTIVE BRIEF',
            bold: true,
            size: 18,
            color: '2563EB', // Blue 600
          }),
        ],
        spacing: { after: 120 },
      }),
      new Paragraph({
        text: report.title || 'Executive Final Report',
        heading: HeadingLevel.TITLE,
        spacing: { after: 180 },
      })
    );

    // 2. Executive Summary
    if (report.executiveSummary) {
      currentChildren.push(makeSectionHeading('Executive Summary'));
      currentChildren.push(
        new Paragraph({
          children: [new TextRun({ text: report.executiveSummary, size: 22, color: '334155' })],
          spacing: { after: 160 },
        })
      );
    }

    // 3. Key Findings
    if (report.keyFindings && report.keyFindings.length > 0) {
      currentChildren.push(makeSectionHeading('Key Findings'));
      report.keyFindings.forEach((kf) => {
        currentChildren.push(
          new Paragraph({
            bullet: { level: 0 },
            children: [new TextRun({ text: kf, size: 22, color: '334155' })],
            spacing: { after: 80 },
          })
        );
      });
    }

    // 4. Direct Answers
    if (report.directAnswers && report.directAnswers.length > 0) {
      currentChildren.push(makeSectionHeading('Direct Answers'));
      report.directAnswers.forEach((da) => {
        const cellChildren: Paragraph[] = [];
        if (da.question) {
          cellChildren.push(
            new Paragraph({
              children: [new TextRun({ text: da.question, bold: true, size: 20, color: '475569' })],
              spacing: { after: 60 },
            })
          );
        }
        cellChildren.push(
          new Paragraph({
            children: [new TextRun({ text: da.answer, bold: true, size: 22, color: '0F172A' })],
          })
        );

        const calloutTable = new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({
              cantSplit: true,
              children: [
                new TableCell({
                  children: cellChildren,
                  shading: { type: ShadingType.CLEAR, fill: 'F8FAFC' },
                  borders: {
                    left: { style: BorderStyle.SINGLE, size: 24, color: '2563EB' },
                    top: { style: BorderStyle.NONE },
                    right: { style: BorderStyle.NONE },
                    bottom: { style: BorderStyle.NONE },
                  },
                  margins: { top: 120, bottom: 120, left: 160, right: 160 },
                }),
              ],
            }),
          ],
        });

        currentChildren.push(calloutTable);
        currentChildren.push(new Paragraph({ spacing: { after: 120 } }));
      });
    }

    // 5. Render Sections & Tables with dynamic Landscape/Portrait switching
    report.sections.forEach((sec) => {
      if (
        sec.type === 'summary' ||
        sec.type === 'keyFindings' ||
        sec.type === 'directAnswers' ||
        sec.type === 'validation'
      ) {
        return;
      }

      const secNeedsLandscape = isSectionWide(sec);
      if (secNeedsLandscape !== currentIsLandscape) {
        flushCurrentSection(secNeedsLandscape);
      }

      currentChildren.push(makeSectionHeading(sec.title));

      sec.paragraphs.forEach((p) => {
        currentChildren.push(
          new Paragraph({
            children: [new TextRun({ text: p, size: 22, color: '334155' })],
            spacing: { after: 120 },
          })
        );
      });

      sec.bullets.forEach((b) => {
        currentChildren.push(
          new Paragraph({
            bullet: { level: 0 },
            children: [new TextRun({ text: b, size: 22, color: '334155' })],
            spacing: { after: 80 },
          })
        );
      });

      sec.numberedList.forEach((n) => {
        currentChildren.push(
          new Paragraph({
            children: [new TextRun({ text: n, size: 22, color: '334155' })],
            spacing: { after: 80 },
          })
        );
      });

      sec.tables.forEach((t) => {
        currentChildren.push(makeDocxTable(t.headers, t.alignments, t.rows, currentIsLandscape));
        currentChildren.push(new Paragraph({ spacing: { after: 160 } }));
      });
    });

    // 6. Recommendations (Switch back to Portrait if in Landscape)
    const recsRendered = report.sections.some((s) => s.type === 'recommendations');
    if (!recsRendered && report.recommendations && report.recommendations.length > 0) {
      if (currentIsLandscape) {
        flushCurrentSection(false);
      }
      currentChildren.push(makeSectionHeading('Recommendations'));
      report.recommendations.forEach((r, idx) => {
        currentChildren.push(
          new Paragraph({
            children: [
              new TextRun({ text: `${idx + 1}. `, bold: true, size: 22, color: '1E293B' }),
              new TextRun({ text: r, size: 22, color: '334155' }),
            ],
            spacing: { after: 80 },
          })
        );
      });
    }

    // 7. Validation
    if (currentIsLandscape) {
      flushCurrentSection(false);
    }

    currentChildren.push(makeSectionHeading('Validation'));
    currentChildren.push(
      new Paragraph({
        children: [
          new TextRun({ text: `Status: `, bold: true, size: 22, color: '1E293B' }),
          new TextRun({
            text: report.validationStatus,
            bold: true,
            size: 22,
            color: report.validationStatus === 'PASSED' ? '16A34A' : 'D97706',
          }),
        ],
        spacing: { after: 80 },
      })
    );

    if (report.validationNotes && report.validationNotes.length > 0) {
      report.validationNotes.forEach((vn) => {
        currentChildren.push(
          new Paragraph({
            bullet: { level: 0 },
            children: [new TextRun({ text: `✓ ${vn}`, size: 20, color: '475569' })],
            spacing: { after: 60 },
          })
        );
      });
    }

    // Flush any remaining children into final section
    flushCurrentSection(false);

    const doc = new Document({
      sections: documentSections,
    });

    return await Packer.toBuffer(doc);
  }
}
