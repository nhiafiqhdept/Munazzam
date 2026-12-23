import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  BookOpen,
  ArrowUpRight,
  Bookmark,
  PenTool,
  Calendar,
  MapPin,
  Heart,
  Eye,
  X,
  Download,
  Sparkles,
  FileText,
  Trash2,
} from 'lucide-react';
import {
  Organization,
  Publication,
  PublicationBody,
  PublicationIssue,
  PublicationCategory,
  PublicationCFP,
  PublicationAuthor,
  OutreachCampaign,
  PublicationFormat,
  PublicationLanguage,
  PublicationSettings,
  CustomPublicationSection,
} from '../../types';
import {
  PUBLICATION_FORMAT_LABELS,
  PUBLICATION_LANGUAGES,
  formatEditorialDate,
  detectTextDirection,
  getOfflineArticles,
  removeArticleOffline,
  downloadIssueAnthologyPdf,
  sanitizeSafeUrl,
} from '../../utils/publicationUtils';
import { publicationsService } from '../../services/publicationsService';
import { getFallbackCoverForFormat } from './pubMediaAssets';

interface EditorialFrontPageProps {
  org: Organization;
  publications: Publication[];
  issues: PublicationIssue[];
  categories: PublicationCategory[];
  cfps: PublicationCFP[];
  authors: PublicationAuthor[];
  outreach: OutreachCampaign[];
  isAdmin: boolean;
  onOpenArticle: (pub: Publication) => void;
  onOpenOfflineArticle: (pubId: string) => void;
  onOpenWriter: (cfpId?: string) => void;
  onLoadStarter?: () => Promise<void>;
  isSeeding?: boolean;
  onSwitchToNewsroom?: () => void;
  onOpenPdfTemplate?: (pub: Publication) => void;
  onLiked?: (pubId: string, newCount: number) => void;
  defaultShelf?: 'archive' | 'issues' | 'outreach' | 'offline';
  settings?: PublicationSettings | null;
}

