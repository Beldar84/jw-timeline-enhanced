import React, { useId, useState } from 'react';
import { DLC_SCHEMA_VERSION, DlcPackManifest, formatBytes } from '../services/dlcFormat';
import type { StudioCard, StudioDraft } from './draft';
import { CardCheck, dataSignature, renderKey } from './model';
import { exportCard, sha256Prefix } from './cardRenderer';
import { getArtBitmap, studioApi } from './api';

interface PublishDialogProps {
  draft: StudioDraft;
  checks: Map<number, CardCheck>;
  onPublished: (draft: StudioDraft) => void;
  onBusyChange: (busy: boolean) => void;
}

type Phase = 'review' | 'working' | 'done' | 'error';

const PublishDialog: React.FC<PublishDialogProps> = ({ draft, checks, onPublished, onBusyChange }) => {
  const formId = useId();
  const included = draft.cards.filter(card => card.art && checks.get(card.id)?.state !== 'error');
  const blocked = draft.cards.filter(card => card.art && checks.get(card.id)?.state === 'error');
  const drafts = draft.cards.filter(card => !card.art);
  const toRender = included.filter(card => !card.publishedImage || card.publishedRenderKey !== renderKey(card));
  const [cover, setCover] = useState<number | undefined>(
    included.some(card => card.id === draft.pack.coverCardId) ? draft.pack.coverCardId : included[0]?.id,
  );
  const [phase, setPhase] = useState<Phase>('review');
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState('');
  const [publishedVersion, setPublishedVersion] = useState<number | null>(null);
  const nextVersion = draft.publishedVersion + 1;

  const publish = async () => {
    setPhase('working');
    onBusyChange(true);
    setProgress(0);
    try {
      const updated = new Map<number, Partial<StudioCard>>();
      let done = 0;
      for (const card of included) {
        let image = card.publishedImage;
        const key = renderKey(card);
        if (!image || card.publishedRenderKey !== key) {
          setMessage(`Componiendo «${card.name}»…`);
          const art = await getArtBitmap(draft.pack.id, card.art!.file, card.art!.uploadedAt);
          const { blob, extension } = await exportCard({
            id: card.id,
            name: card.name.trim(),
            art,
            artWidth: card.art!.width,
            artHeight: card.art!.height,
            crop: card.art!.crop,
          });
          const fileName = `${card.id}-${await sha256Prefix(blob)}.${extension}`;
          image = (await studioApi.uploadCardImage(draft.pack.id, fileName, blob)).image;
        }
        updated.set(card.id, { publishedImage: image, publishedRenderKey: key, publishedSignature: dataSignature(card) });
        done++;
        setProgress(done / included.length);
      }

      setMessage('Guardando el paquete y el catálogo…');
      const now = new Date().toISOString();
      const manifest: DlcPackManifest = {
        schema: DLC_SCHEMA_VERSION,
        id: draft.pack.id,
        name: draft.pack.name,
        description: draft.pack.description,
        icon: draft.pack.icon,
        color: draft.pack.color,
        version: nextVersion,
        updatedAt: now,
        cards: [...included]
          .sort((a, b) => (a.year as number) - (b.year as number) || a.id - b.id)
          .map(card => ({
            id: card.id,
            name: card.name.trim(),
            year: card.year as number,
            ...(card.bibleRef.trim() ? { bibleRef: card.bibleRef.trim() } : {}),
            image: updated.get(card.id)!.publishedImage as string,
          })),
      };
      const result = await studioApi.publish(draft.pack.id, manifest, cover);

      setPublishedVersion(result.version);
      const includedIds = new Set(included.map(card => card.id));
      onPublished({
        ...draft,
        pack: { ...draft.pack, coverCardId: cover },
        publishedVersion: result.version,
        publishedAt: now,
        cards: draft.cards.map(card => includedIds.has(card.id)
          ? { ...card, ...updated.get(card.id) }
          // Las que no se publican pierden la marca de publicadas
          : (({ publishedImage: _i, publishedRenderKey: _r, publishedSignature: _s, ...rest }) => rest)(card)),
      });
      setMessage(`Versión ${result.version} publicada: ${included.length} cartas, ${formatBytes(result.sizeBytes)}`
        + (result.removedFiles ? ` · ${result.removedFiles} imágenes antiguas eliminadas` : '') + '.');
      setPhase('done');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Error al publicar.');
      setPhase('error');
    } finally {
      onBusyChange(false);
    }
  };

  if (phase === 'done') {
    return (
      <div className="publish">
        <p className="message message--ok" role="status">{message}</p>
        <p>Para que llegue a los jugadores, sube los cambios al repositorio (Vercel desplegará solo):</p>
        <pre className="code">{`git add public/dlc dlc-src
git commit -m "DLC: ${draft.pack.name} v${publishedVersion}"
git push`}</pre>
        <p className="hint">Los jugadores verán el aviso «Nuevo» en el menú y podrán descargarlo desde «Expansiones de cartas».</p>
      </div>
    );
  }

  return (
    <div className="publish">
      <ul className="publish__summary">
        <li><strong>{included.length}</strong> cartas se publicarán ({toRender.length} con imagen nueva)</li>
        {drafts.length > 0 && <li><strong>{drafts.length}</strong> borradores sin ilustración se quedan fuera</li>}
        {blocked.length > 0 && (
          <li className="issue issue--error">
            <strong>{blocked.length}</strong> cartas con ilustración tienen errores y no se publicarán: {blocked.slice(0, 5).map(card => card.id).join(', ')}{blocked.length > 5 ? '…' : ''}
          </li>
        )}
      </ul>

      {included.length > 0 && (
        <div className="field">
          <label htmlFor={`${formId}-cover`}>Carta de portada en el catálogo</label>
          <select id={`${formId}-cover`} value={cover ?? ''} onChange={(event) => setCover(Number(event.target.value))} disabled={phase === 'working'}>
            {included.map(card => <option key={card.id} value={card.id}>{card.id} · {card.name}</option>)}
          </select>
        </div>
      )}

      {phase === 'working' && (
        <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)} aria-label="Publicando">
          <div className="progress__bar" style={{ width: `${Math.round(progress * 100)}%` }} />
        </div>
      )}
      {message && <p className={`message${phase === 'error' ? ' message--error' : ''}`} role={phase === 'error' ? 'alert' : 'status'} style={{ whiteSpace: 'pre-line' }}>{message}</p>}

      <div className="dialog__actions">
        <button type="button" className="button button--primary" disabled={included.length === 0 || phase === 'working'} onClick={() => void publish()}>
          {phase === 'working' ? 'Publicando…' : `Publicar versión ${nextVersion}`}
        </button>
      </div>
    </div>
  );
};

export default PublishDialog;
