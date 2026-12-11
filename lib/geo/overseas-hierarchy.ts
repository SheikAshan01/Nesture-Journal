export interface OverseasCountryHierarchy {
  name: string;
  continent: string;
  states: Record<string, string[]>;
}

export const OVERSEAS_GEO_HIERARCHY: Record<string, OverseasCountryHierarchy> = {
  AE: {
    name: 'United Arab Emirates',
    continent: 'Asia',
    states: {
      Dubai: ['Dubai', 'Dubai Marina', 'Downtown Dubai', 'Business Bay', 'Palm Jumeirah', 'Dubai South', 'DIFC'],
      'Abu Dhabi': ['Abu Dhabi', 'Yas Island', 'Saadiyat Island', 'Al Maryah Island', 'Al Reem Island'],
      Sharjah: ['Sharjah', 'Aljada'],
      'Ras Al Khaimah': ['Ras Al Khaimah', 'Al Marjan Island'],
      Ajman: ['Ajman'],
    },
  },
  SA: {
    name: 'Saudi Arabia',
    continent: 'Asia',
    states: {
      'Riyadh Province': ['Riyadh', 'Diriyah'],
      'Makkah Province': ['Jeddah', 'Makkah'],
      'Tabuk Province': ['NEOM', 'Tabuk'],
      'Eastern Province': ['Dammam', 'Khobar', 'Dhahran'],
    },
  },
  QA: {
    name: 'Qatar',
    continent: 'Asia',
    states: {
      Doha: ['Doha', 'West Bay', 'The Pearl'],
      'Al Daayen': ['Lusail'],
    },
  },
  BH: {
    name: 'Bahrain',
    continent: 'Asia',
    states: {
      'Capital Governorate': ['Manama', 'Bahrain Bay', 'Seef'],
      'Muharraq Governorate': ['Muharraq'],
    },
  },
  US: {
    name: 'United States',
    continent: 'North America',
    states: {
      'New York': ['New York City', 'Manhattan', 'Brooklyn', 'Queens', 'Long Island'],
      California: ['Los Angeles', 'San Francisco', 'San Diego', 'San Jose', 'Silicon Valley'],
      Texas: ['Austin', 'Dallas', 'Houston', 'San Antonio'],
      Florida: ['Miami', 'Orlando', 'Tampa', 'Palm Beach'],
      Illinois: ['Chicago'],
      Washington: ['Seattle', 'Bellevue'],
      Massachusetts: ['Boston', 'Cambridge'],
      Georgia: ['Atlanta'],
      Colorado: ['Denver'],
      Arizona: ['Phoenix', 'Scottsdale'],
      'District of Columbia': ['Washington DC'],
    },
  },
  GB: {
    name: 'United Kingdom',
    continent: 'Europe',
    states: {
      England: ['London', 'Manchester', 'Birmingham', 'Leeds', 'Liverpool', 'Bristol', 'Oxford', 'Cambridge'],
      Scotland: ['Edinburgh', 'Glasgow', 'Aberdeen'],
      Wales: ['Cardiff', 'Swansea'],
      'Northern Ireland': ['Belfast'],
    },
  },
  CA: {
    name: 'Canada',
    continent: 'North America',
    states: {
      Ontario: ['Toronto', 'Ottawa', 'Mississauga', 'Brampton', 'Hamilton'],
      'British Columbia': ['Vancouver', 'Victoria', 'Surrey'],
      Quebec: ['Montreal', 'Quebec City'],
      Alberta: ['Calgary', 'Edmonton'],
    },
  },
  AU: {
    name: 'Australia',
    continent: 'Oceania',
    states: {
      'New South Wales': ['Sydney', 'Parramatta', 'Newcastle'],
      Victoria: ['Melbourne', 'Geelong'],
      Queensland: ['Brisbane', 'Gold Coast'],
      'Western Australia': ['Perth'],
      'South Australia': ['Adelaide'],
      'Australian Capital Territory': ['Canberra'],
    },
  },
  SG: {
    name: 'Singapore',
    continent: 'Asia',
    states: {
      'Central Region': ['Singapore City', 'Marina Bay', 'Orchard', 'Sentosa'],
      'East Region': ['Tampines', 'Changi'],
      'West Region': ['Jurong', 'Woodlands'],
    },
  },
  DE: {
    name: 'Germany',
    continent: 'Europe',
    states: {
      Berlin: ['Berlin'],
      Bavaria: ['Munich', 'Nuremberg'],
      Hesse: ['Frankfurt'],
      Hamburg: ['Hamburg'],
      'North Rhine-Westphalia': ['Dusseldorf', 'Cologne'],
    },
  },
  FR: {
    name: 'France',
    continent: 'Europe',
    states: {
      'Ile-de-France': ['Paris', 'La Defense'],
      'Auvergne-Rhone-Alpes': ['Lyon'],
      "Provence-Alpes-Cote d'Azur": ['Marseille', 'Nice'],
    },
  },
  ES: {
    name: 'Spain',
    continent: 'Europe',
    states: {
      'Community of Madrid': ['Madrid'],
      Catalonia: ['Barcelona'],
      Andalusia: ['Malaga', 'Marbella'],
    },
  },
  PT: {
    name: 'Portugal',
    continent: 'Europe',
    states: {
      'Lisbon Region': ['Lisbon', 'Cascais'],
      'Porto Region': ['Porto'],
      Algarve: ['Faro'],
    },
  },
  CH: {
    name: 'Switzerland',
    continent: 'Europe',
    states: {
      Zurich: ['Zurich'],
      Geneva: ['Geneva'],
      Basel: ['Basel'],
    },
  },
  AT: {
    name: 'Austria',
    continent: 'Europe',
    states: {
      Vienna: ['Vienna'],
      Salzburg: ['Salzburg'],
    },
  },
  JP: {
    name: 'Japan',
    continent: 'Asia',
    states: {
      'Tokyo Prefecture': ['Tokyo', 'Shibuya', 'Shinjuku', 'Minato'],
      'Osaka Prefecture': ['Osaka'],
      'Kanagawa Prefecture': ['Yokohama'],
    },
  },
  KR: {
    name: 'South Korea',
    continent: 'Asia',
    states: {
      'Seoul Capital Area': ['Seoul', 'Gangnam', 'Incheon'],
      Busan: ['Busan'],
    },
  },
  MY: {
    name: 'Malaysia',
    continent: 'Asia',
    states: {
      'Kuala Lumpur Federal Territory': ['Kuala Lumpur'],
      Selangor: ['Petaling Jaya', 'Shah Alam'],
      Johor: ['Johor Bahru'],
      Penang: ['George Town'],
    },
  },
  TH: {
    name: 'Thailand',
    continent: 'Asia',
    states: {
      'Bangkok Metropolitan': ['Bangkok'],
      'Phuket Province': ['Phuket'],
      Chonburi: ['Pattaya'],
    },
  },
  VN: {
    name: 'Vietnam',
    continent: 'Asia',
    states: {
      'Ho Chi Minh Municipality': ['Ho Chi Minh City'],
      'Hanoi Municipality': ['Hanoi'],
      'Da Nang Municipality': ['Da Nang'],
    },
  },
  KE: {
    name: 'Kenya',
    continent: 'Africa',
    states: {
      'Nairobi County': ['Nairobi', 'Kasarani', 'Westlands'],
      'Mombasa County': ['Mombasa'],
    },
  },
  ZA: {
    name: 'South Africa',
    continent: 'Africa',
    states: {
      Gauteng: ['Johannesburg', 'Pretoria', 'Sandton'],
      'Western Cape': ['Cape Town'],
    },
  },
  BR: {
    name: 'Brazil',
    continent: 'South America',
    states: {
      'Sao Paulo State': ['Sao Paulo'],
      'Rio de Janeiro State': ['Rio de Janeiro'],
    },
  },
  NZ: {
    name: 'New Zealand',
    continent: 'Oceania',
    states: {
      'Auckland Region': ['Auckland'],
      'Wellington Region': ['Wellington'],
    },
  },
};
