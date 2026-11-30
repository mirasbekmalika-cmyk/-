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

export interface DoseRow {
  drug: string;
  indication: string;
  dose: string;
  route: string;
  /** kz = taken from the KZ protocol; kz-differs = KZ and international differ (see differences); intl = no KZ dose */
  basis: 'kz' | 'kz-differs' | 'intl';
  sourceIds: string[];
  note?: string;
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
  references: SourceRef[];
  version: string;
  updatedAt: string;
}
