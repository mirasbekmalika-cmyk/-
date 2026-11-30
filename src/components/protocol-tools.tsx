import React from 'react';
import { Icon } from './Icon';
import type { CareSetting, ChecklistItem, DoseCalc, DoseRow, PediatricProtocol } from '../protocols/types';

/* ---------- weight-based arithmetic ---------- */

const MAX_KG = 150;

export function parseWeight(raw: string): number | null {
  const n = Number(raw.replace(',', '.'));
  if (!Number.isFinite(n) || n <= 0 || n > MAX_KG) return null;
  return n;
}

export function fmt(x: number): string {
  const abs = Math.abs(x);
  const digits = abs >= 100 ? 0 : abs >= 10 ? 1 : abs >= 1 ? 2 : 3;
  return x.toLocaleString('ru-RU', { maximumFractionDigits: digits });
}

export function calcResult(c: DoseCalc, kg: number): { text: string; capped: boolean } {
  let lo = c.lo * kg;
  let hi = c.hi !== undefined ? c.hi * kg : undefined;
  let capped = false;
  if (c.max !== undefined) {
    if (lo > c.max) { lo = c.max; capped = true; }
    if (hi !== undefined && hi > c.max) { hi = c.max; capped = true; }
  }
  if (c.min !== undefined) {
    if (lo < c.min) { lo = c.min; capped = true; }
    if (hi !== undefined && hi < c.min) { hi = c.min; capped = true; }
  }
  const value = hi !== undefined && hi !== lo ? `${fmt(lo)}–${fmt(hi)}` : fmt(lo);
  return { text: `${value} ${c.unit}`, capped };
}

export function DoseForWeight({ row, kg }: { row: DoseRow; kg: number | null }) {
  if (!kg) return <span className="muted small">введите вес</span>;
  const band = row.bands?.find(b => kg >= b.fromKg && (b.toKg === undefined || kg < b.toKg));
  if (!row.calc?.length && !row.bands?.length) return <span className="muted small">не по весу</span>;
  return (
    <span className="pp-weight-dose">
      {row.bands && (band
        ? <span><em>старт</em> {band.dose}</span>
        : <span className="pp-warn-text">вне весовых групп источника</span>)}
      {row.calc?.map((c, i) => {
        const r = calcResult(c, kg);
        return <span key={i}>{c.label && <em>{c.label}</em>} {r.text}{r.capped && <small className="pp-cap"> (ограничено макс./мин. дозой)</small>}</span>;
      })}
    </span>
  );
}

export function WeightBar({ kg, setKg }: { kg: number | null; setKg: (v: number | null) => void }) {
  const [raw, setRaw] = React.useState(kg ? String(kg) : '');
  React.useEffect(() => { if (kg === null) setRaw(''); }, [kg]);
  const invalid = raw.trim() !== '' && parseWeight(raw) === null;
  return (
    <div className={`pp-weight-bar ${kg ? 'has-weight' : ''}`}>
      <label>
        <Icon name="scale" size={18} />
        <span>Вес ребёнка</span>
        <input inputMode="decimal" value={raw} placeholder="кг" aria-label="Вес ребёнка, кг"
          onChange={e => { setRaw(e.target.value); setKg(parseWeight(e.target.value)); }} />
        <span>кг</span>
      </label>
      {kg && <button type="button" className="text-link" onClick={() => { setRaw(''); setKg(null); }}>Сбросить</button>}
      <p>{invalid
        ? <span className="pp-warn-text">Введите вес от 0,1 до {MAX_KG} кг.</span>
        : kg
          ? <>Дозы пересчитаны на <strong>{fmt(kg)} кг</strong>. Это арифметика по дозе источника: проверьте препарат, концентрацию и разведение. Вес не сохраняется и сбрасывается при переходе на другую страницу.</>
          : 'Введите вес — все дозы на странице пересчитаются в мг, мкг или мл.'}</p>
    </div>
  );
}

/* ---------- dose pop-ups inside the text ---------- */

const SKIP = /^[\d,.%]/;

