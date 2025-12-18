import * as path from 'path';
import { DocumentFormat } from '../types';

/**
 * File extension to format mapping
 */
const EXTENSION_MAP: Record<string, DocumentFormat> = {
  '.pdf': 'pdf',
  '.docx': 'docx',
  '.doc': 'docx', // Will attempt to process, may fail for old .doc format
  '.xlsx': 'xlsx',
  '.xls': 'xlsx', // Will attempt to process, may fail for old .xls format
  '.pptx': 'pptx',
  '.ppt': 'pptx', // Will attempt to process, may fail for old .ppt format
};

/**
 * Magic bytes for file format detection
 */
const MAGIC_BYTES: Record<string, Buffer> = {
  pdf: Buffer.from([0x25, 0x50, 0x44, 0x46]), // %PDF
  zip: Buffer.from([0x50, 0x4b, 0x03, 0x04]), // PK.. (ZIP-based formats: docx, xlsx, pptx)
};

/**
 * Detect document format from file extension
 */
export function detectFormatFromExtension(filePath: string): DocumentFormat | null {
  const ext = path.extname(filePath).toLowerCase();
  return EXTENSION_MAP[ext] || null;
}

/**
 * Detect document format from file content (magic bytes)
 */
export function detectFormatFromContent(buffer: Buffer, fileName?: string): DocumentFormat | null {
  // Check for PDF
  if (buffer.subarray(0, 4).equals(MAGIC_BYTES.pdf)) {
    return 'pdf';
  }

  // Check for ZIP-based formats (docx, xlsx, pptx)
  if (buffer.subarray(0, 4).equals(MAGIC_BYTES.zip)) {
    // Need to check internal structure or rely on extension
    if (fileName) {
      const ext = path.extname(fileName).toLowerCase();
      if (ext === '.docx' || ext === '.doc') return 'docx';
      if (ext === '.xlsx' || ext === '.xls') return 'xlsx';
      if (ext === '.pptx' || ext === '.ppt') return 'pptx';
    }
    // Default to docx for unknown ZIP files
    return null;
  }

  return null;
}

/**
 * Detect document format using both extension and content
 */
export function detectFormat(buffer: Buffer, fileName: string): DocumentFormat | null {
  // First try extension
  const extFormat = detectFormatFromExtension(fileName);
  if (extFormat) {
    return extFormat;
  }

  // Fall back to content detection
  return detectFormatFromContent(buffer, fileName);
}

/**
 * Get MIME type for a document format
 */
export function getMimeType(format: DocumentFormat): string {
  const mimeTypes: Record<DocumentFormat, string> = {
    pdf: 'application/pdf',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  };
  return mimeTypes[format];
}

/**
 * Check if a file extension is supported
 */
export function isSupported(filePath: string): boolean {
  return detectFormatFromExtension(filePath) !== null;
}

/**
 * Get list of supported extensions
 */
export function getSupportedExtensions(): string[] {
  return Object.keys(EXTENSION_MAP);
}
