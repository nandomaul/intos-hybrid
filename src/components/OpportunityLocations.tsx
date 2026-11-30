import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { Crosshair, ExternalLink, MapPin, Maximize2, Minus, Plus, SlidersHorizontal, X } from 'lucide-react';
import { bogorAreas, bogorHypotheses } from '../decision/bogorOpportunities';
import { mapPinLabel, type MapChatPin } from '../decision/mapChatContext';
import { BogorStreetMap, mapMaxZoom, mapMinZoom, type MapCoordinates } from './BogorStreetMap';
import { followDeviceLocation } from './mapDeviceLocation';
import { rememberLocationChoice, useLocationChoice, useMapView, type MapView } from './mapSession';
import type { AppLanguage } from '../types';
import './opportunityLocations.css';

function formatCoordinates({ lat, lon }: MapCoordinates) {
  return `${lat.toFixed(6)}, ${lon.toFixed(6)}`;
}

function getCoordinates(form: HTMLFormElement) {
  const fields = new FormData(form);
  const lat = String(fields.get('lat') ?? '').trim().replace(',', '.');
  const lon = String(fields.get('lon') ?? '').trim().replace(',', '.');
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(lat) || !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(lon)) return;
  const point = { lat: Number(lat), lon: Number(lon) };
  if (Math.abs(point.lat) <= 90 && Math.abs(point.lon) <= 180) return point;
}

