/**
 * Universal Document Importer
 *
 * A library for converting various document formats to markdown.
 * Supports PDF, Word (DOCX), Excel (XLSX), and PowerPoint (PPTX) files.
 *
 * @example
 * ```typescript
 * import { DocumentImporter, importDocument } from 'universal-document-importer';
 *
 * // Simple usage
 * const result = await importDocument('document.pdf');
 * console.log(result.markdown);
 *
 * // With options
 * const importer = new DocumentImporter();
 * const result = await importer.importFromFile('spreadsheet.xlsx', {
 *   includeMetadata: true,
 *   sheets: ['Sheet1', 'Sheet2']
 * });
 * ```
 */

// Main importer class and convenience functions
export {
  DocumentImporter,
  createImporter,
  importDocument,
  importDocumentFromBuffer,
} from './importer';

// Type definitions
export type {
  DocumentFormat,
  ImportResult,
  ImportOptions,
  DocumentMetadata,
  DocumentProcessor,
  ExcelSheet,
  PowerPointSlide,
  PDFPage,
  WordElement,
} from './types';

// Individual processors (for advanced usage)
export { PDFProcessor } from './processors/pdf';
export { DOCXProcessor } from './processors/docx';
export { XLSXProcessor } from './processors/xlsx';
export { PPTXProcessor } from './processors/pptx';

// Utility functions
export {
  detectFormat,
  detectFormatFromExtension,
  detectFormatFromContent,
  isSupported,
  getSupportedExtensions,
  getMimeType,
} from './utils/fileDetection';

export {
  escapeMarkdown,
  heading,
  table,
  list,
  blockquote,
  codeBlock,
  bold,
  italic,
  horizontalRule,
  normalizeText,
  countWords,
  generateToc,
} from './utils/markdown';
