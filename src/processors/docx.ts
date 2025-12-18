import mammoth from 'mammoth';
import JSZip from 'jszip';
import { parseString } from 'xml2js';
import { promisify } from 'util';
import {
  DocumentProcessor,
  ImportResult,
  ImportOptions,
  DocumentMetadata,
} from '../types';
import { heading, normalizeText, countWords, generateToc } from '../utils/markdown';

const parseXml = promisify(parseString);

/**
 * Word Document (DOCX) Processor
 * Converts Word documents to markdown using mammoth
 */
export class DOCXProcessor implements DocumentProcessor {
  extensions = ['.docx', '.doc'];

  async process(buffer: Buffer, options: ImportOptions = {}): Promise<ImportResult> {
    const warnings: string[] = [];

    try {
      // Extract metadata from docx
      const metadata = await this.extractMetadata(buffer);

      // Convert to markdown using mammoth
      const result = await mammoth.convertToMarkdown(
        { buffer },
        {
          styleMap: [
            "p[style-name='Heading 1'] => h1:fresh",
            "p[style-name='Heading 2'] => h2:fresh",
            "p[style-name='Heading 3'] => h3:fresh",
            "p[style-name='Heading 4'] => h4:fresh",
            "p[style-name='Heading 5'] => h5:fresh",
            "p[style-name='Heading 6'] => h6:fresh",
            "p[style-name='Title'] => h1:fresh",
            "p[style-name='Subtitle'] => h2:fresh",
            "r[style-name='Strong'] => strong",
            "r[style-name='Emphasis'] => em",
            "p[style-name='Quote'] => blockquote:fresh",
            "p[style-name='Block Quote'] => blockquote:fresh",
          ],
        }
      );

      // Collect warnings from mammoth
      if (result.messages && result.messages.length > 0) {
        result.messages.forEach((msg) => {
          if (msg.type === 'warning') {
            warnings.push(msg.message);
          }
        });
      }

      // Process the markdown output
      let markdown = this.postProcessMarkdown(result.value, options);

      // Add metadata
      metadata.wordCount = countWords(markdown);

      // Build final output
      const markdownParts: string[] = [];
      const headingOffset = options.headingOffset || 0;

      // Add title if available and not already in content
      if (metadata.title && options.includeMetadata !== false) {
        const hasTitle = markdown.startsWith('# ');
        if (!hasTitle) {
          markdownParts.push(heading(metadata.title, 1 + headingOffset));
        }
      }

      // Add metadata section if requested
      if (options.includeMetadata) {
        markdownParts.push(this.formatMetadata(metadata, headingOffset));
      }

      markdownParts.push(markdown);

      markdown = markdownParts.join('\n');

      // Adjust heading levels if offset specified
      if (headingOffset > 0) {
        markdown = this.adjustHeadingLevels(markdown, headingOffset);
      }

      // Add table of contents if requested
      if (options.includeToc) {
        const toc = generateToc(markdown);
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
        format: 'docx',
        metadata,
        warnings,
      };
    } catch (error) {
      warnings.push(`Error processing DOCX: ${error instanceof Error ? error.message : 'Unknown error'}`);

      return {
        markdown: `# Error Processing Word Document\n\nFailed to extract content from the Word document.\n\nError: ${error instanceof Error ? error.message : 'Unknown error'}`,
        fileName: '',
        format: 'docx',
        metadata: {},
        warnings,
      };
    }
  }

  /**
   * Extract metadata from DOCX file
   */
  private async extractMetadata(buffer: Buffer): Promise<DocumentMetadata> {
    const metadata: DocumentMetadata = {};

    try {
      const zip = await JSZip.loadAsync(buffer);

      // Read core.xml for metadata
      const coreXml = await zip.file('docProps/core.xml')?.async('text');
      if (coreXml) {
        const coreData = await parseXml(coreXml) as any;
        const props = coreData['cp:coreProperties'] || coreData['coreProperties'] || {};

        if (props['dc:title']) {
          metadata.title = this.extractXmlValue(props['dc:title']);
        }
        if (props['dc:creator']) {
          metadata.author = this.extractXmlValue(props['dc:creator']);
        }
        if (props['dcterms:created']) {
          const created = this.extractXmlValue(props['dcterms:created']);
          if (created) metadata.createdAt = new Date(created);
        }
        if (props['dcterms:modified']) {
          const modified = this.extractXmlValue(props['dcterms:modified']);
          if (modified) metadata.modifiedAt = new Date(modified);
        }
      }

      // Read app.xml for additional metadata
      const appXml = await zip.file('docProps/app.xml')?.async('text');
      if (appXml) {
        const appData = await parseXml(appXml) as any;
        const props = appData['Properties'] || {};

        if (props['Pages']) {
          metadata.pageCount = parseInt(this.extractXmlValue(props['Pages']) || '0');
        }
        if (props['Words']) {
          metadata.wordCount = parseInt(this.extractXmlValue(props['Words']) || '0');
        }
      }
    } catch {
      // Metadata extraction is optional, continue without it
    }

    return metadata;
  }

  /**
   * Extract value from XML node
   */
  private extractXmlValue(node: unknown): string | undefined {
    if (typeof node === 'string') return node;
    if (Array.isArray(node)) {
      const first = node[0];
      if (typeof first === 'string') return first;
      if (typeof first === 'object' && first !== null && '_' in first) {
        return (first as { _: string })._;
      }
    }
    if (typeof node === 'object' && node !== null && '_' in node) {
      return (node as { _: string })._;
    }
    return undefined;
  }

  /**
   * Post-process mammoth markdown output
   */
  private postProcessMarkdown(markdown: string, options: ImportOptions): string {
    let result = markdown;

    // Fix common mammoth output issues
    result = result
      // Ensure proper spacing around headings
      .replace(/^(#{1,6}\s+.+)$/gm, '\n$1\n')
      // Fix excessive newlines
      .replace(/\n{3,}/g, '\n\n')
      // Fix list formatting
      .replace(/^\*\s+/gm, '- ')
      // Clean up empty lines at start
      .replace(/^\n+/, '')
      .trim();

    return result;
  }

  /**
   * Adjust heading levels by offset
   */
  private adjustHeadingLevels(markdown: string, offset: number): string {
    return markdown.replace(/^(#{1,6})\s+/gm, (match, hashes) => {
      const currentLevel = hashes.length;
      const newLevel = Math.min(currentLevel + offset, 6);
      return '#'.repeat(newLevel) + ' ';
    });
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
