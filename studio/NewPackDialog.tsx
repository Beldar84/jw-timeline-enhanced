import React, { useId, useState } from 'react';
import { DLC_PACK_COLORS, DlcPackColor, MAX_PACK_DESCRIPTION_LENGTH, MAX_PACK_NAME_LENGTH, PACK_ID_PATTERN } from '../services/dlcFormat';
import type { StudioPackMeta, StudioPackSummary } from './draft';
import { slugify } from './model';

export const COLOR_LABELS: Record<DlcPackColor, { label: string; value: string }> = {
  gold: { label: 'Oro', value: '#a8853c' },
  crimson: { label: 'Carmesí', value: '#8a3b2a' },
  olive: { label: 'Olivo', value: '#5f6b2c' },
  azure: { label: 'Azul', value: '#2f5d8a' },
  violet: { label: 'Violeta', value: '#5b3f7a' },
  teal: { label: 'Turquesa', value: '#2f6f6a' },
};

const ICONS = ['🌳', '👑', '📜', '🏛️', '⚔️', '🕊️', '🔥', '⛵', '🐑', '🌾', '✉️', '⭐'];

interface PackFormProps {
  initial?: StudioPackMeta;
  existing: StudioPackSummary[];
  submitLabel: string;
  lockId?: boolean;
  onSubmit: (meta: StudioPackMeta) => void;
}

export const PackForm: React.FC<PackFormProps> = ({ initial, existing, submitLabel, lockId = false, onSubmit }) => {
  const formId = useId();
  const [name, setName] = useState(initial?.name ?? '');
  const [id, setId] = useState(initial?.id ?? '');
  const [idTouched, setIdTouched] = useState(Boolean(initial));
  const [description, setDescription] = useState(initial?.description ?? '');
  const [icon, setIcon] = useState(initial?.icon ?? '🌳');
  const [color, setColor] = useState<DlcPackColor>(initial?.color ?? 'gold');

  const effectiveId = idTouched ? id : slugify(name);
  const idTaken = !lockId && existing.some(pack => pack.id === effectiveId);
  const idValid = PACK_ID_PATTERN.test(effectiveId) && !idTaken;

  return (
    <form
      className="fields"
      onSubmit={(event) => {
        event.preventDefault();
        if (!idValid || !name.trim()) return;
        onSubmit({ ...(initial || {}), id: effectiveId, name: name.trim(), description: description.trim(), icon: icon.trim() || '✦', color });
      }}
    >
      <div className="field">
        <label htmlFor={`${formId}-name`}>Nombre del paquete</label>
        <input id={`${formId}-name`} name="name" type="text" required maxLength={MAX_PACK_NAME_LENGTH} value={name}
          autoComplete="off" placeholder="De Adán a Abrahán" onChange={(event) => setName(event.target.value)} />
      </div>
      <div className="field">
        <label htmlFor={`${formId}-id`}>Identificador</label>
        <input id={`${formId}-id`} name="id" type="text" required value={effectiveId} disabled={lockId}
          pattern="[a-z0-9]([a-z0-9\-]{0,38}[a-z0-9])?" autoComplete="off" aria-describedby={`${formId}-id-hint`}
          onChange={(event) => { setIdTouched(true); setId(event.target.value.toLowerCase()); }} />
        <span id={`${formId}-id-hint`} className="hint">
          {lockId ? 'No se puede cambiar: es la carpeta del paquete y la clave de las descargas.'
            : idTaken ? 'Ya existe un paquete con este identificador.'
            : `Carpeta: public/dlc/${effectiveId || '…'}/`}
        </span>
      </div>
      <div className="field">
        <label htmlFor={`${formId}-description`}>Descripción <span className="optional">(se muestra en el catálogo)</span></label>
        <textarea id={`${formId}-description`} name="description" rows={2} maxLength={MAX_PACK_DESCRIPTION_LENGTH}
          value={description} onChange={(event) => setDescription(event.target.value)} />
      </div>
      <fieldset className="field">
        <legend>Icono</legend>
        <div className="chips">
          {ICONS.map(option => (
            <label key={option} className={`chip${icon === option ? ' chip--active' : ''}`}>
              <input type="radio" name={`${formId}-icon`} value={option} checked={icon === option} onChange={() => setIcon(option)} />
              <span aria-hidden="true">{option}</span>
            </label>
          ))}
          <label className="visually-hidden" htmlFor={`${formId}-icon-custom`}>Otro icono</label>
          <input id={`${formId}-icon-custom`} className="chip-input" type="text" maxLength={4} value={icon}
            aria-label="Otro icono" onChange={(event) => setIcon(event.target.value)} />
        </div>
      </fieldset>
      <fieldset className="field">
        <legend>Color</legend>
        <div className="chips">
          {DLC_PACK_COLORS.map(option => (
            <label key={option} className={`chip${color === option ? ' chip--active' : ''}`}>
              <input type="radio" name={`${formId}-color`} value={option} checked={color === option} onChange={() => setColor(option)} />
              <span className="swatch" style={{ background: COLOR_LABELS[option].value }} aria-hidden="true" />
              {COLOR_LABELS[option].label}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="dialog__actions">
        <button type="submit" className="button button--primary" disabled={!idValid || !name.trim()}>{submitLabel}</button>
      </div>
    </form>
  );
};
