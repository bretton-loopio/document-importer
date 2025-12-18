import * as XLSX from 'xlsx';
import {
  DocumentProcessor,
  ImportResult,
  ImportOptions,
  DocumentMetadata,
  ExcelSheet,
} from '../types';
import { heading, table, normalizeText, horizontalRule } from '../utils/markdown';

/**
 * Excel Document (XLSX) Processor
 * Converts Excel spreadsheets to markdown tables
 */
export class XLSXProcessor implements DocumentProcessor {
  extensions = ['.xlsx', '.xls'];

  async process(buffer: Buffer, options: ImportOptions = {}): Promise<ImportResult> {
    const warnings: string[] = [];

    try {
      // Parse the workbook
      const workbook = XLSX.read(buffer, {
        type: 'buffer',
        cellDates: true,
        cellNF: true,
        cellStyles: true,
      });

      // Extract metadata
      const metadata = this.extractMetadata(workbook);

      // Get sheets to process
      const sheetsToProcess = options.sheets && options.sheets.length > 0
        ? options.sheets
        : workbook.SheetNames;

      // Validate requested sheets exist
      for (const sheetName of sheetsToProcess) {
        if (!workbook.SheetNames.includes(sheetName)) {
          warnings.push(`Sheet "${sheetName}" not found in workbook`);
        }
      }

      // Process each sheet
      const sheets: ExcelSheet[] = [];
      for (const sheetName of sheetsToProcess) {
        if (workbook.SheetNames.includes(sheetName)) {
          const sheet = workbook.Sheets[sheetName];
          const data = this.sheetToArray(sheet);
          if (data.length > 0) {
            sheets.push({ name: sheetName, data });
          }
        }
      }

      // Build markdown
      const markdownParts: string[] = [];
      const headingOffset = options.headingOffset || 0;

      // Add title
      if (metadata.title && options.includeMetadata !== false) {
        markdownParts.push(heading(metadata.title, 1 + headingOffset));
      } else if (sheets.length > 0) {
        markdownParts.push(heading('Excel Spreadsheet', 1 + headingOffset));
      }

      // Add metadata section if requested
      if (options.includeMetadata) {
        markdownParts.push(this.formatMetadata(metadata, headingOffset));
      }

      // Add each sheet
      for (let i = 0; i < sheets.length; i++) {
        const sheet = sheets[i];

        // Add sheet heading
        markdownParts.push(heading(sheet.name, 2 + headingOffset));

        // Convert sheet data to markdown table
        if (sheet.data.length > 0) {
          const markdownTable = table(sheet.data);
          markdownParts.push(markdownTable);
        } else {
          markdownParts.push('*Empty sheet*\n');
        }

        // Add separator between sheets
        if (i < sheets.length - 1) {
          markdownParts.push(horizontalRule());
        }
      }

      // Handle empty workbook
      if (sheets.length === 0) {
        markdownParts.push('*No data found in workbook*\n');
        warnings.push('Workbook contains no data');
      }

      const markdown = normalizeText(markdownParts.join('\n'));

      return {
        markdown,
        fileName: '',
        format: 'xlsx',
        metadata,
        warnings,
      };
    } catch (error) {
      warnings.push(`Error processing XLSX: ${error instanceof Error ? error.message : 'Unknown error'}`);

      return {
        markdown: `# Error Processing Excel File\n\nFailed to extract content from the Excel file.\n\nError: ${error instanceof Error ? error.message : 'Unknown error'}`,
        fileName: '',
        format: 'xlsx',
        metadata: {},
        warnings,
      };
    }
  }

