import { describe, expect, it, vi } from 'vitest';
import { artPlacement, ART_BOX, createTornOutline } from './cardRenderer';
import { encodeCanvas } from './encodeCanvas';

describe('encodeCanvas', () => {
  it('returns WebP when the browser encodes the requested format', async () => {
    const webp = new Blob(['webp'], { type: 'image/webp' });
    const canvas = { toBlob: vi.fn((done: BlobCallback) => done(webp)) };

    await expect(encodeCanvas(canvas)).resolves.toEqual({ blob: webp, extension: 'webp' });
    expect(canvas.toBlob).toHaveBeenCalledTimes(1);
  });

  it('falls back to the actual JPEG format when WebP is unsupported', async () => {
    const jpeg = new Blob(['jpg'], { type: 'image/jpeg' });
    let calls = 0;
    const canvas = { toBlob: vi.fn((done: BlobCallback) => done(++calls === 1 ? null : jpeg)) };

    await expect(encodeCanvas(canvas)).resolves.toEqual({ blob: jpeg, extension: 'jpg' });
    expect(canvas.toBlob).toHaveBeenNthCalledWith(1, expect.any(Function), 'image/webp', 0.84);
    expect(canvas.toBlob).toHaveBeenNthCalledWith(2, expect.any(Function), 'image/jpeg', 0.88);
  });

  it('falls back to JPEG when the browser returns PNG for a WebP request', async () => {
    const png = new Blob(['png'], { type: 'image/png' });
    const jpeg = new Blob(['jpg'], { type: 'image/jpeg' });
    let calls = 0;
    const canvas = { toBlob: vi.fn((done: BlobCallback) => done(++calls === 1 ? png : jpeg)) };

    await expect(encodeCanvas(canvas)).resolves.toEqual({ blob: jpeg, extension: 'jpg' });
  });

  it('rejects if the browser cannot encode WebP or JPEG', async () => {
    const canvas = { toBlob: vi.fn((done: BlobCallback) => done(null)) };

    await expect(encodeCanvas(canvas)).rejects.toThrow('No se pudo generar la imagen de la carta.');
  });

  it('propagates a browser encoding exception so the editor can show a retry message', async () => {
    const canvas = { toBlob: vi.fn(() => { throw new DOMException('Canvas is tainted', 'SecurityError'); }) };

    await expect(encodeCanvas(canvas)).rejects.toThrow('Canvas is tainted');
  });
});

describe('artPlacement', () => {
  it('keeps the source centered at the cover scale and clamps offsets to the art bounds', () => {
    const centered = artPlacement(1000, 1000, { zoom: 1, offsetX: 0, offsetY: 0 });
    const farRight = artPlacement(1000, 1000, { zoom: 1, offsetX: 4, offsetY: 0 });
    const farLeft = artPlacement(1000, 1000, { zoom: 1, offsetX: -4, offsetY: 0 });

    expect(centered.x).toBeCloseTo(36 - centered.overflowX / 2);
    expect(farRight.x).toBeCloseTo(36 - farRight.overflowX);
    expect(farLeft.x).toBe(36);
    expect(farRight.x + farRight.w).toBeGreaterThanOrEqual(36 + 436);
  });
});

describe('createTornOutline', () => {
  it('keeps every irregular paper edge point inside the illustration box', () => {
    const outline = createTornOutline(40);
    const points = [...outline.top, ...outline.right, ...outline.bottom, ...outline.left];

    expect(points.length).toBeGreaterThan(100);
    for (const [x, y] of points) {
      expect(x).toBeGreaterThanOrEqual(ART_BOX.x);
      expect(x).toBeLessThanOrEqual(ART_BOX.x + ART_BOX.w);
      expect(y).toBeGreaterThanOrEqual(ART_BOX.y);
      expect(y).toBeLessThanOrEqual(ART_BOX.y + ART_BOX.h);
    }
  });
});
