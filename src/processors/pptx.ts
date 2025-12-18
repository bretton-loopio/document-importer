import JSZip from 'jszip';
import { parseString } from 'xml2js';
import { promisify } from 'util';
import {
  DocumentProcessor,
  ImportResult,
  ImportOptions,
  DocumentMetadata,
  PowerPointSlide,
} from '../types';
import { heading, normalizeText, list, horizontalRule, blockquote } from '../utils/markdown';

const parseXml = promisify(parseString);

/**
 * PowerPoint Document (PPTX) Processor
 * Converts PowerPoint presentations to markdown
 */
export class PPTXProcessor implements DocumentProcessor {
  extensions = ['.pptx', '.ppt'];

  async process(buffer: Buffer, options: ImportOptions = {}): Promise<ImportResult> {
    const warnings: string[] = [];

    try {
      const zip = await JSZip.loadAsync(buffer);

      // Extract metadata
      const metadata = await this.extractMetadata(zip);

      // Get slide order from presentation.xml
      const slideOrder = await this.getSlideOrder(zip);

      // Process each slide
      const slides: PowerPointSlide[] = [];
      for (let i = 0; i < slideOrder.length; i++) {
        const slideId = slideOrder[i];
        const slide = await this.processSlide(zip, slideId, i + 1, options);
        if (slide) {
          slides.push(slide);
        }
      }

      metadata.pageCount = slides.length;

      // Build markdown
      const markdownParts: string[] = [];
      const headingOffset = options.headingOffset || 0;

      // Add title
      if (metadata.title && options.includeMetadata !== false) {
        markdownParts.push(heading(metadata.title, 1 + headingOffset));
      } else if (slides.length > 0 && slides[0].title) {
        // Use first slide title as document title
        markdownParts.push(heading(slides[0].title, 1 + headingOffset));
      } else {
        markdownParts.push(heading('PowerPoint Presentation', 1 + headingOffset));
      }

      // Add metadata section if requested
      if (options.includeMetadata) {
        markdownParts.push(this.formatMetadata(metadata, headingOffset));
      }

      // Add each slide
      for (let i = 0; i < slides.length; i++) {
        const slide = slides[i];

        // Add slide heading
        const slideTitle = slide.title || `Slide ${slide.slideNumber}`;
        markdownParts.push(heading(`Slide ${slide.slideNumber}: ${slideTitle}`, 2 + headingOffset));

        // Add slide content
        if (slide.content.length > 0) {
          for (const content of slide.content) {
            markdownParts.push(content);
          }
        }

        // Add speaker notes if requested
        if (options.includeSpeakerNotes && slide.notes) {
          markdownParts.push(heading('Speaker Notes', 3 + headingOffset));
          markdownParts.push(blockquote(slide.notes));
        }

        // Add separator between slides
        if (i < slides.length - 1) {
          markdownParts.push(horizontalRule());
        }
      }

      // Handle empty presentation
      if (slides.length === 0) {
        markdownParts.push('*No slides found in presentation*\n');
        warnings.push('Presentation contains no slides');
      }

      const markdown = normalizeText(markdownParts.join('\n'));

      return {
        markdown,
        fileName: '',
        format: 'pptx',
        metadata,
        warnings,
      };
    } catch (error) {
      warnings.push(`Error processing PPTX: ${error instanceof Error ? error.message : 'Unknown error'}`);

      return {
        markdown: `# Error Processing PowerPoint\n\nFailed to extract content from the PowerPoint file.\n\nError: ${error instanceof Error ? error.message : 'Unknown error'}`,
        fileName: '',
        format: 'pptx',
        metadata: {},
        warnings,
      };
    }
  }

  /**
   * Extract metadata from PPTX file
   */
  private async extractMetadata(zip: JSZip): Promise<DocumentMetadata> {
    const metadata: DocumentMetadata = {};

    try {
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

        if (props['Slides']) {
          metadata.pageCount = parseInt(this.extractXmlValue(props['Slides']) || '0');
        }
      }
    } catch {
      // Metadata extraction is optional
    }

