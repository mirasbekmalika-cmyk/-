import type { PediatricProtocol } from './types';
import { cardiacArrest } from './cardiovascular/cardiac-arrest';
import { shock } from './cardiovascular/shock';
import { svt } from './cardiovascular/svt';
import { bradycardia } from './cardiovascular/bradycardia';
import { acuteHeartFailure } from './cardiovascular/acute-heart-failure';
import { hypercyanoticSpell } from './cardiovascular/hypercyanotic-spell';
import { hypertensiveCrisis } from './cardiovascular/hypertensive-crisis';
import { gastroenteritisDehydration } from './gastrointestinal/gastroenteritis-dehydration';
import { intussusception } from './gastrointestinal/intussusception';
import { appendicitis } from './gastrointestinal/appendicitis';
import { giBleeding } from './gastrointestinal/gi-bleeding';
import { foreignBody } from './gastrointestinal/foreign-body';

export const PEDIATRIC_PROTOCOLS: PediatricProtocol[] = [
  cardiacArrest,
  shock,
  svt,
  bradycardia,
  acuteHeartFailure,
  hypercyanoticSpell,
  hypertensiveCrisis,
  gastroenteritisDehydration,
  intussusception,
  appendicitis,
  giBleeding,
  foreignBody,
];

export const getPediatricProtocol = (id: string) => PEDIATRIC_PROTOCOLS.find(p => p.id === id);

/** Shape the catalog, search and favourites expect (same fields as respiratory topics). */
export const PEDIATRIC_TOPICS = PEDIATRIC_PROTOCOLS.map(p => ({
  id: p.id,
  title: p.title,
  english: p.english,
  keywords: [p.title, p.english, ...p.icd10, ...p.keywords],
  systemId: p.systemId,
  age: 'pediatric',
  kind: 'condition',
  status: 'in_review',
  summary: p.summary,
  scope: p.scope,
  clinicalContent: [{ sectionId: 'critical', heading: 'Признаки опасности', text: p.redFlags.items.join(' '), sourceIds: p.redFlags.sourceIds, basis: 'external', critical: true }],
  flow: p.flow,
  references: p.references,
  review: { author: null, reviewer: null, checkedAt: null, approvedBy: null },
  version: p.version,
  updatedAt: p.updatedAt,
  protocol: p,
}));
