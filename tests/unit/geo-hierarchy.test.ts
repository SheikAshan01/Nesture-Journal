import { NextRequest } from 'next/server';
import { expect, it, vi } from 'vitest';
import { GET, type HierarchyCountryNode } from '@/app/api/geo/hierarchy/route';

vi.mock('@/lib/auth/session', () => ({ getCurrentUser: async () => ({ id: 'test' }) }));
vi.mock('@/lib/db', () => ({
  default: {
    geoState: { findMany: async () => [] },
    geoCountry: { findMany: async () => [{ iso2:'IN',name:'India',continent:'Asia' }, { iso2: 'GL', name: 'Greenland', continent: 'North America' }] },
    article: { findMany: async () => ['DRAFT', 'PUBLISHED'].map(status => ({
      countryCode: 'ZZ', stateName: 'Global Markets', districtName: 'Tokyo', status,
    })) },
  },
}));

it('returns one Global Markets option and counts each article once', async () => {
  const response = await GET(new NextRequest('http://localhost/api/geo/hierarchy?scope=all'));
  const { countries, summary } = await response.json();
  const global = countries.filter((country: HierarchyCountryNode) => country.iso2 === 'ZZ');
  expect(countries.filter((c: HierarchyCountryNode) => c.iso2 === 'GL')).toMatchObject([{name:'Greenland',totalCount:0}]);
  expect(global).toHaveLength(1);
  expect(global[0]).toMatchObject({
    name: 'Global Markets', continent: 'Global', publishedCount: 1, draftCount: 1, totalCount: 2,
  });
  expect(global[0].states[0].districts[0].totalCount).toBe(2);
  expect(summary.totalCountries).toBe(2);
});