    return metadata;
  }

  /**
   * Get slide order from presentation.xml
   */
  private async getSlideOrder(zip: JSZip): Promise<string[]> {
    const slideOrder: string[] = [];

    try {
      const presXml = await zip.file('ppt/presentation.xml')?.async('text');
      if (presXml) {
        const presData = await parseXml(presXml) as any;
        const presentation = presData['p:presentation'] || presData['presentation'] || {};
        const sldIdLst = presentation['p:sldIdLst']?.[0] || {};
        const sldIds = sldIdLst['p:sldId'] || [];

        for (const sldId of sldIds) {
          const rId = sldId.$?.['r:id'];
          if (rId) {
            slideOrder.push(rId);
          }
        }
      }
    } catch {
      // Fall back to scanning for slide files
    }

    // If no slides found from presentation.xml, scan the zip
    if (slideOrder.length === 0) {
      const slideFiles = Object.keys(zip.files)
        .filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name))
        .sort((a, b) => {
          const numA = parseInt(a.match(/slide(\d+)/)?.[1] || '0');
          const numB = parseInt(b.match(/slide(\d+)/)?.[1] || '0');
          return numA - numB;
        });

      for (let i = 0; i < slideFiles.length; i++) {
        slideOrder.push(`slide${i + 1}`);
      }
    }

    return slideOrder;
  }

  /**
   * Process a single slide
   */
  private async processSlide(
    zip: JSZip,
    slideId: string,
    slideNumber: number,
    options: ImportOptions
  ): Promise<PowerPointSlide | null> {
    try {
      // Find the slide file
      let slideXml: string | undefined;
      const slideFile = zip.file(`ppt/slides/slide${slideNumber}.xml`);

      if (slideFile) {
        slideXml = await slideFile.async('text');
      } else {
        // Try to find by relationship
        const files = Object.keys(zip.files).filter((f) =>
          f.startsWith('ppt/slides/slide') && f.endsWith('.xml')
        );
        if (files[slideNumber - 1]) {
          slideXml = await zip.file(files[slideNumber - 1])?.async('text');
        }
      }

      if (!slideXml) return null;

      const slideData = await parseXml(slideXml) as any;
      const slide = slideData['p:sld'] || slideData['sld'] || {};

      // Extract text content
      const content: string[] = [];
      let title: string | undefined;

      const cSld = slide['p:cSld']?.[0] || {};
      const spTree = cSld['p:spTree']?.[0] || {};
      const shapes = spTree['p:sp'] || [];

      for (const shape of shapes) {
        const nvSpPr = shape['p:nvSpPr']?.[0] || {};
        const nvPr = nvSpPr['p:nvPr']?.[0] || {};
        const isTitle = nvPr['p:ph']?.[0]?.$?.type === 'title' ||
                       nvPr['p:ph']?.[0]?.$?.type === 'ctrTitle';

        const textContent = this.extractTextFromShape(shape);

        if (textContent) {
          if (isTitle && !title) {
            title = textContent;
          } else {
            content.push(textContent);
          }
        }
      }

      // Extract speaker notes if requested
      let notes: string | undefined;
      if (options.includeSpeakerNotes) {
        notes = await this.extractSpeakerNotes(zip, slideNumber);
      }

      return {
        slideNumber,
        title,
        content,
        notes,
      };
    } catch {
      return null;
    }
  }

  /**
   * Extract text from a shape element
   */
  private extractTextFromShape(shape: any): string | null {
    const txBody = shape['p:txBody']?.[0] || {};
    const paragraphs = txBody['a:p'] || [];

    const lines: string[] = [];

    for (const para of paragraphs) {
      const runs = para['a:r'] || [];
      let paraText = '';

      for (const run of runs) {
        const text = run['a:t']?.[0];
        if (text) {
          paraText += typeof text === 'string' ? text : text._ || '';
        }
      }

      // Check for bullet points
      const pPr = para['a:pPr']?.[0] || {};
      const isBullet = pPr['a:buChar'] || pPr['a:buAutoNum'];

      if (paraText.trim()) {
        if (isBullet) {
          lines.push(`- ${paraText.trim()}`);
        } else {
          lines.push(paraText.trim());
        }
      }
    }

    return lines.length > 0 ? lines.join('\n') : null;
  }

  /**
   * Extract speaker notes for a slide
   */
  private async extractSpeakerNotes(zip: JSZip, slideNumber: number): Promise<string | undefined> {
    try {
      const notesFile = zip.file(`ppt/notesSlides/notesSlide${slideNumber}.xml`);
      if (!notesFile) return undefined;

      const notesXml = await notesFile.async('text');
      const notesData = await parseXml(notesXml) as any;

      const notes = notesData['p:notes'] || {};
      const cSld = notes['p:cSld']?.[0] || {};
      const spTree = cSld['p:spTree']?.[0] || {};
      const shapes = spTree['p:sp'] || [];

      const noteTexts: string[] = [];

      for (const shape of shapes) {
        const nvSpPr = shape['p:nvSpPr']?.[0] || {};
        const nvPr = nvSpPr['p:nvPr']?.[0] || {};
        const isBody = nvPr['p:ph']?.[0]?.$?.type === 'body';

        if (isBody) {
          const text = this.extractTextFromShape(shape);
          if (text) {
            noteTexts.push(text);
          }
        }
      }

      return noteTexts.length > 0 ? noteTexts.join('\n') : undefined;
    } catch {
      return undefined;
    }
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
   * Format metadata section
   */
  private formatMetadata(metadata: DocumentMetadata, headingOffset: number): string {
    const parts: string[] = [];

    if (metadata.author || metadata.createdAt || metadata.pageCount) {
      parts.push(heading('Presentation Information', 2 + headingOffset));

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
        parts.push(`**Slides:** ${metadata.pageCount}`);
      }

      parts.push('');
    }

    return parts.join('\n');
  }
}
