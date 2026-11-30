import { MapPin, X } from 'lucide-react';
import { mapPinLabel, type MapChatPin } from '../decision/mapChatContext';
import type { AppLanguage } from '../types';

export function MapContextChip({ pin, language, onRemove }: { pin: MapChatPin; language: AppLanguage; onRemove?: () => void }) {
  const label = `${language === 'id' ? 'Peta' : 'Map'} · ${mapPinLabel(pin, language)}`;
  return <span className="attachment-chip map-context-chip" title={label}>
    <MapPin size={13} aria-hidden="true" /><span>{label}</span>
    {onRemove && <button type="button" aria-label={language === 'id' ? 'Lepas konteks peta' : 'Remove map context'} onClick={onRemove}><X size={12} /></button>}
  </span>;
}
