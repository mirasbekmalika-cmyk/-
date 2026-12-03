import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Breadcrumbs, EmptyState, PageHeader } from '../components/common';
import { Icon } from '../components/Icon';
import { DoseForWeight, WeightBar } from '../components/protocol-tools';
import { MED_GROUPS, MED_WARNINGS, NON_DRUG_GROUP, type MedEntry, type MedGroup, type MedSource } from '../data/medications';
import { PEDIATRIC_PROTOCOLS } from '../protocols';
import type { DoseRow } from '../protocols/types';
import { xt } from '../lib/supabase-and-topics';

const BASIS: Record<DoseRow['basis'], { label: string; className: string }> = {
  kz: { label: 'МЗ РК', className: 'pp-basis-kz' },
  'kz-differs': { label: 'МЗ РК ≠ межд.', className: 'pp-basis-differs' },
  intl: { label: 'Только межд.', className: 'pp-basis-intl' },
};

/** Every source cited on any protocol page, by id. */
const SOURCES: Map<string, MedSource> = (() => {
  const m = new Map<string, MedSource>();
  for (const p of PEDIATRIC_PROTOCOLS) for (const r of p.references) m.set(r.id, r);
  for (const t of xt as { references?: MedSource[] }[]) for (const r of t.references ?? []) if (!m.has(r.id)) m.set(r.id, r);
  return m;
})();

const slug = (s: string) => s.toLocaleLowerCase('ru').replace(/[^a-zа-яё0-9]+/gi, '-').replace(/^-|-$/g, '');

const norm = (s: string) => s.toLocaleLowerCase('ru').replace(/ё/g, 'е');

function matches(g: MedGroup, q: string) {
  if (!q) return true;
  const hay = norm([g.name, ...g.entries.flatMap(e => [e.name, e.indication, e.protocolTitle])].join(' '));
  return norm(q).split(/\s+/).every(w => hay.includes(w));
}

function asDoseRow(e: MedEntry): DoseRow {
  return { drug: e.name, indication: e.indication, dose: e.dose, route: e.route, basis: e.basis ?? 'intl', sourceIds: e.sourceIds, calc: e.calc, bands: e.bands };
}

function Sources({ ids }: { ids: string[] }) {
  const list = ids.map(id => SOURCES.get(id) ?? { id, title: id });
  return (
    <span className="med-sources">
      {list.map(s => s.url
        ? <a key={s.id} href={s.url} target="_blank" rel="noreferrer" title={[s.publisher, s.version].filter(Boolean).join(' · ')}>{s.title}</a>
        : <span key={s.id}>{s.title}</span>)}
    </span>
  );
}

