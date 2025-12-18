/**
 * Supported document formats
 */
export type DocumentFormat = 'pdf' | 'docx' | 'xlsx' | 'pptx';

/**
 * Result of a document import operation
 */
export interface ImportResult {
  /** The converted markdown content */
  markdown: string;
  /** Original file name */
  fileName: string;
  /** Detected document format */
  format: DocumentFormat;
  /** Metadata extracted from the document */
  metadata: DocumentMetadata;
  /** Any warnings or notes during conversion */
  warnings: string[];
}

/**
 * Metadata extracted from documents
 */
export interface DocumentMetadata {
  /** Document title if available */
  title?: string;
  /** Document author if available */
  author?: string;
  /** Creation date if available */
  createdAt?: Date;
  /** Last modified date if available */
  modifiedAt?: Date;
  /** Number of pages (for PDF/PPTX) or sheets (for XLSX) */
  pageCount?: number;
  /** Word count estimate */
  wordCount?: number;
  /** Additional format-specific metadata */
  extra?: Record<string, unknown>;
}

/**
 * Options for document import
 */
export interface ImportOptions {
  /** Include document metadata in output */
  includeMetadata?: boolean;
  /** Include table of contents for longer documents */
  includeToc?: boolean;
  /** For Excel: specific sheet names to import (default: all) */
  sheets?: string[];
  /** For PowerPoint: include speaker notes */
  includeSpeakerNotes?: boolean;
  /** Maximum image width in markdown (for embedded images) */
  maxImageWidth?: number;
  /** Custom heading level offset */
  headingOffset?: number;
}

/**
 * Interface for document processors
 */
export interface DocumentProcessor {
  /** Supported file extensions */
  extensions: string[];
  /** Process a document buffer and return markdown */
  process(buffer: Buffer, options?: ImportOptions): Promise<ImportResult>;
}

/**
 * Excel-specific structures
 */
export interface ExcelSheet {
  name: string;
  data: (string | number | boolean | null)[][];
}

/**
 * PowerPoint-specific structures
 */
export interface PowerPointSlide {
  slideNumber: number;
  title?: string;
  content: string[];
  notes?: string;
}

/**
 * PDF-specific structures
 */
export interface PDFPage {
  pageNumber: number;
  text: string;
}

/**
 * Word-specific structures
 */
export interface WordElement {
  type: 'paragraph' | 'heading' | 'list' | 'table' | 'image';
  content: string;
  level?: number;
}