export function OpportunityLocations({ language, initialArea, chatPin, onChatPinChange, sessionKey = 'map', isVisible = true }: {
  language: AppLanguage;
  initialArea?: string;
  sessionKey?: string;
  isVisible?: boolean;
  chatPin?: MapChatPin;
  onChatPinChange?: (pin: MapChatPin) => void;
}) {
  const id = language === 'id';
  const initialView = useMemo<MapView>(() => {
    const area = bogorAreas.find(item => item.name === initialArea);
    const pin: MapChatPin = area ? { ...area, source: 'area' } : chatPin ?? { ...bogorAreas[0], source: 'area' };
    return { pin, center: pin, zoom: 15, mode: area || chatPin ? 'manual' : 'automatic', centered: true };
  }, [initialArea, chatPin]);
  const [view, updateView] = useMapView(sessionKey + '/' + (initialArea ?? ''), initialView);
  const { pin: marker, center, zoom } = view;
  const selected = marker.source === 'area' ? bogorAreas.findIndex(area => area.name === marker.name) : -1;
  const choice = useLocationChoice();
  const [attempt, setAttempt] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [adjusting, setAdjusting] = useState(false);
  const [locationStatus, setLocationStatus] = useState<'waiting' | 'denied' | 'unavailable'>();
  const [invalid, setInvalid] = useState(false);
  const modal = useRef<HTMLDialogElement>(null);
  const expandButton = useRef<HTMLButtonElement>(null);
  const dialogHeadingId = useId();

  useEffect(() => {
    if (!isVisible || choice !== 'ask' || !navigator.permissions) return;
    let visible = true;
    navigator.permissions.query({ name: 'geolocation' }).then(permission => {
      if (!visible) return;
      if (permission.state === 'granted') rememberLocationChoice('follow');
      if (permission.state === 'denied') {
        setLocationStatus('denied');
        rememberLocationChoice('manual');
      }
    }).catch(() => { /* The in-app location choice also works without Permissions API. */ });
    return () => { visible = false; };
  }, [choice, isVisible]);

  useEffect(() => {
    if (!isVisible || choice !== 'follow' || view.mode !== 'automatic') return;
    if (!navigator.geolocation || !window.isSecureContext) {
      setLocationStatus('unavailable');
      return;
    }
    setLocationStatus('waiting');
    return followDeviceLocation(navigator.geolocation, (lat, lon) => {
      const pin: MapChatPin = { lat, lon, source: 'geolocation' };
      updateView(previous => previous.mode !== 'automatic' ? previous : {
        ...previous, pin, center: previous.centered ? pin : previous.center,
      });
      setLocationStatus(undefined);
    }, denied => {
      setLocationStatus(denied ? 'denied' : 'unavailable');
      if (denied) rememberLocationChoice('manual');
    });
  }, [choice, view.mode, updateView, isVisible, attempt]);

  useLayoutEffect(() => {
    if (expanded && !modal.current?.open) modal.current?.showModal();
  }, [expanded]);

  function setPin(pin: MapChatPin, nextZoom = 15) {
    setLocationStatus(undefined);
    setInvalid(false);
    updateView(() => ({ pin, center: pin, zoom: nextZoom, mode: 'manual', centered: true }));
    if (choice === 'ask') rememberLocationChoice('manual');
  }

  function updateZoom(step: number) {
    updateView(previous => ({
      ...previous, zoom: Math.max(mapMinZoom, Math.min(mapMaxZoom, previous.zoom + step)),
    }));
  }

  function moveToCoordinates(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const coordinates = getCoordinates(event.currentTarget);
    if (!coordinates) {
      setInvalid(true);
      return;
    }
    setPin({ ...coordinates, source: 'coordinates' }, Math.max(zoom, 13));
    setAdjusting(false);
  }

  function locate() {
    setLocationStatus('waiting');
    updateView(previous => ({ ...previous, centered: true, mode: 'automatic' }));
    rememberLocationChoice('follow');
    setAttempt(number => number + 1);
  }

  const label = mapPinLabel(marker, language);
  const attached = chatPin?.source === marker.source && chatPin.lat === marker.lat && chatPin.lon === marker.lon;
  const mapsUrl = 'https://www.google.com/maps/search/?' + new URLSearchParams({ api: '1', query: formatCoordinates(marker) });
  const locationMessage = {
    waiting: id ? 'Mencari lokasi…' : 'Finding your location…',
    denied: id ? 'Akses lokasi diblokir. Izinkan lokasi di pengaturan situs atau pilih titik di peta.' : 'Location access is blocked. Allow location in site settings or choose a map point.',
    unavailable: id ? 'Lokasi perangkat belum tersedia. Pilih area atau masukkan koordinat.' : 'Device location is unavailable. Choose an area or enter coordinates.',
  };

  function renderMap(fullscreen = false) {
    return <>
      <header className="opportunity-map-heading">
        <div className="opportunity-map-heading__title">
          <MapPin size={17} />
          <span><strong>{label}</strong><small>{formatCoordinates(marker)}</small></span>
        </div>
        <div className="opportunity-map-actions">
          <button type="button" aria-expanded={adjusting} onClick={() => { setAdjusting(value => !value); setInvalid(false); }}>
            <SlidersHorizontal size={16} aria-hidden="true" />{id ? 'Koordinat' : 'Coordinates'}
          </button>
          {choice !== 'ask' && <button type="button" disabled={locationStatus === 'waiting' && isVisible && choice === 'follow' && view.mode === 'automatic'} onClick={locate}>
            <Crosshair size={16} aria-hidden="true" />{id ? 'Lokasi saya' : 'My location'}
          </button>}
          {fullscreen ? <button type="button" onClick={() => modal.current?.close()} aria-label={id ? 'Tutup peta' : 'Close map'}><X size={18} /></button>
            : <button ref={expandButton} type="button" onClick={() => setExpanded(true)} aria-label={id ? 'Layar penuh' : 'Full screen'} title={id ? 'Layar penuh' : 'Full screen'}><Maximize2 size={18} /></button>}
        </div>
      </header>
      {isVisible && choice === 'ask' && <div className="map-consent">
        <div><strong>{id ? 'Gunakan lokasi saat ini?' : 'Use your current location?'}</strong>
          <p>{id ? 'Peta akan mengikuti lokasimu saat dibuka. Untuk berbagi titik ke percakapan, pilih “Pakai titik di chat”.' : 'The map can follow your location while open. Choose “Use pin in chat” to share a point with the conversation.'}</p>
        </div>
        <div><button type="button" onClick={locate}>{id ? 'Izinkan lokasi' : 'Allow location'}</button>
          <button type="button" onClick={() => rememberLocationChoice('manual')}>{id ? 'Pilih manual' : 'Choose manually'}</button></div>
      </div>}
      {adjusting && <form className="opportunity-map-coordinates" key={formatCoordinates(marker)} onSubmit={moveToCoordinates}>
        <label>{id ? 'Lintang' : 'Latitude'}<input name="lat" defaultValue={marker.lat.toFixed(6)} required /></label>
        <label>{id ? 'Bujur' : 'Longitude'}<input name="lon" defaultValue={marker.lon.toFixed(6)} required /></label>
        <button type="submit">{id ? 'Pindahkan pin' : 'Move pin'}</button>
        {invalid && <p role="alert">{id ? 'Gunakan lintang −90 sampai 90 dan bujur −180 sampai 180.' : 'Use latitude −90 to 90 and longitude −180 to 180.'}</p>}
      </form>}
      {locationStatus && <p className="opportunity-map-status" role="status">{locationMessage[locationStatus]}</p>}
      <div className="opportunity-map-viewport">

          <BogorStreetMap marker={{ ...marker, name: label }} center={center} zoom={zoom} language={language} onPan={point => updateView(previous => ({ ...previous, center: point, centered: false }))} onZoom={updateZoom} />
          <div className="opportunity-map-zoom">
            <button type="button" onClick={() => updateZoom(1)} disabled={zoom >= mapMaxZoom} aria-label={id ? 'Perbesar' : 'Zoom in'}><Plus size={18} /></button>
            <button type="button" onClick={() => updateZoom(-1)} disabled={zoom <= mapMinZoom} aria-label={id ? 'Perkecil' : 'Zoom out'}><Minus size={18} /></button>
          </div>
      </div>
      <footer>
        {onChatPinChange && !attached && <button type="button" className="opportunity-map-use-pin" onClick={() => onChatPinChange(marker)}>
          <MapPin size={14} aria-hidden="true" />{id ? 'Pakai titik di chat' : 'Use pin in chat'}
        </button>}
        <a href={mapsUrl} target="_blank" rel="noopener noreferrer"><ExternalLink size={14} />{id ? 'Buka di Google Maps' : 'Open in Google Maps'}</a>
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors</a>
      </footer>
    </>;
  }

  return (
    <section className="opportunity-locations" aria-label={id ? 'Peta peluang' : 'Opportunity map'}>
      <div className="opportunity-locations__map">
        {expanded ? <div className="opportunity-map-preview-spacer" /> : renderMap()}
      </div>
      <div className="opportunity-locations__list">
        <h3>{id ? 'Ide usaha di Bogor' : 'Business ideas in Bogor'}</h3>
        <p>{id ? 'Pilih area untuk melihat lokasinya. Ide ini masih perlu diuji.' : 'Select an area to see its location. These ideas still need validation.'}</p>
        {bogorAreas.map((area, index) => <button type="button" key={area.name} aria-pressed={selected === index} onClick={() => setPin({ ...area, source: 'area' })}>
          <MapPin size={16} /><span><strong>{area.name}</strong><small>{bogorHypotheses[language][index][0]}</small></span>
        </button>)}
      </div>
      {expanded && createPortal(
        <dialog ref={modal} className="opportunity-map-dialog" aria-labelledby={dialogHeadingId} onClose={() => {
          setExpanded(false);
          requestAnimationFrame(() => expandButton.current?.focus());
        }}>
          <h2 className="opportunity-map-dialog__title" id={dialogHeadingId}>{id ? 'Peta' : 'Map'}</h2>
          <div className="opportunity-locations__map">{renderMap(true)}</div>
        </dialog>, document.body,
      )}
    </section>
  );
}
