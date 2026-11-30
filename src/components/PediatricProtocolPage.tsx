import React from 'react';
import { Link } from 'react-router-dom';
import { Icon } from './Icon';
import { ReviewStatusBanner } from './ReviewStatusBanner';
// Recovered modules are untyped; keep these imports narrow.
// @ts-ignore
import { Breadcrumbs, PageHeader } from './common';
// @ts-ignore
import { IuComponent } from '../features/editor-forms';
// @ts-ignore
import { useApp } from '../state/app-state';
import type { Block, DoseRow, KzCoverage, PediatricProtocol, SourceRef } from '../protocols/types';

const SYSTEM_TITLES: Record<string, string> = {
  cardiovascular: 'Сердце и сосуды',
  gastrointestinal: 'Желудочно-кишечный тракт',
};

const COVERAGE: Record<KzCoverage, { label: string; className: string; icon: string }> = {
  full: { label: 'Действующий протокол МЗ РК покрывает состояние', className: 'pp-kz-full', icon: 'shield' },
  partial: { label: 'Протокол МЗ РК есть, но покрывает неотложную помощь частично', className: 'pp-kz-partial', icon: 'alert' },
  none: { label: 'Действующего детского протокола МЗ РК нет', className: 'pp-kz-none', icon: 'alert' },
};

const BASIS: Record<DoseRow['basis'], { label: string; className: string }> = {
  kz: { label: 'МЗ РК', className: 'pp-basis-kz' },
  'kz-differs': { label: 'МЗ РК ≠ межд.', className: 'pp-basis-differs' },
  intl: { label: 'Только межд.', className: 'pp-basis-intl' },
};

const KIND_LABEL: Record<SourceRef['kind'], string> = {
  kz: 'МЗ РК',
  intl: 'Международный',
  'kz-archived': 'МЗ РК · архив',
};

const TABS = [
  ['kz', 'Основа РК'],
  ['critical', 'Ключевое'],
  ['algorithm', 'Алгоритм'],
  ['diagnostics', 'Диагностика'],
  ['treatment', 'Лечение'],
  ['doses', 'Дозы'],
  ['differences', 'РК и межд.'],
  ['routing', 'Маршрутизация'],
  ['references', 'Источники'],
] as const;

