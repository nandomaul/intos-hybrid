import { useEffect, useId, useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import { MapPin } from 'lucide-react';
import { bogorAreas } from '../decision/bogorOpportunities';
import atlas from './bogorMapData.json';
import type { AppLanguage } from '../types';

type Point = { x: number; y: number };
export type MapCoordinates = { lat: number; lon: number };

export const mapMinZoom = 2;
export const mapMaxZoom = 19;
const tileSize = 256;
const maxLatitude = 85.05112878;

function wrap(value: number, length: number) {
  return ((value % length) + length) % length;
}

function project({ lat, lon }: MapCoordinates, zoom: number): Point {
  const worldSize = tileSize * 2 ** zoom;
  const radians = Math.max(-maxLatitude, Math.min(maxLatitude, lat)) * Math.PI / 180;
  return {
    x: (lon + 180) / 360 * worldSize,
    y: (1 - Math.asinh(Math.tan(radians)) / Math.PI) * worldSize / 2,
  };
}

function unproject({ x, y }: Point, zoom: number): MapCoordinates {
  const worldSize = tileSize * 2 ** zoom;
  return {
    lat: Math.atan(Math.sinh(Math.PI * (1 - 2 * Math.max(0, Math.min(worldSize, y)) / worldSize))) * 180 / Math.PI,
    lon: wrap(x, worldSize) / worldSize * 360 - 180,
  };
}

export function BogorStreetMap({ marker, center, zoom, language, onPan, onZoom }: {
  marker: MapCoordinates & { name: string };
  center: MapCoordinates;
  zoom: number;
  language: AppLanguage;
  onPan: (center: MapCoordinates) => void;
  onZoom: (step: number) => void;
}) {
  const clip = useId();
  const [online, setOnline] = useState(() => navigator.onLine);
  const viewport = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [failed, setFailed] = useState(new Set<string>());
  const drag = useRef<{ pointerId: number; start: Point; center: Point } | null>(null);
  const focus = project(center, zoom);
  const pin = project(marker, zoom);
  const tileCount = 2 ** zoom;
  const worldSize = tileSize * tileCount;

  useEffect(() => {
    const refresh = () => { setOnline(navigator.onLine); setFailed(new Set()); };
    window.addEventListener('online', refresh);
    window.addEventListener('offline', refresh);
    return () => {
      window.removeEventListener('online', refresh);
      window.removeEventListener('offline', refresh);
    };
  }, []);

  useLayoutEffect(() => {
    const node = viewport.current;
    if (!node) return;
    const updateSize = () => setSize({ width: node.clientWidth, height: node.clientHeight });
    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  function endDrag(event: PointerEvent<HTMLDivElement>) {
    if (drag.current?.pointerId === event.pointerId) drag.current = null;
  }

  const topLeft = { x: focus.x - size.width / 2, y: focus.y - size.height / 2 };
  const screen = (point: MapCoordinates) => {
    const projected = project(point, zoom);
    return {
      x: size.width / 2 + wrap(projected.x - focus.x + worldSize / 2, worldSize) - worldSize / 2,
      y: projected.y - topLeft.y,
    };
  };
  const origin = screen(atlas.reference);
  const nw = screen({ lat: atlas.bounds.north, lon: atlas.bounds.west });
  const se = screen({ lat: atlas.bounds.south, lon: atlas.bounds.east });
  const showAtlas = zoom >= 12 && nw.x < size.width && se.x > 0 && nw.y < size.height && se.y > 0 && nw.x < se.x;
  const atlasFillsView = showAtlas && nw.x <= 0 && nw.y <= 0 && se.x >= size.width && se.y >= size.height;
  const atlasScale = 2 ** (zoom - atlas.zoom);
  const tiles: { x: number; y: number; urlPath: string }[] = [];
  if (online && !atlasFillsView && size.width && size.height) {
    const firstY = Math.max(0, Math.floor(topLeft.y / tileSize));
    const lastY = Math.min(tileCount - 1, Math.floor((topLeft.y + size.height - 1) / tileSize));
    for (let y = firstY; y <= lastY; y++) {
      for (let x = Math.floor(topLeft.x / tileSize); x <= Math.floor((topLeft.x + size.width - 1) / tileSize); x++) {
        tiles.push({ x, y, urlPath: `${zoom}/${wrap(x, tileCount)}/${y}` });
      }
    }
  }

  const markerX = wrap(pin.x - focus.x + worldSize / 2, worldSize) - worldSize / 2;

  const locatorOnly = !online || (tiles.length > 0 && tiles.every(tile => failed.has(tile.urlPath)));
  const gridX = wrap(-topLeft.x, 128);
  const gridY = wrap(-topLeft.y, 100);
  const labels: { x: number; y: number; text: string; area: boolean }[] = [];
  if (showAtlas) {
    for (const place of [...bogorAreas, ...atlas.labels]) {
      const { x, y } = screen(place);
      if (x < 6 || y < 25 || x > size.width - 65 || y > size.height - 25) continue;
      const area = bogorAreas.some(a => a.name === place.name);
      if (!area && (zoom < 14 || labels.some(other => Math.abs(x - other.x) < 110 && Math.abs(y - other.y) < 29))) continue;
      labels.push({ x, y, text: place.name, area });
    }
  }
  return <div className="bogor-street-map" role="region" aria-label={`${language === 'id' ? 'Peta' : 'Map'} · ${marker.name}`} tabIndex={0} ref={viewport}
    onPointerDown={event => {
      if (!event.isPrimary || event.button !== 0) return;
      drag.current = { pointerId: event.pointerId, start: { x: event.clientX, y: event.clientY }, center: focus };
      event.currentTarget.setPointerCapture(event.pointerId);
    }}
    onPointerMove={event => {
      const current = drag.current;
      if (!current || current.pointerId !== event.pointerId) return;
      onPan(unproject({
        x: current.center.x + current.start.x - event.clientX,
        y: current.center.y + current.start.y - event.clientY,
      }, zoom));
    }}
    onPointerUp={endDrag} onPointerCancel={endDrag} onLostPointerCapture={endDrag}
    onKeyDown={event => {
      const arrows = { ArrowLeft: [-80, 0], ArrowRight: [80, 0], ArrowUp: [0, -80], ArrowDown: [0, 80] } as const;
      if (event.key === '+' || event.key === '=' || event.key === '-') {
        event.preventDefault();
        onZoom(event.key === '-' ? -1 : 1);
      } else if (Object.hasOwn(arrows, event.key)) {
        const [x, y] = arrows[event.key as keyof typeof arrows];
        event.preventDefault();
        onPan(unproject({ x: focus.x + x, y: focus.y + y }, zoom));
      }
    }}>
    <svg width="100%" height="100%" className="map-coordinate-grid" aria-hidden="true">
      {Array.from({ length: Math.ceil(size.width / 128) }, (_, i) => {
        const x = gridX + i * 128;
        return <g key={i}><line x1={x} x2={x} y1={0} y2="100%" />
          <text x={x + 4} y={14}>{unproject({ x: topLeft.x + x, y: focus.y }, zoom).lon.toFixed(zoom >= 12 ? 3 : 1)}°</text></g>;
      })}
      {Array.from({ length: Math.ceil(size.height / 100) }, (_, i) => {
        const y = gridY + i * 100;
        return <g key={i}><line x1={0} x2="100%" y1={y} y2={y} />
          <text x={5} y={y - 4}>{unproject({ x: focus.x, y: topLeft.y + y }, zoom).lat.toFixed(zoom >= 12 ? 3 : 1)}°</text></g>;
      })}
    </svg>
    {tiles.map(({ x, y, urlPath }) => !failed.has(urlPath) && <img key={`${zoom}/${x}/${y}`} alt="" draggable={false} decoding="async"
      src={`https://tile.openstreetmap.org/${urlPath}.png`}
      style={{ left: Math.round(x * tileSize - topLeft.x), top: Math.round(y * tileSize - topLeft.y) }}
      onError={() => setFailed(current => new Set(current).add(urlPath))} />)}
    {showAtlas && <svg width="100%" height="100%" className="map-street-atlas" aria-hidden="true">
      <metadata>{atlas.credit} · {atlas.license} · {atlas.source}</metadata>
      <defs><clipPath id={clip}><rect x={nw.x} y={nw.y} width={se.x - nw.x} height={se.y - nw.y} /></clipPath></defs>
      <g clipPath={`url(#${clip})`}>
        <rect x={nw.x} y={nw.y} width={se.x - nw.x} height={se.y - nw.y} fill="#f1f0eb" />
        <g transform={`translate(${origin.x} ${origin.y}) scale(${atlasScale})`} strokeLinejoin="round" strokeLinecap="round">
          <path d={atlas.paths.parks} fill="#d9e6d3" />
          <path d={atlas.paths.water} fill="#b3d5df" />
          <path d={atlas.paths.rivers} stroke="#adcfd9" strokeWidth={2} fill="none" />
          {zoom >= 14 && <path d={atlas.paths.lanes} fill="none" stroke="#fff" strokeWidth={1.6} />}
          <path d={atlas.paths.streets} fill="none" stroke="#fff" strokeWidth={3} />
          <path d={atlas.paths.arteries} fill="none" stroke="#d3c6a8" strokeWidth={5.2} />
          <path d={atlas.paths.arteries} fill="none" stroke="#fff2cc" strokeWidth={3.5} />
          <path d={atlas.paths.rail} fill="none" stroke="#9d9a96" strokeWidth={1.4} strokeDasharray="5 3" />
        </g>
        {labels.map(place => <g key={place.text} transform={`translate(${place.x} ${place.y})`}>
          {place.area && <circle r={3} fill="#54594e" />}
          <text x={place.area ? 5 : 0} y={place.area ? -8 : 0} className={place.area ? 'map-area-label' : 'map-street-label'}>{place.text}</text>
        </g>)}
      </g>
    </svg>}
    <span className="bogor-street-map__pin" title={marker.name} aria-hidden="true"
      style={{ left: size.width / 2 + markerX, top: size.height / 2 + pin.y - focus.y }}><MapPin size={23} /></span>
    {locatorOnly && !atlasFillsView && <p role="status" className="bogor-street-map__error">
      {showAtlas
        ? (language === 'id' ? 'Peta lokal Bogor · Area di luar cakupan ditampilkan sebagai koordinat.' : 'Bogor street map · Beyond its coverage, the grid shows coordinates.')
        : (language === 'id' ? 'Lokator koordinat · Detail jalan daring belum tersedia.' : 'Coordinate locator · Online street detail is unavailable.')}
    </p>}
  </div>;
}
