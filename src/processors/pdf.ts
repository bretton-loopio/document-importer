import pdf from 'pdf-parse';
import {
  DocumentProcessor,
  ImportResult,
  ImportOptions,
  DocumentMetadata,
} from '../types';
import { heading, normalizeText, countWords, generateToc, horizontalRule } from '../utils/markdown';

/**
 * PDF Document Processor
 * Extracts text content from PDF files and converts to markdown
 */
export class PDFProcessor implements DocumentProcessor {
  extensions = ['.pdf'];

  async process(buffer: Buffer, options: ImportOptions = {}): Promise<ImportResult> {
    const warnings: string[] = [];

    try {
      const data = await pdf(buffer);

      // Extract metadata
      const metadata: DocumentMetadata = {
        pageCount: data.numpages,
        wordCount: countWords(data.text),
        extra: {
          pdfVersion: data.version,
          isEncrypted: data.info?.IsEncrypted || false,
        },
      };

      // Extract metadata from PDF info
      if (data.info) {
        if (data.info.Title) metadata.title = data.info.Title;
        if (data.info.Author) metadata.author = data.info.Author;
        if (data.info.CreationDate) {
          metadata.createdAt = this.parsePDFDate(data.info.CreationDate);
        }
        if (data.info.ModDate) {
          metadata.modifiedAt = this.parsePDFDate(data.info.ModDate);
        }
      }

      // Build markdown content
      const markdownParts: string[] = [];
      const headingOffset = options.headingOffset || 0;

      // Add title if available
      if (metadata.title && options.includeMetadata !== false) {
        markdownParts.push(heading(metadata.title, 1 + headingOffset));
      }

      // Add metadata section if requested
      if (options.includeMetadata) {
        markdownParts.push(this.formatMetadata(metadata, headingOffset));
      }

      // Process text content
      const processedText = this.processText(data.text);

      // Try to detect and format headings
      const formattedContent = this.detectAndFormatStructure(processedText, headingOffset);
      markdownParts.push(formattedContent);

      let markdown = markdownParts.join('\n');

      // Add table of contents if requested
      if (options.includeToc) {
        const toc = generateToc(markdown);
        // Insert TOC after the title
        const titleEnd = markdown.indexOf('\n\n');
        if (titleEnd > 0) {
          markdown = markdown.slice(0, titleEnd + 2) + toc + markdown.slice(titleEnd + 2);
        } else {
          markdown = toc + markdown;
        }
      }

      return {
        markdown: normalizeText(markdown),
        fileName: '',
        format: 'pdf',
        metadata,
        warnings,
      };
    } catch (error) {
      warnings.push(`Error processing PDF: ${error instanceof Error ? error.message : 'Unknown error'}`);

      return {
        markdown: `# Error Processing PDF\n\nFailed to extract content from the PDF file.\n\nError: ${error instanceof Error ? error.message : 'Unknown error'}`,
        fileName: '',
        format: 'pdf',
        metadata: {},
        warnings,
      };
    }
  }

  /**
   * Parse PDF date format (D:YYYYMMDDHHmmSS)
   */
  private parsePDFDate(dateStr: string): Date | undefined {
    try {
      // PDF date format: D:YYYYMMDDHHmmSS+HH'mm' or variations
      const match = dateStr.match(/D:(\d{4})(\d{2})(\d{2})(\d{2})?(\d{2})?(\d{2})?/);
      if (match) {
        const [, year, month, day, hour = '00', min = '00', sec = '00'] = match;
        return new Date(
          parseInt(year),
          parseInt(month) - 1,
          parseInt(day),
          parseInt(hour),
          parseInt(min),
          parseInt(sec)
        );
      }
    } catch {
      // Ignore date parsing errors
    }
    return undefined;
  }

  /**
   * Process raw PDF text
   */
  private processText(text: string): string {
    return text
      // Normalize line endings
      .replace(/\r\n/g, '\n')
      .replace(/\r/g, '\n')
      // Remove excessive whitespace
      .replace(/[ \t]+/g, ' ')
      // Fix common PDF extraction issues
      .replace(/\n /g, '\n')
      .replace(/ \n/g, '\n')
      // Preserve paragraph breaks
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  /**
   * Attempt to detect document structure and format as markdown
   */
  private detectAndFormatStructure(text: string, headingOffset: number): string {
    const lines = text.split('\n');
    const result: string[] = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();

      if (!line) {
        result.push('');
        continue;
      }

      // Detect potential headings (all caps, short lines at start of sections)
      if (this.isPotentialHeading(line, lines, i)) {
        result.push(heading(this.toTitleCase(line), 2 + headingOffset));
      } else if (this.isBulletPoint(line)) {
        result.push(this.formatBulletPoint(line));
      } else if (this.isNumberedItem(line)) {
        result.push(line);
      } else {
        result.push(line);
      }
    }

    return result.join('\n');
  }

  /**
   * Check if a line is likely a heading
   */
  private isPotentialHeading(line: string, allLines: string[], index: number): boolean {
    // All caps and relatively short
    if (line === line.toUpperCase() && line.length < 60 && line.length > 2) {
      // Check if preceded by blank line or at start
      if (index === 0 || !allLines[index - 1]?.trim()) {
        return true;
      }
    }
    return false;
  }

  /**
   * Check if a line is a bullet point
   */
  private isBulletPoint(line: string): boolean {
    return /^[•●○◦▪▫‣⁃]\s/.test(line) || /^[-*]\s/.test(line);
  }

  /**
   * Format a bullet point for markdown
   */
  private formatBulletPoint(line: string): string {
    return '- ' + line.replace(/^[•●○◦▪▫‣⁃\-*]\s*/, '');
  }

  /**
   * Check if a line is a numbered item
   */
  private isNumberedItem(line: string): boolean {
    return /^\d+[.)]\s/.test(line);
  }

  /**
   * Convert text to title case
   */
  private toTitleCase(text: string): string {
    return text
      .toLowerCase()
      .split(' ')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  }

  /**
   * Format metadata section
   */
  private formatMetadata(metadata: DocumentMetadata, headingOffset: number): string {
    const parts: string[] = [];

    if (metadata.author || metadata.createdAt || metadata.pageCount) {
      parts.push(heading('Document Information', 2 + headingOffset));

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
        parts.push(`**Pages:** ${metadata.pageCount}`);
      }
      if (metadata.wordCount) {
        parts.push(`**Word Count:** ~${metadata.wordCount}`);
      }

      parts.push('');
    }

    return parts.join('\n');
  }
}
