import { DocumentImporter, createImporter } from '../src/importer';

describe('DocumentImporter', () => {
  let importer: DocumentImporter;

  beforeEach(() => {
    importer = new DocumentImporter();
  });

  describe('constructor', () => {
    it('should create an instance with default processors', () => {
      expect(importer).toBeInstanceOf(DocumentImporter);
    });
  });

  describe('isSupported', () => {
    it('should return true for supported formats', () => {
      expect(importer.isSupported('file.pdf')).toBe(true);
      expect(importer.isSupported('file.docx')).toBe(true);
      expect(importer.isSupported('file.xlsx')).toBe(true);
      expect(importer.isSupported('file.pptx')).toBe(true);
    });

    it('should return false for unsupported formats', () => {
      expect(importer.isSupported('file.txt')).toBe(false);
      expect(importer.isSupported('file.jpg')).toBe(false);
    });
  });

  describe('getSupportedExtensions', () => {
    it('should return array of extensions', () => {
      const extensions = importer.getSupportedExtensions();
      expect(Array.isArray(extensions)).toBe(true);
      expect(extensions.length).toBeGreaterThan(0);
    });
  });

  describe('getSupportedFormats', () => {
    it('should return array of formats', () => {
      const formats = importer.getSupportedFormats();
      expect(formats).toContain('pdf');
      expect(formats).toContain('docx');
      expect(formats).toContain('xlsx');
      expect(formats).toContain('pptx');
    });
  });

  describe('importFromFile', () => {
    it('should throw error for non-existent file', async () => {
      await expect(
        importer.importFromFile('/nonexistent/file.pdf')
      ).rejects.toThrow('File not found');
    });
  });

  describe('importFromBuffer', () => {
    it('should throw error for unsupported format', async () => {
      const buffer = Buffer.from('test content');
      await expect(
        importer.importFromBuffer(buffer, 'file.txt')
      ).rejects.toThrow('Unsupported file format');
    });
  });

  describe('createImporter', () => {
    it('should create a new DocumentImporter instance', () => {
      const instance = createImporter();
      expect(instance).toBeInstanceOf(DocumentImporter);
    });
  });
});
