/**
 * Drug reference (Препараты), built from the doses already published on protocol pages.
 *
 * Nothing here is a new dose. Cardiovascular and GI rows come straight from the typed
 * protocols (src/protocols). Respiratory rows are copied word for word from the treatment
 * tables of the respiratory pages, because those pages store doses as free-text tables.
 * When a respiratory table changes, update the matching row here.
 */
import type { DoseCalc, DoseRow } from '../protocols/types';
import { PEDIATRIC_PROTOCOLS } from '../protocols';

export interface MedSource {
  id: string;
  title: string;
  publisher?: string;
  url?: string;
  version?: string;
}

export interface MedEntry {
  /** canonical drug group, e.g. "Адреналин" */
  group: string;
  /** name as written on the protocol page */
  name: string;
  indication: string;
  dose: string;
  route: string;
  basis: DoseRow['basis'] | null;
  note?: string;
  calc?: DoseCalc[];
  bands?: DoseRow['bands'];
  protocolId: string;
  protocolTitle: string;
  sourceIds: string[];
}

/** Rows that are procedures, not drugs. Kept in their own group at the end. */
export const NON_DRUG_GROUP = 'Электрические разряды';

const ALIASES: [RegExp, string][] = [
  [/^Адреналин/i, 'Адреналин (эпинефрин)'],
  [/^Норадреналин/i, 'Норадреналин'],
  [/^(Кристаллоид|0,9% NaCl)/i, 'Кристаллоиды: 0,9% NaCl, сбалансированные растворы'],
  [/^ОРС/i, 'ОРС (оральный регидратационный раствор)'],
  [/^(Дефибрилляция|Синхронизированная кардиоверсия)/i, NON_DRUG_GROUP],
  [/^Эритроцитсодержащие/i, 'Компоненты крови'],
  [/^Свежезамороженная плазма/i, 'Компоненты крови'],
  [/^Витамин К/i, 'Витамин K (фитоменадион)'],
  [/^Фенилэфрин/i, 'Фенилэфрин (мезатон)'],
];

export function groupOf(name: string): string {
  for (const [re, g] of ALIASES) if (re.test(name)) return g;
  return name.replace(/\s*\(.*\)\s*$/, '').trim();
}

const fromProtocols: MedEntry[] = PEDIATRIC_PROTOCOLS.flatMap(p =>
  p.doses.map(d => ({
    group: groupOf(d.drug),
    name: d.drug,
    indication: d.indication,
    dose: d.dose,
    route: d.route,
    basis: d.basis,
    note: d.note,
    calc: d.calc,
    bands: d.bands,
    protocolId: p.id,
    protocolTitle: p.title,
    sourceIds: d.sourceIds,
  })),
);

