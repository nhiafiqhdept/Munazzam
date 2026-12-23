import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BookOpen, PenTool, Share2, Check, AlertCircle } from 'lucide-react';
import { Organization, Publication, PublicationBody } from '../../types';
import {
  publicationsService,
  ReadingArenaPayload,
} from '../../services/publicationsService';
import { buildReadingArenaUrl, getOfflineArticles } from '../../utils/publicationUtils';
import { EditorialFrontPage } from './EditorialFrontPage';
import { ArchivalReader } from './ArchivalReader';
import { WriterStudioModal } from './WriterStudioModal';
import { ArticlePdfTemplateModal } from './ArticlePdfTemplateModal';

interface StandaloneReadingArenaProps {
  orgId: string;
  initialPubKey?: string | null;
  initialShelf?: 'archive' | 'issues' | 'outreach' | 'offline';
}

export const StandaloneReadingArena: React.FC<StandaloneReadingArenaProps> = ({
  orgId,
  initialPubKey,
  initialShelf = 'archive',
}) => {
  const [data, setData] = useState<ReadingArenaPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [activePub, setActivePub] = useState<Publication | null>(null);
  const [activeBody, setActiveBody] = useState<PublicationBody | null>(null);

  const [pdfModalPub, setPdfModalPub] = useState<Publication | null>(null);
  const [pdfModalBody, setPdfModalBody] = useState<PublicationBody | null>(null);

  const [writerOpen, setWriterOpen] = useState(false);
  const [writerCfpId, setWriterCfpId] = useState<string | undefined>();
  const [copiedArenaLink, setCopiedArenaLink] = useState(false);

  const loadArena = useCallback(async () => {
    setLoading(true);
    try {
      const payload = await publicationsService.fetchReadingArena(orgId);
      setData(payload);
      setError('');
    } catch (err: any) {
      setError(err?.message || 'This Reading Arena link is unavailable right now.');
    } finally {
      setLoading(false);
    }
  }, [orgId]);

  useEffect(() => {
    loadArena();
  }, [loadArena]);

  const openArticle = useCallback(async (pub: Publication) => {
    setActivePub(pub);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    const body = await publicationsService.fetchPublicationBody(pub.id, 'public');
    setActiveBody(body);
  }, []);

  useEffect(() => {
    if (!initialPubKey || !data?.publications?.length || activePub) return;
    const matched = data.publications.find(
      (p) => p.slug === initialPubKey || p.id === initialPubKey
    );
    if (matched) openArticle(matched);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPubKey, data?.publications?.length]);

  const openOfflineArticle = (pubId: string) => {
    const found = getOfflineArticles().find((x) => x.publication.id === pubId);
    if (!found) return;
    setActivePub(found.publication);
    setActiveBody(found.body);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openPdfTemplate = async (pub: Publication) => {
    setPdfModalPub(pub);
    setPdfModalBody(activePub?.id === pub.id ? activeBody : null);
    const body = await publicationsService.fetchPublicationBody(pub.id, 'public');
    setPdfModalBody(body);
  };

  const handleLiked = useCallback((pubId: string, newCount: number) => {
    setData((prev) =>
      prev
        ? {
            ...prev,
            publications: prev.publications.map((p) =>
              p.id === pubId ? { ...p, appreciationsCount: newCount } : p
            ),
          }
        : prev
    );
    setActivePub((prev) =>
      prev && prev.id === pubId ? { ...prev, appreciationsCount: newCount } : prev
    );
    setPdfModalPub((prev) =>
      prev && prev.id === pubId ? { ...prev, appreciationsCount: newCount } : prev
    );
  }, []);

  const arenaOrg: Organization = useMemo(
    () => ({
      id: data?.org.id || orgId,
      name: data?.org.name || 'Reading Arena',
      college_name: data?.org.college_name || '',
      academic_year: data?.org.academic_year || '',
      logo: data?.org.logo || '',
      user_id: '',
      created_at: '',
      updated_at: '',
    }),
    [data?.org, orgId]
  );

  const arenaUrl = buildReadingArenaUrl(orgId);

  const handleCopyArenaLink = () => {
    navigator.clipboard?.writeText(arenaUrl).then(() => {
      setCopiedArenaLink(true);
      setTimeout(() => setCopiedArenaLink(false), 1800);
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF7F0] flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="w-7 h-7 border-2 border-[#0B7A5A] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs text-slate-600">Opening Reading Arena...</p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-[#FAF7F0] flex items-center justify-center p-6">
        <div className="bg-white border border-stone-200 rounded-2xl p-8 max-w-md w-full text-center space-y-4">
          <AlertCircle className="w-10 h-10 text-rose-600 mx-auto" />
          <h1 className="font-editorial-display text-2xl text-slate-900">Reading Arena Unavailable</h1>
          <p className="text-xs text-slate-600 leading-relaxed">
            {error || 'No public publications were found for this link.'}
          </p>
        </div>
      </div>
    );
  }

  const activeAuthor = activePub
    ? data.authors.find(
        (a) =>
          (activePub.authorIds || []).includes(a.id) ||
          (activePub.authorDisplayNames || []).includes(a.displayName)
      ) || null
    : null;
  const activeCategory = activePub?.categoryId
    ? data.categories.find((c) => c.id === activePub.categoryId) || null
    : null;
  const activeIssue = activePub?.issueId
    ? data.issues.find((i) => i.id === activePub.issueId) || null
    : null;

  return (
    <div className="min-h-screen bg-[#FAF7F0] text-slate-900 flex flex-col">
      {/* Standalone Reading Arena Masthead — intentionally isolated with no links to other app sections */}
      <header className="no-print bg-white/95 backdrop-blur-xs border-b border-stone-200 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setActivePub(null);
              setActiveBody(null);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="text-left group cursor-pointer min-w-0"
          >
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#0B7A5A] inline-flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                {data.settings?.heroEyebrow || `${data.org.name} · Reading Arena`}
              </span>
            </p>
            <div className="font-editorial-display text-lg sm:text-xl text-slate-900 leading-tight truncate group-hover:text-[#0B7A5A] transition-colors">
              {data.settings?.heroTitle || 'Publications & Outreach'}
            </div>
          </button>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyArenaLink}
              className="px-3 py-2 rounded-lg border border-stone-300 bg-white hover:border-[#0B7A5A] text-slate-700 hover:text-[#0B7A5A] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              {copiedArenaLink ? <Check className="w-3.5 h-3.5 text-[#0B7A5A]" /> : <Share2 className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{copiedArenaLink ? 'Link Copied' : 'Share Arena'}</span>
            </button>

            {data.settings?.openSubmissionsEnabled !== false && (
              <button
                type="button"
                onClick={() => {
                  setWriterCfpId(undefined);
                  setWriterOpen(true);
                }}
                className="px-3.5 py-2 bg-[#0B7A5A] hover:bg-[#096449] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <PenTool className="w-3.5 h-3.5" />
                <span>Submit Writing</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {activePub ? (
          <ArchivalReader
            publication={activePub}
            body={activeBody}
            author={activeAuthor}
            category={activeCategory}
            issue={activeIssue}
            settings={data.settings}
            org={arenaOrg}
            onBack={() => {
              setActivePub(null);
              setActiveBody(null);
            }}
            onLiked={handleLiked}
          />
        ) : (
          <div className="space-y-6">
            <div className="border-b border-stone-200 pb-5 space-y-1.5">
              <h1 className="font-editorial-display text-3xl sm:text-5xl text-slate-900 tracking-tight leading-[1.08]">
                {data.settings?.heroTitle || data.org.name}
              </h1>
              <p className="font-editorial-body text-sm text-slate-600 max-w-2xl">
                {data.settings?.heroSubtitle ||
                  `${data.org.college_name ? `${data.org.college_name} — ` : ''}Open public reading arena for stories, student writings, diaries, essays, research papers, and outreach reports.`}
              </p>
            </div>

            <EditorialFrontPage
              org={arenaOrg}
              publications={data.publications}
              issues={data.issues}
              categories={data.categories}
              cfps={data.cfps}
              authors={data.authors}
              outreach={data.outreach}
              settings={data.settings}
              isAdmin={false}
              defaultShelf={initialShelf}
              onOpenArticle={openArticle}
              onOpenOfflineArticle={openOfflineArticle}
              onOpenWriter={(cfpId) => {
                setWriterCfpId(cfpId);
                setWriterOpen(true);
              }}
              onOpenPdfTemplate={openPdfTemplate}
              onLiked={handleLiked}
            />
          </div>
        )}
      </main>

      <footer className="no-print border-t border-stone-200 bg-white/80 py-6 text-center text-xs text-slate-500">
        <div className="max-w-6xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span className="font-medium text-slate-700">
            {data.org.name}
            {data.org.college_name ? ` • ${data.org.college_name}` : ''}
          </span>
          <span className="text-[11px] text-slate-400">
            Independent Public Reading Arena • Stories, Writings, Diaries &amp; Outreach
          </span>
        </div>
      </footer>

      <WriterStudioModal
        isOpen={writerOpen}
        orgId={arenaOrg.id}
        orgName={arenaOrg.name}
        categories={data.categories}
        cfps={data.cfps}
        programs={[]}
        enabledFormats={data.settings?.enabledFormats}
        defaultCfpId={writerCfpId}
        onClose={() => setWriterOpen(false)}
      />

      {pdfModalPub && (
        <ArticlePdfTemplateModal
          isOpen={Boolean(pdfModalPub)}
          publication={pdfModalPub}
          body={pdfModalBody}
          org={arenaOrg}
          issue={
            pdfModalPub.issueId
              ? data.issues.find((i) => i.id === pdfModalPub.issueId) || null
              : null
          }
          category={
            pdfModalPub.categoryId
              ? data.categories.find((c) => c.id === pdfModalPub.categoryId) || null
              : null
          }
          onClose={() => {
            setPdfModalPub(null);
            setPdfModalBody(null);
          }}
        />
      )}
    </div>
  );
};
