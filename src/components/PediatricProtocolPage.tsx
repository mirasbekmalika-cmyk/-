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
// @ts-ignore
import { Modal } from './Modal';
import type { Block, DoseRow, KzCoverage, PediatricProtocol, SourceRef } from '../protocols/types';
import { Calculator, Changelog, Checklist, ClinicalCase, DoseForWeight, DrugText, Notes, ParentHandout, QuickCard, SettingChips, WeightBar } from './protocol-tools';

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

type Tone = 'kz' | 'critical' | 'action' | 'diag' | 'treat' | 'dose' | 'diff' | 'route' | 'refs';

const TABS: [string, string, Tone][] = [
  ['kz', 'Основа РК', 'kz'],
  ['critical', 'Ключевое', 'critical'],
  ['diagnostics', 'Диагностика', 'diag'],
  ['treatment', 'Лечение', 'treat'],
  ['differences', 'РК и межд.', 'diff'],
  ['routing', 'Маршрутизация', 'route'],
  ['tools', 'Инструменты', 'dose'],
  ['references', 'Источники', 'refs'],
];

type GraphicKind = 'algorithm' | 'doses' | 'differences';

const GRAPHIC_GROUPS: [string, GraphicKind[]][] = [
  ['Алгоритмы', ['algorithm']],
  ['Таблицы', ['doses', 'differences']],
];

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

const DoseCtx = React.createContext<{ doses: DoseRow[]; kg: number | null } | null>(null);

function Item({ text }: { text: string }) {
  const ctx = React.useContext(DoseCtx);
  return ctx ? <DrugText text={text} doses={ctx.doses} kg={ctx.kg} /> : <>{text}</>;
}

function BlockCard({ block, refs, tone }: { block: Block; refs: SourceRef[]; tone?: Tone }) {
  return (
    <div className={`pp-block ${block.critical ? 'pp-block-critical' : tone ? `pp-tone-${tone}` : ''}`}>
      <h3>{block.critical && <Icon name="alert" size={17} />}{block.title}<SourceMarks ids={block.sourceIds} refs={refs} /></h3>
      <ul>{block.items.map((item, i) => <li key={i}><Item text={item} /></li>)}</ul>
    </div>
  );
}


function SectionHead({ tone, icon, title, label, children }: { tone: Tone; icon: string; title: string; label: string; children?: React.ReactNode }) {
  return (
    <div className={`pp-section-head pp-tone-${tone}`}>
      <span className="pp-section-icon"><Icon name={icon} size={18} /></span>
      <div>
        <span className="pp-section-label">{label}</span>
        <h2>{title}{children}</h2>
      </div>
    </div>
  );
}

function GraphicLink({ label, title, onOpen, icon }: { label: string; title: string; onOpen: () => void; icon: string }) {
  return (
    <button type="button" className="pp-graphic-link" onClick={onOpen}>
      <span className="pp-graphic-link-icon"><Icon name={icon} size={18} /></span>
      <span className="pp-graphic-link-text"><span className="pp-graphic-link-label">{label}</span>{title}</span>
      <span className="pp-graphic-link-open">Открыть <Icon name="maximize" size={14} /></span>
    </button>
  );
}

