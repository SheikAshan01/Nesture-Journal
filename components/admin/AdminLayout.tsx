'use client';

import React, { useState, useEffect, useRef, Suspense } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Palette,
  PlusCircle,
  FileCheck,
  Layers,
  Trash2,
  Settings,
  FolderTree,
  Search,
  Globe,
  Sliders,
  Bell,
  LogOut,
  Menu,
  X,
  ExternalLink,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  ChevronDown,
  ArrowRight,
  Sparkles,
  BarChart2,
  Image as ImageIcon,
  CheckCircle2,
  FileEdit,
  MapPin,
  Eye,
} from 'lucide-react';

interface AdminLayoutProps {
  children: React.ReactNode;
}

interface AdminModuleItem {
  label: string;
  description: string;
  href: string;
  icon: React.ElementType;
  group: 'editorial' | 'growth' | 'system';
  badge?: string;
  target?: string;
  keywords?: string[];
}

const ADMIN_MODULES: AdminModuleItem[] = [
  // Group 1: Editorial Desk
  {
    label: 'Dashboard',
    description: 'Live overview of stories, views & daily progress',
    href: '/admin',
    icon: LayoutDashboard,
    group: 'editorial',
    keywords: ['home', 'overview', 'stats', 'operations', 'command'],
  },
  {
    label: 'Site Analytics',
    description: 'Real-time visitors, pageviews, traffic channels & devices',
    href: '/admin/analytics',
    icon: BarChart2,
    group: 'editorial',
    keywords: ['analytics', 'views', 'traffic', 'stats', 'charts', 'realtime'],
  },
  {
    label: 'Published Stories',
    description: 'Articles currently live on your website',
    href: '/admin/articles?status=PUBLISHED',
    icon: FileCheck,
    group: 'editorial',
    keywords: ['published', 'live', 'stories', 'news', 'articles'],
  },
  {
    label: 'Pending Drafts',
    description: 'Collected stories and saved drafts',
    href: '/admin/articles?status=UNPUBLISHED',
    icon: Layers,
    group: 'editorial',
    keywords: ['draft', 'unpublished', 'pending', 'review', 'queue'],
  },
  {
    label: 'Write New Story',
    description: 'Create and publish a new editorial article',
    href: '/admin/articles/new',
    icon: PlusCircle,
    group: 'editorial',
    keywords: ['new', 'story', 'post', 'create', 'write', 'article'],
  },
  {
    label: 'Trash & Deleted',
    description: 'Restore removed stories or clear them permanently',
    href: '/admin/articles/deleted',
    icon: Trash2,
    group: 'editorial',
    keywords: ['trash', 'deleted', 'restore', 'remove', 'bin'],
  },

  {label:'Audience & inbox',description:'Subscribers, mail delivery and contact enquiries',href:'/admin/audience',icon:Sparkles,group:'growth',keywords:['newsletter','contact']},
  // Group 2: Sources & Growth
  {
    label: 'Auto Collector & AI',
    description: 'Daily news collection',
    href: '/admin/ai-intelligence',
    icon: Sparkles,
    group: 'growth',
    badge: 'AI',
    keywords: ['ai', 'india', 'districts', 'collector', 'rewriter', 'monitoring'],
  },
  {
    label: 'News Sources',
    description: 'Verified publisher feeds & source attribution',
    href: '/admin/sources',
    icon: Globe,
    group: 'growth',
    keywords: ['news', 'sources', 'feeds', 'rss', 'propnewstime', 'attribution'],
  },
  {
    label: 'Categories & Sections',
    description: 'Website news topics, colors & section descriptions',
    href: '/admin/categories',
    icon: FolderTree,
    group: 'growth',
    keywords: ['categories', 'sections', 'sectors', 'badges', 'taxonomy'],
  },
  {
    label: 'Media Library',
    description: 'Upload & optimize article photos in WebP format',
    href: '/admin/media',
    icon: ImageIcon,
    group: 'growth',
    keywords: ['media', 'images', 'photos', 'upload', 'webp', 'gallery'],
  },
  {
    label: 'SEO Health',
    description: 'Search engine titles, descriptions & audit score',
    href: '/admin/seo',
    icon: Search,
    group: 'growth',
    keywords: ['seo', 'audit', 'meta', 'keywords', 'ranking', 'index'],
  },

  // Group 3: Design & System
  {
    label: 'Visual Studio',
    description: 'Figma-style live theme, blocks & full website customizer',
    href: '/admin/customize',
    icon: Palette,
    group: 'system',
    badge: 'LIVE',
    target: '_blank',
    keywords: ['theme', 'color', 'fonts', 'banner', 'resize', 'layout', 'studio', 'figma'],
  },
  {
    label: 'Navigation Menu',
    description: 'Customize top header links shown on the website',
    href: '/admin/settings/navbar',
    icon: Sliders,
    group: 'system',
    keywords: ['navbar', 'menu', 'navigation', 'links', 'header'],
  },
  {
    label: 'Platform Settings',
    description: 'Your profile, password, branding & homepage toggles',
    href: '/admin/settings',
    icon: Settings,
    group: 'system',
    keywords: ['profile', 'settings', 'account', 'password', 'avatar', 'branding'],
  },
];