  /**
   * Extract metadata from workbook
   */
  private extractMetadata(workbook: XLSX.WorkBook): DocumentMetadata {
    const metadata: DocumentMetadata = {
      pageCount: workbook.SheetNames.length,
      extra: {
        sheetNames: workbook.SheetNames,
      },
    };

    // Extract document properties if available
    if (workbook.Props) {
      if (workbook.Props.Title) {
        metadata.title = workbook.Props.Title;
      }
      if (workbook.Props.Author) {
        metadata.author = workbook.Props.Author;
      }
      if (workbook.Props.CreatedDate) {
        metadata.createdAt = new Date(workbook.Props.CreatedDate);
      }
      if (workbook.Props.ModifiedDate) {
        metadata.modifiedAt = new Date(workbook.Props.ModifiedDate);
      }
    }

    return metadata;
  }

  /**
   * Convert worksheet to 2D array
   */
  private sheetToArray(sheet: XLSX.WorkSheet): (string | number | boolean | null)[][] {
    const range = XLSX.utils.decode_range(sheet['!ref'] || 'A1');
    const result: (string | number | boolean | null)[][] = [];

    for (let row = range.s.r; row <= range.e.r; row++) {
      const rowData: (string | number | boolean | null)[] = [];
      let hasData = false;

      for (let col = range.s.c; col <= range.e.c; col++) {
        const cellRef = XLSX.utils.encode_cell({ r: row, c: col });
        const cell = sheet[cellRef];

        if (cell) {
          hasData = true;
          rowData.push(this.formatCellValue(cell));
        } else {
          rowData.push(null);
        }
      }

      // Only include rows that have at least one non-empty cell
      if (hasData) {
        result.push(rowData);
      }
    }

    // Remove trailing empty columns
    this.trimEmptyColumns(result);

    return result;
  }

  /**
   * Format cell value for markdown
   */
  private formatCellValue(cell: XLSX.CellObject): string | number | boolean | null {
    if (cell.v === undefined || cell.v === null) {
      return null;
    }

    // Handle different cell types
    switch (cell.t) {
      case 'n': // Number
        // Use formatted value if available
        if (cell.w) return cell.w;
        return cell.v as number;

      case 's': // String
        return String(cell.v);

      case 'b': // Boolean
        return cell.v as boolean;

      case 'd': // Date
        if (cell.v instanceof Date) {
          return cell.v.toLocaleDateString();
        }
        return String(cell.v);

      case 'e': // Error
        return `#ERROR: ${cell.v}`;

      default:
        return cell.w || String(cell.v);
    }
  }

  /**
   * Remove trailing empty columns from data
   */
  private trimEmptyColumns(data: (string | number | boolean | null)[][]): void {
    if (data.length === 0) return;

    // Find the last non-empty column
    let lastNonEmptyCol = 0;
    for (const row of data) {
      for (let col = row.length - 1; col >= 0; col--) {
        if (row[col] !== null && row[col] !== '') {
          lastNonEmptyCol = Math.max(lastNonEmptyCol, col);
          break;
        }
      }
    }

    // Trim each row
    for (let i = 0; i < data.length; i++) {
      data[i] = data[i].slice(0, lastNonEmptyCol + 1);
    }
  }

  /**
   * Format metadata section
   */
  private formatMetadata(metadata: DocumentMetadata, headingOffset: number): string {
    const parts: string[] = [];

    if (metadata.author || metadata.createdAt || metadata.pageCount) {
      parts.push(heading('Workbook Information', 2 + headingOffset));

      if (metadata.author) {
        parts.push(`**Author:** ${metadata.author}`);
      }
      if (metadata.createdAt) {
        parts.push(`**Created:** ${metadata.createdAt.toLocaleDateString()}`);
      }
      if (metadata.modifiedAt) {
        parts.push(`**Modified:** ${metadata.modifiedAt.toLocaleDateString()}`);
      }
      if (metadata.pageCount) {
        parts.push(`**Sheets:** ${metadata.pageCount}`);
      }
      if (metadata.extra?.sheetNames) {
        parts.push(`**Sheet Names:** ${(metadata.extra.sheetNames as string[]).join(', ')}`);
      }

      parts.push('');
    }

    return parts.join('\n');
  }
}
