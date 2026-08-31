export interface DataProfileResult {
  isTabular: boolean;
  rowCount: number;
  columnCount: number;
  columns: string[];
  numericColumns: string[];
  categoricalColumns: string[];
  aggregates: Record<string, {
    sum: number;
    avg: number;
    min: number;
    max: number;
    count: number;
  }>;
  groupedByTimeOrCategory?: {
    groupKey: string;
    metrics: Array<{
      group: string;
      values: Record<string, number>;
      primaryMetricValue: number;
    }>;
    highestGroup?: {
      group: string;
      metric: string;
      value: number;
      secondaryMetricsSummary?: string;
      highlightText: string;
    };
    lowestGroup?: {
      group: string;
      metric: string;
      value: number;
      highlightText: string;
    };
    compactTableMarkdown?: string;
    metricsSummaryTableMarkdown?: string;
  };
  anomalies: string[];
  keyTrends: string[];
  directAnswers: string[];
  sampleRecords: Array<Record<string, any>>;
  formattedSummary: string;
}

export class DataProfiler {
  /**
   * Intelligently parses CSV or tabular text and computes exact mathematical aggregates,
   * rankings, group-bys (e.g., Monthly totals), trends, and anomalies without hardcoding.
   */
  public static profileContent(content: string, fileName?: string): DataProfileResult {
    if (!content || typeof content !== 'string' || content.trim().length === 0) {
      return {
        isTabular: false,
        rowCount: 0,
        columnCount: 0,
        columns: [],
        numericColumns: [],
        categoricalColumns: [],
        aggregates: {},
        anomalies: [],
        keyTrends: [],
        directAnswers: [],
        sampleRecords: [],
        formattedSummary: 'No data available to profile.',
      };
    }

    const trimmed = content.trim();

    // Check if CSV/TSV or delimited table
    const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length < 2) {
      return {
        isTabular: false,
        rowCount: lines.length,
        columnCount: 1,
        columns: ['text'],
        numericColumns: [],
        categoricalColumns: ['text'],
        aggregates: {},
        anomalies: [],
        keyTrends: [],
        directAnswers: [],
        sampleRecords: [{ text: trimmed.substring(0, 500) }],
        formattedSummary: `Text content with ${lines.length} line(s).`,
      };
    }

    // Determine delimiter (comma, tab, semicolon, pipe)
    const firstLine = lines[0];
    let delimiter = ',';
    if (firstLine.includes('\t')) delimiter = '\t';
    else if (firstLine.includes(';') && (firstLine.match(/;/g) || []).length > (firstLine.match(/,/g) || []).length) delimiter = ';';
    else if (firstLine.includes('|') && (firstLine.match(/\|/g) || []).length > (firstLine.match(/,/g) || []).length) delimiter = '|';