/** Copied from the respiratory pages' treatment tables (text unchanged). */
const RESP: Omit<MedEntry, 'group' | 'protocolTitle'>[] = [
  { name: 'Дексаметазон', indication: 'Круп: лёгкий с показаниями / среднетяжёлый', dose: '0,15 мг/кг внутрь однократно; максимум 12 мг', route: 'внутрь', basis: 'intl', note: 'PO предпочтителен. Выбран вариант RCH/Queensland.', calc: [{ lo: 0.15, unit: 'мг', max: 12 }], protocolId: 'croup', sourceIds: ['rch-croup', 'chq-croup', 'cps-croup'] },
  { name: 'Дексаметазон', indication: 'Круп: тяжёлый / жизнеугрожающий', dose: '0,6 мг/кг однократно; максимум 12 мг', route: 'внутрь, в/м или в/в по ситуации', basis: 'intl', note: 'При жизнеугрожающем состоянии путь определяет команда.', calc: [{ lo: 0.6, unit: 'мг', max: 12 }], protocolId: 'croup', sourceIds: ['rch-croup', 'chq-croup', 'cps-croup'] },
  { name: 'Адреналин 1 мг/мл (ингаляционно)', indication: 'Круп: стойкая значимая / тяжёлая обструкция', dose: '1 мг/мл: 5 мл = 5 мг через небулайзер', route: 'ингаляционно через небулайзер', basis: 'intl', note: 'Только указанный ингаляционный путь. Не путать со схемой анафилаксии.', protocolId: 'croup', sourceIds: ['rch-croup', 'chq-croup', 'cps-croup'] },
  { name: 'Будесонид', indication: 'Круп: невозможно принять системный ГКС', dose: '2 мг через небулайзер однократно', route: 'ингаляционно через небулайзер', basis: 'intl', note: 'Альтернатива; рутинно к принятому дексаметазону не добавлять.', protocolId: 'croup', sourceIds: ['rch-croup', 'chq-croup', 'cps-croup'] },
  { name: 'Цефтриаксон', indication: 'Эпиглоттит / бактериальный трахеит', dose: '50 мг/кг на дозу, максимум 2 г; каждые 24 часа', route: 'в/в', basis: 'intl', note: 'В RCH — 5 дней. Срок и препарат уточнить по клинике и локальному формуляру.', calc: [{ lo: 50, unit: 'мг', max: 2000 }], protocolId: 'epiglottitis', sourceIds: ['rch-epiglottitis'] },
  { name: 'Амоксициллин/клавуланат', indication: 'Тяжёлая внебольничная пневмония, 3 месяца–17 лет, требуется в/в путь', dose: '30 мг/кг/дозу по сумме компонентов каждые 8 ч; максимум 1,2 г на дозу', route: 'в/в', basis: 'intl', note: 'Проверить аллергию, функцию почек и локальные рекомендации. Пересмотреть в/в путь в течение 48 ч.', calc: [{ lo: 30, unit: 'мг', max: 1200 }], protocolId: 'severe-pneumonia', sourceIds: ['nice-pneumonia'] },
  { name: 'Сальбутамол', indication: 'Астма 6–11 лет: среднетяжёлый приступ', dose: 'MDI 100 мкг/доза: 4–6 доз через спейсер ИЛИ NEB 2,5 мг; при необходимости до 3 введений с интервалом 20–30 мин', route: 'ингаляционно', basis: 'intl', note: 'MDI и NEB — альтернативы доставки, дозы не суммировать.', protocolId: 'acute-asthma', sourceIds: ['gina', 'gina-summary'] },
  { name: 'Сальбутамол', indication: 'Астма 6–11 лет: тяжёлый приступ', dose: 'MDI 100 мкг/доза: 6–10 доз ИЛИ NEB 5 мг; при необходимости до 3 введений с интервалом 20–30 мин', route: 'ингаляционно', basis: 'intl', note: 'Непрерывный мониторинг.', protocolId: 'acute-asthma', sourceIds: ['gina', 'gina-summary'] },
  { name: 'Ипратропия бромид', indication: 'Астма 6–11 лет: среднетяжёлый/тяжёлый приступ, вместе с SABA', dose: 'MDI 20 мкг/доза: 4 дозы ИЛИ NEB 250 мкг; до 3 введений в начальном цикле', route: 'ингаляционно', basis: 'intl', protocolId: 'acute-asthma', sourceIds: ['gina', 'gina-summary'] },
  { name: 'Преднизолон', indication: 'Астма 6–11 лет: приступ', dose: '1–2 мг/кг/сут внутрь; максимум 40 мг/сут; обычно 3–5 дней', route: 'внутрь', basis: 'intl', note: 'Максимум 40 мг не переносить на другие возрасты.', calc: [{ lo: 1, hi: 2, unit: 'мг/сут', max: 40 }], protocolId: 'acute-asthma', sourceIds: ['gina', 'gina-summary'] },
  { name: 'Магния сульфат', indication: 'Астма: недостаточный ответ на начальную терапию', dose: '40 мг/кг, максимум 2 г, инфузия за 20 минут', route: 'в/в инфузия', basis: 'intl', note: 'Назначает старший врач, контроль АД. В RCH — 50 мг/кг; схемы не складывать и не чередовать.', calc: [{ lo: 40, unit: 'мг', max: 2000 }], protocolId: 'acute-asthma', sourceIds: ['msf-asthma', 'rch-asthma'] },
  { name: 'Кислород', indication: 'Астма: гипоксемия', dose: 'Контролируемая подача, цель SpO₂ 92–95%', route: 'ингаляционно', basis: 'intl', note: 'GINA 2026; при жизнеугрожающем состоянии первоначально высокая концентрация с дальнейшей титрацией.', protocolId: 'acute-asthma', sourceIds: ['gina', 'gina-summary'] },
];

/** Respiratory page titles, so this file does not depend on the respiratory topic module. */
const RESP_TITLES: Record<string, string> = {
  croup: 'Круп',
  epiglottitis: 'Эпиглоттит',
  'severe-pneumonia': 'Тяжёлая пневмония',
  'acute-asthma': 'Острый приступ бронхиальной астмы',
};

const fromRespiratory: MedEntry[] = RESP.map(r => ({ ...r, group: groupOf(r.name), protocolTitle: RESP_TITLES[r.protocolId] ?? r.protocolId }));

export const MED_ENTRIES: MedEntry[] = [...fromProtocols, ...fromRespiratory];

export interface MedGroup {
  name: string;
  entries: MedEntry[];
  /** pages the drug appears on */
  protocols: { id: string; title: string }[];
}

export const MED_GROUPS: MedGroup[] = (() => {
  const map = new Map<string, MedEntry[]>();
  for (const e of MED_ENTRIES) map.set(e.group, [...(map.get(e.group) ?? []), e]);
  const groups = [...map.entries()].map(([name, entries]) => ({
    name,
    entries,
    protocols: [...new Map(entries.map(e => [e.protocolId, { id: e.protocolId, title: e.protocolTitle }])).values()],
  }));
  const collator = new Intl.Collator('ru');
  return groups.sort((a, b) => (a.name === NON_DRUG_GROUP ? 1 : b.name === NON_DRUG_GROUP ? -1 : collator.compare(a.name.replace(/^[\d,%\s]+/, ''), b.name.replace(/^[\d,%\s]+/, ''))));
})();

/**
 * Drugs whose strengths and routes differ sharply between indications.
 * Text restates what the protocol pages already say.
 */
export const MED_WARNINGS: Record<string, string> = {
  'Адреналин (эпинефрин)': 'Разные концентрации и пути: при остановке кровообращения — 0,1 мг/мл в/в или в/к (0,01 мг/кг); при анафилаксии — 1 мг/мл в/м; при крупе — 1 мг/мл через небулайзер; при шоке — инфузия в мкг/кг/мин. Перед введением сверить концентрацию, путь и показание.',
  'Кристаллоиды: 0,9% NaCl, сбалансированные растворы': 'Объём зависит от ситуации: болюс при шоке 10–20 мл/кг с оценкой после каждого; план В при обезвоживании — по схеме протокола МЗ РК; при кардиогенном шоке — осторожно, малыми порциями.',
};