function DoseTable({ p, kg }: { p: PediatricProtocol; kg: number | null }) {
  const refs = p.references;
  return (
    <>
      <p className="pp-dose-warning"><Icon name="alert" size={16} /> Дозы перенесены из источников без пересчёта и не проверены рецензентом. Сверьте с действующим протоколом МЗ РК, инструкцией препарата в РК и формуляром стационара. Метка «Основа» показывает, откуда взята доза.</p>
      <div className="clinical-table-card"><div className="table-scroll">
        <table className="pp-table">
          <thead><tr><th>Препарат</th><th>Показание</th><th>Доза</th><th>{kg ? `На ${String(kg).replace('.', ',')} кг` : 'По весу'}</th><th>Путь</th><th>Основа</th><th>Источник</th></tr></thead>
          <tbody>
            {p.doses.map((d, i) => (
              <tr key={i}>
                <td><strong>{d.drug}</strong>{d.note && <small className="pp-note">{d.note}</small>}</td>
                <td>{d.indication}</td>
                <td className="pp-dose">{d.dose}</td>
                <td className="pp-dose-kg"><DoseForWeight row={d} kg={kg} /></td>
                <td>{d.route}</td>
                <td><span className={`pp-basis ${BASIS[d.basis].className}`}>{BASIS[d.basis].label}</span></td>
                <td><SourceMarks ids={d.sourceIds} refs={refs} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div></div>
    </>
  );
}

function DifferencesTable({ p }: { p: PediatricProtocol }) {
  return (
    <div className="clinical-table-card"><div className="table-scroll">
      <table className="pp-table pp-diff-table">
        <thead><tr><th>Вопрос</th><th>МЗ РК</th><th>Международные</th><th>Как поступать</th></tr></thead>
        <tbody>
          {p.differences.map((d, i) => (
            <tr key={i}><td><strong>{d.topic}</strong></td><td>{d.kz}</td><td>{d.international}</td><td className="pp-dose">{d.practice}</td></tr>
          ))}
        </tbody>
      </table>
    </div></div>
  );
}

export function PediatricProtocolPage({ protocol: p }: { protocol: PediatricProtocol }) {
  const { favorites, toggleFavorite, addRecent } = useApp();
  const [view, setView] = React.useState<'text' | 'graphics'>('text');
  const [active, setActive] = React.useState<string>('kz');
  const [open, setOpen] = React.useState<GraphicKind | null>(null);
  const [kg, setKg] = React.useState<number | null>(null);
  React.useEffect(() => { addRecent(p.id); setActive('kz'); setView('text'); setOpen(null); setKg(null); }, [p.id]);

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

  // UpToDate-style numbered graphics: shown in full only in the graphics view or a pop-up.
  const graphics: { kind: GraphicKind; label: string; title: string; icon: string; tone: Tone; render: () => React.ReactNode }[] = [
    { kind: 'algorithm', label: 'Алгоритм 1', title: `Алгоритм действий: ${p.title.toLocaleLowerCase('ru')}`, icon: 'grid', tone: 'action', render: () => <IuComponent p={flowTopic} /> },
    { kind: 'doses', label: 'Таблица 1', title: 'Препараты и дозы с источниками', icon: 'pill', tone: 'dose', render: () => <DoseTable p={p} kg={kg} /> },
    ...(p.differences.length ? [{ kind: 'differences' as GraphicKind, label: 'Таблица 2', title: 'Протокол МЗ РК и международные рекомендации: сводка расхождений', icon: 'list', tone: 'diff' as Tone, render: () => <DifferencesTable p={p} /> }] : []),
  ];
  const g = (kind: GraphicKind) => graphics.find(x => x.kind === kind)!;
  const openGraphic = graphics.find(x => x.kind === open);
  const link = (kind: GraphicKind) => { const x = g(kind); return x ? <GraphicLink label={x.label} title={x.title} icon={x.icon} onOpen={() => setOpen(kind)} /> : null; };

  return (
    <article className="protocol-page pp-page">
      <Breadcrumbs items={[{ label: SYSTEM_TITLES[p.systemId], to: `/system/${p.systemId}?age=pediatric` }, { label: p.title }]} />
      <div className="protocol-meta">
        <span className="age-pill"><Icon name="baby" size={14} /> Педиатрия</span>
        <span>Версия {p.version}</span>
        <span><Icon name="calendar" size={14} /> Обновлено {p.updatedAt}</span>
        <span className="pp-icd">МКБ-10: {p.icd10.join(', ')}</span>
        <SettingChips settings={p.settings} />
      </div>
      <PageHeader eyebrow="ПЕДИАТРИЯ" title={p.title} description={p.english}>{null}</PageHeader>
      <div className="protocol-actions">
        <button className={`button ${isFavorite ? 'selected-button' : ''}`} onClick={() => toggleFavorite(p.id)} aria-pressed={isFavorite}>
          <Icon name="bookmark" size={17} />{isFavorite ? 'В избранном' : 'В избранное'}
        </button>
        <button className="button" onClick={() => window.print()}><Icon name="print" size={17} /> Печать</button>
      </div>

      <ReviewStatusBanner status="in_review" version={p.version} review={{}} />

      <div className="pp-view-tabs" role="tablist" aria-label="Режим просмотра">
        <button role="tab" aria-selected={view === 'text'} className={view === 'text' ? 'active' : ''} onClick={() => setView('text')}>Текст</button>
        <button role="tab" aria-selected={view === 'graphics'} className={view === 'graphics' ? 'active' : ''} onClick={() => setView('graphics')}>Графика ({graphics.length})</button>
      </div>

      <WeightBar kg={kg} setKg={setKg} />

      {view === 'graphics' ? (
        <div className="pp-graphics-view">
          {GRAPHIC_GROUPS.map(([group, kinds]) => {
            const items = graphics.filter(x => kinds.includes(x.kind));
            if (!items.length) return null;
            return (
              <section key={group} className="pp-gallery-group">
                <h2 className="pp-gallery-heading"><span>{group}</span></h2>
                <div className="pp-gallery">
                  {items.map(x => (
                    <button key={x.kind} type="button" className="pp-thumb" onClick={() => setOpen(x.kind)} aria-label={`Открыть: ${x.label}. ${x.title}`}>
                      <span className="pp-thumb-preview" aria-hidden="true"><span className="pp-thumb-inner">{x.render()}</span></span>
                      <span className="pp-thumb-title">{x.title}</span>
                    </button>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <DoseCtx.Provider value={{ doses: p.doses, kg }}>
          <QuickCard p={p} onFull={() => go('kz')} />
          <div className="protocol-scope"><Icon name="users" size={18} /><div><strong>Область применения</strong><p>{p.scope}</p></div></div>
          <div className="protocol-summary">{p.summary}</div>

          <nav className="protocol-tabs pp-tabs" aria-label="Оглавление протокола">
            {TABS.map(([id, label, tone]) => <button key={id} className={`pp-tab-${tone} ${active === id ? 'active' : ''}`} onClick={() => go(id)}><span className="pp-tab-dot" />{label}</button>)}
          </nav>

          <section id="kz" className="protocol-section pp-section">
            <SectionHead tone="kz" icon="shield" label="Источник" title="Основа: протокол МЗ РК" />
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

          <section id="critical" className="protocol-section pp-section">
            <SectionHead tone="critical" icon="alert" label="Сразу" title="Ключевое" />
            <BlockCard block={{ ...p.redFlags, critical: true }} refs={refs} />
            <BlockCard block={p.firstActions} refs={refs} tone="action" />
            {p.checklist && <Checklist items={p.checklist.items} />}
            {link('algorithm')}
          </section>

          <section id="diagnostics" className="protocol-section pp-section">
            <SectionHead tone="diag" icon="stethoscope" label="Оценка" title="Оценка и диагностика" />
            {p.assessment.map((b, i) => <BlockCard key={i} block={b} refs={refs} tone="diag" />)}
            <BlockCard block={p.investigations} refs={refs} tone="diag" />
            {p.calculator && <Calculator kind={p.calculator} />}
          </section>

          <section id="treatment" className="protocol-section pp-section">
            <SectionHead tone="treat" icon="syringe" label="Действия" title="Лечение" />
            {p.treatment.map((b, i) => <BlockCard key={i} block={b} refs={refs} tone="treat" />)}
            {link('doses')}
          </section>

          <section id="differences" className="protocol-section pp-section">
            <SectionHead tone="diff" icon="scale" label="Сравнение" title="Протокол РК и международные рекомендации" />
            <p className="muted">Пока рецензент не примет решение, в строке «Как поступать» указан безопасный вариант.</p>
            <div className="pp-diff-list">
              {p.differences.map((d, i) => (
                <div className="pp-diff" key={i}>
                  <h3>{d.topic}<SourceMarks ids={d.sourceIds} refs={refs} /></h3>
                  <dl>
                    <div className="pp-diff-kz"><dt>МЗ РК</dt><dd>{d.kz}</dd></div>
                    <div className="pp-diff-intl"><dt>Международные</dt><dd>{d.international}</dd></div>
                    <div className="pp-diff-practice"><dt>Как поступать</dt><dd>{d.practice}</dd></div>
                  </dl>
                </div>
              ))}
            </div>
            {link('differences')}
          </section>

          <section id="routing" className="protocol-section pp-section">
            <SectionHead tone="route" icon="arrow" label="Куда дальше" title="Маршрутизация"><SourceMarks ids={p.routing.sourceIds} refs={refs} /></SectionHead>
            <div className="pp-routing">
              <div className="pp-routing-admit"><h3><Icon name="cross" size={16} /> Госпитализация</h3><ul>{p.routing.admit.map((x, i) => <li key={i}>{x}</li>)}</ul></div>
              <div className="pp-routing-icu"><h3><Icon name="alert" size={16} /> ОРИТ / вызов реаниматолога</h3><ul>{p.routing.icu.map((x, i) => <li key={i}>{x}</li>)}</ul></div>
              <div className="pp-routing-home"><h3><Icon name="check" size={16} /> Выписка / амбулаторно</h3><ul>{p.routing.discharge.map((x, i) => <li key={i}>{x}</li>)}</ul></div>
            </div>
            {p.pitfalls.length > 0 && <div className="pp-block pp-tone-pitfall"><h3><Icon name="x" size={16} /> Частые ошибки</h3><ul>{p.pitfalls.map((x, i) => <li key={i}>{x}</li>)}</ul></div>}
          </section>

          <section id="tools" className="protocol-section pp-section">
            <SectionHead tone="dose" icon="calculator" label="На смене" title="Инструменты" />
            {p.parentInfo && (<>
              <h3 className="pp-subhead">Памятка для родителей</h3>
              <ParentHandout info={p.parentInfo} protocolTitle={p.title} />
            </>)}
            {p.clinicalCase && <ClinicalCase c={p.clinicalCase} />}
            <Notes id={p.id} />
            <Changelog items={p.changelog} />
          </section>

          <section id="references" className="protocol-section pp-section">
            <SectionHead tone="refs" icon="book" label="Доказательная база" title="Источники и рецензирование" />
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
            <button className="text-link" onClick={() => setView('graphics')}>Вся графика статьи <Icon name="image" size={16} /></button>
          </div>
        </DoseCtx.Provider>
      )}

      {openGraphic && (
        <Modal title={`${openGraphic.label}. ${openGraphic.title}`} wide onClose={() => setOpen(null)}>
          <div className={`pp-graphic pp-graphic-modal pp-tone-${openGraphic.tone}`}>{openGraphic.render()}</div>
        </Modal>
      )}
    </article>
  );
}
