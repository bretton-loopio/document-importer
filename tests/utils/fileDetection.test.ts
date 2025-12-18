import {
  detectFormatFromExtension,
  detectFormatFromContent,
  detectFormat,
  isSupported,
  getSupportedExtensions,
  getMimeType,
} from '../../src/utils/fileDetection';

describe('File Detection Utilities', () => {
  describe('detectFormatFromExtension', () => {
    it('should detect PDF format', () => {
      expect(detectFormatFromExtension('document.pdf')).toBe('pdf');
      expect(detectFormatFromExtension('DOCUMENT.PDF')).toBe('pdf');
    });

    it('should detect Word format', () => {
      expect(detectFormatFromExtension('document.docx')).toBe('docx');
      expect(detectFormatFromExtension('document.doc')).toBe('docx');
    });

    it('should detect Excel format', () => {
      expect(detectFormatFromExtension('spreadsheet.xlsx')).toBe('xlsx');
      expect(detectFormatFromExtension('spreadsheet.xls')).toBe('xlsx');
    });

    it('should detect PowerPoint format', () => {
      expect(detectFormatFromExtension('presentation.pptx')).toBe('pptx');
      expect(detectFormatFromExtension('presentation.ppt')).toBe('pptx');
    });

    it('should return null for unsupported formats', () => {
      expect(detectFormatFromExtension('file.txt')).toBeNull();
      expect(detectFormatFromExtension('file.jpg')).toBeNull();
      expect(detectFormatFromExtension('file')).toBeNull();
    });
  });

  describe('detectFormatFromContent', () => {
    it('should detect PDF from magic bytes', () => {
      const pdfBuffer = Buffer.from('%PDF-1.4 test content');
      expect(detectFormatFromContent(pdfBuffer)).toBe('pdf');
    });

    it('should detect ZIP-based formats with filename hint', () => {
      const zipHeader = Buffer.from([0x50, 0x4b, 0x03, 0x04]);
      expect(detectFormatFromContent(zipHeader, 'file.docx')).toBe('docx');
      expect(detectFormatFromContent(zipHeader, 'file.xlsx')).toBe('xlsx');
      expect(detectFormatFromContent(zipHeader, 'file.pptx')).toBe('pptx');
    });

    it('should return null for unknown content', () => {
      const unknownBuffer = Buffer.from('random content');
      expect(detectFormatFromContent(unknownBuffer)).toBeNull();
    });
  });

  describe('detectFormat', () => {
    it('should prefer extension-based detection', () => {
      const buffer = Buffer.from('any content');
      expect(detectFormat(buffer, 'file.pdf')).toBe('pdf');
      expect(detectFormat(buffer, 'file.docx')).toBe('docx');
    });

    it('should fall back to content detection', () => {
      const pdfBuffer = Buffer.from('%PDF-1.4 content');
      expect(detectFormat(pdfBuffer, 'unknown_file')).toBe('pdf');
    });
  });

  describe('isSupported', () => {
    it('should return true for supported formats', () => {
      expect(isSupported('file.pdf')).toBe(true);
      expect(isSupported('file.docx')).toBe(true);
      expect(isSupported('file.xlsx')).toBe(true);
      expect(isSupported('file.pptx')).toBe(true);
    });

    it('should return false for unsupported formats', () => {
      expect(isSupported('file.txt')).toBe(false);
      expect(isSupported('file.jpg')).toBe(false);
    });
  });

  describe('getSupportedExtensions', () => {
    it('should return array of supported extensions', () => {
      const extensions = getSupportedExtensions();
      expect(extensions).toContain('.pdf');
      expect(extensions).toContain('.docx');
      expect(extensions).toContain('.xlsx');
      expect(extensions).toContain('.pptx');
    });
  });

  describe('getMimeType', () => {
    it('should return correct MIME types', () => {
      expect(getMimeType('pdf')).toBe('application/pdf');
      expect(getMimeType('docx')).toBe(
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      );
      expect(getMimeType('xlsx')).toBe(
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      expect(getMimeType('pptx')).toBe(
        'application/vnd.openxmlformats-officedocument.presentationml.presentation'
      );
    });
  });
});
