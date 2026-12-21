import { expect, it } from 'vitest';
import type { ContentSource } from '@prisma/client';
import { directory, invalidPublisher } from '@/lib/source-directory';
import { mentionsDistrict } from '@/lib/geo/story-coverage';

it('requires source evidence and rejects weekday and directional matches', () => {
  expect(mentionsDistrict('Mon 11 May', 'Nagaland', 'Mon', [])).toBe(false);
  expect(mentionsDistrict('Mon district', 'Nagaland', 'Mon', [])).toBe(true);
  expect(mentionsDistrict('South east Asia', 'Delhi', 'South East', [])).toBe(false);
  expect(mentionsDistrict('Kochi Metro', 'Kerala', 'Ernakulam', ['Kochi'])).toBe(true);
});

it('rejects placeholders and search pages and groups links by host', () => {
  expect(invalidPublisher('PropNewsTime India', 'http://www.bing.com')).toBeTruthy();
  expect(invalidPublisher('News', 'https://example.com')).toBeTruthy();
  const { sources, excluded } = directory(
    [
      { name: 'Press', url: 'https://www.press.in/' },
      { name: 'Press duplicate', url: 'https://press.in/home' },
      { name: 'Press!', url: 'https://another.in' },
    ] as ContentSource[],
    [{ sourceUrl: 'https://press.in/local' }, { sourceUrl: 'https://press.in.other.org/' }],
  );
  expect(sources).toHaveLength(1);
  expect(sources[0].articleCount).toBe(1);
  expect(excluded).toHaveLength(2);
});