export const EditorialFrontPage: React.FC<EditorialFrontPageProps> = ({
  org,
  publications,
  issues,
  categories,
  cfps,
  authors,
  outreach,
  isAdmin,
  onOpenArticle,
  onOpenOfflineArticle,
  onOpenWriter,
  onLoadStarter,
  isSeeding,
  onSwitchToNewsroom,
  onOpenPdfTemplate,
  onLiked,
  defaultShelf = 'archive',
  settings,
}) => {
  const secCfg = settings?.sectionConfig || {};
  const showCfpRibbon = secCfg.showCfpRibbon !== false;
  const showCoverStory = secCfg.showCoverStory !== false;
  const showFeatured = secCfg.showFeatured !== false;
  const showArchiveShelf = secCfg.showArchiveShelf !== false;
  const showIssuesShelf = secCfg.showIssuesShelf !== false;
  const showOutreachShelf = secCfg.showOutreachShelf !== false;
  const showOfflineShelf = secCfg.showOfflineShelf !== false;
  const showEditorialBoard = secCfg.showEditorialBoard !== false;

  const availableFormats: PublicationFormat[] =
    Array.isArray(settings?.enabledFormats) && settings!.enabledFormats!.length > 0
      ? settings!.enabledFormats!
      : (Object.keys(PUBLICATION_FORMAT_LABELS) as PublicationFormat[]);

  const customSections = useMemo(
    () => (Array.isArray(settings?.customSections) ? settings!.customSections!.filter((s) => s.visible) : []),
    [settings?.customSections]
  );

  const visibleShelfTabs = useMemo(() => {
    const tabs: { id: 'archive' | 'issues' | 'outreach' | 'offline'; label: string }[] = [];
    if (showArchiveShelf) {
      tabs.push({
        id: 'archive',
        label: `${secCfg.archiveTabLabel?.trim() || 'Archive Index'} (${publications.filter((p) => p.status === 'published').length})`,
      });
    }
    if (showIssuesShelf) {
      tabs.push({
        id: 'issues',
        label: `${secCfg.issuesTabLabel?.trim() || 'Issues & Volumes'} (${issues.filter((i) => i.status === 'published').length})`,
      });
    }
    if (showOutreachShelf) {
      tabs.push({
        id: 'outreach',
        label: `${secCfg.outreachTabLabel?.trim() || 'Outreach Reports'} (${outreach.length})`,
      });
    }
    if (showOfflineShelf) {
      tabs.push({
        id: 'offline',
        label: `${secCfg.offlineTabLabel?.trim() || 'Saved Offline'} (${getOfflineArticles().length})`,
      });
    }
    return tabs;
  }, [
    showArchiveShelf,
    showIssuesShelf,
    showOutreachShelf,
    showOfflineShelf,
    secCfg.archiveTabLabel,
    secCfg.issuesTabLabel,
    secCfg.outreachTabLabel,
    secCfg.offlineTabLabel,
    publications,
    issues,
    outreach.length,
  ]);

  const [searchQuery, setSearchQuery] = useState('');
  const [formatFilter, setFormatFilter] = useState<'all' | PublicationFormat>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [languageFilter, setLanguageFilter] = useState<'all' | PublicationLanguage>('all');
  const [yearFilter, setYearFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'popular'>('newest');
  const [activeShelf, setActiveShelf] = useState<'archive' | 'issues' | 'outreach' | 'offline'>(() => {
    if (defaultShelf === 'archive' && !showArchiveShelf && visibleShelfTabs[0]) return visibleShelfTabs[0].id;
    if (defaultShelf === 'issues' && !showIssuesShelf && visibleShelfTabs[0]) return visibleShelfTabs[0].id;
    if (defaultShelf === 'outreach' && !showOutreachShelf && visibleShelfTabs[0]) return visibleShelfTabs[0].id;
    if (defaultShelf === 'offline' && !showOfflineShelf && visibleShelfTabs[0]) return visibleShelfTabs[0].id;
    return defaultShelf;
  });

  // Auto-switch shelf when admin hides the currently open tab
  useEffect(() => {
    if (visibleShelfTabs.length === 0) return;
    if (!visibleShelfTabs.some((t) => t.id === activeShelf)) {
      setActiveShelf(visibleShelfTabs[0].id);
    }
  }, [visibleShelfTabs, activeShelf]);

  // Reset format filter if admin disables the currently selected format
  useEffect(() => {
    if (formatFilter !== 'all' && !availableFormats.includes(formatFilter)) {
      setFormatFilter('all');
    }
  }, [availableFormats, formatFilter]);

  const [selectedAuthor, setSelectedAuthor] = useState<PublicationAuthor | null>(null);
  const [offlineRefresh, setOfflineRefresh] = useState(0);
  const [downloadingIssueId, setDownloadingIssueId] = useState<string | null>(null);
  const [likedIds, setLikedIds] = useState<Record<string, boolean>>(() => {
    const map: Record<string, boolean> = {};
    try {
      for (const p of publications) {
        if (localStorage.getItem(`munazzam_pub_liked_${p.id}`) === '1') {
          map[p.id] = true;
        }
      }
    } catch {
      // ignore storage errors
    }
    return map;
  });
  const [likeCounts, setLikeCounts] = useState<Record<string, number>>({});
  const [likingIds, setLikingIds] = useState<Record<string, boolean>>({});

  const isPubLiked = (pubId: string) => {
    if (likedIds[pubId]) return true;
    try {
      return localStorage.getItem(`munazzam_pub_liked_${pubId}`) === '1';
    } catch {
      return false;
    }
  };

  const getLikeCount = (pub: Publication) => {
    if (typeof likeCounts[pub.id] === 'number') return likeCounts[pub.id];
    return pub.appreciationsCount || 0;
  };

  const handleLike = async (e: React.MouseEvent, pub: Publication) => {
    e.stopPropagation();
    if (isPubLiked(pub.id) || likingIds[pub.id]) return;

    const optimisticCount = getLikeCount(pub) + 1;
    setLikingIds((prev) => ({ ...prev, [pub.id]: true }));
    setLikedIds((prev) => ({ ...prev, [pub.id]: true }));
    setLikeCounts((prev) => ({ ...prev, [pub.id]: optimisticCount }));
    try {
      localStorage.setItem(`munazzam_pub_liked_${pub.id}`, '1');
    } catch {
      // ignore storage errors
    }

    try {
      const res = await publicationsService.appreciate(pub.id);
      const finalCount =
        typeof res?.appreciationsCount === 'number' ? res.appreciationsCount : optimisticCount;
      setLikeCounts((prev) => ({ ...prev, [pub.id]: finalCount }));
      onLiked?.(pub.id, finalCount);
    } catch {
      onLiked?.(pub.id, optimisticCount);
    } finally {
      setLikingIds((prev) => {
        const next = { ...prev };
        delete next[pub.id];
        return next;
      });
    }
  };

  const publishedList = useMemo(
    () => publications.filter((p) => p.status === 'published'),
    [publications]
  );

  const categoryMap = useMemo(() => {
    const map = new Map<string, PublicationCategory>();
    for (const c of categories) map.set(c.id, c);
    return map;
  }, [categories]);

  const issueMap = useMemo(() => {
    const map = new Map<string, PublicationIssue>();
    for (const i of issues) map.set(i.id, i);
    return map;
  }, [issues]);

  const leadStory = useMemo(() => {
    const lead = publishedList.find((p) => p.featuredTier === 'lead');
    if (lead) return lead;
    return (
      [...publishedList].sort((a, b) =>
        (b.publishedAt || b.createdAt || '').localeCompare(a.publishedAt || a.createdAt || '')
      )[0] || null
    );
  }, [publishedList]);

  const featuredStories = useMemo(() => {
    const others = publishedList.filter((p) => p.id !== leadStory?.id);
    const prioritized = others.filter((p) => p.featuredTier === 'featured');
    const rest = others.filter((p) => p.featuredTier !== 'featured');
    return [...prioritized, ...rest].slice(0, 3);
  }, [publishedList, leadStory?.id]);

  const openCfps = useMemo(() => cfps.filter((c) => c.status === 'open'), [cfps]);

  const availableYears = useMemo(() => {
    const set = new Set<string>();
    for (const p of publishedList) {
      if (p.academicYear) set.add(p.academicYear);
    }
    return Array.from(set).sort().reverse();
  }, [publishedList]);

  const filteredArchive = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = publishedList.filter((p) => {
      if (formatFilter !== 'all' && p.format !== formatFilter) return false;
      if (categoryFilter !== 'all' && p.categoryId !== categoryFilter) return false;
      if (languageFilter !== 'all' && p.language !== languageFilter) return false;
      if (yearFilter !== 'all' && p.academicYear !== yearFilter) return false;
      if (q) {
        const hay = `${p.title} ${p.deck || ''} ${(p.authorDisplayNames || []).join(' ')} ${(p.keywords || []).join(' ')} ${p.accessionId || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return list.sort((a, b) => {
      if (sortBy === 'popular') {
        const scoreA = (a.viewsCount || 0) + (a.appreciationsCount || 0) * 5;
        const scoreB = (b.viewsCount || 0) + (b.appreciationsCount || 0) * 5;
        return scoreB - scoreA;
      }
      const da = a.publishedAt || a.createdAt || '';
      const db = b.publishedAt || b.createdAt || '';
      return sortBy === 'oldest' ? da.localeCompare(db) : db.localeCompare(da);
    });
  }, [publishedList, searchQuery, formatFilter, categoryFilter, languageFilter, yearFilter, sortBy]);

  const offlineArticles = useMemo(() => {
    void offlineRefresh;
    return getOfflineArticles();
  }, [offlineRefresh]);

  const currentIssue = useMemo(() => {
    return (
      [...issues]
        .filter((i) => i.status === 'published')
        .sort((a, b) => (b.releaseDate || b.createdAt || '').localeCompare(a.releaseDate || a.createdAt || ''))[0] ||
      null
    );
  }, [issues]);

  const handleDownloadIssuePdf = async (issue: PublicationIssue) => {
    setDownloadingIssueId(issue.id);
    try {
      const issuePubs = publishedList.filter((p) => p.issueId === issue.id);
      const bodiesMap: Record<string, PublicationBody> = {};
      await Promise.all(
        issuePubs.map(async (p) => {
          const b = await publicationsService.fetchPublicationBody(p.id);
          if (b) bodiesMap[p.id] = b;
        })
      );
      await downloadIssueAnthologyPdf(issue, issuePubs, bodiesMap, org);
    } finally {
      setDownloadingIssueId(null);
    }
  };

  const handleRemoveOffline = (pubId: string) => {
    removeArticleOffline(pubId);
    setOfflineRefresh((n) => n + 1);
  };

  const authorWorks = useMemo(() => {
    if (!selectedAuthor) return [];
    return publishedList.filter(
      (p) =>
        (p.authorIds || []).includes(selectedAuthor.id) ||
        (p.authorDisplayNames || []).includes(selectedAuthor.displayName)
    );
  }, [selectedAuthor, publishedList]);

  const findAuthorObj = (pub: Publication): PublicationAuthor | undefined => {
    return authors.find(
      (a) =>
        (pub.authorIds || []).includes(a.id) ||
        (pub.authorDisplayNames || []).includes(a.displayName)
    );
  };

  const renderCustomSections = (placement: CustomPublicationSection['placement']) => {
    const items = customSections.filter((s) => s.placement === placement);
    if (items.length === 0) return null;
    return (
      <div className="space-y-4">
        {items.map((sec) => {
          const safeImg = sanitizeSafeUrl(sec.imageUrl);
          const safeHref = sanitizeSafeUrl(sec.linkUrl);
          const toneClass =
            sec.tone === 'emerald'
              ? 'bg-[#064E3B] text-white border-[#064E3B]'
              : sec.tone === 'navy'
              ? 'bg-[#0F2744] text-white border-[#0F2744]'
              : sec.tone === 'white'
              ? 'bg-white text-slate-900 border-stone-200'
              : 'bg-[#FAF7F0] text-slate-900 border-stone-200';
          const isDark = sec.tone === 'emerald' || sec.tone === 'navy';
          return (
            <section
              key={sec.id}
              className={`rounded-2xl border p-6 sm:p-8 flex flex-col md:flex-row gap-6 items-start md:items-center ${toneClass}`}
            >
              {safeImg && (
                <div className="w-full md:w-56 aspect-[16/9] rounded-xl overflow-hidden shrink-0 border border-black/10">
                  <img
                    src={safeImg}
                    alt={sec.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      const parent = (e.currentTarget as HTMLImageElement).parentElement;
                      if (parent) parent.style.display = 'none';
                    }}
                  />
                </div>
              )}
              <div className="flex-1 space-y-2 min-w-0">
                {sec.eyebrow && (
                  <p className={`text-[11px] font-bold uppercase tracking-[0.14em] ${isDark ? 'text-amber-200' : 'text-[#0B7A5A]'}`}>
                    {sec.eyebrow}
                  </p>
                )}
                <h3 className={`font-editorial-display text-2xl sm:text-3xl leading-snug ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  {sec.title}
                </h3>
                {sec.body && (
                  <p className={`font-editorial-body text-sm leading-relaxed whitespace-pre-line ${isDark ? 'text-slate-100' : 'text-slate-600'}`}>
                    {sec.body}
                  </p>
                )}
              </div>
              {safeHref && sec.linkLabel && (
                <a
                  href={safeHref}
                  target="_blank"
                  rel="noreferrer"
                  className={`shrink-0 px-4 py-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                    isDark
                      ? 'bg-white text-slate-900 hover:bg-stone-100'
                      : 'bg-slate-900 text-white hover:bg-slate-800'
                  }`}
                >
                  <span>{sec.linkLabel}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </a>
              )}
            </section>
          );
        })}
      </div>
    );
  };

  return (
    <div className="space-y-10 pb-10">
      {/* Admin Custom Top Sections */}
      {renderCustomSections('top')}

      {/* Open Call for Papers Ribbon */}
      {showCfpRibbon && openCfps.length > 0 && (
        <section className="border-y border-stone-200 bg-[#FAF7F0] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5 min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0B7A5A]">
              Call for Papers · Deadline {formatEditorialDate(openCfps[0].deadline)}
            </p>
            <p className="font-editorial-display text-lg text-slate-900 leading-snug">
              {openCfps[0].title}
              {openCfps[0].theme ? (
                <span className="text-slate-600 font-normal"> — {openCfps[0].theme}</span>
              ) : null}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenWriter(openCfps[0].id)}
            className="shrink-0 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg transition-colors inline-flex items-center gap-2 cursor-pointer"
          >
            <PenTool className="w-3.5 h-3.5" />
            <span>Submit Manuscript</span>
          </button>
        </section>
      )}

      {/* Empty State */}
      {publishedList.length === 0 && (
        <section className="bg-[#FAF7F0] border border-stone-200 rounded-2xl p-8 sm:p-12 text-center space-y-5">
          <div className="w-12 h-12 rounded-xl bg-white border border-stone-200 flex items-center justify-center mx-auto text-[#0B7A5A]">
            <BookOpen className="w-6 h-6" />
          </div>
          <div className="max-w-lg mx-auto space-y-2">
            <h2 className="font-editorial-display text-2xl sm:text-3xl text-slate-900">
              The Reading Room Awaits Its First Issue
            </h2>
            <p className="font-editorial-body text-sm sm:text-base text-slate-600 leading-relaxed">
              Publish essays, peer-reviewed research, Arabic &amp; Urdu articles, outreach field reports, and institutional anthologies directly from {org.name}.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onOpenWriter()}
              className="px-5 py-2.5 bg-[#0B7A5A] hover:bg-[#096449] text-white text-xs font-semibold rounded-lg transition-colors inline-flex items-center gap-2 cursor-pointer"
            >
              <PenTool className="w-4 h-4" />
              <span>Write First Submission</span>
            </button>
            {isAdmin && onLoadStarter && (
              <button
                type="button"
                disabled={isSeeding}
                onClick={onLoadStarter}
                className="px-5 py-2.5 bg-white hover:bg-stone-50 border border-stone-300 text-slate-800 text-xs font-semibold rounded-lg transition-colors inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <Sparkles className="w-4 h-4 text-[#0B7A5A]" />
                <span>{isSeeding ? 'Preparing Anthology...' : 'Load Sample Editorial Collection'}</span>
              </button>
            )}
            {isAdmin && onSwitchToNewsroom && (
              <button
                type="button"
                onClick={onSwitchToNewsroom}
                className="px-4 py-2.5 text-slate-700 hover:text-slate-900 text-xs font-semibold underline underline-offset-4 cursor-pointer"
              >
                Open Editorial Newsroom
              </button>
            )}
          </div>
        </section>
      )}

      {/* TIER 1: LEAD COVER STORY */}
      {showCoverStory && leadStory && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center pb-10 border-b border-stone-200">
          <button
            type="button"
            onClick={() => onOpenArticle(leadStory)}
            className="lg:col-span-7 group block w-full text-left overflow-hidden rounded-xl border border-stone-200 bg-stone-100 aspect-[16/9] cursor-pointer"
          >
            <img
              src={leadStory.coverUrl || getFallbackCoverForFormat(leadStory.format)}
              alt={leadStory.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
              onError={(e) => {
                (e.target as HTMLImageElement).src = getFallbackCoverForFormat(leadStory.format);
              }}
            />
          </button>

          <div className="lg:col-span-5 space-y-4">
            <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0B7A5A]">
              Cover Story
              {leadStory.issueId && issueMap.get(leadStory.issueId) && (
                <span className="text-slate-500 font-medium">
                  {' · '}Vol. {issueMap.get(leadStory.issueId)!.volume}, No. {issueMap.get(leadStory.issueId)!.issueNumber}
                </span>
              )}
              {leadStory.accessionId && (
                <span className="text-slate-400 font-normal tabular-nums">
                  {' · '}{leadStory.accessionId}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => onOpenArticle(leadStory)}
              className="text-left group cursor-pointer block w-full"
            >
              <h2
                dir={detectTextDirection(leadStory.title, leadStory.language)}
                className={`text-3xl sm:text-4xl text-slate-900 leading-[1.12] tracking-tight group-hover:text-[#0B7A5A] transition-colors ${
                  leadStory.language === 'Arabic'
                    ? 'font-editorial-rtl-ar font-bold'
                    : leadStory.language === 'Urdu'
                    ? 'font-editorial-rtl-ur'
                    : 'font-editorial-display'
                }`}
              >
                {leadStory.title}
              </h2>
            </button>

            <p className="font-editorial-body text-sm sm:text-base text-slate-600 leading-[1.7] line-clamp-3">
              {leadStory.deck}
            </p>

            <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-1 pt-1 tabular-nums">
              <button
                type="button"
                onClick={() => {
                  const found = findAuthorObj(leadStory);
                  if (found) setSelectedAuthor(found);
                }}
                className="font-semibold text-slate-800 hover:text-[#0B7A5A] cursor-pointer"
              >
                {leadStory.authorDisplayNames?.join(', ') || 'Editorial Board'}
              </button>
              <span>·</span>
              <span>{PUBLICATION_FORMAT_LABELS[leadStory.format]}</span>
              <span>·</span>
              <span>{formatEditorialDate(leadStory.publishedAt || leadStory.createdAt)}</span>
              {leadStory.readTimeMin ? (
                <>
                  <span>·</span>
                  <span>{leadStory.readTimeMin} min read</span>
                </>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 pt-2">
              <button
                type="button"
                onClick={() => onOpenArticle(leadStory)}
                className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span>Read Full Piece</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={(e) => handleLike(e, leadStory)}
                aria-label={isPubLiked(leadStory.id) ? 'Liked' : 'Like this piece'}
                className={`px-3 py-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer tabular-nums ${
                  isPubLiked(leadStory.id)
                    ? 'border-[#0B7A5A] bg-[#0B7A5A]/10 text-[#0B7A5A]'
                    : 'border-stone-300 bg-white text-slate-700 hover:border-[#0B7A5A] hover:text-[#0B7A5A]'
                }`}
              >
                <Heart className={`w-3.5 h-3.5 ${isPubLiked(leadStory.id) ? 'fill-current' : ''}`} />
                <span>{isPubLiked(leadStory.id) ? 'Liked' : 'Like'}</span>
                {getLikeCount(leadStory) > 0 && <span>· {getLikeCount(leadStory)}</span>}
              </button>

              {onOpenPdfTemplate && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenPdfTemplate(leadStory);
                  }}
                  className="px-3 py-2.5 rounded-lg border border-stone-300 bg-white hover:border-[#0B7A5A] text-slate-700 hover:text-[#0B7A5A] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>PDF Template</span>
                </button>
              )}

              {currentIssue && (
                <button
                  type="button"
                  disabled={downloadingIssueId === currentIssue.id}
                  onClick={() => handleDownloadIssuePdf(currentIssue)}
                  className="text-xs font-semibold text-slate-600 hover:text-[#0B7A5A] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{downloadingIssueId === currentIssue.id ? 'Generating PDF...' : 'Issue PDF'}</span>
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      {/* TIER 2: FEATURED STORIES */}
      {showFeatured && featuredStories.length > 0 && (
        <section className="space-y-5 pb-10 border-b border-stone-200">
          <div className="flex items-baseline justify-between gap-4">
            <h3 className="font-editorial-display text-2xl text-slate-900">
              {secCfg.featuredTitle?.trim() || 'Featured Selections'}
            </h3>
            <span className="text-xs text-slate-500">
              {secCfg.featuredSubtitle?.trim() || 'Curated essays, stories, writings & outreach reports'}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
            {featuredStories.map((pub) => {
              const cat = pub.categoryId ? categoryMap.get(pub.categoryId) : undefined;
              const dir = detectTextDirection(pub.title, pub.language);
              return (
                <article
                  key={pub.id}
                  className="group flex flex-col border-b border-stone-200 md:border-b-0 pb-6 md:pb-0"
                >
                  <button
                    type="button"
                    onClick={() => onOpenArticle(pub)}
                    className="block w-full aspect-[4/3] overflow-hidden rounded-lg border border-stone-200 bg-stone-100 mb-3.5 cursor-pointer"
                  >
                    <img
                      src={pub.coverUrl || getFallbackCoverForFormat(pub.format)}
                      alt={pub.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = getFallbackCoverForFormat(pub.format);
                      }}
                    />
                  </button>

                  <div className="text-[11px] font-medium text-slate-500 mb-1.5">
                    {PUBLICATION_FORMAT_LABELS[pub.format]}
                    {cat || pub.categoryName ? ` · ${cat?.name || pub.categoryName}` : ''}
                    {pub.language !== 'English' ? ` · ${pub.language}` : ''}
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenArticle(pub)}
                    className="text-left cursor-pointer"
                  >
                    <h4
                      dir={dir}
                      className={`text-xl text-slate-900 leading-snug group-hover:text-[#0B7A5A] transition-colors mb-2 ${
                        pub.language === 'Arabic'
                          ? 'font-editorial-rtl-ar font-bold'
                          : pub.language === 'Urdu'
                          ? 'font-editorial-rtl-ur'
                          : 'font-editorial-display'
                      }`}
                    >
                      {pub.title}
                    </h4>
                  </button>

                  <p className="font-editorial-body text-sm text-slate-600 leading-relaxed line-clamp-2 flex-1 mb-3">
                    {pub.deck}
                  </p>

                  <div className="text-xs text-slate-500 flex items-center justify-between gap-2 pt-2 border-t border-stone-100 tabular-nums">
                    <span className="truncate font-medium text-slate-700">
                      {pub.authorDisplayNames?.join(', ') || 'Editorial Board'}
                    </span>
                    <div className="shrink-0 flex items-center gap-2 text-slate-400">
                      {pub.viewsCount ? (
                        <span className="inline-flex items-center gap-1 text-[11px]">
                          <Eye className="w-3 h-3" /> {pub.viewsCount}
                        </span>
                      ) : null}
                      {onOpenPdfTemplate && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenPdfTemplate(pub);
                          }}
                          title="Open PDF Template"
                          aria-label={`Open PDF template for ${pub.title}`}
                          className="p-1 rounded hover:bg-stone-100 text-slate-500 hover:text-[#0B7A5A] transition-colors cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={(e) => handleLike(e, pub)}
                        aria-label={isPubLiked(pub.id) ? 'Liked' : `Like ${pub.title}`}
                        className={`px-1.5 py-0.5 rounded inline-flex items-center gap-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                          isPubLiked(pub.id)
                            ? 'text-[#0B7A5A] bg-[#0B7A5A]/10'
                            : 'text-slate-500 hover:text-[#0B7A5A] hover:bg-stone-100'
                        }`}
                      >
                        <Heart className={`w-3.5 h-3.5 ${isPubLiked(pub.id) ? 'fill-current' : ''}`} />
                        <span>{getLikeCount(pub) > 0 ? getLikeCount(pub) : 'Like'}</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Admin Custom Middle Sections */}
      {renderCustomSections('middle')}

      {/* TIER 3: ARCHIVE INDEX / ISSUES / OUTREACH / OFFLINE */}
      {visibleShelfTabs.length > 0 && (
      <section className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-stone-200 pb-3">
          <div className="flex items-center gap-5 overflow-x-auto">
            {visibleShelfTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveShelf(tab.id)}
                className={`text-xs sm:text-sm font-semibold whitespace-nowrap pb-2 -mb-[13px] border-b-2 transition-colors cursor-pointer tabular-nums ${
                  activeShelf === tab.id
                    ? 'border-[#0B7A5A] text-slate-900'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <a
            href={`/api/public/publications/rss.xml?orgId=${encodeURIComponent(org.id)}`}
            target="_blank"
            rel="noreferrer"
            className="text-xs font-medium text-slate-500 hover:text-[#0B7A5A] transition-colors"
          >
            RSS Feed
          </a>
        </div>

        {/* ARCHIVE */}
        {activeShelf === 'archive' && showArchiveShelf && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5">
              <div className="lg:col-span-4 relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search title, author, keyword, or accession ID..."
                  className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-white border border-stone-200 rounded-lg focus:outline-none focus:border-[#0B7A5A]"
                />
              </div>

              <select
                value={formatFilter}
                onChange={(e) => setFormatFilter(e.target.value as any)}
                className="lg:col-span-2 px-3 py-2 text-xs bg-white border border-stone-200 rounded-lg"
              >
                <option value="all">All Formats</option>
                {availableFormats.map((fmt) => (
                  <option key={fmt} value={fmt}>{PUBLICATION_FORMAT_LABELS[fmt]}</option>
                ))}
              </select>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="lg:col-span-2 px-3 py-2 text-xs bg-white border border-stone-200 rounded-lg"
              >
                <option value="all">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>{cat.name}</option>
                ))}
              </select>

              <select
                value={languageFilter}
                onChange={(e) => setLanguageFilter(e.target.value as any)}
                className="lg:col-span-2 px-3 py-2 text-xs bg-white border border-stone-200 rounded-lg"
              >
                <option value="all">All Languages</option>
                {PUBLICATION_LANGUAGES.map((lang) => (
                  <option key={lang} value={lang}>{lang}</option>
                ))}
              </select>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="lg:col-span-2 px-3 py-2 text-xs bg-white border border-stone-200 rounded-lg"
              >
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
                <option value="popular">Most Read</option>
              </select>
            </div>

            {availableYears.length > 1 && (
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="text-slate-400">Academic Year:</span>
                <button
                  type="button"
                  onClick={() => setYearFilter('all')}
                  className={`cursor-pointer ${yearFilter === 'all' ? 'font-bold text-[#0B7A5A] underline underline-offset-4' : 'text-slate-600'}`}
                >
                  All
                </button>
                {availableYears.map((yr) => (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => setYearFilter(yr)}
                    className={`cursor-pointer tabular-nums ${yearFilter === yr ? 'font-bold text-[#0B7A5A] underline underline-offset-4' : 'text-slate-600'}`}
                  >
                    {yr}
                  </button>
                ))}
              </div>
            )}

            {filteredArchive.length === 0 ? (
              <div className="py-12 text-center border border-dashed border-stone-300 rounded-xl text-sm text-slate-500">
                No published entries match these filters.
              </div>
            ) : (
              <div className="divide-y divide-stone-200 border-t border-b border-stone-200">
                {filteredArchive.map((pub) => {
                  const cat = pub.categoryId ? categoryMap.get(pub.categoryId) : undefined;
                  const dir = detectTextDirection(pub.title, pub.language);
                  return (
                    <article
                      key={pub.id}
                      onClick={() => onOpenArticle(pub)}
                      className="py-5 grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-6 items-start group cursor-pointer hover:bg-stone-50/70 transition-colors -mx-2 px-2 rounded-lg"
                    >
                      <div className="md:col-span-3 text-xs text-slate-500 space-y-0.5 tabular-nums">
                        <div className="font-medium text-slate-700">
                          {formatEditorialDate(pub.publishedAt || pub.createdAt)}
                        </div>
                        <div>
                          {PUBLICATION_FORMAT_LABELS[pub.format]}
                          {pub.language !== 'English' ? ` · ${pub.language}` : ''}
                        </div>
                        {pub.accessionId && (
                          <div className="text-[11px] text-slate-400">{pub.accessionId}</div>
                        )}
                      </div>

                      <div className="md:col-span-7 space-y-1.5 min-w-0">
                        <h4
                          dir={dir}
                          className={`text-lg sm:text-xl text-slate-900 group-hover:text-[#0B7A5A] transition-colors leading-snug ${
                            pub.language === 'Arabic'
                              ? 'font-editorial-rtl-ar font-bold'
                              : pub.language === 'Urdu'
                              ? 'font-editorial-rtl-ur'
                              : 'font-editorial-display'
                          }`}
                        >
                          {pub.title}
                        </h4>
                        <p className="font-editorial-body text-sm text-slate-600 line-clamp-2 leading-relaxed">
                          {pub.deck}
                        </p>
                        <div className="text-xs text-slate-500">
                          {pub.authorDisplayNames?.join(', ') || 'Editorial Board'}
                          {cat || pub.categoryName ? ` · ${cat?.name || pub.categoryName}` : ''}
                          {pub.readTimeMin ? ` · ${pub.readTimeMin} min read` : ''}
                        </div>
                      </div>

                      <div className="md:col-span-2 flex items-center md:justify-end gap-2 pt-1 tabular-nums">
                        <button
                          type="button"
                          onClick={(e) => handleLike(e, pub)}
                          aria-label={isPubLiked(pub.id) ? 'Liked' : `Like ${pub.title}`}
                          className={`px-2 py-1 rounded-md border text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                            isPubLiked(pub.id)
                              ? 'border-[#0B7A5A] bg-[#0B7A5A]/10 text-[#0B7A5A]'
                              : 'border-stone-200 bg-white text-slate-600 hover:border-[#0B7A5A] hover:text-[#0B7A5A]'
                          }`}
                        >
                          <Heart className={`w-3 h-3 ${isPubLiked(pub.id) ? 'fill-current' : ''}`} />
                          <span>{getLikeCount(pub)}</span>
                        </button>
                        {onOpenPdfTemplate && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenPdfTemplate(pub);
                            }}
                            title="Open PDF Template"
                            aria-label={`Open PDF template for ${pub.title}`}
                            className="p-1.5 rounded-md border border-stone-200 bg-white text-slate-600 hover:border-[#0B7A5A] hover:text-[#0B7A5A] transition-colors cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <span className="hidden lg:inline-flex text-xs font-semibold text-slate-500 group-hover:text-[#0B7A5A] items-center gap-0.5 pl-1">
                          Read <ArrowUpRight className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ISSUES */}
        {activeShelf === 'issues' && showIssuesShelf && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {issues.filter((i) => i.status === 'published').length === 0 ? (
              <div className="md:col-span-2 py-12 text-center border border-dashed border-stone-300 rounded-xl text-sm text-slate-500">
                No published issues or anthologies yet.
              </div>
            ) : (
              issues
                .filter((i) => i.status === 'published')
                .map((issue) => {
                  const issuePubs = publishedList.filter((p) => p.issueId === issue.id);
                  return (
                    <div
                      key={issue.id}
                      className="bg-white border border-stone-200 rounded-xl overflow-hidden flex flex-col"
                    >
                      <div className="aspect-[16/9] bg-stone-100 border-b border-stone-200 overflow-hidden">
                        <img
                          src={issue.coverUrl || getFallbackCoverForFormat('essay')}
                          alt={issue.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="p-5 flex-1 flex flex-col space-y-3">
                        <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0B7A5A] tabular-nums">
                          Volume {issue.volume}, Issue {issue.issueNumber} · {formatEditorialDate(issue.releaseDate)}
                        </div>
                        <h4 className="font-editorial-display text-2xl text-slate-900 leading-snug">
                          {issue.title}
                        </h4>
                        {issue.editorsNote && (
                          <p className="font-editorial-body text-sm text-slate-600 line-clamp-3 leading-relaxed flex-1">
                            {issue.editorsNote}
                          </p>
                        )}
                        <div className="pt-3 border-t border-stone-100 flex items-center justify-between gap-2 text-xs">
                          <span className="text-slate-500 tabular-nums">{issuePubs.length} published pieces</span>
                          <button
                            type="button"
                            disabled={downloadingIssueId === issue.id}
                            onClick={() => handleDownloadIssuePdf(issue)}
                            className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>{downloadingIssueId === issue.id ? 'Preparing...' : 'Anthology PDF'}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
            )}
          </div>
        )}

        {/* OUTREACH */}
        {activeShelf === 'outreach' && showOutreachShelf && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {outreach.length === 0 ? (
              <div className="md:col-span-2 py-12 text-center border border-dashed border-stone-300 rounded-xl text-sm text-slate-500">
                No outreach field campaigns published yet.
              </div>
            ) : (
              outreach.map((item) => (
                <article
                  key={item.id}
                  className="bg-white border border-stone-200 rounded-xl overflow-hidden flex flex-col"
                >
                  {item.galleryUrls?.[0] && (
                    <div className="aspect-[16/9] bg-stone-100 border-b border-stone-200 overflow-hidden">
                      <img
                        src={item.galleryUrls[0]}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                  <div className="p-5 space-y-3 flex-1 flex flex-col">
                    <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0B7A5A]">
                      {item.campaignType || 'Community Outreach'} · {item.status}
                    </div>
                    <h4 className="font-editorial-display text-xl text-slate-900 leading-snug">
                      {item.title}
                    </h4>
                    <p className="font-editorial-body text-sm text-slate-600 leading-relaxed flex-1">
                      {item.summary}
                    </p>
                    <div className="grid grid-cols-2 gap-3 pt-3 border-t border-stone-100 text-xs tabular-nums">
                      <div>
                        <span className="text-slate-400 block">Beneficiaries</span>
                        <span className="font-semibold text-slate-900 text-base">
                          {item.beneficiariesCount ?? 0}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Volunteers</span>
                        <span className="font-semibold text-slate-900 text-base">
                          {item.volunteersCount ?? 0}
                        </span>
                      </div>
                    </div>
                    <div className="text-xs text-slate-500 flex flex-wrap gap-x-3 gap-y-1 pt-1">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" /> {formatEditorialDate(item.dateStart)}
                      </span>
                      {item.location && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5" /> {item.location}
                        </span>
                      )}
                    </div>
                  </div>
                </article>
              ))
            )}
          </div>
        )}

        {/* OFFLINE */}
        {activeShelf === 'offline' && showOfflineShelf && (
          <div className="space-y-4">
            {offlineArticles.length === 0 ? (
              <div className="py-12 text-center border border-dashed border-stone-300 rounded-xl space-y-2">
                <Bookmark className="w-6 h-6 text-slate-300 mx-auto" />
                <p className="text-sm text-slate-600 font-medium">No articles saved for offline reading yet.</p>
                <p className="text-xs text-slate-400">Open any piece and choose “Save Offline” to keep it available without internet.</p>
              </div>
            ) : (
              <div className="divide-y divide-stone-200 border-t border-b border-stone-200">
                {offlineArticles.map((saved) => (
                  <div key={saved.publication.id} className="py-4 flex items-center justify-between gap-4">
                    <button
                      type="button"
                      onClick={() => onOpenOfflineArticle(saved.publication.id)}
                      className="text-left min-w-0 flex-1 group cursor-pointer"
                    >
                      <h4 className="font-editorial-display text-lg text-slate-900 group-hover:text-[#0B7A5A] truncate">
                        {saved.publication.title}
                      </h4>
                      <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                        {saved.publication.authorDisplayNames?.join(', ') || 'Editorial Board'} · Saved {formatEditorialDate(saved.savedAt)}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveOffline(saved.publication.id)}
                      className="p-2 text-slate-400 hover:text-rose-600 rounded-lg cursor-pointer"
                      aria-label="Remove saved article"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>
      )}

      {/* Editorial Board */}
      {showEditorialBoard && authors.length > 0 && (
        <section className="pt-8 border-t border-stone-200 space-y-4">
          <div className="flex items-baseline justify-between">
            <h3 className="font-editorial-display text-2xl text-slate-900">
              {secCfg.editorialBoardTitle?.trim() || 'Editorial Board & Contributors'}
            </h3>
            <span className="text-xs text-slate-500 tabular-nums">{authors.length} profiles</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {authors.slice(0, 8).map((author) => (
              <button
                key={author.id}
                type="button"
                onClick={() => setSelectedAuthor(author)}
                className="text-left p-4 bg-white border border-stone-200 hover:border-[#0B7A5A] rounded-xl transition-colors cursor-pointer space-y-1"
              >
                <div className="text-sm font-semibold text-slate-900">{author.displayName}</div>
                <div className="text-xs text-[#0B7A5A]">{author.role || 'Contributor'}</div>
                {author.departmentOrClass && (
                  <div className="text-[11px] text-slate-500 truncate">{author.departmentOrClass}</div>
                )}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Admin Custom Bottom Sections */}
      {renderCustomSections('bottom')}

      {/* Author Portfolio Modal */}
      {selectedAuthor && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setSelectedAuthor(null)}
        >
          <div
            className="bg-white rounded-2xl border border-stone-200 max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6 space-y-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-stone-100 pb-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0B7A5A]">
                  {selectedAuthor.role || 'Contributor'}
                </p>
                <h3 className="font-editorial-display text-3xl text-slate-900 mt-1">
                  {selectedAuthor.displayName}
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  {[selectedAuthor.departmentOrClass, selectedAuthor.batch].filter(Boolean).join(' · ')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAuthor(null)}
                className="p-2 rounded-lg hover:bg-stone-100 text-slate-500 cursor-pointer"
                aria-label="Close author profile"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {selectedAuthor.bio && (
              <p className="font-editorial-body text-sm text-slate-700 leading-relaxed">
                {selectedAuthor.bio}
              </p>
            )}

            <div className="space-y-3">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 tabular-nums">
                Published Works ({authorWorks.length})
              </h4>
              {authorWorks.length === 0 ? (
                <p className="text-xs text-slate-500">No published pieces listed yet.</p>
              ) : (
                <div className="divide-y divide-stone-100">
                  {authorWorks.map((w) => (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => {
                        setSelectedAuthor(null);
                        onOpenArticle(w);
                      }}
                      className="w-full py-3 text-left group cursor-pointer flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="font-editorial-display text-lg text-slate-900 group-hover:text-[#0B7A5A]">
                          {w.title}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
                          {PUBLICATION_FORMAT_LABELS[w.format]} · {formatEditorialDate(w.publishedAt || w.createdAt)}
                        </div>
                      </div>
                      <FileText className="w-4 h-4 text-slate-300 group-hover:text-[#0B7A5A] shrink-0 mt-1" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