    const parseLine = (line: string): string[] => {
      const result: string[] = [];
      let cur = '';
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const char = line[i];
        if (char === '"') {
          inQuotes = !inQuotes;
        } else if (char === delimiter && !inQuotes) {
          result.push(cur.trim().replace(/^"|"$/g, '').trim());
          cur = '';
        } else {
          cur += char;
        }
      }
      result.push(cur.trim().replace(/^"|"$/g, '').trim());
      return result;
    };

    const headers = parseLine(firstLine).map((h) => h.replace(/^["']|["']$/g, '').trim());
    if (headers.length < 2 && !lines.some((l) => l.includes(delimiter))) {
      return {
        isTabular: false,
        rowCount: lines.length,
        columnCount: 1,
        columns: ['text'],
        numericColumns: [],
        categoricalColumns: ['text'],
        aggregates: {},
        anomalies: [],
        keyTrends: [],
        directAnswers: [],
        sampleRecords: [{ text: trimmed.substring(0, 500) }],
        formattedSummary: `Non-tabular content with ${lines.length} lines.`,
      };
    }

    const records: Array<Record<string, any>> = [];
    for (let i = 1; i < lines.length; i++) {
      const values = parseLine(lines[i]);
      if (values.length === 0 || (values.length === 1 && values[0] === '')) continue;
      const rec: Record<string, any> = {};
      headers.forEach((h, idx) => {
        const val = values[idx] !== undefined ? values[idx] : '';
        rec[h] = val;
      });
      records.push(rec);
    }

    const rowCount = records.length;
    const numericColumns: string[] = [];
    const categoricalColumns: string[] = [];

    // Helper to format currency or numbers
    const formatValue = (num: number, colName: string): string => {
      const lower = colName.toLowerCase();
      const isCurrency = lower.includes('sales') || lower.includes('revenue') || lower.includes('price') || lower.includes('profit') || lower.includes('amount') || lower.includes('cost');
      if (isCurrency) {
        return `$${num.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
      }
      return num.toLocaleString();
    };

    // Identify column types
    headers.forEach((h) => {
      let numCount = 0;
      let totalFilled = 0;
      records.forEach((r) => {
        const v = r[h];
        if (v !== undefined && v !== null && v !== '') {
          totalFilled++;
          const clean = String(v).replace(/[\$,\s%]/g, '');
          if (!isNaN(Number(clean)) && clean !== '') {
            numCount++;
          }
        }
      });
      if (totalFilled > 0 && numCount / totalFilled >= 0.7) {
        numericColumns.push(h);
      } else {
        categoricalColumns.push(h);
      }
    });

    // Compute numeric aggregates
    const aggregates: Record<string, { sum: number; avg: number; min: number; max: number; count: number }> = {};
    numericColumns.forEach((col) => {
      let sum = 0;
      let count = 0;
      let min = Infinity;
      let max = -Infinity;

      records.forEach((r) => {
        const raw = r[col];
        if (raw !== undefined && raw !== null && raw !== '') {
          const num = Number(String(raw).replace(/[\$,\s%]/g, ''));
          if (!isNaN(num)) {
            sum += num;
            count++;
            if (num < min) min = num;
            if (num > max) max = num;
          }
        }
      });

      if (count > 0) {
        aggregates[col] = {
          sum: Math.round(sum * 100) / 100,
          avg: Math.round((sum / count) * 100) / 100,
          min: min === Infinity ? 0 : min,
          max: max === -Infinity ? 0 : max,
          count,
        };
      }
    });

    // Find candidate time / category grouping column
    const timeKeywords = ['month', 'date', 'period', 'quarter', 'year', 'day', 'time', 'category', 'product', 'region', 'segment', 'department', 'channel'];
    let groupKey = categoricalColumns.find((c) =>
      timeKeywords.some((k) => c.toLowerCase().includes(k))
    ) || (categoricalColumns.length > 0 ? categoricalColumns[0] : undefined);

    let groupedData: DataProfileResult['groupedByTimeOrCategory'];
    const directAnswers: string[] = [];

    if (groupKey && numericColumns.length > 0) {
      const primaryNumCol = numericColumns.find((c) =>
        ['sales', 'revenue', 'amount', 'total', 'profit', 'units', 'count', 'value'].some((k) =>
          c.toLowerCase().includes(k)
        )
      ) || numericColumns[0];

      const groupsMap = new Map<string, { values: Record<string, number>; primarySum: number; count: number }>();

      records.forEach((r) => {
        const grp = String(r[groupKey!] || 'Unknown').trim();
        if (!groupsMap.has(grp)) {
          groupsMap.set(grp, { values: {}, primarySum: 0, count: 0 });
        }
        const item = groupsMap.get(grp)!;
        item.count++;

        numericColumns.forEach((col) => {
          const raw = r[col];
          const num = Number(String(raw).replace(/[\$,\s%]/g, ''));
          if (!isNaN(num)) {
            item.values[col] = (item.values[col] || 0) + num;
            if (col === primaryNumCol) {
              item.primarySum += num;
            }
          }
        });
      });

      const metricsList = Array.from(groupsMap.entries()).map(([group, val]) => ({
        group,
        values: val.values,
        primaryMetricValue: Math.round(val.primarySum * 100) / 100,
      }));

      // Sort by primary metric descending to find highest & lowest
      const sortedByPrimary = [...metricsList].sort((a, b) => b.primaryMetricValue - a.primaryMetricValue);

      if (sortedByPrimary.length > 0) {
        const topItem = sortedByPrimary[0];
        const lowItem = sortedByPrimary[sortedByPrimary.length - 1];

        // Format secondary metrics for top group (e.g. "from 168 orders and $2,400 in profit")
        const secondaryParts: string[] = [];
        numericColumns.forEach((col) => {
          if (col !== primaryNumCol && topItem.values[col] !== undefined) {
            const val = topItem.values[col];
            secondaryParts.push(`${formatValue(val, col)} ${col.toLowerCase()}`);
          }
        });

        const topSecondaryStr = secondaryParts.length > 0 ? ` from ${secondaryParts.join(' and ')}` : '';
        const topHighlight = `${topItem.group} — ${formatValue(topItem.primaryMetricValue, primaryNumCol)} in ${primaryNumCol.toLowerCase()}${topSecondaryStr}.`;

        const lowSecondaryParts: string[] = [];
        numericColumns.forEach((col) => {
          if (col !== primaryNumCol && lowItem.values[col] !== undefined) {
            const val = lowItem.values[col];
            lowSecondaryParts.push(`${formatValue(val, col)} ${col.toLowerCase()}`);
          }
        });
        const lowSecondaryStr = lowSecondaryParts.length > 0 ? ` (${lowSecondaryParts.join(', ')})` : '';
        const lowHighlight = `${lowItem.group} — ${formatValue(lowItem.primaryMetricValue, primaryNumCol)} in ${primaryNumCol.toLowerCase()}${lowSecondaryStr}.`;

        // Direct answer generation
        directAnswers.push(`### Highest ${primaryNumCol}\n**${topHighlight}**`);
        if (sortedByPrimary.length > 1) {
          directAnswers.push(`### Lowest ${primaryNumCol}\n**${lowHighlight}**`);
        }

        // Generate compact, clean markdown table with right-aligned numeric columns (max 12 rows, max 4 columns)
        const colsToDisplay = [groupKey, primaryNumCol, ...numericColumns.filter((c) => c !== primaryNumCol).slice(0, 3)];
        const alignments = colsToDisplay.map((col, idx) => (idx === 0 ? '---' : '---:'));
        let tableMd = `| ${colsToDisplay.join(' | ')} |\n| ${alignments.join(' | ')} |\n`;

        // Display in chronological / original order
        metricsList.slice(0, 12).forEach((m) => {
          const rowVals = colsToDisplay.map((col) => {
            if (col === groupKey) return m.group;
            const v = m.values[col] || (col === primaryNumCol ? m.primaryMetricValue : 0);
            return formatValue(v, col);
          });
          tableMd += `| ${rowVals.join(' | ')} |\n`;
        });

        // Generate clean Key Metrics summary table if multiple numeric columns exist
        let metricsSummaryTableMd = '';
        if (numericColumns.length > 1) {
          metricsSummaryTableMd = `| Metric | Total Value | Average per Entry |\n|---|---:|---:|\n`;
          numericColumns.forEach((col) => {
            const agg = aggregates[col];
            if (agg) {
              metricsSummaryTableMd += `| Total ${col} | ${formatValue(agg.sum, col)} | ${formatValue(agg.avg, col)} |\n`;
            }
          });
        }

        groupedData = {
          groupKey,
          metrics: metricsList,
          highestGroup: {
            group: topItem.group,
            metric: primaryNumCol,
            value: topItem.primaryMetricValue,
            secondaryMetricsSummary: topSecondaryStr,
            highlightText: topHighlight,
          },
          lowestGroup: {
            group: lowItem.group,
            metric: primaryNumCol,
            value: lowItem.primaryMetricValue,
            highlightText: lowHighlight,
          },
          compactTableMarkdown: tableMd,
          metricsSummaryTableMarkdown: metricsSummaryTableMd,
        };
      }
    }

    // Direct answers for overall metrics
    if (numericColumns.length > 0 && aggregates[numericColumns[0]]) {
      const prim = numericColumns[0];
      const agg = aggregates[prim];
      directAnswers.push(`### Total ${prim}\n**${formatValue(agg.sum, prim)} across ${rowCount.toLocaleString()} recorded entries.**`);
      directAnswers.push(`### Average ${prim}\n**${formatValue(agg.avg, prim)} per entry.**`);
    }

    // Detect anomalies and trends
    const anomalies: string[] = [];
    const keyTrends: string[] = [];

    if (groupedData && groupedData.highestGroup && groupedData.lowestGroup) {
      keyTrends.push(
        `**Peak Performance**: ${groupedData.highestGroup.group} recorded the highest ${groupedData.highestGroup.metric.toLowerCase()} at ${formatValue(groupedData.highestGroup.value, groupedData.highestGroup.metric)}${groupedData.highestGroup.secondaryMetricsSummary || ''}.`
      );
      if (groupedData.highestGroup.group !== groupedData.lowestGroup.group) {
        keyTrends.push(
          `**Trough Period**: ${groupedData.lowestGroup.group} recorded the lowest ${groupedData.lowestGroup.metric.toLowerCase()} at ${formatValue(groupedData.lowestGroup.value, groupedData.lowestGroup.metric)}.`
        );
      }

      // Check variance ratio
      if (groupedData.lowestGroup.value > 0) {
        const ratio = (groupedData.highestGroup.value / groupedData.lowestGroup.value).toFixed(1);
        if (Number(ratio) >= 2) {
          anomalies.push(
            `Significant variance observed between peak and low periods: ${groupedData.highestGroup.group} generated ${ratio}x the ${groupedData.highestGroup.metric.toLowerCase()} of ${groupedData.lowestGroup.group}.`
          );
        }
      }
    }

    // Check numeric column stats for outlier values
    numericColumns.forEach((col) => {
      const stats = aggregates[col];
      if (stats && stats.count >= 3) {
        if (stats.avg > 0 && stats.max > stats.avg * 2.5) {
          anomalies.push(
            `Outlier peak in "${col}": Maximum value (${formatValue(stats.max, col)}) is more than 2.5x higher than the average (${formatValue(stats.avg, col)}).`
          );
        }
        if (stats.min < 0) {
          anomalies.push(`Negative entries present in "${col}": Minimum recorded value is ${formatValue(stats.min, col)}.`);
        }
      }
    });

    // Check for missing data
    let totalMissing = 0;
    records.forEach((r) => {
      headers.forEach((h) => {
        if (r[h] === undefined || r[h] === null || r[h] === '') totalMissing++;
      });
    });
    if (totalMissing > 0) {
      anomalies.push(`${totalMissing} unpopulated data cells detected across ${rowCount} records.`);
    }

    // Build comprehensive formatted summary
    const summaryLines = [
      `Dataset: ${fileName || 'Uploaded Table'} (${rowCount} records, ${headers.length} columns: [${headers.join(', ')}])`,
    ];

    if (numericColumns.length > 0) {
      summaryLines.push(`Numeric Metrics: ${numericColumns.join(', ')}`);
      numericColumns.forEach((c) => {
        const a = aggregates[c];
        if (a) {
          summaryLines.push(
            `  - ${c}: Sum = ${formatValue(a.sum, c)}, Mean = ${formatValue(a.avg, c)}, Min = ${formatValue(a.min, c)}, Max = ${formatValue(a.max, c)}`
          );
        }
      });
    }

    if (groupedData && groupedData.highestGroup) {
      summaryLines.push(
        `Grouping by ${groupedData.groupKey} (${groupedData.highestGroup.metric}):`
      );
      groupedData.metrics.forEach((m) => {
        summaryLines.push(`  - ${m.group}: ${formatValue(m.primaryMetricValue, groupedData!.highestGroup!.metric)}`);
      });
      summaryLines.push(
        `  -> Peak / Highest: ${groupedData.highestGroup.highlightText}`
      );
      if (groupedData.lowestGroup) {
        summaryLines.push(
          `  -> Lowest: ${groupedData.lowestGroup.highlightText}`
        );
      }
    }

    return {
      isTabular: true,
      rowCount,
      columnCount: headers.length,
      columns: headers,
      numericColumns,
      categoricalColumns,
      aggregates,
      groupedByTimeOrCategory: groupedData,
      anomalies,
      keyTrends,
      directAnswers,
      sampleRecords: records.slice(0, 10),
      formattedSummary: summaryLines.join('\n'),
    };
  }
}

