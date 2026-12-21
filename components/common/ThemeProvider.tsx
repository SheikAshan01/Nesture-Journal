'use client';

import React, { createContext, useContext, useEffect, useState, useCallback, useRef, Suspense } from 'react';
import { usePathname } from 'next/navigation';
import StorefrontRuntime from '@/components/common/StorefrontRuntime';
import {
  CustomUiBlock,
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

export type StudioInteractionMode = 'section' | 'element' | 'draw-box';

interface ThemeContextType {
  theme: ThemeConfig;
  loading: boolean;
  updateThemeLocally: (t: ThemeConfig) => void;
  draftBlock: CustomUiBlock | null;
  selectedSectionKey: string | null;
  selectedElementKey: string | null;
  studioMode: StudioInteractionMode;
}

const ThemeContext = createContext<ThemeContextType>({
  theme: DEFAULT_THEME,
  loading: true,
  updateThemeLocally: () => {},
  draftBlock: null,
  selectedSectionKey: null,
  selectedElementKey: null,
  studioMode: 'section',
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
  const lastTrackedPathRef = useRef<string | null>(null);
  const [theme, setTheme] = useState<ThemeConfig>(() => {
    if (initialTheme) {
      return normalizeTheme(initialTheme);
    }
    if (typeof window !== 'undefined') {
      try {
        const cached = localStorage.getItem('nesture_theme');
        if (cached) {
          return normalizeTheme(JSON.parse(cached));
        }
      } catch {}
    }
    return DEFAULT_THEME;
  });

  const [loading] = useState(false);
  const [draftBlock, setDraftBlock] = useState<CustomUiBlock | null>(null);
  const [selectedSectionKey, setSelectedSectionKey] = useState<string | null>(null);
  const [selectedElementKey, setSelectedElementKey] = useState<string | null>(null);
  const [studioMode, setStudioMode] = useState<StudioInteractionMode>('section');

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

  // Lightweight non-blocking first-party GA4-style tracker for public routes only (excludes Studio preview)
  useEffect(() => {
    if (!pathname || pathname.startsWith('/admin')) return;
    if (typeof window !== 'undefined') {
      const qs = new URLSearchParams(window.location.search);
      let inStudioFrame = false;
      try {
        inStudioFrame =
          window.self !== window.top &&
          (qs.get('customize') === '1' || sessionStorage.getItem('nj_studio_preview') === '1');
      } catch {}
      if (qs.get('customize') === '1' || inStudioFrame) return;
    }

    let visitorId = '';
    try {
      visitorId = localStorage.getItem('nj_vid') || '';
      if (!visitorId) {
        visitorId = `u_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
        localStorage.setItem('nj_vid', visitorId);
      }
    } catch {}

    const tz =
      typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone || null : null;
    const params =
      typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const utmSource = params?.get('utm_source') || null;
    const utmMedium = params?.get('utm_medium') || null;
    const utmCampaign = params?.get('utm_campaign') || null;

    if (lastTrackedPathRef.current !== pathname) {
      lastTrackedPathRef.current = pathname;
      const eventType = pathname.startsWith('/articles/') ? 'ARTICLE_VIEW' : 'PAGE_VIEW';
      fetch('/api/analytics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventType,
          path: pathname,
          referrer: typeof document !== 'undefined' ? document.referrer || null : null,
          visitorId: visitorId || null,
          utmSource,
          utmMedium,
          utmCampaign,
          timezone: tz,
        }),
        keepalive: true,
      }).catch(() => {});
    }

    const enteredAt = Date.now();
    let maxScroll = 0;
    let sentEngagement = false;

    const onScroll = () => {
      if (typeof document === 'undefined' || typeof window === 'undefined') return;
      const docEl = document.documentElement;
      const scrollable = Math.max(1, docEl.scrollHeight - window.innerHeight);
      const pct = Math.min(100, Math.round((window.scrollY / scrollable) * 100));
      if (pct > maxScroll) maxScroll = pct;
    };

    const sendEngagement = () => {
      if (sentEngagement) return;
      const durationSec = Math.min(3600, Math.round((Date.now() - enteredAt) / 1000));
      if (durationSec < 1 && maxScroll < 5) return;
      sentEngagement = true;
      fetch('/api/analytics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventType: 'ENGAGEMENT',
          path: pathname,
          visitorId: visitorId || null,
          durationSec,
          scrollPct: maxScroll,
          timezone: tz,
        }),
        keepalive: true,
      }).catch(() => {});
    };

    const onVisChange = () => {
      if (document.visibilityState === 'hidden') sendEngagement();
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('visibilitychange', onVisChange);
    window.addEventListener('pagehide', sendEngagement);

    return () => {
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', onVisChange);
      window.removeEventListener('pagehide', sendEngagement);
      sendEngagement();
    };
  }, [pathname]);

  useEffect(() => {
    const embedded = window.parent !== window && (new URLSearchParams(location.search).get('customize') === '1' ||
      sessionStorage.getItem('nj_studio_preview') === '1');
    let receivedDraft = false;
    let disposed = false;
    // 1. Fetch live theme from database API with no-store cache
    fetch('/api/theme', { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (!disposed && !receivedDraft && data?.theme) {
          const normalized = normalizeTheme(data.theme);
          setTheme(normalized);
          applyThemeToDOM(normalized);
          try {
            if (!embedded) localStorage.setItem('nesture_theme', JSON.stringify(normalized));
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
    if (!embedded) window.addEventListener('storage', handleSync);

    const applyIncomingStudioPayload = (payload: any) => {
      if (!payload || typeof payload !== 'object') return;
      if (payload.type === 'STUDIO_DRAFT_BLOCK') {
        setDraftBlock(payload.draftBlock || null);
        if ('selectedSectionKey' in payload) {
          setSelectedSectionKey(payload.selectedSectionKey || null);
        }
        return;
      }
      if (payload.type === 'STUDIO_SELECT_SECTION') {
        if ('sectionKey' in payload) {
          setSelectedSectionKey(payload.sectionKey || null);
        }
        return;
      }
      if (payload.type === 'STUDIO_SET_MODE') {
        if (payload.mode === 'section' || payload.mode === 'element' || payload.mode === 'draw-box') {
          setStudioMode(payload.mode);
        }
        return;
      }
      if (payload.type === 'STUDIO_SELECT_ELEMENT') {
        if ('elementKey' in payload) {
          setSelectedElementKey(payload.elementKey || null);
        }
        return;
      }
      const nextTheme = payload.type === 'THEME_UPDATE' ? payload.theme : payload.theme || payload;
      if (
        nextTheme &&
        typeof nextTheme === 'object' &&
        (nextTheme.primaryColor ||
          nextTheme.backgroundColor ||
          nextTheme.navyColor ||
          nextTheme.pageOverrides ||
          nextTheme.sectionOverrides ||
          nextTheme.elementOverrides ||
          nextTheme.customBlocks)
      ) {
        setTheme((prev) => {
          const merged = normalizeTheme({ ...prev, ...nextTheme });
          applyThemeToDOM(merged);
          return merged;
        });
      }
    };

    const handleWindowMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (embedded && event.source !== window.parent) return;
      if (event.data?.type === 'THEME_UPDATE') receivedDraft = true;
      applyIncomingStudioPayload(event.data);
    };
    window.addEventListener('message', handleWindowMessage);

    // 3. BroadcastChannel for instant cross-tab sync
    let bc: BroadcastChannel | null = null;
    try {
      bc = new BroadcastChannel('nesture_theme_channel');
      bc.onmessage = (event) => {
        if (!embedded) applyIncomingStudioPayload(event.data);
      };
    } catch {}

    return () => {
      disposed = true;
      window.removeEventListener('nesture_theme_change', handleSync);
      window.removeEventListener('storage', handleSync);
      window.removeEventListener('message', handleWindowMessage);
      if (bc) {
        try {
          bc.close();
        } catch {}
      }
    };
  }, []);

  return (
    <ThemeContext.Provider
      value={{
        theme,
        loading,
        updateThemeLocally,
        draftBlock,
        selectedSectionKey,
        selectedElementKey,
        studioMode,
      }}
    >
      {pathname?.startsWith('/admin') ? children : (
      <Suspense fallback={children}>
        <StorefrontRuntime theme={theme}>{children}</StorefrontRuntime>
      </Suspense>)}
    </ThemeContext.Provider>
  );
}
