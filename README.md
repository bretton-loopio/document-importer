# Universal Document Importer

A Node.js library and CLI tool for converting various document formats to markdown. Supports PDF, Word (DOCX), Excel (XLSX), and PowerPoint (PPTX) files.

## Features

- **Multi-format support**: PDF, Word, Excel, and PowerPoint
- **Markdown output**: Clean, readable markdown conversion
- **Metadata extraction**: Title, author, dates, page counts
- **CLI and API**: Use from command line or as a library
- **TypeScript**: Full type definitions included
- **Extensible**: Add custom processors for new formats

## Installation

```bash
npm install universal-document-importer
```

## CLI Usage

### Convert a single document

```bash
# Output to stdout
doc-import convert document.pdf

# Output to file
doc-import convert document.docx -o output.md

# Include metadata
doc-import convert report.pdf -m

# Include table of contents
doc-import convert book.docx -t

# PowerPoint with speaker notes
doc-import convert presentation.pptx -n

# Excel with specific sheets
doc-import convert data.xlsx -s "Sheet1,Summary"
```

### Convert multiple documents

```bash
doc-import batch file1.pdf file2.docx -o combined.md
```

### Get document information

```bash
doc-import info document.pdf
```

### List supported formats

```bash
doc-import formats
```

## API Usage

### Basic Usage

```typescript
import { importDocument } from 'universal-document-importer';

// Simple import
const result = await importDocument('document.pdf');
console.log(result.markdown);
```

### With Options

```typescript
import { DocumentImporter } from 'universal-document-importer';

const importer = new DocumentImporter();

// Import with options
const result = await importer.importFromFile('spreadsheet.xlsx', {
  includeMetadata: true,
  sheets: ['Sheet1', 'Data'],
});

console.log(result.markdown);
console.log(result.metadata);
```

### Import from Buffer

```typescript
import { importDocumentFromBuffer } from 'universal-document-importer';

const buffer = fs.readFileSync('document.docx');
const result = await importDocumentFromBuffer(buffer, 'document.docx');
```

### Import Multiple Documents

```typescript
const importer = new DocumentImporter();

const result = await importer.importMultiple([
  { path: 'doc1.pdf' },
  { path: 'doc2.docx' },
  { buffer: someBuffer, fileName: 'doc3.xlsx' },
]);

console.log(result.markdown); // Combined markdown
```

## Import Options

| Option | Type | Description |
|--------|------|-------------|
| `includeMetadata` | boolean | Include document metadata in output |
| `includeToc` | boolean | Generate table of contents |
| `sheets` | string[] | Excel: specific sheets to import |
| `includeSpeakerNotes` | boolean | PowerPoint: include speaker notes |
| `headingOffset` | number | Offset heading levels (0-5) |

## Result Object

```typescript
interface ImportResult {
  markdown: string;        // Converted markdown content
  fileName: string;        // Original file name
  format: DocumentFormat;  // Detected format
  metadata: {
    title?: string;
    author?: string;
    createdAt?: Date;
    modifiedAt?: Date;
    pageCount?: number;
    wordCount?: number;
    extra?: Record<string, unknown>;
  };
  warnings: string[];      // Any conversion warnings
}
```

## Supported Formats

| Format | Extensions | Features |
|--------|------------|----------|
| PDF | .pdf | Text extraction, metadata |
| Word | .docx, .doc | Headings, lists, tables, formatting |
| Excel | .xlsx, .xls | Sheets as tables, cell formatting |
| PowerPoint | .pptx, .ppt | Slides, speaker notes |

## Using Individual Processors

```typescript
import { PDFProcessor, DOCXProcessor, XLSXProcessor, PPTXProcessor } from 'universal-document-importer';

const pdfProcessor = new PDFProcessor();
const result = await pdfProcessor.process(buffer);
```

## Markdown Utilities

The library exports markdown utility functions:

```typescript
import {
  heading,
  table,
  list,
  blockquote,
  codeBlock,
  bold,
  italic
} from 'universal-document-importer';

// Create markdown programmatically
const md = heading('Title', 1) +
  table([['Name', 'Value'], ['A', '1']]) +
  list(['Item 1', 'Item 2']);
```

## Claude Code Integration

This library is designed to work seamlessly with Claude Code skills for processing documents. Claude can use the Read tool to read PDF, DOCX, XLSX, and PPTX files directly, which provides enhanced document understanding.

For best results with Claude:
1. Use Claude's built-in document reading capabilities for analysis
2. Use this library for batch processing or programmatic conversions
3. Combine both for comprehensive document workflows

## Development

```bash
# Install dependencies
npm install

# Build
npm run build

# Run tests
npm test

# Run CLI in development
npm run dev convert document.pdf
```

## License

MIT