function DrugCard({ g, kg, open, onToggle }: { g: MedGroup; kg: number | null; open: boolean; onToggle: () => void }) {
  const warning = MED_WARNINGS[g.name];
  return (
    <section className={`med-card ${open ? 'is-open' : ''}`} id={`med-${slug(g.name)}`}>
      <button type="button" className="med-card-head" onClick={onToggle} aria-expanded={open}>
        <span className="med-card-name">{g.name}</span>
        <span className="med-card-meta">{g.entries.length} {g.entries.length === 1 ? 'показание' : g.entries.length < 5 ? 'показания' : 'показаний'} · {g.protocols.length} {g.protocols.length === 1 ? 'страница' : g.protocols.length < 5 ? 'страницы' : 'страниц'}</span>
        <span className={`med-chevron ${open ? 'is-open' : ''}`}><Icon name="chevronDown" size={18} /></span>
      </button>
      {open && (
        <div className="med-card-body">
          {warning && <p className="med-warning"><Icon name="alert" size={16} /> {warning}</p>}
          <ul className="med-rows">
            {g.entries.map((e, i) => (
              <li key={i} className="med-row">
                <div className="med-row-top">
                  <strong>{e.indication}</strong>
                  {e.basis && <span className={`pp-basis ${BASIS[e.basis].className}`}>{BASIS[e.basis].label}</span>}
                </div>
                {e.name !== g.name && <div className="muted small">{e.name}</div>}
                <div className="med-dose">{e.dose}</div>
                <div className="med-line"><span className="muted">Путь:</span> {e.route}</div>
                <div className="med-line"><span className="muted">На вес:</span> <DoseForWeight row={asDoseRow(e)} kg={kg} /></div>
                {e.note && <div className="med-note">{e.note}</div>}
                <div className="med-line small">
                  <Link to={`/protocol/${e.protocolId}`}><Icon name="arrow" size={13} /> {e.protocolTitle}</Link>
                  <span className="muted"> · Источник: </span><Sources ids={e.sourceIds} />
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

export function MedicationsPage() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const setQ = (v: string) => setParams(v ? { q: v } : {}, { replace: true });
  const [kg, setKg] = React.useState<number | null>(null);
  const [opened, setOpened] = React.useState<Set<string>>(() => new Set());
  const list = MED_GROUPS.filter(g => matches(g, q));
  const total = MED_GROUPS.reduce((a, g) => a + g.entries.length, 0);
  const forceOpen = q.trim().length > 0 && list.length <= 5;
  const toggle = (name: string) => setOpened(prev => { const n = new Set(prev); n.has(name) ? n.delete(name) : n.add(name); return n; });
  const letters = [...new Set(list.map(g => g.name.replace(/^[\d,%\s]+/, '')[0]?.toLocaleUpperCase('ru')))].filter(Boolean);

  return (
    <>
      <Breadcrumbs items={[{ label: 'Препараты' }]} />
      <PageHeader eyebrow="ПЕДИАТРИЯ" title="Препараты" description={`Все дозы, опубликованные на страницах протоколов: ${MED_GROUPS.filter(g => g.name !== NON_DRUG_GROUP).length} препаратов, ${total} строк доз. Дозы здесь не добавляются и не меняются — только собраны в одном месте со ссылкой на страницу и источник.`}>{null}</PageHeader>

      <div className="pp-dose-warning"><Icon name="alert" size={16} /> Страницы протоколов ещё не прошли рецензирование. Перед введением сверьте дозу с действующим протоколом МЗ РК, инструкцией препарата в РК и формуляром стационара.</div>

      <WeightBar kg={kg} setKg={setKg} />

      <div className="med-toolbar">
        <label className="inline-search catalog-search">
          <Icon name="search" size={18} />
          <input aria-label="Поиск препарата" placeholder="Препарат, показание или страница…" value={q} onChange={e => setQ(e.target.value)} />
          {q && <button type="button" className="icon-button" aria-label="Очистить поиск" onClick={() => setQ('')}><Icon name="x" size={16} /></button>}
        </label>
        {!q && (
          <nav className="med-letters" aria-label="По алфавиту">
            {letters.map(l => <button key={l} type="button" onClick={() => { const g = list.find(x => x.name.replace(/^[\d,%\s]+/, '').toLocaleUpperCase('ru').startsWith(l)); if (g) document.getElementById(`med-${slug(g.name)}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}>{l}</button>)}
          </nav>
        )}
      </div>

      {list.length === 0
        ? <EmptyState icon="pill" title="Ничего не найдено" action={null}>Попробуйте другое название или показание.</EmptyState>
        : <div className="med-list">{list.map(g => <DrugCard key={g.name} g={g} kg={kg} open={forceOpen || opened.has(g.name)} onToggle={() => toggle(g.name)} />)}</div>}

      <p className="muted small med-footnote">Дыхательные страницы хранят дозы в таблицах, поэтому их строки перенесены сюда дословно; при изменении таблицы на странице раздел нужно обновить. «МЗ РК» — доза из протокола МЗ РК; «МЗ РК ≠ межд.» — протокол и международные рекомендации расходятся, см. раздел сравнения на странице; «Только межд.» — в протоколе МЗ РК дозы нет.</p>
    </>
  );
}