function stemOf(drug: string): string | null {
  const word = drug.split(/[\s(]/)[0];
  if (!word || SKIP.test(word) || word.length < 4) return null;
  const w = word.toLocaleLowerCase('ru');
  return w.length > 6 ? w.slice(0, w.length - 2) : w;
}

export function DrugText({ text, doses, kg }: { text: string; doses: DoseRow[]; kg: number | null }) {
  const [open, setOpen] = React.useState<string | null>(null);
  const stems = React.useMemo(() => {
    const map = new Map<string, DoseRow[]>();
    doses.forEach(d => {
      const s = stemOf(d.drug);
      if (!s) return;
      map.set(s, [...(map.get(s) || []), d]);
    });
    return map;
  }, [doses]);
  if (!stems.size) return <>{text}</>;
  const escaped = [...stems.keys()].map(s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const re = new RegExp(`(?<![\\p{L}])((?:${escaped.join('|')})\\p{L}*)`, 'giu');
  const parts: React.ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = re.exec(text))) {
    const word = m[1];
    const stem = [...stems.keys()].find(s => word.toLocaleLowerCase('ru').startsWith(s));
    if (!stem) continue;
    parts.push(text.slice(last, m.index));
    const key = `${stem}-${k++}`;
    const rows = stems.get(stem)!;
    parts.push(
      <span key={key} className="pp-drug-wrap">
        <button type="button" className="pp-drug" aria-expanded={open === key} onClick={() => setOpen(open === key ? null : key)}>{word}</button>
        {open === key && (
          <span className="pp-drug-pop" role="dialog" aria-label={`Дозы: ${rows[0].drug}`}>
            <button type="button" className="pp-drug-close" aria-label="Закрыть" onClick={() => setOpen(null)}><Icon name="x" size={14} /></button>
            {rows.map((r, i) => (
              <span key={i} className="pp-drug-row">
                <strong>{r.drug}</strong> <span className="muted">· {r.indication}</span>
                <span className="pp-drug-dose">{r.dose} <span className="muted">({r.route})</span></span>
                {kg && (r.calc || r.bands) && <span className="pp-drug-kg">На {fmt(kg)} кг: <DoseForWeight row={r} kg={kg} /></span>}
              </span>
            ))}
          </span>
        )}
      </span>,
    );
    last = m.index + word.length;
  }
  parts.push(text.slice(last));
  return <>{parts}</>;
}

/* ---------- quick card, settings, case, changelog ---------- */

export const SETTING_LABELS: Record<CareSetting, string> = {
  smp: 'СМП',
  ed: 'Приёмное отделение',
  ward: 'Отделение',
  icu: 'ОРИТ',
};

export function SettingChips({ settings }: { settings: CareSetting[] }) {
  return (
    <span className="pp-settings" aria-label="Где применяется">
      {settings.map(s => <span key={s} className={`pp-setting pp-setting-${s}`}>{SETTING_LABELS[s]}</span>)}
    </span>
  );
}

export function QuickCard({ p, onFull }: { p: PediatricProtocol; onFull: () => void }) {
  return (
    <section className="pp-quick" aria-label="Коротко">
      <div className="pp-quick-head"><Icon name="zap" size={18} /><h2>Коротко</h2><span className="muted small">одним экраном</span></div>
      <ol>{p.bottomLine.map((x, i) => <li key={i}>{x}</li>)}</ol>
      <button type="button" className="text-link" onClick={onFull}>Полный текст протокола <Icon name="down" size={15} /></button>
    </section>
  );
}

export function ClinicalCase({ c }: { c: NonNullable<PediatricProtocol['clinicalCase']> }) {
  const [shown, setShown] = React.useState(false);
  return (
    <div className="pp-case">
      <h3><Icon name="stethoscope" size={17} /> Клинический случай</h3>
      <p>{c.scenario}</p>
      <p><strong>{c.question}</strong></p>
      {shown ? <p className="pp-case-answer">{c.answer}</p> : <button type="button" className="button" onClick={() => setShown(true)}>Показать разбор</button>}
    </div>
  );
}

export function Changelog({ items }: { items: PediatricProtocol['changelog'] }) {
  return (
    <div className="pp-changelog">
      <h3><Icon name="history" size={16} /> Что изменилось</h3>
      <ul>{items.map((x, i) => <li key={i}><span className="pp-changelog-date">{x.date}</span>{x.text}</li>)}</ul>
    </div>
  );
}

/* ---------- checklist with repeat timers ---------- */

