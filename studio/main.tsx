import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { CARD_DATA } from '../data/cards';
import { formatCardYear } from '../services/dlcFormat';
import type { ArtCrop, StudioCard, StudioDraft, StudioPackMeta, StudioPackSummary } from './draft';
import { CardCheck, STATE_LABELS, checkCard, nextFreeId, takenIdsOutside } from './model';
import { studioApi } from './api';
import Dialog from './Dialog';
import CardEditor from './CardEditor';
import CardPreview from './CardPreview';
import ImportDialog from './ImportDialog';
import PublishDialog from './PublishDialog';
import { COLOR_LABELS, PackForm } from './NewPackDialog';
import './studio.css';

type SaveState = 'saved' | 'pending' | 'saving' | 'error';
type DialogName = 'new-pack' | 'edit-pack' | 'import' | 'publish' | 'delete-card' | 'unpublish' | null;
type Filter = 'all' | 'draft' | 'ready' | 'error';

const LAST_PACK_KEY = 'jw-studio-last-pack';

const Studio: React.FC = () => {
  const [summaries, setSummaries] = useState<StudioPackSummary[]>([]);
  const [draft, setDraft] = useState<StudioDraft | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [saveState, setSaveState] = useState<SaveState>('saved');
  const [dialog, setDialog] = useState<DialogName>(null);
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const [loadError, setLoadError] = useState<string | null>(null);
  const saveTimer = useRef<number | null>(null);
  const latestDraft = useRef<StudioDraft | null>(null);

  const refreshSummaries = useCallback(async () => {
    const list = await studioApi.listPacks();
    setSummaries(list);
    return list;
  }, []);

  const openPack = useCallback(async (id: string) => {
    const loaded = await studioApi.getPack(id);
    latestDraft.current = loaded;
    setDraft(loaded);
    setSelectedId(loaded.cards[0]?.id ?? null);
    setSaveState('saved');
    try { localStorage.setItem(LAST_PACK_KEY, id); } catch { /* sin almacenamiento */ }
  }, []);

  useEffect(() => {
    refreshSummaries()
      .then(list => {
        let last: string | null = null;
        try { last = localStorage.getItem(LAST_PACK_KEY); } catch { /* sin almacenamiento */ }
        const target = list.find(pack => pack.id === last) ?? list[0];
        if (target) return openPack(target.id);
        return undefined;
      })
      .catch(error => setLoadError(error instanceof Error ? error.message : 'No se pudo conectar con el estudio.'));
  }, [refreshSummaries, openPack]);

  // Guardado automático del borrador
  const flushSave = useCallback(async () => {
    if (saveTimer.current) { window.clearTimeout(saveTimer.current); saveTimer.current = null; }
    const current = latestDraft.current;
    if (!current) return;
    setSaveState('saving');
    try {
      await studioApi.savePack(current);
      setSaveState(latestDraft.current === current ? 'saved' : 'pending');
      setSummaries(prev => prev.map(pack => pack.id === current.pack.id
        ? { ...pack, name: current.pack.name, icon: current.pack.icon, cardIds: current.cards.map(card => card.id), publishedVersion: current.publishedVersion }
        : pack));
    } catch {
      setSaveState('error');
    }
  }, []);

  const updateDraft = useCallback((updater: (current: StudioDraft) => StudioDraft, immediate = false) => {
    setDraft(current => {
      if (!current) return current;
      const next = updater(current);
      latestDraft.current = next;
      return next;
    });
    setSaveState('pending');
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => void flushSave(), immediate ? 0 : 700);
  }, [flushSave]);

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (saveState !== 'saved') { event.preventDefault(); }
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [saveState]);

  const taken = useMemo(() => (draft ? takenIdsOutside(draft.pack.id, summaries) : new Map<number, string>()), [draft?.pack.id, summaries]);
  const checks = useMemo(() => {
    const map = new Map<number, CardCheck>();
    draft?.cards.forEach(card => map.set(card.id, checkCard(card, draft, taken)));
    return map;
  }, [draft, taken]);

  const selected = draft?.cards.find(card => card.id === selectedId) ?? null;

  const updateCard = (id: number, patch: Partial<StudioCard>) =>
    updateDraft(current => ({ ...current, cards: current.cards.map(card => (card.id === id ? { ...card, ...patch } : card)) }));

  const addCard = () => {
    if (!draft) return;
    const id = nextFreeId(draft, summaries);
    updateDraft(current => ({ ...current, cards: [...current.cards, { id, name: '', year: null, bibleRef: '' }] }), true);
    setSelectedId(id);
    setFilter('all');
    setSearch('');
  };

  const createPack = async (meta: StudioPackMeta) => {
    const fresh: StudioDraft = { schema: 1, pack: meta, cards: [], publishedVersion: 0 };
    await studioApi.savePack(fresh);
    await refreshSummaries();
    await openPack(meta.id);
    setDialog(null);
  };

  const counts = useMemo(() => {
    const result = { all: 0, draft: 0, ready: 0, error: 0, published: 0 };
    checks.forEach(check => {
      result.all++;
      if (check.state === 'draft') result.draft++;
      if (check.state === 'ready' || check.state === 'changed') result.ready++;
      if (check.state === 'error') result.error++;
      if (check.state === 'published') result.published++;
    });
    return result;
  }, [checks]);

  const visibleCards = useMemo(() => {
    if (!draft) return [];
    const term = search.trim().toLowerCase();
    return [...draft.cards]
      .filter(card => {
        const state = checks.get(card.id)?.state;
        if (filter === 'draft' && state !== 'draft') return false;
        if (filter === 'ready' && state !== 'ready' && state !== 'changed') return false;
        if (filter === 'error' && state !== 'error') return false;
        return !term || card.name.toLowerCase().includes(term) || String(card.id).includes(term);
      })
      .sort((a, b) => (a.year ?? Infinity) - (b.year ?? Infinity) || a.id - b.id);
  }, [draft, checks, filter, search]);

  const pendingChanges = counts.ready > 0 || draft?.cards.some(card => card.publishedImage && checks.get(card.id)?.state === 'changed');

  if (loadError) {
    return (
      <main className="empty">
        <h1>Estudio de expansiones</h1>
        <p className="message message--error">{loadError}</p>
        <p>Arranca el estudio con <code>npm run studio</code> desde la carpeta del proyecto.</p>
      </main>
    );
  }

  return (
    <div className="studio">
      <header className="topbar">
        <div className="brand">
          <img src="/images/logo.webp" alt="" width={36} height={36} />
          <div>
            <span className="brand__eyebrow">JW Timeline</span>
            <h1>Estudio de expansiones</h1>
          </div>
        </div>

        {summaries.length > 0 && (
          <div className="pack-picker">
            <label htmlFor="pack-select" className="visually-hidden">Paquete</label>
            <select id="pack-select" value={draft?.pack.id ?? ''} disabled={busy}
              onChange={async (event) => { await flushSave(); await openPack(event.target.value); }}>
              {summaries.map(pack => (
                <option key={pack.id} value={pack.id}>{pack.icon} {pack.name}{pack.publishedVersion ? ` · v${pack.publishedVersion}` : ' · sin publicar'}</option>
              ))}
            </select>
            <button type="button" className="button button--quiet" onClick={() => setDialog('new-pack')} disabled={busy}>+ Nuevo paquete</button>
          </div>
        )}

        <div className="topbar__actions">
          <span className={`save save--${saveState}`} role="status">
            {saveState === 'saved' ? 'Guardado' : saveState === 'saving' ? 'Guardando…' : saveState === 'pending' ? 'Cambios sin guardar' : 'Error al guardar'}
          </span>
          {draft && (
            <>
              <button type="button" className="button" onClick={() => setDialog('import')} disabled={busy}>Importar Excel/CSV</button>
              <button type="button" className="button button--primary" disabled={busy}
                onClick={async () => { await flushSave(); setDialog('publish'); }}>
                Publicar{pendingChanges ? ' •' : ''}
              </button>
            </>
          )}
        </div>
      </header>

      {!draft ? (
        <main className="empty">
          <h2>Crea tu primer paquete de cartas</h2>
          <p>
            Cada paquete es una expansión descargable del juego: un conjunto de acontecimientos con su año,
            su referencia bíblica y una ilustración. Puedes importar las filas de tu Excel de investigación
            y añadir las ilustraciones poco a poco; solo se publican las cartas que ya tienen imagen.
          </p>
          <button type="button" className="button button--primary" onClick={() => setDialog('new-pack')}>Crear paquete</button>
        </main>
      ) : (
        <main className="workspace">
          <aside className="sidebar" aria-label="Cartas del paquete">
            <div className="pack-card" style={{ borderColor: COLOR_LABELS[draft.pack.color].value }}>
              <span className="pack-card__icon" aria-hidden="true">{draft.pack.icon}</span>
              <div className="pack-card__text">
                <strong>{draft.pack.name}</strong>
                <span>{draft.publishedVersion ? `Publicado v${draft.publishedVersion}` : 'Sin publicar'} · {counts.published} publicadas · {counts.all} en total</span>
              </div>
              <button type="button" className="icon-button" aria-label="Editar datos del paquete" onClick={() => setDialog('edit-pack')}>✎</button>
            </div>

            <div className="list-tools">
              <label htmlFor="card-search" className="visually-hidden">Buscar carta</label>
              <input id="card-search" type="search" placeholder="Buscar por nombre o ID" value={search}
                onChange={(event) => setSearch(event.target.value)} />
              <div className="segmented" role="radiogroup" aria-label="Filtrar cartas">
                {([['all', `Todas ${counts.all}`], ['draft', `Sin imagen ${counts.draft}`], ['ready', `Por publicar ${counts.ready}`], ['error', `Revisar ${counts.error}`]] as [Filter, string][])
                  .map(([value, label]) => (
                    <label key={value} className={filter === value ? 'is-active' : ''}>
                      <input type="radio" name="filter" value={value} checked={filter === value} onChange={() => setFilter(value)} />
                      {label}
                    </label>
                  ))}
              </div>
            </div>

            <ul className="card-list">
              {visibleCards.map(card => {
                const check = checks.get(card.id)!;
                return (
                  <li key={card.id}>
                    <button type="button" className={`card-row${card.id === selectedId ? ' card-row--active' : ''}`}
                      aria-current={card.id === selectedId} onClick={() => setSelectedId(card.id)}>
                      <span className={`dot dot--${check.state}`} aria-hidden="true" />
                      <span className="card-row__main">
                        <span className="card-row__name">{card.name || <em>Sin nombre</em>}</span>
                        <span className="card-row__meta">#{card.id} · {card.year === null ? 'sin año' : formatCardYear(card.year)}</span>
                      </span>
                      <span className="visually-hidden">{STATE_LABELS[check.state]}</span>
                    </button>
                  </li>
                );
              })}
              {visibleCards.length === 0 && <li className="hint card-list__empty">No hay cartas con este filtro.</li>}
            </ul>

            <button type="button" className="button button--block" onClick={addCard}>+ Añadir carta</button>
          </aside>

          {selected ? (
            <>
              <CardEditor
                key={selected.id}
                draft={draft}
                card={selected}
                check={checks.get(selected.id)!}
                onChange={(patch) => updateCard(selected.id, patch)}
                onDelete={() => setDialog('delete-card')}
              />
              <CardPreview
                packId={draft.pack.id}
                card={selected}
                onCropChange={(crop: ArtCrop) => selected.art && updateCard(selected.id, { art: { ...selected.art, crop } })}
              />
            </>
          ) : (
            <section className="editor editor--empty">
              <p>Selecciona una carta de la lista, añade una nueva o importa las filas de tu Excel.</p>
              <p className="hint">El mazo base tiene {CARD_DATA.length} cartas (IDs 1–{CARD_DATA.length}). Las expansiones usan IDs desde el 113.</p>
            </section>
          )}
        </main>
      )}

      <Dialog open={dialog === 'new-pack'} title="Nuevo paquete" onClose={() => setDialog(null)}>
        <PackForm existing={summaries} submitLabel="Crear paquete" onSubmit={(meta) => void createPack(meta)} />
      </Dialog>

      {draft && (
        <>
          <Dialog open={dialog === 'edit-pack'} title="Datos del paquete" onClose={() => setDialog(null)}>
            <PackForm initial={draft.pack} existing={summaries} lockId submitLabel="Guardar"
              onSubmit={(meta) => { updateDraft(current => ({ ...current, pack: { ...current.pack, ...meta } }), true); setDialog(null); }} />
            {draft.publishedVersion > 0 && (
              <div className="danger-zone">
                <h3>Retirar del catálogo</h3>
                <p className="hint">Borra public/dlc/{draft.pack.id}/ para que deje de ofrecerse. El borrador y las ilustraciones se conservan.</p>
                <button type="button" className="button button--danger" onClick={() => setDialog('unpublish')}>Retirar paquete…</button>
              </div>
            )}
          </Dialog>

          <Dialog open={dialog === 'import'} title="Importar cartas" wide onClose={() => setDialog(null)}>
            <ImportDialog
              draft={draft}
              takenIds={taken}
              nextId={nextFreeId(draft, summaries)}
              onImport={(cards) => {
                updateDraft(current => ({ ...current, cards: [...current.cards, ...cards] }), true);
                setSelectedId(cards[0]?.id ?? selectedId);
                setFilter('all');
                setDialog(null);
              }}
            />
          </Dialog>

          <Dialog open={dialog === 'publish'} title={`Publicar «${draft.pack.name}»`} dismissible={!busy} onClose={() => setDialog(null)}>
            <PublishDialog
              draft={draft}
              checks={checks}
              onBusyChange={setBusy}
              onPublished={(published) => {
                updateDraft(() => published, true);
                void refreshSummaries();
              }}
            />
          </Dialog>

          <Dialog open={dialog === 'delete-card'} title="Eliminar carta" onClose={() => setDialog(null)}>
            <p>¿Eliminar «{selected?.name || `carta ${selected?.id}`}» del paquete? Si ya estaba publicada, desaparecerá en la próxima publicación.</p>
            <div className="dialog__actions">
              <button type="button" className="button" onClick={() => setDialog(null)}>Cancelar</button>
              <button type="button" className="button button--danger" onClick={() => {
                const id = selectedId;
                updateDraft(current => ({ ...current, cards: current.cards.filter(card => card.id !== id) }), true);
                setSelectedId(null);
                setDialog(null);
              }}>Eliminar</button>
            </div>
          </Dialog>

          <Dialog open={dialog === 'unpublish'} title="Retirar paquete" onClose={() => setDialog(null)}>
            <p>Se borrará <code>public/dlc/{draft.pack.id}/</code> y el paquete dejará de aparecer en el juego tras el próximo despliegue. Quien lo tenga descargado lo conservará hasta que lo elimine.</p>
            <div className="dialog__actions">
              <button type="button" className="button" onClick={() => setDialog(null)}>Cancelar</button>
              <button type="button" className="button button--danger" onClick={async () => {
                await studioApi.unpublish(draft.pack.id);
                await refreshSummaries();
                await openPack(draft.pack.id);
                setDialog(null);
              }}>Retirar</button>
            </div>
          </Dialog>
        </>
      )}
    </div>
  );
};

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Studio />
  </React.StrictMode>,
);
