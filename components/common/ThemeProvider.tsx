'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { usePathname } from 'next/navigation';
import {
  DEFAULT_THEME,
  GOOGLE_FONTS_STYLESHEET_URL,
  ThemeConfig,
  normalizeTheme,
  resolveSurfaceThemeVars,
  resolveTypographyCSSVars,
} from '@/lib/theme';

export function applyThemeToDOM(t: Partial<ThemeConfig>) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const normalized = normalizeTheme(t);

  // Ensure Google Fonts stylesheet is present for live preview / client-only renders
  if (document.head && !document.getElementById('nj-google-fonts')) {
    const link = document.createElement('link');
    link.id = 'nj-google-fonts';
    link.rel = 'stylesheet';
    link.href = GOOGLE_FONTS_STYLESHEET_URL;
    document.head.appendChild(link);
  }

  // Apply brand, surface, background, and derived navy CSS variables
  const surfaceVars = resolveSurfaceThemeVars(normalized);
  Object.entries(surfaceVars).forEach(([varName, value]) => {
    root.style.setProperty(varName, value);
  });

  root.style.setProperty('--card-radius', normalized.borderRadius || '14px');
  root.style.setProperty('--hero-height', normalized.heroHeight || '460px');
  root.style.setProperty('--side-card-height', normalized.sideCardHeight || '85px');
  root.style.setProperty('--insights-img-height', normalized.insightsCardImageHeight || '180px');
  root.style.setProperty('--market-widget-height', normalized.marketWidgetHeight || '404px');

  // Apply global typography CSS variables
  const typographyVars = resolveTypographyCSSVars(normalized);
  Object.entries(typographyVars).forEach(([varName, value]) => {
    root.style.setProperty(varName, value);
  });

  if (normalized.categoryColors) {
    Object.entries(normalized.categoryColors).forEach(([cat, col]) => {
      root.style.setProperty(`--cat-${cat.toLowerCase()}`, col as string);
    });
  }

  const isAdmin =
    typeof window !== 'undefined' && window.location.pathname.startsWith('/admin');
  const scope = isAdmin ? 'admin' : 'storefront';
  root.dataset.routeScope = scope;

  if (document.body) {
    document.body.dataset.routeScope = scope;
    if (scope === 'storefront') {
      document.body.style.backgroundColor = normalized.backgroundColor;
    } else {
      document.body.style.removeProperty('background-color');
    }
  }
}

interface ThemeContextType {
  theme: ThemeConfig;
  loading: boolean;
  updateThemeLocally: (t: ThemeConfig) => void;
}

const ThemeContext = createContext<ThemeContextType>({
  theme: DEFAULT_THEME,
  loading: true,
  updateThemeLocally: () => {},
});

export function useTheme() {
  return useContext(ThemeContext);
}

export default function ThemeProvider({
  children,
  initialTheme,
}: {
  children: React.ReactNode;
  initialTheme?: ThemeConfig;
}) {
  const pathname = usePathname();
  const [theme, setTheme] = useState<ThemeConfig>(() => {
    if (initialTheme) {
      const normalized = normalizeTheme(initialTheme);
      if (typeof window !== 'undefined') {
        applyThemeToDOM(normalized);
      }
      return normalized;
    }
    if (typeof window !== 'undefined') {
      try {
        const cached = localStorage.getItem('nesture_theme');
        if (cached) {
          const parsed = normalizeTheme(JSON.parse(cached));
          applyThemeToDOM(parsed);
          return parsed;
        }
      } catch {}
    }
    return DEFAULT_THEME;
  });

  const [loading] = useState(false);

  const updateThemeLocally = useCallback((newTheme: ThemeConfig) => {
    const normalized = normalizeTheme(newTheme);
    setTheme(normalized);
    applyThemeToDOM(normalized);
    try {
      localStorage.setItem('nesture_theme', JSON.stringify(normalized));
    } catch {}
  }, []);

  // Keep routeScope synced on client-side navigation between storefront and admin
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const isAdminRoute = pathname?.startsWith('/admin') ?? false;
    const scope = isAdminRoute ? 'admin' : 'storefront';
    document.documentElement.dataset.routeScope = scope;
    if (document.body) {
      document.body.dataset.routeScope = scope;
      if (scope === 'storefront') {
        document.body.style.backgroundColor = theme.backgroundColor;
      } else {
        document.body.style.removeProperty('background-color');
      }
    }
  }, [pathname, theme.backgroundColor]);

  useEffect(() => {
    // 1. Fetch live theme from database API with no-store cache
    fetch('/api/theme', { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (data?.theme) {
          const normalized = normalizeTheme(data.theme);
          setTheme(normalized);
          applyThemeToDOM(normalized);
          try {
            localStorage.setItem('nesture_theme', JSON.stringify(normalized));
          } catch {}
        }
      })
      .catch(() => {});

    // 2. Multi-tab and intra-window live sync listener
    const handleSync = (e: any) => {
      try {
        const raw = e?.detail || localStorage.getItem('nesture_theme');
        if (raw) {
          const parsed = normalizeTheme(typeof raw === 'string' ? JSON.parse(raw) : raw);
          setTheme(parsed);
          applyThemeToDOM(parsed);
        }
      } catch {}
    };

    window.addEventListener('nesture_theme_change', handleSync);
    window.addEventListener('storage', handleSync);

    // 3. BroadcastChannel for instant cross-tab sync
    let bc: BroadcastChannel | null = null;
    try {
      bc = new BroadcastChannel('nesture_theme_channel');
      bc.onmessage = (event) => {
        const nextTheme = event.data?.theme || event.data;
        if (nextTheme && typeof nextTheme === 'object' && (nextTheme.primaryColor || nextTheme.backgroundColor || nextTheme.navyColor)) {
          setTheme((prev) => {
            const merged = normalizeTheme({ ...prev, ...nextTheme });
            applyThemeToDOM(merged);
            return merged;
          });
        }
      };
    } catch {}

    return () => {
      window.removeEventListener('nesture_theme_change', handleSync);
      window.removeEventListener('storage', handleSync);
      if (bc) {
        try {
          bc.close();
        } catch {}
      }
    };
  }, []);

  return (
    <ThemeContext.Provider value={{ theme, loading, updateThemeLocally }}>
      {children}
    </ThemeContext.Provider>
  );
}
