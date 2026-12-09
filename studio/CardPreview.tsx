import React, { useEffect, useRef, useState } from 'react';
import { formatCardYear } from '../services/dlcFormat';
import { ART_BOX, CARD_HEIGHT, CARD_WIDTH, artPlacement, exportCard, renderCard } from './cardRenderer';
import type { ArtCrop, StudioCard } from './draft';
import { getArtBitmap } from './api';

interface CardPreviewProps {
  packId: string;
  card: StudioCard;
  onCropChange: (crop: ArtCrop) => void;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const CardPreview: React.FC<CardPreviewProps> = ({ packId, card, onCropChange }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [loadedArt, setLoadedArt] = useState<{ key: string; bitmap: ImageBitmap } | null>(null);
  const [gameImage, setGameImage] = useState<{ key: string; src: string } | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const drag = useRef<{ x: number; y: number; crop: ArtCrop } | null>(null);
  const crop = card.art?.crop ?? { zoom: 1, offsetX: 0, offsetY: 0 };
  const artKey = card.art ? JSON.stringify([packId, card.id, card.art.file, card.art.uploadedAt]) : '';
  const bitmap = loadedArt?.key === artKey ? loadedArt.bitmap : null;
  const previewImage = gameImage?.key === artKey ? gameImage.src : null;

  useEffect(() => {
    let active = true;
    setLoadError(null);
    setDownloadError(null);
    if (!card.art || !artKey) return;
    getArtBitmap(packId, card.art.file, card.art.uploadedAt)
      .then(image => { if (active) setLoadedArt({ key: artKey, bitmap: image }); })
      .catch(error => { if (active) setLoadError(error instanceof Error ? error.message : 'Error al cargar'); });
    return () => { active = false; };
  }, [artKey, loadAttempt]);

  // Dibujo de la carta completa (y copia para la vista «en el juego»)
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const frame = requestAnimationFrame(() => {
      renderCard(ctx, {
        id: card.id,
        name: card.name,
        art: bitmap,
        artWidth: card.art?.width ?? 0,
        artHeight: card.art?.height ?? 0,
        crop,
        placeholder: card.art ? (loadError ? 'No se pudo cargar' : 'Cargando…') : 'Sin ilustración',
      });
      setGameImage({ key: artKey, src: canvas.toDataURL('image/jpeg', 0.8) });
    });
    return () => cancelAnimationFrame(frame);
  }, [bitmap, artKey, card.id, card.name, crop.zoom, crop.offsetX, crop.offsetY, card.art?.width, card.art?.height, loadError]);

  const downloadCard = async () => {
    if (!card.art || !bitmap || downloading) return;
    setDownloading(true);
    setDownloadError(null);
    try {
      const { blob, extension } = await exportCard({
        id: card.id,
        name: card.name,
        art: bitmap,
        artWidth: card.art.width,
        artHeight: card.art.height,
        crop,
      });
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      const slug = card.name.normalize('NFD').replace(/\p{Diacritic}/gu, '')
        .toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);
      anchor.href = objectUrl;
      anchor.download = `${card.id}-${slug || 'carta'}.${extension}`;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch (error) {
      setDownloadError(error instanceof Error ? error.message : 'No se pudo descargar la carta.');
    } finally {
      setDownloading(false);
    }
  };

  const canvasScale = () => (canvasRef.current ? canvasRef.current.getBoundingClientRect().width / CARD_WIDTH : 1);

  const onPointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!card.art) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, y: event.clientY, crop };
  };

  const onPointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drag.current || !card.art) return;
    const scale = canvasScale();
    const start = drag.current;
    const place = artPlacement(card.art.width, card.art.height, start.crop);
    const dx = (event.clientX - start.x) / scale;
    const dy = (event.clientY - start.y) / scale;
    onCropChange({
      zoom: start.crop.zoom,
      offsetX: place.overflowX > 0 ? clamp(start.crop.offsetX - (2 * dx) / place.overflowX, -1, 1) : 0,
      offsetY: place.overflowY > 0 ? clamp(start.crop.offsetY - (2 * dy) / place.overflowY, -1, 1) : 0,
    });
  };

  const endDrag = () => { drag.current = null; };

  const onWheel = (event: React.WheelEvent<HTMLCanvasElement>) => {
    if (!card.art) return;
    const zoom = clamp(crop.zoom * (event.deltaY < 0 ? 1.06 : 1 / 1.06), 1, 3);
    onCropChange({ ...crop, zoom: Math.round(zoom * 100) / 100 });
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLCanvasElement>) => {
    if (!card.art) return;
    const step = event.shiftKey ? 0.2 : 0.05;
    const moves: Record<string, Partial<ArtCrop>> = {
      ArrowLeft: { offsetX: clamp(crop.offsetX + step, -1, 1) },
      ArrowRight: { offsetX: clamp(crop.offsetX - step, -1, 1) },
      ArrowUp: { offsetY: clamp(crop.offsetY + step, -1, 1) },
      ArrowDown: { offsetY: clamp(crop.offsetY - step, -1, 1) },
      '+': { zoom: clamp(crop.zoom + 0.05, 1, 3) },
      '-': { zoom: clamp(crop.zoom - 0.05, 1, 3) },
    };
    const move = moves[event.key];
    if (move) {
      event.preventDefault();
      onCropChange({ ...crop, ...move });
    }
  };

  return (
    <div className="preview">
      <figure className="preview__full">
        <canvas
          ref={canvasRef}
          width={CARD_WIDTH}
          height={CARD_HEIGHT}
          className={card.art ? 'preview__canvas preview__canvas--pannable' : 'preview__canvas'}
          role="img"
          aria-label={`Vista previa de la carta «${card.name || 'sin título'}». ${card.art ? 'Arrastra para encuadrar, rueda o +/− para ampliar.' : ''}`}
          tabIndex={card.art ? 0 : -1}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onWheel={onWheel}
          onKeyDown={onKeyDown}
        />
        <figcaption>Imagen de la carta · {CARD_WIDTH}×{CARD_HEIGHT}</figcaption>
      </figure>

      <figure className="preview__game">
        {/* Mismo recorte que components/Card.tsx en el juego */}
        <div className="parchment-card game-card">
          <div className="torn-art" style={{ aspectRatio: '500/610' }}>
            {previewImage && <img src={previewImage} alt="" />}
          </div>
          <div className="game-card__text">
            <p className="game-card__name">{card.name || 'Sin título'}</p>
            {card.bibleRef && <p className="game-card__ref">{card.bibleRef}</p>}
            {card.year !== null && <p className="game-card__year">{formatCardYear(card.year)}</p>}
          </div>
        </div>
        <figcaption>Así se ve en la partida</figcaption>
      </figure>

      <div className="preview__download">
        <button type="button" className="button button--primary" disabled={!bitmap || downloading} onClick={() => void downloadCard()}>
          {downloading ? 'Preparando imagen…' : 'Descargar carta'}
        </button>
        {card.art && !bitmap && !loadError && <span className="hint" role="status">Cargando ilustración…</span>}
        {loadError && (
          <div className="preview__error" role="alert">
            <span>{loadError}</span>
            <button type="button" className="button button--quiet" onClick={() => setLoadAttempt(value => value + 1)}>Reintentar carga</button>
          </div>
        )}
        {downloadError && <p className="message message--error" role="alert">{downloadError} Puedes volver a intentarlo.</p>}
      </div>

      {card.art && (
        <div className="crop-controls">
          <label htmlFor="crop-zoom">Zoom</label>
          <input id="crop-zoom" type="range" min={1} max={3} step={0.01} value={crop.zoom}
            onChange={(event) => onCropChange({ ...crop, zoom: Number(event.target.value) })} />
          <output htmlFor="crop-zoom">{Math.round(crop.zoom * 100)} %</output>
          <button type="button" className="button button--quiet" onClick={() => onCropChange({ zoom: 1, offsetX: 0, offsetY: 0 })}>
            Centrar
          </button>
        </div>
      )}
      <p className="hint">
        {card.art
          ? 'Arrastra la ilustración para encuadrarla. La zona que ves arriba del recuadro dorado es la que muestra el juego.'
          : `Añade una ilustración: se recortará a ${ART_BOX.w}×${ART_BOX.h} px con borde rasgado.`}
      </p>
    </div>
  );
};

export default CardPreview;
