import { useId, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { bogorAreas, bogorHypotheses } from '../decision/bogorOpportunities';
import { formatUsd } from '../decision/usd';
import type { AppLanguage } from '../types';
import './opportunityEconomics.css';

const opportunities = [
  {
    price: 25, unitCost: 7, experiment: 15, volumes: [1, 3, 5],
    outreach: 10, responses: 6, orders: 3,
    channels: { id: 'Kunjungan langsung dan WhatsApp', en: 'In-person visits and WhatsApp' },
    offer: { id: 'Tunjukkan satu contoh foto menu dan video pendek dengan harga paket yang jelas.', en: 'Show one sample menu photo and short video with a clear package price.' },
  },
  {
    price: 40, unitCost: 12, experiment: 20, volumes: [0, 2, 3],
    outreach: 5, responses: 3, orders: 2,
    channels: { id: 'Instagram dan kunjungan ke kafe', en: 'Instagram and café visits' },
    offer: { id: 'Tawarkan sesi satu jam dengan contoh foto sebelum dan sesudah.', en: 'Offer a one-hour shoot and show before-and-after photos.' },
  },
  {
    price: 1.5, unitCost: 0.9, experiment: 12, volumes: [10, 16, 20],
    outreach: 40, responses: 23, orders: 16,
    channels: { id: 'Grup WhatsApp dan titik ambil pagi', en: 'WhatsApp groups and morning pickup' },
    offer: { id: 'Tampilkan satu menu, jam pengambilan, dan batas waktu prapesan.', en: 'Show one menu, the pickup time, and the preorder deadline.' },
  },
  {
    price: 3.5, unitCost: 1.75, experiment: 9, volumes: [1, 3, 7],
    outreach: 10, responses: 5, orders: 3,
    channels: { id: 'Titik temu lokal dan WhatsApp', en: 'Local pickup point and WhatsApp' },
    offer: { id: 'Tampilkan isi paket, harga, dan satu jadwal pengambilan yang mudah diikuti.', en: 'Show the package contents, price, and one convenient pickup slot.' },
  },
];

const copy = {
  id: {
    financeTitle: 'Ekonomi peluang',
    financeDescription: 'Bandingkan pendapatan dan biaya uji empat peluang di Bogor. Semua angka simulasi memakai dolar AS (USD).',
    marketingTitle: 'Uji pemasaran per peluang',
    marketingDescription: 'Pilih peluang untuk melihat kanal, penawaran, dan hasil uji contoh.',
    sample: 'Data simulasi',
    option: 'Peluang',
    scenario: 'Skenario penjualan',
    scenarios: ['Rendah', 'Dasar', 'Tinggi'],
    revenue: 'Proyeksi pendapatan',
    operating: 'Biaya pesanan',
    experiment: 'Biaya eksperimen',
    net: 'Hasil bersih',
    orders: 'pesanan',
    basedOn: 'Satu siklus uji',
    beforeTax: 'Sebelum pajak',
    comparison: 'Bandingkan peluang',
    channel: 'Kanal',
    offer: 'Penawaran yang diuji',
    funnel: 'Hasil uji contoh',
    reached: 'Dijangkau',
    responses: 'Merespons',
    placed: 'Memesan',
    conversion: 'Pesanan dari yang dijangkau',
    rule: 'Aturan uji dari Papan Peluang',
    next: 'Langkah setelah uji',
  },
  en: {
    financeTitle: 'Opportunity economics',
    financeDescription: 'Compare revenue and test costs for four opportunities in Bogor. All sample amounts are in US dollars (USD).',
    marketingTitle: 'Marketing tests by opportunity',
    marketingDescription: 'Choose an opportunity to see the channel, offer, and illustrative test results.',
    sample: 'Simulated data',
    option: 'Opportunity',
    scenario: 'Sales scenario',
    scenarios: ['Low', 'Base', 'High'],
    revenue: 'Projected revenue',
    operating: 'Order costs',
    experiment: 'Experiment cost',
    net: 'Net result',
    orders: 'orders',
    basedOn: 'One test cycle',
    beforeTax: 'Before tax',
    comparison: 'Compare opportunities',
    channel: 'Channel',
    offer: 'Offer to test',
    funnel: 'Illustrative test results',
    reached: 'Reached',
    responses: 'Responded',
    placed: 'Ordered',
    conversion: 'Orders as a share of people reached',
    rule: 'Test rule from the Opportunity Board',
    next: 'After the test',
  },
};

type Labels = (typeof copy)[AppLanguage];
type Props = { language: AppLanguage };

function figure(opportunity: (typeof opportunities)[number], scenario: number) {
  const volume = opportunity.volumes[scenario];
  const revenue = volume * opportunity.price;
  const cost = volume * opportunity.unitCost;
  return { volume, revenue, cost, net: revenue - cost - opportunity.experiment };
}

function OpportunitySelect({ language, selected, onSelect }: Props & { selected: number; onSelect: (value: number) => void }) {
  const inputId = useId();
  return (
    <div className="opportunity-economics-select">
      <label htmlFor={inputId}>{copy[language].option}</label>
      <select id={inputId} value={selected} onChange={event => onSelect(Number(event.target.value))}>
        {bogorHypotheses[language].map(([name], index) => (
          <option key={bogorAreas[index].name} value={index}>{name}</option>
        ))}
      </select>
    </div>
  );
}

function ViewHeading({ title, description, sample }: { title: string; description: string; sample: Labels['sample'] }) {
  return (
    <header className="opportunity-economics-heading">
      <div><h3>{title}</h3><p>{description}</p></div>
      <span>{sample}</span>
    </header>
  );
}

export function OpportunityFinance({ language }: Props) {
  const [selected, setSelected] = useState(0);
  const [scenario, setScenario] = useState(1);
  const labels = copy[language];
  const opportunity = opportunities[selected];
  const current = figure(opportunity, scenario);
  const money = (value: number) => formatUsd(value, language);
  const orderLabel = language === 'en' && current.volume === 1 ? 'order' : labels.orders;
  const metrics = [
    { name: labels.revenue, value: current.revenue, detail: `${current.volume} ${orderLabel} × ${money(opportunity.price)}` },
    { name: labels.operating, value: current.cost, detail: `${current.volume} ${orderLabel} × ${money(opportunity.unitCost)}` },
    { name: labels.experiment, value: opportunity.experiment, detail: labels.basedOn },
    { name: labels.net, value: current.net, detail: labels.beforeTax, result: true },
  ];

  return (
    <section className="opportunity-economics">
      <ViewHeading title={labels.financeTitle} description={labels.financeDescription} sample={labels.sample} />
      <div className="opportunity-economics-controls">
        <OpportunitySelect language={language} selected={selected} onSelect={setSelected} />
        <div className="opportunity-economics-scenarios" role="group" aria-label={labels.scenario}>
          {labels.scenarios.map((label, index) => (
            <button type="button" key={label} aria-pressed={scenario === index} onClick={() => setScenario(index)}>{label}</button>
          ))}
        </div>
      </div>
      <dl className="opportunity-economics-metrics" aria-live="polite">
        {metrics.map(({ name, value, detail, result }) => (
          <div key={name} className={result ? (value < 0 ? 'is-negative' : 'is-result') : undefined}>
            <dt>{name}</dt>
            <dd>{money(value)}</dd>
            <dd className="opportunity-economics-note">{detail}</dd>
          </div>
        ))}
      </dl>
      <div className="opportunity-economics-comparison">
        <h4>{labels.comparison}</h4>
        {opportunities.map((opportunity, index) => {
          const comparison = figure(opportunity, scenario);
          return (
            <button type="button" key={bogorAreas[index].name} aria-pressed={selected === index} onClick={() => setSelected(index)}>
              <span>
                <strong>{bogorHypotheses[language][index][0]}</strong>
                <small>{bogorAreas[index].name}</small>
              </span>
              <span>
                <small>{labels.net}</small>
                <strong className={comparison.net < 0 ? 'is-negative' : 'is-result'}>{money(comparison.net)}</strong>
              </span>
              <ArrowRight size={15} aria-hidden="true" />
            </button>
          );
        })}
      </div>
    </section>
  );
}

export function OpportunityMarketing({ language }: Props) {
  const [selected, setSelected] = useState(0);
  const labels = copy[language];
  const opportunity = opportunities[selected];
  const [name, , , , rule, next] = bogorHypotheses[language][selected];
  const steps = [
    { label: labels.reached, value: opportunity.outreach },
    { label: labels.responses, value: opportunity.responses },
    { label: labels.placed, value: opportunity.orders },
  ];
  const conversion = (opportunity.orders / opportunity.outreach).toLocaleString(language === 'id' ? 'id-ID' : 'en-US', { style: 'percent' });

  return (
    <section className="opportunity-economics">
      <ViewHeading title={labels.marketingTitle} description={labels.marketingDescription} sample={labels.sample} />
      <OpportunitySelect language={language} selected={selected} onSelect={setSelected} />
      <div className="opportunity-marketing-content" aria-live="polite">
        <div className="opportunity-marketing-plan">
          <h4>{name}</h4>
          <p className="opportunity-marketing-location">{bogorAreas[selected].name}</p>
          <dl>
            <div><dt>{labels.channel}</dt><dd>{opportunity.channels[language]}</dd></div>
            <div><dt>{labels.offer}</dt><dd>{opportunity.offer[language]}</dd></div>
            <div><dt>{labels.rule}</dt><dd>{rule}</dd></div>
            <div><dt>{labels.next}</dt><dd>{next}</dd></div>
          </dl>
        </div>
        <div className="opportunity-marketing-funnel">
          <h4>{labels.funnel}</h4>
          {steps.map(({ label, value }) => (
            <div className="opportunity-marketing-step" key={label}>
              <span>{label}</span><b>{value}</b>
              <meter aria-label={label} min={0} max={opportunity.outreach} value={value} />
            </div>
          ))}
          <p><strong>{conversion}</strong>{labels.conversion}</p>
        </div>
      </div>
    </section>
  );
}