function SourceMarks({ ids, refs }: { ids: string[]; refs: SourceRef[] }) {
  if (!ids?.length) return null;
  return (
    <span className="pp-source-marks">
      {ids.map(id => {
        const index = refs.findIndex(r => r.id === id);
        if (index < 0) return null;
        const ref = refs[index];
        return (
          <a key={id} href={`#ref-${id}`} className={`pp-source-mark pp-source-${ref.kind}`} title={`${ref.title} — ${ref.version}`}
            onClick={e => { e.preventDefault(); document.getElementById(`ref-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }}>
            {index + 1}
          </a>
        );
      })}
    </span>
  );
}

function BlockCard({ block, refs }: { block: Block; refs: SourceRef[] }) {
  return (
    <div className={`pp-block ${block.critical ? 'pp-block-critical' : ''}`}>
      <h3>{block.critical && <Icon name="alert" size={17} />}{block.title}<SourceMarks ids={block.sourceIds} refs={refs} /></h3>
      <ul>{block.items.map((item, i) => <li key={i}>{item}</li>)}</ul>
    </div>
  );
}

export function PediatricProtocolPage({ protocol: p }: { protocol: PediatricProtocol }) {
  const { favorites, toggleFavorite, addRecent } = useApp();
  const [active, setActive] = React.useState<string>('kz');
  React.useEffect(() => { addRecent(p.id); setActive('kz'); }, [p.id]);

  const go = (id: string) => {
    setActive(id);
    document.getElementById(id)?.scrollIntoView({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      block: 'start',
    } as ScrollIntoViewOptions);
  };

  const refs = p.references;
  const coverage = COVERAGE[p.kzBasis.coverage];
  const flowTopic = { ...p, evidenceCheckedAt: `${p.updatedAt} (редактор; без рецензента)` };
  const isFavorite = favorites.includes(p.id);

  return (
    <article className="protocol-page pp-page">
      <Breadcrumbs items={[{ label: SYSTEM_TITLES[p.systemId], to: `/system/${p.systemId}?age=pediatric` }, { label: p.title }]} />
      <div className="protocol-meta">
        <span className="age-pill"><Icon name="baby" size={14} /> Педиатрия</span>
        <span>Версия {p.version}</span>
        <span><Icon name="calendar" size={14} /> Обновлено {p.updatedAt}</span>
        <span className="pp-icd">МКБ-10: {p.icd10.join(', ')}</span>
      </div>
      <PageHeader eyebrow="ПЕДИАТРИЯ" title={p.title} description={p.english}>{null}</PageHeader>
      <div className="protocol-actions">
        <button className={`button ${isFavorite ? 'selected-button' : ''}`} onClick={() => toggleFavorite(p.id)} aria-pressed={isFavorite}>
          <Icon name="bookmark" size={17} />{isFavorite ? 'В избранном' : 'В избранное'}
        </button>
        <button className="button" onClick={() => window.print()}><Icon name="print" size={17} /> Печать</button>
      </div>

      <ReviewStatusBanner status="in_review" version={p.version} review={{}} />

      <div className="protocol-scope"><Icon name="users" size={18} /><div><strong>Область применения</strong><p>{p.scope}</p></div></div>
      <div className="protocol-summary">{p.summary}</div>

      <nav className="protocol-tabs" aria-label="Оглавление протокола">
        {TABS.map(([id, label]) => <button key={id} className={active === id ? 'active' : ''} onClick={() => go(id)}>{label}</button>)}
      </nav>

      <section id="kz" className="protocol-section">
        <h2>Основа: протокол МЗ РК</h2>
        <div className={`pp-kz-card ${coverage.className}`}>
          <div className="pp-kz-head"><Icon name={coverage.icon} size={20} /><strong>{coverage.label}</strong></div>
          <p>{p.kzBasis.statement}</p>
          <ul className="pp-kz-list">
            {p.kzBasis.sourceIds.map(id => {
              const ref = refs.find(r => r.id === id);
              if (!ref) return null;
              return <li key={id}><a href={ref.url} target="_blank" rel="noreferrer">{ref.title}</a> <span className="muted small">· {ref.version}</span></li>;
            })}
          </ul>
        </div>
      </section>

      <section id="critical" className="protocol-section">
        <h2>Ключевое</h2>
        <BlockCard block={{ ...p.redFlags, critical: true }} refs={refs} />
        <BlockCard block={p.firstActions} refs={refs} />
      </section>

      <section id="algorithm" className="protocol-section algorithm-section">
        <div className="section-line"><h2>Алгоритм действий</h2><span className="mono-label">ПРОЕКТ · ТРЕБУЕТ РЕЦЕНЗИИ</span></div>
        <div className="flow-panel"><IuComponent p={flowTopic} /></div>
      </section>

      <section id="diagnostics" className="protocol-section">
        <h2>Оценка и диагностика</h2>
        {p.assessment.map((b, i) => <BlockCard key={i} block={b} refs={refs} />)}
        <BlockCard block={p.investigations} refs={refs} />
      </section>

      <section id="treatment" className="protocol-section">
        <h2>Лечение</h2>
        {p.treatment.map((b, i) => <BlockCard key={i} block={b} refs={refs} />)}
      </section>

      <section id="doses" className="protocol-section">
        <h2>Препараты и дозы</h2>
        <p className="pp-dose-warning"><Icon name="alert" size={16} /> Дозы перенесены из источников без пересчёта и не проверены рецензентом. Сверьте с действующим протоколом МЗ РК, инструкцией препарата в РК и формуляром стационара. Метка в столбце «Основа» показывает, откуда взята доза.</p>
        <div className="clinical-table-card"><div className="table-scroll">
          <table className="pp-table">
            <thead><tr><th>Препарат</th><th>Показание</th><th>Доза</th><th>Путь</th><th>Основа</th><th>Источник</th></tr></thead>
            <tbody>
              {p.doses.map((d, i) => (
                <tr key={i}>
                  <td><strong>{d.drug}</strong>{d.note && <small className="pp-note">{d.note}</small>}</td>
                  <td>{d.indication}</td>
                  <td className="pp-dose">{d.dose}</td>
                  <td>{d.route}</td>
                  <td><span className={`pp-basis ${BASIS[d.basis].className}`}>{BASIS[d.basis].label}</span></td>
                  <td><SourceMarks ids={d.sourceIds} refs={refs} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div></div>
      </section>

      <section id="differences" className="protocol-section">
        <h2>Протокол РК и международные рекомендации: расхождения</h2>
        <p className="muted">Пока рецензент не примет решение, в колонке «Как поступать» указан безопасный вариант. Окончательную позицию утверждает медицинский рецензент.</p>
        <div className="pp-diff-list">
          {p.differences.map((d, i) => (
            <div className="pp-diff" key={i}>
              <h3>{d.topic}<SourceMarks ids={d.sourceIds} refs={refs} /></h3>
              <dl>
                <div><dt>МЗ РК</dt><dd>{d.kz}</dd></div>
                <div><dt>Международные</dt><dd>{d.international}</dd></div>
                <div className="pp-diff-practice"><dt>Как поступать</dt><dd>{d.practice}</dd></div>
              </dl>
            </div>
          ))}
        </div>
      </section>

      <section id="routing" className="protocol-section">
        <h2>Маршрутизация<SourceMarks ids={p.routing.sourceIds} refs={refs} /></h2>
        <div className="pp-routing">
          <div><h3><Icon name="cross" size={16} /> Госпитализация</h3><ul>{p.routing.admit.map((x, i) => <li key={i}>{x}</li>)}</ul></div>
          <div className="pp-routing-icu"><h3><Icon name="alert" size={16} /> ОРИТ / вызов реаниматолога</h3><ul>{p.routing.icu.map((x, i) => <li key={i}>{x}</li>)}</ul></div>
          <div><h3><Icon name="check" size={16} /> Выписка / амбулаторно</h3><ul>{p.routing.discharge.map((x, i) => <li key={i}>{x}</li>)}</ul></div>
        </div>
        {p.pitfalls.length > 0 && <div className="pp-block"><h3>Частые ошибки</h3><ul>{p.pitfalls.map((x, i) => <li key={i}>{x}</li>)}</ul></div>}
      </section>

      <section id="references" className="protocol-section">
        <h2>Источники и рецензирование</h2>
        <ol className="pp-refs">
          {refs.map(r => (
            <li key={r.id} id={`ref-${r.id}`}>
              <span className={`pp-ref-kind pp-source-${r.kind}`}>{KIND_LABEL[r.kind]}</span>
              <a href={r.url} target="_blank" rel="noreferrer">{r.title}</a>
              <span className="muted small"> — {r.publisher}. {r.version}. Обращение {r.accessedAt}.</span>
            </li>
          ))}
        </ol>
        <dl className="review-grid">
          {[
            ['Основа', 'Действующий протокол МЗ РК; международные рекомендации — дополнение'],
            ['Автор материала', 'Редакция Неотложка+ (проект)'],
            ['Медицинский рецензент', 'Не назначен'],
            ['Последняя медицинская проверка', 'Не проводилась'],
            ['Статус утверждения', 'Не утверждено'],
          ].map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
        </dl>
      </section>

      <div className="protocol-end">
        <Link to={`/system/${p.systemId}?age=pediatric`} className="button"><Icon name="back" size={16} /> К разделу</Link>
        <button className="text-link" onClick={() => go('algorithm')}>Вернуться к алгоритму <Icon name="up" size={16} /></button>
      </div>
    </article>
  );
}