const GROUP_LABELS: Record<'editorial' | 'growth' | 'system', string> = {
  editorial: 'Editorial Desk',
  growth: 'Sources & Growth',
  system: 'Design & Settings',
};

const BREADCRUMB_MAP: Record<string, string> = {
  '/admin': 'Dashboard',
  '/admin/analytics': 'Site Analytics',
  '/admin/articles': 'Articles Workspace',
  '/admin/articles/new': 'Write New Story',
  '/admin/articles/deleted': 'Trash & Deleted',
  '/admin/categories': 'Categories & Sections',
  '/admin/sources': 'News Sources',
  '/admin/media': 'Media Library',
  '/admin/seo': 'SEO Health',
  '/admin/ai-intelligence': 'Auto Collector & AI',
  '/admin/settings': 'Platform Settings',
  '/admin/settings/navbar': 'Navigation Menu',
  '/admin/customize': 'Visual Studio',
};

function resolveBreadcrumb(pathname: string): string {
  if (BREADCRUMB_MAP[pathname]) return BREADCRUMB_MAP[pathname];
  if (pathname.startsWith('/admin/articles/') && pathname.endsWith('/edit')) {
    return 'Edit Story';
  }
  return pathname
    .replace(/^\/admin\/?/, '')
    .split('/')
    .filter(Boolean)
    .map((seg) => seg.charAt(0).toUpperCase() + seg.slice(1).replace(/-/g, ' '))
    .join(' / ') || 'Dashboard';
}

