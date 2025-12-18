import * as fs from 'fs';
import * as path from 'path';
import {
  DocumentFormat,
  DocumentProcessor,
  ImportResult,
  ImportOptions,
} from './types';
import { detectFormat, isSupported, getSupportedExtensions } from './utils/fileDetection';
import { PDFProcessor } from './processors/pdf';
import { DOCXProcessor } from './processors/docx';
import { XLSXProcessor } from './processors/xlsx';
import { PPTXProcessor } from './processors/pptx';

/**
 * Universal Document Importer
 * Converts various document formats to markdown
 */
export class DocumentImporter {
  private processors: Map<DocumentFormat, DocumentProcessor>;

  constructor() {
    this.processors = new Map();
    this.registerDefaultProcessors();
  }

  /**
   * Register default document processors
   */
  private registerDefaultProcessors(): void {
    this.processors.set('pdf', new PDFProcessor());
    this.processors.set('docx', new DOCXProcessor());
    this.processors.set('xlsx', new XLSXProcessor());
    this.processors.set('pptx', new PPTXProcessor());
  }

  /**
   * Register a custom processor for a format
   */
  registerProcessor(format: DocumentFormat, processor: DocumentProcessor): void {
    this.processors.set(format, processor);
  }

  /**
   * Import a document from a file path
   */
  async importFromFile(filePath: string, options: ImportOptions = {}): Promise<ImportResult> {
    // Verify file exists
    if (!fs.existsSync(filePath)) {
      throw new Error(`File not found: ${filePath}`);
    }

    // Read file
    const buffer = fs.readFileSync(filePath);
    const fileName = path.basename(filePath);

    // Import from buffer
    const result = await this.importFromBuffer(buffer, fileName, options);
    result.fileName = fileName;

    return result;
  }

  /**
   * Import a document from a buffer
   */
  async importFromBuffer(
    buffer: Buffer,
    fileName: string,
    options: ImportOptions = {}
  ): Promise<ImportResult> {
    // Detect format
    const format = detectFormat(buffer, fileName);

    if (!format) {
      throw new Error(
        `Unsupported file format: ${path.extname(fileName)}. ` +
        `Supported formats: ${getSupportedExtensions().join(', ')}`
      );
    }

    // Get processor
    const processor = this.processors.get(format);

    if (!processor) {
      throw new Error(`No processor registered for format: ${format}`);
    }

    // Process document
    const result = await processor.process(buffer, options);
    result.fileName = fileName;
    result.format = format;

    return result;
  }

  /**
   * Import multiple documents and combine into one markdown file
   */
  async importMultiple(
    inputs: Array<{ path?: string; buffer?: Buffer; fileName?: string }>,
    options: ImportOptions = {}
  ): Promise<ImportResult> {
    const results: ImportResult[] = [];
    const warnings: string[] = [];

    for (const input of inputs) {
      try {
        let result: ImportResult;

        if (input.path) {
          result = await this.importFromFile(input.path, options);
        } else if (input.buffer && input.fileName) {
          result = await this.importFromBuffer(input.buffer, input.fileName, options);
        } else {
          warnings.push('Invalid input: must provide either path or buffer with fileName');
          continue;
        }

        results.push(result);
        warnings.push(...result.warnings);
      } catch (error) {
        warnings.push(
          `Failed to import ${input.path || input.fileName}: ` +
          `${error instanceof Error ? error.message : 'Unknown error'}`
        );
      }
    }

    // Combine results
    const combinedMarkdown = results
      .map((r, index) => {
        const header = `# ${r.fileName || `Document ${index + 1}`}\n\n`;
        return header + r.markdown;
      })
      .join('\n\n---\n\n');

    return {
      markdown: combinedMarkdown,
      fileName: 'combined-documents.md',
      format: 'pdf', // Default, not really applicable for combined
      metadata: {
        extra: {
          documentCount: results.length,
          formats: results.map((r) => r.format),
        },
      },
      warnings,
    };
  }

  /**
   * Check if a file format is supported
   */
  isSupported(filePath: string): boolean {
    return isSupported(filePath);
  }

  /**
   * Get list of supported file extensions
   */
  getSupportedExtensions(): string[] {
    return getSupportedExtensions();
  }

  /**
   * Get list of supported formats
   */
  getSupportedFormats(): DocumentFormat[] {
    return Array.from(this.processors.keys());
  }
}

/**
 * Create a default importer instance
 */
export function createImporter(): DocumentImporter {
  return new DocumentImporter();
}

/**
 * Convenience function to import a single file
 */
export async function importDocument(
  filePath: string,
  options: ImportOptions = {}
): Promise<ImportResult> {
  const importer = new DocumentImporter();
  return importer.importFromFile(filePath, options);
}

/**
 * Convenience function to import from buffer
 */
export async function importDocumentFromBuffer(
  buffer: Buffer,
  fileName: string,
  options: ImportOptions = {}
): Promise<ImportResult> {
  const importer = new DocumentImporter();
  return importer.importFromBuffer(buffer, fileName, options);
}
