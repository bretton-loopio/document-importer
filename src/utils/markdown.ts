/**
 * Utility functions for markdown generation
 */

/**
 * Escape special markdown characters in text
 */
export function escapeMarkdown(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/\*/g, '\\*')
    .replace(/_/g, '\\_')
    .replace(/\[/g, '\\[')
    .replace(/\]/g, '\\]')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    .replace(/~/g, '\\~')
    .replace(/`/g, '\\`')
    .replace(/>/g, '\\>')
    .replace(/#/g, '\\#')
    .replace(/\+/g, '\\+')
    .replace(/-/g, '\\-')
    .replace(/\./g, '\\.')
    .replace(/!/g, '\\!');
}

/**
 * Create a markdown heading
 */
export function heading(text: string, level: number = 1): string {
  const prefix = '#'.repeat(Math.min(Math.max(level, 1), 6));
  return `${prefix} ${text.trim()}\n`;
}

/**
 * Create a markdown table from 2D array
 */
export function table(data: (string | number | boolean | null)[][]): string {
  if (data.length === 0) return '';

  const rows = data.map((row) =>
    row.map((cell) => {
      const str = cell === null || cell === undefined ? '' : String(cell);
      // Escape pipe characters in cells
      return str.replace(/\|/g, '\\|').replace(/\n/g, ' ');
    })
  );

  // Find max width of each column for alignment
  const colWidths: number[] = [];
  rows.forEach((row) => {
    row.forEach((cell, i) => {
      colWidths[i] = Math.max(colWidths[i] || 0, cell.length, 3);
    });
  });

  // Build header row (use first row as header)
  const headerRow = rows[0] || [];
  const header = '| ' + headerRow.map((cell, i) => cell.padEnd(colWidths[i])).join(' | ') + ' |';

  // Build separator
  const separator = '| ' + colWidths.map((w) => '-'.repeat(w)).join(' | ') + ' |';

  // Build data rows
  const dataRows = rows.slice(1).map((row) => {
    const paddedCells = row.map((cell, i) => (cell || '').padEnd(colWidths[i] || 0));
    return '| ' + paddedCells.join(' | ') + ' |';
  });

  return [header, separator, ...dataRows].join('\n') + '\n';
}

/**
 * Create a markdown list
 */
export function list(items: string[], ordered: boolean = false): string {
  return items
    .map((item, index) => {
      const prefix = ordered ? `${index + 1}.` : '-';
      return `${prefix} ${item.trim()}`;
    })
    .join('\n') + '\n';
}

/**
 * Create a markdown blockquote
 */
export function blockquote(text: string): string {
  return text
    .split('\n')
    .map((line) => `> ${line}`)
    .join('\n') + '\n';
}

/**
 * Create a markdown code block
 */
export function codeBlock(code: string, language: string = ''): string {
  return `\`\`\`${language}\n${code}\n\`\`\`\n`;
}

/**
 * Create bold text
 */
export function bold(text: string): string {
  return `**${text}**`;
}

/**
 * Create italic text
 */
export function italic(text: string): string {
  return `*${text}*`;
}

/**
 * Create a horizontal rule
 */
export function horizontalRule(): string {
  return '\n---\n\n';
}

/**
 * Clean and normalize text
 */
export function normalizeText(text: string): string {
  return text
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\t/g, '    ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Count words in text
 */
export function countWords(text: string): number {
  return text
    .trim()
    .split(/\s+/)
    .filter((word) => word.length > 0).length;
}

/**
 * Generate a table of contents from headings
 */
export function generateToc(markdown: string): string {
  const headingRegex = /^(#{1,6})\s+(.+)$/gm;
  const toc: string[] = ['## Table of Contents\n'];

  let match;
  while ((match = headingRegex.exec(markdown)) !== null) {
    const level = match[1].length;
    const text = match[2];
    const indent = '  '.repeat(level - 1);
    const anchor = text
      .toLowerCase()
      .replace(/[^\w\s-]/g, '')
      .replace(/\s+/g, '-');
    toc.push(`${indent}- [${text}](#${anchor})`);
  }

  return toc.join('\n') + '\n\n';
}
