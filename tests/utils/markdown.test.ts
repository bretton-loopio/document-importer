import {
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
} from '../../src/utils/markdown';

describe('Markdown Utilities', () => {
  describe('escapeMarkdown', () => {
    it('should escape special characters', () => {
      expect(escapeMarkdown('*bold*')).toBe('\\*bold\\*');
      expect(escapeMarkdown('_italic_')).toBe('\\_italic\\_');
      expect(escapeMarkdown('[link](url)')).toBe('\\[link\\]\\(url\\)');
    });

    it('should handle empty strings', () => {
      expect(escapeMarkdown('')).toBe('');
    });
  });

  describe('heading', () => {
    it('should create headings of different levels', () => {
      expect(heading('Title', 1)).toBe('# Title\n');
      expect(heading('Section', 2)).toBe('## Section\n');
      expect(heading('Subsection', 3)).toBe('### Subsection\n');
    });

    it('should cap heading level at 6', () => {
      expect(heading('Deep', 7)).toBe('###### Deep\n');
    });

    it('should ensure minimum level of 1', () => {
      expect(heading('Top', 0)).toBe('# Top\n');
    });

    it('should trim whitespace', () => {
      expect(heading('  Title  ', 1)).toBe('# Title\n');
    });
  });

  describe('table', () => {
    it('should create a markdown table from 2D array', () => {
      const data = [
        ['Name', 'Age'],
        ['Alice', 25],
        ['Bob', 30],
      ];
      const result = table(data);
      expect(result).toContain('| Name');
      expect(result).toContain('| Alice');
      expect(result).toContain('| ---');
    });

    it('should handle empty arrays', () => {
      expect(table([])).toBe('');
    });

    it('should handle null values', () => {
      const data = [
        ['A', 'B'],
        [null, 'value'],
      ];
      const result = table(data);
      expect(result).toContain('|');
    });

    it('should escape pipe characters', () => {
      const data = [
        ['Header'],
        ['value|with|pipes'],
      ];
      const result = table(data);
      expect(result).toContain('\\|');
    });
  });

  describe('list', () => {
    it('should create unordered list', () => {
      const items = ['First', 'Second', 'Third'];
      const result = list(items, false);
      expect(result).toBe('- First\n- Second\n- Third\n');
    });

    it('should create ordered list', () => {
      const items = ['First', 'Second', 'Third'];
      const result = list(items, true);
      expect(result).toBe('1. First\n2. Second\n3. Third\n');
    });

    it('should trim item whitespace', () => {
      expect(list(['  item  '])).toBe('- item\n');
    });
  });

  describe('blockquote', () => {
    it('should create blockquote from single line', () => {
      expect(blockquote('Quote text')).toBe('> Quote text\n');
    });

    it('should handle multiline quotes', () => {
      const result = blockquote('Line 1\nLine 2');
      expect(result).toBe('> Line 1\n> Line 2\n');
    });
  });

  describe('codeBlock', () => {
    it('should create code block without language', () => {
      expect(codeBlock('const x = 1;')).toBe('```\nconst x = 1;\n```\n');
    });

    it('should create code block with language', () => {
      expect(codeBlock('const x = 1;', 'javascript')).toBe(
        '```javascript\nconst x = 1;\n```\n'
      );
    });
  });

  describe('text formatting', () => {
    it('should create bold text', () => {
      expect(bold('important')).toBe('**important**');
    });

    it('should create italic text', () => {
      expect(italic('emphasis')).toBe('*emphasis*');
    });
  });

  describe('horizontalRule', () => {
    it('should create horizontal rule', () => {
      expect(horizontalRule()).toBe('\n---\n\n');
    });
  });

  describe('normalizeText', () => {
    it('should normalize line endings', () => {
      expect(normalizeText('line1\r\nline2\rline3')).toBe('line1\nline2\nline3');
    });

    it('should reduce multiple newlines', () => {
      expect(normalizeText('a\n\n\n\nb')).toBe('a\n\nb');
    });

    it('should trim whitespace', () => {
      expect(normalizeText('  text  ')).toBe('text');
    });
  });

  describe('countWords', () => {
    it('should count words correctly', () => {
      expect(countWords('Hello world')).toBe(2);
      expect(countWords('One two three four five')).toBe(5);
    });

    it('should handle empty strings', () => {
      expect(countWords('')).toBe(0);
      expect(countWords('   ')).toBe(0);
    });

    it('should handle multiple spaces', () => {
      expect(countWords('word1   word2    word3')).toBe(3);
    });
  });
});
