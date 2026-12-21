import { describe, it, expect } from 'vitest';
import { validEditorialInput } from '@/lib/editorial';
import { phrases, overlap, evidence, passesDraftChecks } from '@/lib/local-review';
describe('Local editorial checks', () => {
  it('keeps unchecked or conflicting drafts out of bulk publishing', () => {
    const story = {
      title: 'Housing update', content: 'Housing grew 5%', source: 'Housing grew 5%',
      sourceUrl: 'https://example.org/report', relevanceStatus: 'RELEVANT',
      editorialReadiness: 'NEEDS_EDITORIAL_REVIEW', factCheckStatus: 'UNCHECKED',
      imageStatus: 'PLACEHOLDER', imageRightsStatus: 'IMAGE_UNAVAILABLE',
      sourceContentStatus: 'FULL_SOURCE', score: 80, duplicate: 12,
      ...evidence('Housing grew 5%', 'Housing grew 5%', 'en'),
    };
    expect(passesDraftChecks(story)).toBe(true);
    for (const issue of [{source:null}, {duplicate:95}, {numbersMatch:false}, {scriptMatches:false},
      {health:'UNAVAILABLE'}, {score:30}, {relevanceStatus:'IRRELEVANT'}, {factCheckStatus:'NUMERIC_MISMATCH'}]) {
      expect(passesDraftChecks({...story,...issue})).toBe(false);
    }
  });
  it('requires future schedules', () => {
    expect(validEditorialInput('SCHEDULED', 'ta')).toBe(false);
    expect(validEditorialInput('SCHEDULED', 'hi', '2000-01-01')).toBe(false);
    expect(validEditorialInput('SCHEDULED', 'hi', new Date(Date.now() + 60000).toISOString())).toBe(true);
    expect(validEditorialInput('INVALID', 'en')).toBe(false);
  });
  it('compares Unicode phrases and ignores markup', () => {
    expect(overlap(phrases('<p>தமிழ் செய்திகள்</p>'), phrases('தமிழ் செய்திகள்'))).toBe(100);
    expect(overlap(phrases('हिन्दी'), phrases('தமிழ்'))).toBe(0);
  });
  it('reports unsupported numbers and missing evidence', () => {
    const report = evidence('Housing 35%', 'Housing 25%', 'ta');
    expect(report.facts).toContain('35%');
    expect(report.translation).toContain('25%');
    expect(report.translation).toContain('Review language');
    expect(evidence('Housing', null, 'en').sourceOverlap).toBe(null);
  });
});

import {publicationTime} from '../../lib/editorial';
it('rejects invalid or future publication days and preserves an unchanged timestamp',()=>{
  const now=new Date('2026-02-04T08:00:00Z');
  expect(publicationTime('2026-01-32',null,now)).toBeNull();
  expect(publicationTime('2026-02-05',null,now)).toBeNull();
  expect(publicationTime('2026-02-04',null,now)).toEqual(now);
  expect(publicationTime(undefined,now)).toEqual(now);
});

it('compares displayed numbers, not HTML character codes',()=>{
  expect(evidence("Chennai&#x27;s prices rose 5%","Chennai's prices rose 5%",'en').numbersMatch).toBe(true);
  expect(evidence('Prices rose &#54;%','Prices rose 5%','en').numbersMatch).toBe(false);
});
