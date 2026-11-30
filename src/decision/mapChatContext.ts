import type { AppLanguage } from '../types';
import { bogorAreas, bogorHypotheses } from './bogorOpportunities';
import type { DecisionReply } from './chatRuntime';
import type { ReplyLanguage } from './replyLanguage';

export type MapChatPin = { lat: number; lon: number } & (
  { source: 'area'; name: string } | { source: 'coordinates' | 'geolocation' }
);

export function mapPinLabel(pin: MapChatPin, language: AppLanguage) {
  if (pin.source === 'area') return `${pin.name}, Bogor`;
  if (pin.source === 'geolocation') return language === 'id' ? 'Lokasi saya' : 'My location';
  return `${pin.lat.toFixed(5)}, ${pin.lon.toFixed(5)}`;
}

const aboutPin = /\b(?:di\s*(?:sini|situ)|sekitar (?:sini|titik ini|lokasi ini)|(?:titik|lokasi) ini|here|(?:this|the) (?:pin|location))\b/i;
const inquiry = /\b(?:apa|saran|rekomendasi|ide|peluang|usaha|bisnis|what|any|recommend|ideas?|opportunit(?:y|ies)|business)\b/i;
const askingOpportunity = /^(?:ada peluang apa|apa peluang(?:nya)?|peluang apa|what opportunit(?:y|ies)|any opportunit(?:y|ies))[\s?!.,]*$/i;

export function mapChatReply(message: string, pin: MapChatPin | undefined, language: ReplyLanguage): DecisionReply | undefined {
  if (!pin || (language !== 'id' && language !== 'en')) return;
  if (!askingOpportunity.test(message) && !(aboutPin.test(message) && inquiry.test(message))) return;

  const id = language === 'id';
  const index = pin.source === 'area' ? bogorAreas.findIndex(area => area.name === pin.name) : -1;
  if (index < 0) return {
    source: 'local', panel: 'none', suggestions: [],
    text: id
      ? 'Titik pilihan di peta sudah terbaca. Belum ada data peluang untuk lokasi ini. Untuk mulai mengujinya, sebutkan calon pelanggan yang kamu lihat di area itu dan satu kebutuhan yang belum terlayani.'
      : 'The selected map pin is in context. There is no opportunity data for this location yet. To start a test, name a customer group you have seen there and one unmet need.',
  };

  const [title, detail, action, risk, testRule, followup] = bogorHypotheses[language][index];
  const location = bogorAreas[index].name;
  return {
    source: 'local', panel: 'opportunities', suggestions: [], recommendation: 0,
    text: id
      ? `Untuk ${location}, Bogor, salah satu hipotesis yang bisa diuji adalah ${title.toLowerCase()}. ${action} Ide ini masih perlu dibuktikan dengan respons calon pelanggan.`
      : `For ${location}, Bogor, one hypothesis to test is ${title.toLowerCase()}. ${action} Validate the idea with prospective customers.`,
    options: [{ title, detail, action, location, risk, testRule, followup }],
  };
}
