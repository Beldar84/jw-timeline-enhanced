import React, { useId, useMemo, useState } from 'react';
import type { StudioCard, StudioDraft } from './draft';
import { COLUMN_LABELS, ColumnKey, SheetData, detectHeader, parseYear, readSpreadsheet } from './importers';

interface ImportDialogProps {
  draft: StudioDraft;
  takenIds: Map<number, string>;
  nextId: number;
  onImport: (cards: StudioCard[]) => void;
}

interface Candidate {
  row: number;
  id: number | null;
  name: string;
  year: number | null;
  bibleRef: string;
  source: string;
  status: 'ok' | 'taken' | 'invalid';
  reason?: string;
}

const ImportDialog: React.FC<ImportDialogProps> = ({ draft, takenIds, nextId, onImport }) => {
  const formId = useId();
  const [sheets, setSheets] = useState<SheetData[]>([]);
  const [fileName, setFileName] = useState('');
  const [sheetIndex, setSheetIndex] = useState(0);
  const [headerRow, setHeaderRow] = useState(0);
  const [mapping, setMapping] = useState<Partial<Record<ColumnKey, number>>>({});
  const [fromId, setFromId] = useState('');
  const [toId, setToId] = useState('');
  const [reassign, setReassign] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const selectSheet = (list: SheetData[], index: number) => {
    setSheetIndex(index);
    const detected = detectHeader(list[index]?.rows || []);
    setHeaderRow(detected.headerRow);
    setMapping(detected.mapping);
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setLoading(true);
    setError(null);
    try {
      const list = await readSpreadsheet(file);
      if (!list.length) throw new Error('No se encontraron hojas con datos.');
      setSheets(list);
      setFileName(file.name);
      // Preferir una hoja de «fechas adicionales» si existe
      const preferred = list.findIndex(sheet => /adicional|nuev|dlc/i.test(sheet.name));
      selectSheet(list, preferred >= 0 ? preferred : 0);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo leer el archivo.');
    } finally {
      setLoading(false);
    }
  };

  const sheet = sheets[sheetIndex];
  const headers = sheet?.rows[headerRow] || [];

  const candidates = useMemo<Candidate[]>(() => {
    if (!sheet || mapping.name === undefined || mapping.year === undefined) return [];
    const inPack = new Set(draft.cards.map(card => card.id));
    const seen = new Set<number>();
    const min = fromId ? Number(fromId) : -Infinity;
    const max = toId ? Number(toId) : Infinity;
    const list: Candidate[] = [];
    sheet.rows.slice(headerRow + 1).forEach((cells, offset) => {
      const cell = (key: ColumnKey) => (mapping[key] !== undefined ? String(cells[mapping[key] as number] ?? '').trim() : '');
      const rawId = cell('id');
      const id = rawId && /^\d+$/.test(rawId) ? Number(rawId) : null;
      if (id !== null && (id < min || id > max)) return;
      if (id === null && (fromId || toId)) return;
      const name = cell('name');
      const year = parseYear(cell('year'));
      if (!name && year === null) return;
      const candidate: Candidate = {
        row: headerRow + offset + 2,
        id,
        name,
        year,
        bibleRef: cell('bibleRef').slice(0, 60),
        source: cell('source'),
        status: 'ok',
      };
      if (!name || year === null) {
        candidate.status = 'invalid';
        candidate.reason = !name ? 'Sin nombre' : 'Año no reconocido';
      } else if (id !== null && (inPack.has(id) || takenIds.has(id) || seen.has(id) || id < 113)) {
        candidate.status = 'taken';
        candidate.reason = inPack.has(id) ? 'Ya está en el paquete' : takenIds.get(id) ? `ID usado por ${takenIds.get(id)}` : id < 113 ? 'ID del mazo base' : 'ID repetido';
      }
      if (id !== null) seen.add(id);
      list.push(candidate);
    });
    return list;
  }, [sheet, headerRow, mapping, fromId, toId, draft.cards, takenIds]);

  const importable = candidates.filter(candidate => candidate.status === 'ok' || (reassign && candidate.status === 'taken' && candidate.reason !== 'Ya está en el paquete'));
  const counts = {
    ok: candidates.filter(c => c.status === 'ok').length,
    taken: candidates.filter(c => c.status === 'taken').length,
    invalid: candidates.filter(c => c.status === 'invalid').length,
  };

  const doImport = () => {
    let next = nextId;
    const used = new Set([...draft.cards.map(card => card.id), ...takenIds.keys()]);
    const cards: StudioCard[] = importable.map(candidate => {
      let id = candidate.status === 'ok' && candidate.id !== null ? candidate.id : null;
      if (id === null) {
        while (used.has(next)) next++;
        id = next++;
      }
      used.add(id);
      return {
        id,
        name: candidate.name.slice(0, 70),
        year: candidate.year,
        bibleRef: candidate.bibleRef,
        ...(candidate.source ? { source: `${candidate.source}${fileName ? ` (importado de ${fileName}, fila ${candidate.row})` : ''}` } : {}),
      };
    });
    onImport(cards);
  };

  return (
    <div className="import">
      <div className="field">
        <label htmlFor={`${formId}-file`}>Archivo Excel (.xlsx) o CSV</label>
        <input id={`${formId}-file`} type="file" accept=".xlsx,.csv,.tsv,.txt,text/csv"
          onChange={(event) => void onFile(event.target.files?.[0])} />
        <span className="hint">Por ejemplo, outputs/jw-timeline-investigacion/cartas-jw-timeline-ampliado.xlsx (hoja «Fechas adicionales»).</span>
      </div>

      {loading && <p className="hint">Leyendo…</p>}
      {error && <p className="message message--error" role="alert">{error}</p>}

      {sheet && (
        <>
          <div className="import__grid">
            {sheets.length > 1 && (
              <div className="field">
                <label htmlFor={`${formId}-sheet`}>Hoja</label>
                <select id={`${formId}-sheet`} value={sheetIndex} onChange={(event) => selectSheet(sheets, Number(event.target.value))}>
                  {sheets.map((option, index) => <option key={option.name} value={index}>{option.name} ({option.rows.length} filas)</option>)}
                </select>
              </div>
            )}
            {(Object.keys(COLUMN_LABELS) as ColumnKey[]).map(key => (
              <div className="field" key={key}>
                <label htmlFor={`${formId}-col-${key}`}>{COLUMN_LABELS[key]}</label>
                <select id={`${formId}-col-${key}`} value={mapping[key] ?? ''}
                  onChange={(event) => setMapping(prev => ({ ...prev, [key]: event.target.value === '' ? undefined : Number(event.target.value) }))}>
                  <option value="">— no importar —</option>
                  {headers.map((header, index) => <option key={index} value={index}>{header || `Columna ${index + 1}`}</option>)}
                </select>
              </div>
            ))}
            <div className="field">
              <label htmlFor={`${formId}-from`}>Desde ID</label>
              <input id={`${formId}-from`} type="text" inputMode="numeric" value={fromId} placeholder="113"
                onChange={(event) => setFromId(event.target.value.replace(/\D/g, ''))} />
            </div>
            <div className="field">
              <label htmlFor={`${formId}-to`}>Hasta ID</label>
              <input id={`${formId}-to`} type="text" inputMode="numeric" value={toId} placeholder="130"
                onChange={(event) => setToId(event.target.value.replace(/\D/g, ''))} />
            </div>
          </div>

          <p className="import__summary" aria-live="polite">
            <strong>{counts.ok}</strong> filas listas · <strong>{counts.taken}</strong> con ID ocupado · <strong>{counts.invalid}</strong> incompletas
          </p>
          {counts.taken > 0 && (
            <label className="checkbox">
              <input type="checkbox" checked={reassign} onChange={(event) => setReassign(event.target.checked)} />
              Importar también las de ID ocupado con un ID nuevo (a partir del {nextId})
            </label>
          )}

          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Fila</th><th>ID</th><th>Nombre</th><th>Año</th><th>Referencia</th><th>Estado</th></tr></thead>
              <tbody>
                {candidates.slice(0, 200).map(candidate => (
                  <tr key={candidate.row} className={`row--${candidate.status}`}>
                    <td>{candidate.row}</td>
                    <td>{candidate.id ?? '—'}</td>
                    <td>{candidate.name}</td>
                    <td>{candidate.year ?? '?'}</td>
                    <td>{candidate.bibleRef}</td>
                    <td>{candidate.status === 'ok' ? 'Lista' : candidate.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {candidates.length > 200 && <p className="hint">… y {candidates.length - 200} filas más.</p>}
          </div>

          <div className="dialog__actions">
            <button type="button" className="button button--primary" disabled={importable.length === 0} onClick={doImport}>
              Importar {importable.length} {importable.length === 1 ? 'carta' : 'cartas'} como borradores
            </button>
          </div>
        </>
      )}
    </div>
  );
};

export default ImportDialog;
