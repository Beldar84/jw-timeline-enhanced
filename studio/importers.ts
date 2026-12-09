// Importación de filas desde Excel (.xlsx) o CSV sin dependencias externas:
// el .xlsx es un ZIP de XML, que se descomprime con DecompressionStream.

export interface SheetData {
  name: string;
  rows: string[][];
}

// ---------- ZIP ----------

interface ZipEntry {
  name: string;
  method: number;
  compressedSize: number;
  localHeaderOffset: number;
}

function readZipDirectory(buffer: ArrayBuffer): ZipEntry[] {
  const view = new DataView(buffer);
  let eocd = -1;
  for (let offset = buffer.byteLength - 22; offset >= Math.max(0, buffer.byteLength - 65_557); offset--) {
    if (view.getUint32(offset, true) === 0x06054b50) { eocd = offset; break; }
  }
  if (eocd < 0) throw new Error('El archivo no es un .xlsx válido.');
  const count = view.getUint16(eocd + 10, true);
  let pointer = view.getUint32(eocd + 16, true);
  const decoder = new TextDecoder();
  const entries: ZipEntry[] = [];
  for (let index = 0; index < count; index++) {
    if (view.getUint32(pointer, true) !== 0x02014b50) throw new Error('ZIP dañado.');
    const method = view.getUint16(pointer + 10, true);
    const compressedSize = view.getUint32(pointer + 20, true);
    const nameLength = view.getUint16(pointer + 28, true);
    const extraLength = view.getUint16(pointer + 30, true);
    const commentLength = view.getUint16(pointer + 32, true);
    const localHeaderOffset = view.getUint32(pointer + 42, true);
    const name = decoder.decode(new Uint8Array(buffer, pointer + 46, nameLength));
    entries.push({ name, method, compressedSize, localHeaderOffset });
    pointer += 46 + nameLength + extraLength + commentLength;
  }
  return entries;
}

async function readZipText(buffer: ArrayBuffer, entry: ZipEntry): Promise<string> {
  const view = new DataView(buffer);
  const start = entry.localHeaderOffset;
  const dataStart = start + 30 + view.getUint16(start + 26, true) + view.getUint16(start + 28, true);
  const data = new Uint8Array(buffer, dataStart, entry.compressedSize);
  if (entry.method === 0) return new TextDecoder().decode(data);
  if (entry.method !== 8) throw new Error('Compresión del .xlsx no soportada.');
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Response(stream).text();
}

// ---------- XLSX ----------

function columnIndex(reference: string): number {
  const letters = reference.replace(/\d+/g, '');
  let index = 0;
  for (const letter of letters) index = index * 26 + (letter.charCodeAt(0) - 64);
  return index - 1;
}

const parseXml = (text: string) => new DOMParser().parseFromString(text, 'application/xml');
// Algunos generadores usan prefijos (<x:sheet>): se busca por nombre local.
const byTag = (node: Document | Element, name: string) => Array.from(node.getElementsByTagNameNS('*', name));
const textOf = (node: Element | null | undefined) =>
  node ? byTag(node, 't').map(t => t.textContent || '').join('') || node.textContent || '' : '';

export async function readXlsx(file: File): Promise<SheetData[]> {
  const buffer = await file.arrayBuffer();
  const entries = readZipDirectory(buffer);
  const byName = new Map(entries.map(entry => [entry.name, entry]));
  const read = async (name: string) => {
    const entry = byName.get(name);
    return entry ? readZipText(buffer, entry) : null;
  };

  const workbookXml = await read('xl/workbook.xml');
  if (!workbookXml) throw new Error('El archivo no contiene un libro de Excel.');
  const relsXml = await read('xl/_rels/workbook.xml.rels');
  const targets = new Map<string, string>();
  if (relsXml) {
    for (const rel of byTag(parseXml(relsXml), 'Relationship')) {
      const target = rel.getAttribute('Target') || '';
      targets.set(rel.getAttribute('Id') || '', target.startsWith('/') ? target.slice(1) : `xl/${target}`);
    }
  }

  const sharedStringsXml = await read('xl/sharedStrings.xml');
  const sharedStrings = sharedStringsXml
    ? byTag(parseXml(sharedStringsXml), 'si').map(si => textOf(si))
    : [];

  const sheets: SheetData[] = [];
  const sheetNodes = byTag(parseXml(workbookXml), 'sheet');
  for (const [index, sheet] of sheetNodes.entries()) {
    const relId = sheet.getAttribute('r:id') || sheet.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id') || '';
    const path = targets.get(relId) || `xl/worksheets/sheet${index + 1}.xml`;
    const xml = await read(path);
    if (!xml) continue;
    const rows: string[][] = [];
    for (const row of byTag(parseXml(xml), 'row')) {
      const values: string[] = [];
      for (const cell of byTag(row, 'c')) {
        const column = columnIndex(cell.getAttribute('r') || 'A');
        const type = cell.getAttribute('t');
        const raw = byTag(cell, 'v')[0]?.textContent ?? '';
        let value = raw;
        if (type === 's') value = sharedStrings[Number(raw)] ?? '';
        else if (type === 'inlineStr') value = textOf(byTag(cell, 'is')[0]);
        values[column] = value;
      }
      rows.push(Array.from(values, value => value ?? ''));
    }
    sheets.push({ name: sheet.getAttribute('name') || `Hoja ${index + 1}`, rows });
  }
  return sheets;
}

