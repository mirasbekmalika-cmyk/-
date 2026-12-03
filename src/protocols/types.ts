/**
 * Data model for editorial protocols (0.8.0+).
 *
 * Source rule: the current Kazakhstan MoH clinical protocol (КП МЗ РК) is the base.
 * International guidelines are supplements. Every place where they disagree is listed
 * in `differences`, and every dose row names its sources.
 */

export type SystemId = 'cardiovascular' | 'gastrointestinal';

/** How well the current KZ protocol covers this emergency. */
export type KzCoverage =
  | 'full' // a current KZ protocol covers the condition, including emergency care
  | 'partial' // a KZ protocol exists but leaves out key emergency steps or paediatric doses
  | 'none'; // no current KZ protocol for this condition in children

export interface SourceRef {
  id: string;
  title: string;
  publisher: string;
  url: string;
  year: number | null;
  version: string;
  accessedAt: string;
  /** kz = Kazakhstan MoH; intl = international guideline; archived = no longer in force */
  kind: 'kz' | 'intl' | 'kz-archived';
}

export interface KzBasis {
  coverage: KzCoverage;
  /** One-paragraph plain statement of what the KZ protocol does and does not cover. */
  statement: string;
  sourceIds: string[];
}

/**
 * Weight-based arithmetic for one dose row. Only rows whose source dose is per kg get this.
 * The result is plain arithmetic on the source dose; it never adds a dose the source did not give.
 */
export interface DoseCalc {
  /** what is calculated, e.g. "1-я доза" or "в/в" */
  label?: string;
  /** dose per kg, lower bound */
  lo: number;
  /** dose per kg, upper bound (range) */
  hi?: number;
  /** unit of the result, e.g. "мг", "мкг/мин", "мл", "Дж" */
  unit: string;
  /** cap on the result (same unit) taken from the source */
  max?: number;
  /** floor on the result (same unit) taken from the source */
  min?: number;
}

/** Fixed doses by weight band, e.g. ondansetron 8–15 kg → 2 mg. */
export interface DoseBand {
  fromKg: number;
  toKg?: number;
  dose: string;
}

export type CareSetting = 'smp' | 'ed' | 'ward' | 'icu';

export interface ChecklistItem {
  text: string;
  /** optional repeat timer, e.g. pulse check every 120 s */
  timer?: { seconds: number; label: string };
}

export interface DoseRow {
  drug: string;
  indication: string;
  dose: string;
  route: string;
  /** kz = taken from the KZ protocol; kz-differs = KZ and international differ (see differences); intl = no KZ dose */
  basis: 'kz' | 'kz-differs' | 'intl';
  sourceIds: string[];
  note?: string;
  calc?: DoseCalc[];
  bands?: DoseBand[];
}

export interface Difference {
  topic: string;
  kz: string;
  international: string;
  /** What the clinician should do with the difference until a reviewer decides. */
  practice: string;
  sourceIds: string[];
}

export interface Block {
  title: string;
  items: string[];
  sourceIds: string[];
  critical?: boolean;
}

export interface FlowNode {
  id: string;
  label: string;
  detail: string;
  kind: 'step' | 'decision';
  x: number;
  y: number;
  next: string[];
  edgeLabels?: Record<string, string>;
  sourceIds: string[];
  critical?: boolean;
}

/** Topic-specific reference table shown in the graphics view and linked from its section. */
export interface Figure {
  id: string;
  title: string;
  section: 'critical' | 'diagnostics' | 'treatment';
  columns: string[];
  rows: string[][];
  sourceIds: string[];
  caption?: string;
}

export interface PediatricProtocol {
  id: string;
  systemId: SystemId;
  title: string;
  english: string;
  icd10: string[];
  keywords: string[];
  summary: string;
  scope: string;
  kzBasis: KzBasis;
  redFlags: Block;
  firstActions: Block;
  assessment: Block[];
  investigations: Block;
  treatment: Block[];
  doses: DoseRow[];
  differences: Difference[];
  routing: {
    admit: string[];
    icu: string[];
    discharge: string[];
    sourceIds: string[];
  };
  pitfalls: string[];
  flow: FlowNode[];
  /** 5–7 lines that fit one screen: the "Коротко" card */
  bottomLine: string[];
  /** where the protocol applies: СМП, приёмное, отделение, ОРИТ */
  settings: CareSetting[];
  /** acute checklist with optional repeat timers */
  checklist?: { items: ChecklistItem[]; sourceIds: string[] };
  /** topic-specific tables (shown as numbered graphics) */
  figures?: Figure[];
  /** built-in calculator */
  calculator?: 'cds' | 'pas';
  /** printable handout for parents */
  parentInfo?: { title: string; intro: string; doAtHome: string[]; returnNow: string[]; sourceIds: string[] };
  /** short clinical case */
  clinicalCase?: { scenario: string; question: string; answer: string };
  /** what changed, newest first */
  changelog: { date: string; text: string }[];
  references: SourceRef[];
  version: string;
  updatedAt: string;
}
