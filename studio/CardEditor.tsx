import React, { useEffect, useId, useRef, useState } from 'react';
import { MAX_BIBLE_REF_LENGTH, MAX_CARD_NAME_LENGTH, formatCardYear } from '../services/dlcFormat';
import type { StudioCard, StudioDraft } from './draft';
import { CardCheck, STATE_LABELS, timelineContext } from './model';
import { prepareArt, studioApi } from './api';

interface CardEditorProps {
  draft: StudioDraft;
  card: StudioCard;
  check: CardCheck;
  onChange: (patch: Partial<StudioCard>) => void;
  onDelete: () => void;
}

const CardEditor: React.FC<CardEditorProps> = ({ draft, card, check, onChange, onDelete }) => {
  const formId = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [era, setEra] = useState<'bce' | 'ce'>(card.year !== null && card.year > 0 ? 'ce' : 'bce');
  const [yearText, setYearText] = useState(card.year === null ? '' : String(Math.abs(card.year)));

  // Al cambiar de carta, sincroniza los campos de año
  useEffect(() => {
    setEra(card.year !== null && card.year > 0 ? 'ce' : 'bce');
    setYearText(card.year === null ? '' : String(Math.abs(card.year)));
    setUploadError(null);
  }, [card.id]);

  const commitYear = (text: string, nextEra: 'bce' | 'ce') => {
    const digits = text.replace(/[^\d]/g, '');
    if (!digits) { onChange({ year: null }); return; }
    const value = Number(digits);
    onChange({ year: nextEra === 'bce' && value !== 0 ? -value : value });
  };

  const uploadFile = async (file: File | null | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) { setUploadError('El archivo no es una imagen.'); return; }
    setUploading(true);
    setUploadError(null);
    try {
      const art = await prepareArt(file);
      const { file: path } = await studioApi.uploadArt(draft.pack.id, `${card.id}.${art.extension}`, art.blob);
      onChange({
        art: {
          file: path,
          width: art.width,
          height: art.height,
          uploadedAt: new Date().toISOString(),
          crop: { zoom: 1, offsetX: 0, offsetY: 0 },
        },
      });
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : 'No se pudo subir la ilustración.');
    } finally {
      setUploading(false);
    }
  };

  // Pegar una imagen del portapapeles (⌘V) mientras se edita la carta
  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA'].includes(target.tagName)) return;
      const item = Array.from(event.clipboardData?.items || []).find(entry => entry.type.startsWith('image/'));
      if (item) {
        event.preventDefault();
        void uploadFile(item.getAsFile());
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  });

  const context = timelineContext(card, draft);

  return (
    <section className="editor" aria-labelledby={`${formId}-title`}>
      <div className="editor__head">
        <h2 id={`${formId}-title`}>Carta {card.id}</h2>
        <span className={`state state--${check.state}`}>{STATE_LABELS[check.state]}</span>
      </div>

      <form className="fields" onSubmit={(event) => event.preventDefault()}>
        <div className="field">
          <label htmlFor={`${formId}-name`}>Nombre del acontecimiento</label>
          <input id={`${formId}-name`} name="name" type="text" value={card.name} maxLength={MAX_CARD_NAME_LENGTH}
            autoComplete="off" required aria-describedby={`${formId}-name-hint`}
            onChange={(event) => onChange({ name: event.target.value })} />
          <span id={`${formId}-name-hint`} className="hint">{card.name.length}/{MAX_CARD_NAME_LENGTH} · aparece en la cartela y bajo la carta</span>
        </div>

        <fieldset className="field field--year">
          <legend>Año</legend>
          <div className="year-row">
            <label className="visually-hidden" htmlFor={`${formId}-year`}>Año (sin signo)</label>
            <input id={`${formId}-year`} name="year" type="text" inputMode="numeric" value={yearText}
              placeholder="1943" autoComplete="off"
              onChange={(event) => { setYearText(event.target.value); commitYear(event.target.value, era); }} />
            <label className="radio">
              <input type="radio" name={`${formId}-era`} checked={era === 'bce'}
                onChange={() => { setEra('bce'); commitYear(yearText, 'bce'); }} /> a.e.c.
            </label>
            <label className="radio">
              <input type="radio" name={`${formId}-era`} checked={era === 'ce'}
                onChange={() => { setEra('ce'); commitYear(yearText, 'ce'); }} /> e.c.
            </label>
          </div>
          {card.year !== null && <span className="hint">Se mostrará como <strong>{formatCardYear(card.year)}</strong></span>}
        </fieldset>

        <div className="field">
          <label htmlFor={`${formId}-ref`}>Referencia bíblica <span className="optional">(opcional)</span></label>
          <input id={`${formId}-ref`} name="bibleRef" type="text" value={card.bibleRef} maxLength={MAX_BIBLE_REF_LENGTH}
            placeholder="Génesis 5:3" autoComplete="off" onChange={(event) => onChange({ bibleRef: event.target.value })} />
        </div>

        <div className="field">
          <label htmlFor={`${formId}-source`}>Nota interna <span className="optional">(fuente, enlace… no se publica)</span></label>
          <textarea id={`${formId}-source`} name="source" rows={2} value={card.source || ''}
            onChange={(event) => onChange({ source: event.target.value })} />
        </div>
      </form>

      <div
        className={`dropzone${dragOver ? ' dropzone--over' : ''}`}
        onDragOver={(event) => { event.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(event) => { event.preventDefault(); setDragOver(false); void uploadFile(event.dataTransfer.files[0]); }}
      >
        <p>
          <strong>{card.art ? 'Cambiar ilustración' : 'Ilustración'}</strong><br />
          Arrastra una imagen aquí, pégala con ⌘V o
        </p>
        <button type="button" className="button" disabled={uploading} onClick={() => fileInput.current?.click()}>
          {uploading ? 'Procesando…' : 'Elegir archivo'}
        </button>
        <input ref={fileInput} type="file" accept="image/*" hidden
          onChange={(event) => { void uploadFile(event.target.files?.[0]); event.target.value = ''; }} />
        {card.art && <span className="hint">{card.art.width}×{card.art.height} px · se guarda en dlc-src/{draft.pack.id}/{card.art.file}</span>}
        {uploadError && <p className="message message--error" role="alert">{uploadError}</p>}
      </div>

      {(check.errors.length > 0 || check.warnings.length > 0) && (
        <ul className="issues" aria-live="polite">
          {check.errors.map(message => <li key={message} className="issue issue--error">{message}</li>)}
          {check.warnings.map(message => <li key={message} className="issue issue--warning">{message}</li>)}
        </ul>
      )}

      {context && (
        <div className="context">
          <h3>En la línea temporal</h3>
          <ol className="context__line">
            <li>{context.previous ? <><span>{context.previous.name}</span><small>{formatCardYear(context.previous.year)}</small></> : <em>— es la más antigua —</em>}</li>
            <li className="context__self"><span>{card.name || 'Esta carta'}</span><small>{formatCardYear(card.year as number)}</small></li>
            <li>{context.next ? <><span>{context.next.name}</span><small>{formatCardYear(context.next.year)}</small></> : <em>— es la más reciente —</em>}</li>
          </ol>
          {context.sameYear.length > 0 && (
            <p className="hint">
              Mismo año que: {context.sameYear.slice(0, 4).map(other => `«${other.name}»`).join(', ')}
              {context.sameYear.length > 4 && ` y ${context.sameYear.length - 4} más`}. En la partida valen ambos órdenes.
            </p>
          )}
        </div>
      )}

      <div className="editor__footer">
        <button type="button" className="button button--danger" onClick={onDelete}>Eliminar carta</button>
      </div>
    </section>
  );
};

export default CardEditor;