// ---------- CSV ----------

export function parseCsv(text: string): string[][] {
  const clean = text.replace(/^﻿/, '');
  const firstLine = clean.split(/\r?\n/, 1)[0] || '';
  const delimiter = [';', '\t', ','].sort((a, b) => firstLine.split(b).length - firstLine.split(a).length)[0];
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let index = 0; index < clean.length; index++) {
    const char = clean[index];
    if (quoted) {
      if (char === '"' && clean[index + 1] === '"') { field += '"'; index++; }
      else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"') {
      quoted = true;
    } else if (char === delimiter) {
      row.push(field); field = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && clean[index + 1] === '\n') index++;
      row.push(field); rows.push(row); row = []; field = '';
    } else {
      field += char;
    }
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows.filter(cells => cells.some(cell => cell.trim() !== ''));
}

export async function readSpreadsheet(file: File): Promise<SheetData[]> {
  if (/\.xlsx$/i.test(file.name)) return readXlsx(file);
  return [{ name: file.name, rows: parseCsv(await file.text()) }];
}

// ---------- Mapeo de columnas ----------

export type ColumnKey = 'id' | 'name' | 'year' | 'bibleRef' | 'source';

export const COLUMN_LABELS: Record<ColumnKey, string> = {
  id: 'ID',
  name: 'Nombre',
  year: 'Año',
  bibleRef: 'Referencia bíblica',
  source: 'Fuente / enlace (nota interna)',
};

const normalize = (value: string) =>
  value.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();

const MATCHERS: Record<ColumnKey, (header: string) => boolean> = {
  id: header => header === 'id' || header.startsWith('id ') || header === 'numero',
  name: header => header.startsWith('nombre') || header.startsWith('titulo') || header.startsWith('evento') || header.startsWith('acontecimiento'),
  year: header => header.startsWith('ano') || header.startsWith('year') || header === 'fecha (numero)',
  bibleRef: header => header.includes('referencia') || header.includes('cita') || header.includes('texto biblico'),
  source: header => header.includes('enlace') || header.includes('fuente') || header.includes('url'),
};

export function detectHeader(rows: string[][]): { headerRow: number; mapping: Partial<Record<ColumnKey, number>> } {
  for (let rowIndex = 0; rowIndex < Math.min(rows.length, 10); rowIndex++) {
    const headers = rows[rowIndex].map(normalize);
    const mapping: Partial<Record<ColumnKey, number>> = {};
    (Object.keys(MATCHERS) as ColumnKey[]).forEach(key => {
      const column = headers.findIndex(header => MATCHERS[key](header));
      if (column >= 0) mapping[key] = column;
    });
    if (mapping.name !== undefined && mapping.year !== undefined) return { headerRow: rowIndex, mapping };
  }
  return { headerRow: 0, mapping: {} };
}

/** "−1943", "1943 a. e. c.", "c. 98 e. c.", "1.943" → número entero */
export function parseYear(value: string): number | null {
  const text = normalize(value).replace(/−/g, '-');
  if (!text) return null;
  const numeric = Number(text.replace(/\s/g, '').replace(/\.(?=\d{3}\b)/g, '').replace(',', '.'));
  if (Number.isFinite(numeric) && Number.isInteger(numeric)) return numeric;
  const match = /(-?)\s*(\d[\d.]*)/.exec(text);
  if (!match) return null;
  const number = Number(match[2].replace(/\./g, ''));
  if (!Number.isInteger(number)) return null;
  const bce = match[1] === '-' || /a\.?\s*e\.?\s*c|a\.?\s*c\b|bce|antes/.test(text);
  return bce ? -number : number;
}
