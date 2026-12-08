/**
 * Infrastructure adapter for extracting plain text from digital bank statement PDFs
 * using unpdf (pure JS/ESM, zero Python or native C++ binaries).
 */
import fs from 'node:fs';
import { extractText } from 'unpdf';

/**
 * Reads a PDF file from disk and returns its text lines across all pages.
 */
export async function extractPdfTextFromFile(filePath: string): Promise<string> {
  const buffer = fs.readFileSync(filePath);
  const { text } = await extractText(new Uint8Array(buffer), { mergePages: false });
  return Array.isArray(text) ? text.join('\n') : String(text);
}