function SidebarNavList({
  pathname,
  isExpanded,
  onNavigate,
}: {
  pathname: string;
  isExpanded: boolean;
  onNavigate: () => void;
}) {
  const searchParams = useSearchParams();
  const currentStatus = searchParams?.get('status');

  const groups: Array<'editorial' | 'growth' | 'system'> = ['editorial', 'growth', 'system'];

  return (
    <nav className="flex-1 px-2.5 py-3 space-y-4 overflow-y-auto no-scrollbar">
      {groups.map((groupKey) => {
        const items = ADMIN_MODULES.filter((m) => m.group === groupKey);
        return (
          <div key={groupKey} className="space-y-1">
            {isExpanded ? (
              <div className="px-2.5 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                {GROUP_LABELS[groupKey]}
              </div>
            ) : (
              <div className="mx-2 my-1.5 border-t border-slate-100" />
            )}

            {items.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href.includes('status=PUBLISHED')
                  ? pathname === '/admin/articles' && currentStatus === 'PUBLISHED'
                  : item.href.includes('status=UNPUBLISHED')
                  ? pathname === '/admin/articles' && currentStatus === 'UNPUBLISHED'
                  : pathname === item.href;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  target={item.target}
                  onClick={onNavigate}
                  title={!isExpanded ? `${item.label} — ${item.description}` : item.description}
                  className={`group relative flex items-center h-9 px-2.5 rounded-xl text-xs font-semibold transition-colors duration-150 ${
                    isActive
                      ? 'bg-[#EBF5FF] text-[#1877F2] font-bold shadow-2xs'
                      : 'text-[#1C1E21] hover:bg-[#F0F2F5] hover:text-[#050505]'
                  }`}
                >
                  <div className="w-6 h-6 flex items-center justify-center flex-shrink-0">
                    <Icon
                      size={17}
                      className={`transition-colors duration-150 ${
                        isActive ? 'text-[#1877F2]' : 'text-[#65676B] group-hover:text-[#1C1E21]'
                      }`}
                    />
                  </div>

                  <div
                    className={`ml-2.5 flex-1 flex items-center justify-between min-w-0 overflow-hidden transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                      isExpanded ? 'opacity-100 max-w-[200px]' : 'opacity-0 max-w-0 pointer-events-none'
                    }`}
                  >
                    <span className="truncate whitespace-nowrap">{item.label}</span>
                    {item.badge && (
                      <span className="text-[9px] font-mono font-bold bg-[#1877F2]/10 text-[#1877F2] px-1.5 py-0.5 rounded ml-1.5 flex-shrink-0">
                        {item.badge}
                      </span>
                    )}
                  </div>

                  {!isExpanded && (
                    <div className="hidden md:block absolute left-14 z-50 px-2.5 py-1.5 bg-[#1C1E21] text-white text-[11px] font-semibold rounded-lg shadow-xl whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity duration-150 border border-slate-700">
                      {item.label}
                    </div>
                  )}
                </Link>
              );
            })}
          </div>
        );
      })}
    </nav>
  );
}

let globalAdminUser: { name: string; username?: string; email?: string; avatar?: string } | null = null;