function mmss(s: number) {
  const m = Math.floor(Math.max(0, s) / 60);
  const r = Math.max(0, s) % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

export function Checklist({ items }: { items: ChecklistItem[] }) {
  const [done, setDone] = React.useState<boolean[]>(() => items.map(() => false));
  const [start, setStart] = React.useState<number | null>(null);
  const [timers, setTimers] = React.useState<Record<number, number>>({});
  const [now, setNow] = React.useState(Date.now());
  React.useEffect(() => {
    if (start === null && !Object.keys(timers).length) return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [start, timers]);
  const elapsed = start ? Math.floor((now - start) / 1000) : 0;
  const reset = () => { setDone(items.map(() => false)); setStart(null); setTimers({}); };
  return (
    <div className="pp-checklist">
      <div className="pp-checklist-head">
        <h3><Icon name="list" size={17} /> Чек-лист</h3>
        <span className="pp-stopwatch">{start ? <>С начала: <strong>{mmss(elapsed)}</strong></> : 'Секундомер не запущен'}</span>
        {start ? <button type="button" className="button small" onClick={reset}>Сбросить</button> : <button type="button" className="button small" onClick={() => { setStart(Date.now()); setNow(Date.now()); }}><Icon name="clock" size={15} /> Старт</button>}
      </div>
      <ul>
        {items.map((it, i) => {
          const due = timers[i];
          const left = due ? Math.ceil((due - now) / 1000) : null;
          return (
            <li key={i} className={done[i] ? 'is-done' : ''}>
              <label><input type="checkbox" checked={done[i]} onChange={() => setDone(d => d.map((v, j) => j === i ? !v : v))} /> {it.text}</label>
              {it.timer && (
                <span className="pp-timer">
                  {left !== null
                    ? <span className={left <= 0 ? 'pp-timer-due' : ''}>{left <= 0 ? `Пора: ${it.timer.label}` : `${it.timer.label}: ${mmss(left)}`}</span>
                    : null}
                  <button type="button" className="button small" onClick={() => { setTimers(t => ({ ...t, [i]: Date.now() + it.timer!.seconds * 1000 })); setNow(Date.now()); }}>
                    <Icon name="clock" size={14} /> {left !== null ? 'Заново' : mmss(it.timer.seconds)}
                  </button>
                </span>
              )}
            </li>
          );
        })}
      </ul>
      <p className="muted small">Отметки и таймеры живут только на этой странице и не сохраняются.</p>
    </div>
  );
}

/* ---------- calculators ---------- */

const CDS_ITEMS: [string, string[]][] = [
  ['Общий вид', ['Норма', 'Жажда, беспокойство или вялость, но раздражается при прикосновении', 'Сонливость, вялость, холодный, потный и/или кома']],
  ['Глаза', ['Норма', 'Слегка запавшие', 'Сильно запавшие']],
  ['Слизистые', ['Влажные', 'Липкие', 'Сухие']],
  ['Слёзы', ['Есть', 'Меньше обычного', 'Нет']],
];

function CdsCalculator() {
  const [v, setV] = React.useState<(number | null)[]>([null, null, null, null]);
  const complete = v.every(x => x !== null);
  const score = v.reduce<number>((a, x) => a + (x || 0), 0);
  const result = !complete ? null : score === 0 ? 'Нет обезвоживания (< 3%)' : score <= 4 ? 'Обезвоживание есть (3–6%)' : 'Умеренное или тяжёлое обезвоживание (≥ 6%)';
  return (
    <div className="pp-calc">
      <h3><Icon name="calculator" size={17} /> Шкала обезвоживания CDS (1–36 мес)</h3>
      {CDS_ITEMS.map(([name, opts], i) => (
        <fieldset key={name}>
          <legend>{name}</legend>
          {opts.map((o, j) => (
            <label key={j} className={v[i] === j ? 'checked' : ''}>
              <input type="radio" name={`cds-${i}`} checked={v[i] === j} onChange={() => setV(x => x.map((y, k) => k === i ? j : y))} />
              <span>{o}</span><em>{j}</em>
            </label>
          ))}
        </fieldset>
      ))}
      <div className="pp-calc-result" aria-live="polite">
        {complete ? <><strong>{score} {score === 1 ? 'балл' : score >= 2 && score <= 4 ? 'балла' : 'баллов'}.</strong> {result}. Сопоставьте с ИВБДВ и выберите план регидратации.</> : 'Отметьте все четыре признака.'}
      </div>
      <p className="muted small">0 — нет обезвоживания; 1–4 — есть обезвоживание; 5–8 — умеренное или тяжёлое (Friedman 2004). В протоколе МЗ РК: 1–4 — лёгкое, 5–8 — тяжёлое.</p>
    </div>
  );
}

const PAS_ITEMS: [string, number][] = [
  ['Боль в правой подвздошной области при кашле, перкуссии или прыжке', 2],
  ['Болезненность при пальпации в правой подвздошной области', 2],
  ['Анорексия', 1],
  ['Температура ≥ 38,0 °C', 1],
  ['Тошнота или рвота', 1],
  ['Лейкоцитоз > 10 × 10⁹/л', 1],
  ['Нейтрофилы > 7,5 × 10⁹/л', 1],
  ['Миграция боли в правую подвздошную область', 1],
];

function PasCalculator() {
  const [v, setV] = React.useState<boolean[]>(PAS_ITEMS.map(() => false));
  const score = PAS_ITEMS.reduce((a, [, pts], i) => a + (v[i] ? pts : 0), 0);
  const group = score < 4 ? 'Низкий риск: аппендицит маловероятен.' : score <= 6 ? 'Неопределённый риск: поможет визуализация (УЗИ).' : 'Высокий риск: консультация хирурга до или вместе с визуализацией.';
  return (
    <div className="pp-calc">
      <h3><Icon name="calculator" size={17} /> Pediatric Appendicitis Score (PAS)</h3>
      {PAS_ITEMS.map(([name, pts], i) => (
        <label key={name} className={`pp-check ${v[i] ? 'checked' : ''}`}>
          <input type="checkbox" checked={v[i]} onChange={() => setV(x => x.map((y, k) => k === i ? !y : y))} />
          <span>{name}</span><em>+{pts}</em>
        </label>
      ))}
      <div className="pp-calc-result" aria-live="polite"><strong>{score} из 10.</strong> {group}</div>
      <p className="muted small">&lt; 4 — низкий, 4–6 — неопределённый, &gt; 6 — высокий риск (MDCalc). WSES 2020: диагноз только по шкале не ставят.</p>
    </div>
  );
}

export function Calculator({ kind }: { kind: 'cds' | 'pas' }) {
  return kind === 'cds' ? <CdsCalculator /> : <PasCalculator />;
}

/* ---------- parent handout ---------- */

export function ParentHandout({ info, protocolTitle }: { info: NonNullable<PediatricProtocol['parentInfo']>; protocolTitle: string }) {
  const [lang, setLang] = React.useState<'ru' | 'kz'>('ru');
  const print = () => {
    document.documentElement.classList.add('print-handout');
    const done = () => { document.documentElement.classList.remove('print-handout'); window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    window.print();
  };
  return (
    <div className="pp-handout">
      <div className="pp-handout-tools">
        <div className="pp-lang" role="group" aria-label="Язык памятки">
          <button type="button" className={lang === 'ru' ? 'active' : ''} onClick={() => setLang('ru')}>RU</button>
          <button type="button" className={lang === 'kz' ? 'active' : ''} onClick={() => setLang('kz')}>KZ</button>
        </div>
        <button type="button" className="button" onClick={print} disabled={lang === 'kz'}><Icon name="print" size={16} /> Распечатать памятку</button>
      </div>
      {lang === 'kz' ? (
        <p className="pp-handout-pending">Қазақша нұсқасы дайындалуда. Казахская версия готовится: перевод должен проверить врач — носитель языка.</p>
      ) : (
        <div className="pp-handout-sheet">
          <div className="pp-handout-brand">Неотложка+ · Памятка для родителей</div>
          <h3>{info.title}</h3>
          <p>{info.intro}</p>
          <h4>Что делать дома</h4>
          <ul>{info.doAtHome.map((x, i) => <li key={i}>{x}</li>)}</ul>
          <h4 className="pp-handout-alarm">Срочно к врачу или 103, если:</h4>
          <ul className="pp-handout-alarm-list">{info.returnNow.map((x, i) => <li key={i}>{x}</li>)}</ul>
          <p className="pp-handout-foot">Памятка к протоколу «{protocolTitle}». Не заменяет рекомендации вашего врача.</p>
        </div>
      )}
    </div>
  );
}

/* ---------- personal notes ---------- */

export function Notes({ id }: { id: string }) {
  const key = `neotlozhka:notes:${id}`;
  const [text, setText] = React.useState(() => { try { return localStorage.getItem(key) || ''; } catch { return ''; } });
  const [saved, setSaved] = React.useState(true);
  React.useEffect(() => {
    try { setText(localStorage.getItem(key) || ''); } catch { setText(''); }
  }, [key]);
  React.useEffect(() => {
    const t = window.setTimeout(() => {
      try { text ? localStorage.setItem(key, text) : localStorage.removeItem(key); } catch { /* storage unavailable */ }
      setSaved(true);
    }, 400);
    return () => window.clearTimeout(t);
  }, [text, key]);
  return (
    <div className="pp-notes">
      <h3><Icon name="file" size={16} /> Мои заметки</h3>
      <textarea value={text} placeholder="Например: где в отделении лежит аденозин, телефон дежурного кардиолога…" rows={3}
        onChange={e => { setText(e.target.value); setSaved(false); }} />
      <p className="muted small">{saved ? 'Сохранено на этом устройстве. Не пишите данные пациентов.' : 'Сохраняю…'}</p>
    </div>
  );
}
