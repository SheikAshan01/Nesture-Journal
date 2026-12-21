// Deterministic evidence for human reviewers. No remote provider or model calls.
function editorialText(value:string) {
  return value.replace(/<[^>]*>/g,' ').replace(/&#(x[0-9a-f]+|[0-9]+);/gi,(_,raw:string)=>{
    const code=raw[0].toLowerCase()==='x'?parseInt(raw.slice(1),16):Number(raw);
    return code>0 && code<=0x10ffff?String.fromCodePoint(code):' ';
  }).replace(/&(?:nbsp|amp|apos|quot|lt|gt);/gi,' ');
}
export function phrases(input: string) {
  const tokens =
    input
      .slice(0, 16000)
      .replace(/<[^>]*>/g, ' ')
      .normalize('NFC')
      .toLowerCase()
      .match(/[\p{L}\p{M}\p{N}]+/gu) || [];
  return new Set(
    tokens.length < 3 ? tokens : tokens.slice(2).map((_, i) => tokens.slice(i, i + 3).join(' ')),
  );
}
export function overlap(a: Set<string>, b: Set<string>) {
  let count = 0;
  for (const word of a) if (b.has(word)) count++;
  return Math.round((100 * count) / Math.max(1, a.size + b.size - count));
}
export function evidence(content: string, source: string | null, language: string) {
  const text = editorialText(content);
  const numbers = (s: string) => new Set(s.replace(/(\d),(?=\d)/g, '$1').match(/\d+(?:\.\d+)?%?/g) || []);
  const from = numbers(editorialText(source || ''));
  const current = numbers(text);
  const added = [...current].filter((n) => !from.has(n));
  const missing = [...from].filter((n) => !current.has(n));
  const script =
    language === 'ta' ? /\p{Script=Tamil}/u : language === 'hi' ? /\p{Script=Devanagari}/u : /[A-Za-z]/;
  const letters = [...text].filter((c) => /\p{Letter}/u.test(c));
  const ratio = letters.filter((c) => script.test(c)).length / Math.max(1, letters.length);
  return {
    numbersMatch: !!source?.trim() && !added.length && !missing.length,
    scriptMatches: ratio >= 0.55,
    facts: !source
      ? 'Source text missing. Verify claims manually.'
      : added.length
        ? 'Numbers absent from source — ' + added.slice(0, 10).join(', ')
        : 'No extra numbers detected. Verify claims manually.',
    translation:
      (ratio < 0.55 ? 'Review language/script' : 'Script matches ' + language) +
      (missing.length ? ' · Check omitted figures ' + missing.slice(0, 10).join(', ') : ''),
    sourceOverlap: source ? overlap(phrases(text), phrases(source)) : null,
  };
}

// Only source-backed stories can become bulk candidates automatically.
// A hold never deletes, publishes or archives a draft.
export function passesDraftChecks(x: {
  manualOriginal?: boolean;
  title: string;
  content: string;
  source: string | null;
  sourceUrl: string | null;
  relevanceStatus: string;
  editorialReadiness: string;
  factCheckStatus: string;
  imageStatus: string;
  imageRightsStatus: string;
  sourceContentStatus: string;
  health?: string;
  score: number | null;
  duplicate: number;
  scriptMatches: boolean;
  numbersMatch: boolean;
}) {
  return (
    !!x.title.trim() &&
    !!x.content.replace(/<[^>]*>/g, '').trim() &&
    (x.manualOriginal || (!!x.source?.trim() && !!x.sourceUrl)) &&
    x.relevanceStatus === 'RELEVANT' &&
    !['PROCESSING', 'REJECTED', 'NEEDS_SOURCE'].includes(x.editorialReadiness) &&
    !['EXTRACTION_FAILED', 'SOURCE_UNAVAILABLE'].includes(x.sourceContentStatus) &&
    ['UNCHECKED', 'VERIFIED'].includes(x.factCheckStatus) &&
    ![x.imageStatus, x.imageRightsStatus].includes('RIGHTS_REVIEW_REQUIRED') &&
    !['UNAVAILABLE', 'INVALID_FEED', 'ROBOTS_BLOCKED'].includes(x.health || '') &&
    (x.score === null || x.score >= 60) &&
    x.duplicate < 85 &&
    (x.manualOriginal || x.numbersMatch) &&
    x.scriptMatches
  );
}
