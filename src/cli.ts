#!/usr/bin/env node

import { Command } from 'commander';
import * as fs from 'fs';
import * as path from 'path';
import { DocumentImporter } from './importer';
import { ImportOptions } from './types';

const program = new Command();

program
  .name('doc-import')
  .description('Universal Document Importer - Convert documents to markdown')
  .version('1.0.0');

program
  .command('convert')
  .description('Convert a document to markdown')
  .argument('<file>', 'Document file to convert (PDF, DOCX, XLSX, PPTX)')
  .option('-o, --output <file>', 'Output file (default: stdout)')
  .option('-m, --metadata', 'Include document metadata in output')
  .option('-t, --toc', 'Include table of contents')
  .option('-n, --notes', 'Include speaker notes (PowerPoint only)')
  .option('-s, --sheets <sheets>', 'Comma-separated list of sheet names (Excel only)')
  .option('--heading-offset <level>', 'Offset for heading levels', '0')
  .action(async (file: string, opts: Record<string, any>) => {
    try {
      const importer = new DocumentImporter();
      const absolutePath = path.resolve(file);

      // Check file exists
      if (!fs.existsSync(absolutePath)) {
        console.error(`Error: File not found: ${file}`);
        process.exit(1);
      }

      // Check if format is supported
      if (!importer.isSupported(absolutePath)) {
        console.error(
          `Error: Unsupported file format. Supported formats: ${importer.getSupportedExtensions().join(', ')}`
        );
        process.exit(1);
      }

      // Build options
      const options: ImportOptions = {
        includeMetadata: opts.metadata || false,
        includeToc: opts.toc || false,
        includeSpeakerNotes: opts.notes || false,
        headingOffset: parseInt(opts.headingOffset, 10) || 0,
      };

      if (opts.sheets) {
        options.sheets = opts.sheets.split(',').map((s: string) => s.trim());
      }

      // Import document
      console.error(`Converting ${file}...`);
      const result = await importer.importFromFile(absolutePath, options);

      // Output warnings
      if (result.warnings.length > 0) {
        console.error('\nWarnings:');
        result.warnings.forEach((w) => console.error(`  - ${w}`));
        console.error('');
      }

      // Output result
      if (opts.output) {
        const outputPath = path.resolve(opts.output);
        fs.writeFileSync(outputPath, result.markdown);
        console.error(`Output written to: ${outputPath}`);
      } else {
        console.log(result.markdown);
      }
    } catch (error) {
      console.error(`Error: ${error instanceof Error ? error.message : 'Unknown error'}`);
      process.exit(1);
    }
  });

program
  .command('batch')
  .description('Convert multiple documents and combine them')
  .argument('<files...>', 'Document files to convert')
  .option('-o, --output <file>', 'Output file (required)', 'combined.md')
  .option('-m, --metadata', 'Include document metadata in output')
  .action(async (files: string[], opts: Record<string, any>) => {
    try {
      const importer = new DocumentImporter();

      // Prepare inputs
      const inputs = files.map((file) => ({
        path: path.resolve(file),
      }));

      // Build options
      const options: ImportOptions = {
        includeMetadata: opts.metadata || false,
      };

      console.error(`Converting ${files.length} files...`);
      const result = await importer.importMultiple(inputs, options);

      // Output warnings
      if (result.warnings.length > 0) {
        console.error('\nWarnings:');
        result.warnings.forEach((w) => console.error(`  - ${w}`));
        console.error('');
      }

      // Write output
      const outputPath = path.resolve(opts.output);
      fs.writeFileSync(outputPath, result.markdown);
      console.error(`Output written to: ${outputPath}`);
    } catch (error) {
      console.error(`Error: ${error instanceof Error ? error.message : 'Unknown error'}`);
      process.exit(1);
    }
  });

program
  .command('info')
  .description('Show information about a document without converting')
  .argument('<file>', 'Document file to inspect')
  .action(async (file: string) => {
    try {
      const importer = new DocumentImporter();
      const absolutePath = path.resolve(file);

      if (!fs.existsSync(absolutePath)) {
        console.error(`Error: File not found: ${file}`);
        process.exit(1);
      }

      const result = await importer.importFromFile(absolutePath, {
        includeMetadata: true,
      });

      console.log('Document Information');
      console.log('====================');
      console.log(`File: ${result.fileName}`);
      console.log(`Format: ${result.format.toUpperCase()}`);

      if (result.metadata.title) {
        console.log(`Title: ${result.metadata.title}`);
      }
      if (result.metadata.author) {
        console.log(`Author: ${result.metadata.author}`);
      }
      if (result.metadata.createdAt) {
        console.log(`Created: ${result.metadata.createdAt.toLocaleDateString()}`);
      }
      if (result.metadata.modifiedAt) {
        console.log(`Modified: ${result.metadata.modifiedAt.toLocaleDateString()}`);
      }
      if (result.metadata.pageCount) {
        const label =
          result.format === 'xlsx' ? 'Sheets' :
          result.format === 'pptx' ? 'Slides' : 'Pages';
        console.log(`${label}: ${result.metadata.pageCount}`);
      }
      if (result.metadata.wordCount) {
        console.log(`Word Count: ~${result.metadata.wordCount}`);
      }

      if (result.warnings.length > 0) {
        console.log('\nWarnings:');
        result.warnings.forEach((w) => console.log(`  - ${w}`));
      }
    } catch (error) {
      console.error(`Error: ${error instanceof Error ? error.message : 'Unknown error'}`);
      process.exit(1);
    }
  });

program
  .command('formats')
  .description('List supported file formats')
  .action(() => {
    const importer = new DocumentImporter();

    console.log('Supported File Formats');
    console.log('======================');
    console.log('');
    console.log('PDF  (.pdf)   - Portable Document Format');
    console.log('Word (.docx)  - Microsoft Word Document');
    console.log('Excel (.xlsx) - Microsoft Excel Spreadsheet');
    console.log('PowerPoint (.pptx) - Microsoft PowerPoint Presentation');
    console.log('');
    console.log(`Extensions: ${importer.getSupportedExtensions().join(', ')}`);
  });

// Parse arguments
program.parse();
