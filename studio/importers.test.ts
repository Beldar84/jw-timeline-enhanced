import { describe, expect, it } from 'vitest';
import { detectHeader, parseCsv, parseYear } from './importers';

describe('studio importers', () => {
  it('parses years in the formats used by the research workbook', () => {
    expect(parseYear('-3896')).toBe(-3896);
    expect(parseYear('3896 a. e. c.')).toBe(-3896);
    expect(parseYear('c. 98 e. c.')).toBe(98);
    expect(parseYear('1.943 a.e.c.')).toBe(-1943);
    expect(parseYear('−607')).toBe(-607);
    expect(parseYear('')).toBeNull();
    expect(parseYear('sin fecha')).toBeNull();
  });

  it('parses CSV with semicolons, quotes and line breaks', () => {
    const rows = parseCsv('ID;Nombre;Año\n113;"Nace Set; hijo de Adán";-3896\r\n114;"Dice ""hola""";-3791\n');
    expect(rows).toEqual([
      ['ID', 'Nombre', 'Año'],
      ['113', 'Nace Set; hijo de Adán', '-3896'],
      ['114', 'Dice "hola"', '-3791'],
    ]);
  });

  it('detects the header row and columns', () => {
    const { headerRow, mapping } = detectHeader([
      ['Hoja de trabajo'],
      ['ID', 'Nombre', 'Año (negativo = a.e.c.)', 'Fecha mostrada', 'Referencia bíblica', 'Enlace'],
    ]);
    expect(headerRow).toBe(1);
    expect(mapping).toEqual({ id: 0, name: 1, year: 2, bibleRef: 4, source: 5 });
  });
});