export default function AdminLayout({ children }: AdminLayoutProps) {
  const pathname = usePathname();
  const router = useRouter();

  const [user, setUser] = useState<{ name: string; username?: string; email?: string; avatar?: string } | null>(null);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isHovered, setIsHovered] = useState(false);
  const [adminSearchOpen, setAdminSearchOpen] = useState(false);
  const [adminSearchQuery, setAdminSearchQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const [liveSummary, setLiveSummary] = useState<{
    publishedArticles: number;
    draftArticles: number;
    districtsCovered: number;
    totalViews: number;
  } | null>(null);

  useEffect(() => {
    try {
      const stored = sessionStorage.getItem('nesture_admin_sidebar_open');
      if (stored !== null) {
        setSidebarOpen(stored === 'true');
      }
    } catch {}
  }, []);

  // Keyboard shortcut Ctrl+K / Cmd+K for Quick Jump
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setAdminSearchOpen(true);
        setTimeout(() => searchInputRef.current?.focus(), 50);
      } else if (e.key === 'Escape') {
        setAdminSearchOpen(false);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const toggleSidebar = () => {
    setSidebarOpen((prev) => {
      const next = !prev;
      try {
        sessionStorage.setItem('nesture_admin_sidebar_open', String(next));
      } catch {}
      return next;
    });
  };

  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const notificationsRef = useRef<HTMLDivElement | null>(null);
  const userDropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (notificationsRef.current && !notificationsRef.current.contains(target)) {
        setNotificationsOpen(false);
      }
      if (userDropdownRef.current && !userDropdownRef.current.contains(target)) {
        setUserDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    if (globalAdminUser) {
      setUser(globalAdminUser);
      setLoading(false);
      return;
    }
    try {
      const stored = sessionStorage.getItem('nesture_admin_user');
      if (stored) {
        const parsed = JSON.parse(stored);
        globalAdminUser = parsed;
        setUser(parsed);
        setLoading(false);
      }
    } catch {}
  }, []);

  useEffect(() => {
    const handleProfileUpdate = (e: any) => {
      if (e?.detail) {
        setUser((prev) => ({ ...prev, ...e.detail }));
        globalAdminUser = { ...globalAdminUser, ...e.detail };
        try {
          sessionStorage.setItem('nesture_admin_user', JSON.stringify({ ...globalAdminUser, ...e.detail }));
        } catch {}
      }
    };

    window.addEventListener('nesture_profile_updated', handleProfileUpdate);
    return () => window.removeEventListener('nesture_profile_updated', handleProfileUpdate);
  }, []);

  useEffect(() => {
    let isMounted = true;
    fetch('/api/auth/me')
      .then((res) => {
        if (!res.ok) {
          globalAdminUser = null;
          if (typeof window !== 'undefined') {
            sessionStorage.removeItem('nesture_admin_user');
          }
          router.push('/admin/login');
          return null;
        }
        return res.json();
      })
      .then((data) => {
        if (!isMounted) return;
        if (data?.authenticated && data.user) {
          globalAdminUser = data.user;
          setUser(data.user);
          if (typeof window !== 'undefined') {
            sessionStorage.setItem('nesture_admin_user', JSON.stringify(data.user));
          }
          fetch('/api/analytics', { cache: 'no-store' })
            .then((r) => (r.ok ? r.json() : null))
            .then((analyticsData) => {
              if (isMounted && analyticsData?.summary) {
                setLiveSummary(analyticsData.summary);
              }
            })
            .catch(() => {});
        }
        setLoading(false);
      })
      .catch(() => {
        if (!isMounted) return;
        globalAdminUser = null;
        if (typeof window !== 'undefined') {
          sessionStorage.removeItem('nesture_admin_user');
        }
        router.push('/admin/login');
      });

    return () => {
      isMounted = false;
    };
  }, [router]);

  const handleLogout = async () => {
    try {
      globalAdminUser = null;
      if (typeof window !== 'undefined') {
        sessionStorage.removeItem('nesture_admin_user');
      }
      await fetch('/api/auth/logout', { method: 'POST' });
      router.push('/admin/login');
    } catch (e) {
      console.error(e);
    }
  };

  const handleOpenAdminSearch = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setAdminSearchOpen(true);
    setTimeout(() => searchInputRef.current?.focus(), 50);
  };

  const filteredAdminModules = ADMIN_MODULES.filter((m) => {
    if (!adminSearchQuery.trim()) return true;
    const q = adminSearchQuery.toLowerCase();
    return (
      m.label.toLowerCase().includes(q) ||
      m.description.toLowerCase().includes(q) ||
      m.href.toLowerCase().includes(q) ||
      m.keywords?.some((k) => k.toLowerCase().includes(q))
    );
  });

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F0F2F5] flex items-center justify-center text-slate-800">
        <div className="flex items-center space-x-3 bg-white p-5 rounded-2xl border border-slate-200/90 shadow-md">
          <div className="w-5 h-5 border-2 border-[#1877F2] border-t-transparent rounded-full animate-spin"></div>
          <span className="text-xs font-semibold tracking-wide text-slate-700">
            Loading Editorial Console...
          </span>
        </div>
      </div>
    );
  }

  const isExpanded = sidebarOpen || isHovered;
  const showLabels = isExpanded || mobileMenuOpen;
  const currentBreadcrumb = resolveBreadcrumb(pathname);

  return (
    <div className="min-h-screen bg-[#F0F2F5] text-[#1C1E21] flex flex-col md:flex-row antialiased md:h-screen md:overflow-hidden font-sans">
      {/* Mobile Top Header */}
      <header className="md:hidden bg-white text-slate-900 px-3.5 py-2.5 flex items-center justify-between border-b border-slate-200 sticky top-0 z-30 shadow-2xs">
        <div className="flex items-center space-x-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle navigation menu"
            className="p-2 rounded-xl text-slate-700 bg-slate-100 hover:bg-slate-200 transition flex-shrink-0"
          >
            {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
          <Link href="/admin" className="flex items-center space-x-2 min-w-0">
            <img
              src="/images/nesture-official-logo.png"
              alt="Nesture Journal"
              className="h-7 w-auto object-contain flex-shrink-0"
            />
            <span className="text-xs font-extrabold text-slate-900 truncate">
              {currentBreadcrumb}
            </span>
          </Link>
        </div>

        <div className="flex items-center space-x-1.5 flex-shrink-0">
          <button
            type="button"
            onClick={handleOpenAdminSearch}
            aria-label="Quick Jump Search"
            className="p-2 rounded-xl text-slate-600 hover:bg-slate-100 transition"
          >
            <Search size={17} />
          </button>
          <Link
            href="/admin/articles/new"
            className="inline-flex items-center space-x-1 px-2.5 py-1.5 bg-[#1877F2] text-white text-[11px] font-bold rounded-xl"
          >
            <Plus size={13} />
            <span>New</span>
          </Link>
        </div>
      </header>

      {/* Mobile Drawer Backdrop */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 bg-slate-900/45 backdrop-blur-2xs z-40 md:hidden"
        />
      )}

      {/* Sidebar: Fixed Slide-Over Drawer on Mobile, Collapsible Pin/Hover Rail on Desktop */}
      <aside
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        className={`${
          mobileMenuOpen ? 'fixed inset-y-0 left-0 w-72 flex z-50 shadow-2xl' : 'hidden'
        } md:flex md:static flex-col ${
          isExpanded ? 'md:w-64 shadow-sm' : 'md:w-16 shadow-2xs'
        } md:h-screen md:sticky md:top-0 md:overflow-hidden bg-white text-[#1C1E21] border-r border-[#E4E6EB] flex-shrink-0 md:z-30 transition-[width,box-shadow] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]`}
      >
        {/* Top Header: Brand Logo + Pin Toggle */}
        <div className="h-16 px-3 border-b border-[#E4E6EB] flex items-center justify-between flex-shrink-0 overflow-hidden">
          <Link
            href="/admin"
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center min-w-0 group flex-1"
          >
            <div className="w-10 h-10 flex items-center justify-center flex-shrink-0">
              <img
                src="/images/nesture-official-logo.png"
                alt="Nesture Journal"
                className="h-8 w-auto object-contain flex-shrink-0 transition-transform duration-300 group-hover:scale-105"
              />
            </div>
            <div
              className={`min-w-0 ml-2.5 transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] overflow-hidden ${
                showLabels ? 'opacity-100 max-w-[160px]' : 'opacity-0 max-w-0 pointer-events-none'
              }`}
            >
              <div className="font-serif font-extrabold text-sm tracking-tight text-[#1C1E21] leading-tight whitespace-nowrap">
                Nesture Journal
              </div>
              <div className="text-[10px] font-bold text-[#1877F2] font-mono leading-none mt-0.5">
                ADMIN CONSOLE
              </div>
            </div>
          </Link>

          {/* Desktop Pin/Collapse Button */}
          {showLabels && (
            <button
              type="button"
              onClick={toggleSidebar}
              title={sidebarOpen ? 'Collapse to slim sidebar' : 'Pin sidebar open'}
              className="hidden md:flex p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition flex-shrink-0"
            >
              {sidebarOpen ? <PanelLeftClose size={15} /> : <PanelLeftOpen size={15} />}
            </button>
          )}

          {/* Mobile Drawer Close */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close sidebar"
            className="md:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition flex-shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        {/* Navigation Items List */}
        <Suspense fallback={<div className="flex-1 p-3 text-xs text-slate-400">Loading menu...</div>}>
          <SidebarNavList
            pathname={pathname}
            isExpanded={showLabels}
            onNavigate={() => setMobileMenuOpen(false)}
          />
        </Suspense>

        {/* Bottom Utility Bar: Quick Jump & Profile */}
        <div className="p-2 border-t border-[#E4E6EB] bg-white flex-shrink-0 overflow-hidden">
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={handleOpenAdminSearch}
              title="Quick Jump to any Admin Page (Ctrl+K)"
              className="w-full flex items-center justify-between h-9 px-2.5 rounded-xl text-xs font-semibold text-[#65676B] hover:text-[#1877F2] hover:bg-[#EBF5FF] transition-colors"
            >
              <div className="flex items-center min-w-0">
                <div className="w-6 h-6 flex items-center justify-center flex-shrink-0">
                  <Search size={16} />
                </div>
                <span
                  className={`ml-2.5 whitespace-nowrap overflow-hidden transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                    showLabels ? 'opacity-100 max-w-[140px]' : 'opacity-0 max-w-0 pointer-events-none'
                  }`}
                >
                  Quick Jump
                </span>
              </div>
              {showLabels && (
                <kbd className="hidden md:inline-block text-[9px] font-mono bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded border border-slate-200">
                  Ctrl+K
                </kbd>
              )}
            </button>

            <div className="flex items-center rounded-xl bg-[#F0F2F5] hover:bg-slate-200/80 transition-colors p-1.5 overflow-hidden">
              <Link
                href="/admin/settings"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center min-w-0 flex-1"
                title="Edit Account Profile"
              >
                <div className="w-7 h-7 flex items-center justify-center flex-shrink-0">
                  <img
                    src={user?.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=120&h=120&q=80'}
                    alt=""
                    className="w-7 h-7 rounded-full object-cover border border-slate-300"
                  />
                </div>
                <div
                  className={`ml-2.5 min-w-0 overflow-hidden transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                    showLabels ? 'opacity-100 max-w-[140px]' : 'opacity-0 max-w-0 pointer-events-none'
                  }`}
                >
                  <div className="text-xs font-bold text-[#1C1E21] truncate">{user?.name || 'Admin'}</div>
                  <div className="text-[10px] text-[#1877F2] font-semibold truncate">
                    Administrator
                  </div>
                </div>
              </Link>
              {showLabels && (
                <button
                  onClick={handleLogout}
                  title="Sign Out Session"
                  className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition flex-shrink-0 ml-1"
                >
                  <LogOut size={14} />
                </button>
              )}
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 md:h-screen md:overflow-y-auto bg-[#F0F2F5]">
        {/* Clean Top Header Bar */}
        <header className="hidden md:flex bg-white border-b border-[#E4E6EB] px-6 lg:px-8 py-3 items-center justify-between sticky top-0 z-20 shadow-2xs">
          {/* Breadcrumb Context */}
          <div className="flex items-center space-x-2 text-xs text-slate-500 min-w-0">
            <Link href="/admin" className="font-extrabold text-[#1C1E21] hover:text-[#1877F2] transition">
              Nesture Admin
            </Link>
            <span className="text-slate-300">/</span>
            <span className="text-slate-700 font-semibold truncate">{currentBreadcrumb}</span>
          </div>

          {/* Right Controls */}
          <div className="flex items-center space-x-3">
            <button
              type="button"
              onClick={handleOpenAdminSearch}
              className="inline-flex items-center space-x-2 px-3 py-1.5 text-xs text-[#65676B] bg-[#F0F2F5] hover:bg-slate-200 rounded-xl transition"
            >
              <Search size={13} className="text-[#1877F2]" />
              <span>Quick Jump</span>
              <kbd className="text-[10px] font-mono bg-white text-slate-500 px-1.5 py-0.5 rounded border border-slate-200">
                Ctrl+K
              </kbd>
            </button>

            <Link
              href="/"
              target="_blank"
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 text-xs font-bold text-slate-700 bg-[#F0F2F5] hover:bg-slate-200 rounded-xl transition btn-press shadow-2xs"
            >
              <ExternalLink size={13} className="text-[#1877F2]" />
              <span>Live Website</span>
            </Link>

            <Link
              href="/admin/articles/new"
              className="inline-flex items-center space-x-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-[#1877F2] hover:bg-[#166FE5] rounded-xl transition btn-press shadow-xs"
            >
              <Plus size={14} />
              <span>New Story</span>
            </Link>

            {/* Live Editorial Status Bell */}
            <div className="relative" ref={notificationsRef}>
              <button
                type="button"
                onClick={() => setNotificationsOpen(!notificationsOpen)}
                className="relative p-2 text-[#65676B] hover:text-[#1C1E21] hover:bg-[#F0F2F5] rounded-full transition btn-press focus:outline-none"
                title="Live Editorial Status"
              >
                <Bell size={18} />
                {(liveSummary?.draftArticles ?? 0) > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-amber-500 rounded-full"></span>
                )}
              </button>

              {notificationsOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl shadow-2xl border border-slate-200 py-2 z-50 text-xs animate-fade-in-down">
                  <div className="px-4 py-2.5 border-b border-slate-100 font-bold text-slate-900 flex items-center justify-between">
                    <span>Live Editorial Status</span>
                    <span className="text-[10px] bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-full font-bold border border-emerald-200">
                      Connected
                    </span>
                  </div>
                  <div className="divide-y divide-slate-100">
                    <Link
                      href="/admin/articles?status=UNPUBLISHED"
                      onClick={() => setNotificationsOpen(false)}
                      className="p-3 hover:bg-slate-50 transition flex items-start space-x-2.5"
                    >
                      <FileEdit size={15} className="text-amber-600 mt-0.5 flex-shrink-0" />
                      <div>
                        <div className="font-bold text-slate-800">
                          {liveSummary ? `${liveSummary.draftArticles.toLocaleString('en-IN')} Pending Drafts` : 'Pending Drafts Queue'}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          View unpublished articles.
                        </div>
                      </div>
                    </Link>
                    <Link
                      href="/admin/articles?status=PUBLISHED"
                      onClick={() => setNotificationsOpen(false)}
                      className="p-3 hover:bg-slate-50 transition flex items-start space-x-2.5"
                    >
                      <CheckCircle2 size={15} className="text-emerald-600 mt-0.5 flex-shrink-0" />
                      <div>
                        <div className="font-bold text-slate-800">
                          {liveSummary ? `${liveSummary.publishedArticles.toLocaleString('en-IN')} Published Stories` : 'Published Stories'}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          Live across homepage, categories &amp; tickers.
                        </div>
                      </div>
                    </Link>
                    <Link
                      href="/admin/ai-intelligence"
                      onClick={() => setNotificationsOpen(false)}
                      className="p-3 hover:bg-slate-50 transition flex items-start space-x-2.5"
                    >
                      <MapPin size={15} className="text-[#1877F2] mt-0.5 flex-shrink-0" />
                      <div>
                        <div className="font-bold text-slate-800">
                          {liveSummary ? `${liveSummary.districtsCovered.toLocaleString('en-IN')} Districts Covered` : '802 Districts Covered'}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          Collection scheduled every 10 minutes.
                        </div>
                      </div>
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* Profile Avatar Pill */}
            <div className="relative" ref={userDropdownRef}>
              <button
                type="button"
                onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                className="flex items-center space-x-2.5 pl-3 border-l border-slate-200 hover:opacity-90 transition text-left focus:outline-none btn-press"
              >
                <img
                  src={user?.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=120&h=120&q=80'}
                  alt="admin"
                  className="w-8 h-8 rounded-full object-cover border border-slate-300 ring-2 ring-[#1877F2]/20"
                />
                <div className="hidden sm:block">
                  <div className="text-xs font-extrabold text-[#1C1E21] leading-tight">
                    {user?.name || 'Admin'}
                  </div>
                  <div className="text-[10px] text-[#1877F2] font-semibold leading-tight">
                    Administrator
                  </div>
                </div>
                <ChevronDown size={13} className="text-slate-400 hidden sm:block" />
              </button>

              {userDropdownOpen && (
                <div className="absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-2xl border border-slate-200 py-1.5 z-50 text-xs animate-fade-in-down">
                  <div className="px-4 py-2.5 border-b border-slate-100">
                    <div className="font-bold text-slate-900">{user?.name || 'Admin'}</div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {user?.email || `@${user?.username || 'admin'}`}
                    </div>
                  </div>
                  <Link
                    href="/admin/settings"
                    onClick={() => setUserDropdownOpen(false)}
                    className="block px-4 py-2 text-slate-700 hover:bg-slate-50 font-medium transition"
                  >
                    Platform Settings
                  </Link>
                  <Link
                    href="/admin/sources"
                    onClick={() => setUserDropdownOpen(false)}
                    className="block px-4 py-2 text-slate-700 hover:bg-slate-50 font-medium transition"
                  >
                    News Sources
                  </Link>
                  <Link
                    href="/admin/settings/navbar"
                    onClick={() => setUserDropdownOpen(false)}
                    className="block px-4 py-2 text-slate-700 hover:bg-slate-50 font-medium transition"
                  >
                    Navigation Menu
                  </Link>
                  <button
                    onClick={handleLogout}
                    className="w-full text-left px-4 py-2 text-rose-600 hover:bg-rose-50 font-semibold border-t border-slate-100 transition"
                  >
                    Sign Out Session
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Content canvas */}
        <div className="p-4 sm:p-6 lg:p-8 max-w-[1600px] w-full mx-auto animate-fade-in-up min-w-0">
          {children}
        </div>
      </main>

      {/* Admin Quick Jump Modal */}
      {adminSearchOpen && (
        <div
          onClick={() => setAdminSearchOpen(false)}
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-2xs flex items-start justify-center pt-16 sm:pt-20 px-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden animate-fade-in-down"
          >
            <div className="p-3 border-b border-slate-200 flex items-center space-x-3 bg-slate-50">
              <Search size={18} className="text-[#1877F2] flex-shrink-0" />
              <input
                ref={searchInputRef}
                type="text"
                value={adminSearchQuery}
                onChange={(e) => setAdminSearchQuery(e.target.value)}
                placeholder="Jump to any section (e.g. drafts, media, sources)..."
                className="w-full bg-transparent text-sm text-[#1C1E21] placeholder-slate-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setAdminSearchOpen(false)}
                className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-200"
              >
                <X size={16} />
              </button>
            </div>

            <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 p-2">
              {filteredAdminModules.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  No matching admin sections found for &quot;{adminSearchQuery}&quot;.
                </div>
              ) : (
                filteredAdminModules.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      target={item.target}
                      onClick={() => setAdminSearchOpen(false)}
                      className="flex items-center justify-between p-3 rounded-xl hover:bg-[#F0F2F5] transition group cursor-pointer"
                    >
                      <div className="flex items-center space-x-3 min-w-0">
                        <div className="p-2 rounded-lg bg-[#EBF5FF] text-[#1877F2] flex-shrink-0">
                          <Icon size={17} />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#1C1E21] group-hover:text-[#1877F2] transition truncate">
                            {item.label}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {item.description}
                          </div>
                        </div>
                      </div>
                      <ArrowRight size={14} className="text-slate-400 group-hover:text-[#1877F2] group-hover:translate-x-1 transition-all flex-shrink-0 ml-2" />
                    </Link>
                  );
                })
              )}
            </div>
            <div className="p-2.5 bg-slate-50 border-t border-slate-100 text-[11px] text-slate-500 text-center font-medium">
              Quick Admin Navigation • Press Esc to close
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
