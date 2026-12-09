import React, { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import Card from './Card';
import { soundService } from '../services/soundService';
import { dlcService } from '../services/dlcService';
import { CARD_DATA } from '../data/cards';
import {
  DlcCatalogEntry,
  DlcPackManifest,
  dlcCardToGameCard,
  formatBytes,
  formatCardYear,
  packAssetUrl,
} from '../services/dlcFormat';

// ============================================================
// JW Timeline — Expansiones (DLC)
// Catálogo de paquetes de cartas: descargar, activar/desactivar,
// actualizar y eliminar. Las cartas activas entran en el mazo.
// ============================================================

interface DlcPanelProps {
  onClose: () => void;
}

const ACCENTS: Record<string, string> = {
  gold: '#a8853c',
  crimson: '#8a3b2a',
  olive: '#5f6b2c',
  azure: '#2f5d8a',
  violet: '#5b3f7a',
  teal: '#2f6f6a',
};

// Revisión que cambia con cada notificación de dlcService (para re-renderizar)
let revision = 0;
dlcService.subscribe(() => { revision++; });
const subscribe = (listener: () => void) => dlcService.subscribe(listener);
const getRevision = () => revision;

const DlcPanel: React.FC<DlcPanelProps> = ({ onClose }) => {
  useSyncExternalStore(subscribe, getRevision);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [packErrors, setPackErrors] = useState<Record<string, string>>({});
  const [expanded, setExpanded] = useState<string | null>(null);
  const [previews, setPreviews] = useState<Record<string, DlcPackManifest>>({});
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const close = useCallback(() => {
    soundService.playClick();
    onClose();
  }, [onClose]);

  useEffect(() => {
    let active = true;
    dlcService.fetchCatalog()
      .catch(() => {
        if (active) setLoadError('Sin conexión: solo se muestran las expansiones ya descargadas.');
      })
      .finally(() => { if (active) setLoading(false); });
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => { active = false; window.removeEventListener('keydown', onKey); };
  }, [close]);

  const catalog = dlcService.getCatalog();
  const installed = dlcService.getInstalled();

  // Paquetes del catálogo + descargados que ya no figuran en él
  const packs = useMemo(() => {
    const list: Array<{ entry: DlcCatalogEntry | null; id: string }> =
      (catalog?.packs || []).map(entry => ({ entry, id: entry.id }));
    for (const pack of installed) {
      if (!list.some(item => item.id === pack.id)) list.push({ entry: null, id: pack.id });
    }
    return list;
  }, [catalog, installed]);

  const activeExtra = dlcService.getActiveCardCount();

  const setPackError = (id: string, message: string | null) =>
    setPackErrors(prev => {
      const next = { ...prev };
      if (message) next[id] = message; else delete next[id];
      return next;
    });

  const handleInstall = async (id: string) => {
    soundService.playClick();
    setPackError(id, null);
    try {
      await dlcService.install(id);
      soundService.playCorrect();
    } catch (error) {
      setPackError(id, error instanceof Error && error.message !== 'not-found'
        ? error.message
        : 'No se pudo descargar el paquete. Comprueba la conexión.');
      soundService.playIncorrect();
    }
  };

  const handleToggle = (id: string, enabled: boolean) => {
    soundService.playClick();
    dlcService.setEnabled(id, enabled);
  };

  const handleDelete = async (id: string) => {
    soundService.playClick();
    setConfirmDelete(null);
    await dlcService.uninstall(id);
    if (expanded === id) setExpanded(null);
  };

  const togglePreview = async (id: string) => {
    soundService.playClick();
    if (expanded === id) { setExpanded(null); return; }
    setExpanded(id);
    const local = dlcService.getInstalledPack(id)?.manifest;
    if (local) { setPreviews(prev => ({ ...prev, [id]: local })); return; }
    if (!previews[id]) {
      try {
        const manifest = await dlcService.fetchManifest(id);
        setPreviews(prev => ({ ...prev, [id]: manifest }));
      } catch {
        setPackError(id, 'No se pudo cargar la vista previa.');
      }
    }
  };

  return (
    <div
      className="fixed inset-0 flex items-center justify-center z-50 p-4"
      style={{ background: 'rgba(10,7,3,.9)', backdropFilter: 'blur(4px)' }}
      onClick={close}
      role="dialog"
      aria-modal="true"
      aria-labelledby="dlc-title"
    >
      <div
        className="parchment-panel w-full max-w-2xl px-5 sm:px-9 py-8 max-h-[92vh] overflow-y-auto"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="dlc-title" className="font-display font-bold text-2xl text-center tracking-wider m-0 mb-1" style={{ color: 'var(--ink)' }}>
          Expansiones
        </h2>
        <p className="font-body italic text-base text-center m-0 mb-5" style={{ color: 'var(--gold-dark)' }}>
          Paquetes de cartas nuevas. Se guardan en este dispositivo y funcionan sin conexión.
        </p>

        <p className="font-body text-[15px] text-center m-0 mb-6 px-4 py-2.5"
          style={{ borderLeft: '2px solid #a8853c', background: 'rgba(201,162,39,.1)', color: '#5c4a28' }}>
          Mazo actual: <strong>{CARD_DATA.length}</strong> cartas base
          {activeExtra > 0 && <> + <strong>{activeExtra}</strong> de expansiones</>}
        </p>

        {loadError && (
          <p role="status" className="font-body italic text-[14px] m-0 mb-4 px-3.5 py-2.5"
            style={{ border: '1px solid rgba(138,59,42,.35)', background: 'rgba(138,59,42,.07)', color: '#8a3b2a' }}>
            {loadError}
          </p>
        )}

        {loading && packs.length === 0 && (
          <p className="font-body italic text-center text-[15px] my-8" style={{ color: '#7c6a48' }}>Consultando el catálogo…</p>
        )}

        {!loading && packs.length === 0 && (
          <p className="font-body italic text-center text-[15px] my-8" style={{ color: '#7c6a48' }}>
            Todavía no hay expansiones publicadas. ¡Vuelve pronto!
          </p>
        )}

        <ul className="flex flex-col gap-4 m-0 p-0 list-none">
          {packs.map(({ entry, id }) => {
            const local = dlcService.getInstalledPack(id);
            const manifest = local?.manifest;
            const name = entry?.name || manifest?.name || id;
            const description = entry?.description ?? manifest?.description ?? '';
            const icon = entry?.icon || manifest?.icon || '✦';
            const accent = ACCENTS[entry?.color || manifest?.color || 'gold'] || ACCENTS.gold;
            const cardCount = entry?.cardCount ?? manifest?.cards.length ?? 0;
            const years = entry?.yearRange
              ?? (manifest ? [Math.min(...manifest.cards.map(c => c.year)), Math.max(...manifest.cards.map(c => c.year))] as [number, number] : null);
            const cover = entry?.cover || manifest?.cards[0]?.image;
            const progress = dlcService.getProgress(id);
            const downloading = progress !== undefined;
            const update = entry ? dlcService.hasUpdate(entry) : false;
            const preview = previews[id];

            return (
              <li key={id} className="rounded-sm" style={{ border: '1px solid rgba(120,94,48,.3)', background: 'rgba(255,255,255,.28)' }}>
                <div className="flex gap-4 p-3.5 sm:p-4">
                  <div className="flex-shrink-0 rounded-sm overflow-hidden" style={{ width: 64, aspectRatio: '508/768', border: `1.5px solid ${accent}`, background: '#e3d5b8' }}>
                    {cover && <img src={packAssetUrl(id, cover)} alt="" className="w-full h-full object-cover" loading="lazy" decoding="async" />}
                  </div>

                  <div className="flex-1 min-w-0">
                    <h3 className="font-display font-semibold text-[17px] leading-snug tracking-wide m-0 flex flex-wrap items-center gap-x-2 gap-y-1" style={{ color: 'var(--ink)' }}>
                      <span className="min-w-0 break-words"><span aria-hidden="true">{icon}</span> {name}</span>
                      {local && !update && (
                        <span className="font-display text-[10.5px] tracking-wider px-1.5 py-0.5 rounded-sm flex-shrink-0"
                          style={{ border: `1px solid ${accent}`, color: accent }}>DESCARGADO</span>
                      )}
                      {update && (
                        <span className="font-display text-[10.5px] tracking-wider px-1.5 py-0.5 rounded-sm flex-shrink-0"
                          style={{ background: accent, color: '#f2e8d5' }}>NUEVA VERSIÓN</span>
                      )}
                    </h3>
                    {description && <p className="font-body text-[15px] leading-snug m-0 mt-1" style={{ color: '#5c4a28' }}>{description}</p>}
                    <p className="font-body text-[13.5px] m-0 mt-1.5" style={{ color: '#7c6a48' }}>
                      {cardCount} {cardCount === 1 ? 'carta' : 'cartas'}
                      {years && <> · {formatCardYear(years[0])} – {formatCardYear(years[1])}</>}
                      {entry && entry.sizeBytes > 0 && <> · {formatBytes(entry.sizeBytes)}</>}
                      {!entry && local && <> · retirado del catálogo</>}
                    </p>

                    <div className="flex flex-wrap items-center gap-2.5 mt-3">
                      {downloading ? (
                        <div className="flex-1 min-w-[160px]" role="progressbar" aria-label={`Descargando ${name}`}
                          aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((progress || 0) * 100)}>
                          <div className="h-2 rounded-full overflow-hidden" style={{ background: 'rgba(120,94,48,.2)' }}>
                            <div className="h-full transition-all" style={{ width: `${Math.round((progress || 0) * 100)}%`, background: accent }} />
                          </div>
                          <p className="font-body italic text-[13px] m-0 mt-1" style={{ color: '#7c6a48' }}>
                            Descargando… {Math.round((progress || 0) * 100)} %
                          </p>
                        </div>
                      ) : (
                        <>
                          {entry && (!local || update) && (
                            <button onClick={() => handleInstall(id)} className="btn-gold px-4 py-2 text-[12px]">
                              {update ? `ACTUALIZAR A V${entry.version}` : 'DESCARGAR'}
                            </button>
                          )}
                          {local && (
                            <label className="flex items-center gap-2 cursor-pointer font-body text-[14.5px]" style={{ color: 'var(--ink)' }}>
                              <input type="checkbox" checked={local.enabled}
                                onChange={(event) => handleToggle(id, event.target.checked)}
                                style={{ width: 18, height: 18, accentColor: accent }} />
                              Incluir en el mazo
                            </label>
                          )}
                          <button onClick={() => togglePreview(id)} aria-expanded={expanded === id}
                            className="font-body italic text-[14px] cursor-pointer"
                            style={{ background: 'none', border: 'none', padding: 0, color: 'var(--gold-dark)', borderBottom: '1px solid rgba(138,106,42,.4)' }}>
                            {expanded === id ? 'Ocultar cartas' : 'Ver cartas'}
                          </button>
                          {local && (confirmDelete === id ? (
                            <span className="flex items-center gap-2 font-body text-[14px]" style={{ color: '#8a3b2a' }}>
                              ¿Eliminar del dispositivo?
                              <button onClick={() => handleDelete(id)} className="font-display text-[11.5px] tracking-wider px-2 py-1 rounded-sm cursor-pointer"
                                style={{ background: '#8a3b2a', color: '#f2e8d5', border: 'none' }}>SÍ</button>
                              <button onClick={() => { soundService.playClick(); setConfirmDelete(null); }} className="font-display text-[11.5px] tracking-wider px-2 py-1 rounded-sm cursor-pointer"
                                style={{ background: 'none', color: '#8a3b2a', border: '1px solid rgba(138,59,42,.5)' }}>NO</button>
                            </span>
                          ) : (
                            <button onClick={() => { soundService.playClick(); setConfirmDelete(id); }}
                              className="font-body italic text-[14px] cursor-pointer ml-auto"
                              style={{ background: 'none', border: 'none', padding: 0, color: '#8a3b2a' }}>
                              Eliminar
                            </button>
                          ))}
                        </>
                      )}
                    </div>

                    {packErrors[id] && (
                      <p role="alert" className="font-body italic text-[13.5px] m-0 mt-2" style={{ color: '#8a3b2a' }}>{packErrors[id]}</p>
                    )}
                  </div>
                </div>

                {expanded === id && (
                  <div className="px-3.5 sm:px-4 pb-4">
                    {!preview ? (
                      <p className="font-body italic text-[14px] m-0" style={{ color: '#7c6a48' }}>Cargando cartas…</p>
                    ) : (
                      <div className="grid gap-2.5" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(96px, 1fr))' }}>
                        {[...preview.cards].sort((a, b) => a.year - b.year).map(card => (
                          <Card key={card.id} card={dlcCardToGameCard(id, card)} showYear className="w-full" />
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>

        <p className="font-body italic text-[13.5px] text-center m-0 mt-6" style={{ color: '#7c6a48' }}>
          Las cartas de las expansiones activas aparecen en las partidas locales, contra la IA y en tiempo real que crees tú.
          Las partidas por turnos usan solo el mazo base.
        </p>

        <button onClick={close} className="btn-gold w-full py-3.5 text-sm mt-5">
          CERRAR
        </button>
      </div>
    </div>
  );
};

export default DlcPanel;
