import React, { useCallback, useEffect, useState } from 'react';
import { BookOpen, PenTool, ShieldCheck, Share2, Check, ExternalLink } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Publication, PublicationBody, PublicationFormat } from '../../types';
import {
  publicationsService,
  PublicationsWorkspacePayload,
} from '../../services/publicationsService';
import { buildReadingArenaUrl, getOfflineArticles } from '../../utils/publicationUtils';
import { EditorialFrontPage } from './EditorialFrontPage';
import { ArchivalReader } from './ArchivalReader';
import { WriterStudioModal } from './WriterStudioModal';
import { EditorialNewsroom } from './EditorialNewsroom';
import { ArticlePdfTemplateModal } from './ArticlePdfTemplateModal';

export const PublicationsPortal: React.FC = () => {
  const { currentOrg, programs, isPublicView, user, setSelectedProgramId, setActiveTab } = useApp();
  const orgId = currentOrg?.id || '';
  const isAdmin = !isPublicView && Boolean(user);

  const [mode, setMode] = useState<'hub' | 'newsroom'>('hub');
  const [loading, setLoading] = useState(true);
  const [isSeeding, setIsSeeding] = useState(false);
  const [workspace, setWorkspace] = useState<PublicationsWorkspacePayload>({
    publications: [],
    issues: [],
    categories: [],
    cfps: [],
    authors: [],
    outreach: [],
    stats: null,
    settings: null,
    comments: [],
    tokens: [],
    auditLogs: [],
    authorPrivate: [],
  });

  const [activePub, setActivePub] = useState<Publication | null>(null);
  const [activeBody, setActiveBody] = useState<PublicationBody | null>(null);

  const [pdfModalPub, setPdfModalPub] = useState<Publication | null>(null);
  const [pdfModalBody, setPdfModalBody] = useState<PublicationBody | null>(null);

  const [writerOpen, setWriterOpen] = useState(false);
  const [writerCfpId, setWriterCfpId] = useState<string | undefined>();
  const [writerProgramId, setWriterProgramId] = useState<string | undefined>();
  const [writerFormat, setWriterFormat] = useState<PublicationFormat | undefined>();
  const [copiedArena, setCopiedArena] = useState(false);

  const loadWorkspace = useCallback(async () => {
    if (!orgId) return;
    setLoading(true);
    try {
      const data = await publicationsService.fetchWorkspace(orgId, isAdmin ? 'admin' : 'public');
      setWorkspace(data);
    } catch (err) {
      console.warn('Publications load error:', err);
    } finally {
      setLoading(false);
    }
  }, [orgId, isAdmin]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const openArticle = async (pub: Publication) => {
    setActivePub(pub);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    const body = await publicationsService.fetchPublicationBody(pub.id);
    setActiveBody(body);
  };

  const openPdfTemplate = async (pub: Publication) => {
    setPdfModalPub(pub);
    setPdfModalBody(activePub?.id === pub.id ? activeBody : null);
    try {
      const body = await publicationsService.fetchPublicationBody(pub.id);
      setPdfModalBody(body);
    } catch {
      // modal falls back gracefully to deck/metadata
    }
  };

  const handlePublicationLiked = useCallback((pubId: string, newCount: number) => {
    setWorkspace((prev) => ({
      ...prev,
      publications: prev.publications.map((p) =>
        p.id === pubId ? { ...p, appreciationsCount: newCount } : p
      ),
    }));
    setActivePub((prev) =>
      prev && prev.id === pubId ? { ...prev, appreciationsCount: newCount } : prev
    );
    setPdfModalPub((prev) =>
      prev && prev.id === pubId ? { ...prev, appreciationsCount: newCount } : prev
    );
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const pubParam = params.get('pub');
    const draftProgram = params.get('pub_program');
    if (draftProgram && !writerOpen) {
      setWriterProgramId(draftProgram);
      setWriterFormat('outreach');
      setWriterOpen(true);
      params.delete('pub_program');
      const next = `${window.location.pathname}?${params.toString()}`;
      window.history.replaceState({}, '', next);
    }
    if (pubParam && workspace.publications.length > 0 && !activePub) {
      const matched = workspace.publications.find(
        (p) => p.slug === pubParam || p.id === pubParam
      );
      if (matched) openArticle(matched);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspace.publications.length]);

  const openOfflineArticle = (pubId: string) => {
    const found = getOfflineArticles().find((x) => x.publication.id === pubId);
    if (!found) return;
    setActivePub(found.publication);
    setActiveBody(found.body);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLoadStarter = async () => {
    if (!currentOrg) return;
    setIsSeeding(true);
    try {
      await publicationsService.seedStarterCollection(
        currentOrg.id,
        currentOrg.name,
        currentOrg.academic_year || `${new Date().getFullYear()}-${new Date().getFullYear() + 1}`
      );
      await loadWorkspace();
    } finally {
      setIsSeeding(false);
    }
  };

  if (!currentOrg) return null;

  const activeAuthor = activePub
    ? workspace.authors.find(
        (a) =>
          (activePub.authorIds || []).includes(a.id) ||
          (activePub.authorDisplayNames || []).includes(a.displayName)
      ) || null
    : null;
  const activeCategory = activePub?.categoryId
    ? workspace.categories.find((c) => c.id === activePub.categoryId) || null
    : null;
  const activeIssue = activePub?.issueId
    ? workspace.issues.find((i) => i.id === activePub.issueId) || null
    : null;
  const linkedProgram = activePub?.programId
    ? programs.find((p) => p.id === activePub.programId)
    : undefined;

  return (
    <div className="space-y-6">
      {!activePub && (
        <header className="border-b border-stone-200 pb-5 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#0B7A5A] inline-flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5" />
              <span>{currentOrg.name} · Press &amp; Archive</span>
            </p>
            <h1 className="font-editorial-display text-3xl sm:text-5xl text-slate-900 tracking-tight leading-[1.08]">
              Publications &amp; Outreach
            </h1>
            <p className="font-editorial-body text-sm text-slate-600 max-w-2xl">
              Essays, peer-reviewed research, Arabic &amp; Urdu writings, outreach field reports, and institutional anthologies.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                const url = buildReadingArenaUrl(currentOrg.id);
                navigator.clipboard?.writeText(url).then(() => {
                  setCopiedArena(true);
                  setTimeout(() => setCopiedArena(false), 1800);
                });
              }}
              title="Copy passkey-free Reading Arena link"
              className="px-3 py-2.5 bg-white hover:border-[#0B7A5A] border border-stone-300 text-slate-700 hover:text-[#0B7A5A] text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              {copiedArena ? <Check className="w-3.5 h-3.5 text-[#0B7A5A]" /> : <Share2 className="w-3.5 h-3.5" />}
              <span>{copiedArena ? 'Arena Link Copied' : 'Copy Arena Link'}</span>
            </button>

            <a
              href={buildReadingArenaUrl(currentOrg.id)}
              target="_blank"
              rel="noreferrer"
              title="Open standalone Reading Arena in a new tab"
              className="p-2.5 bg-white hover:border-[#0B7A5A] border border-stone-300 text-slate-700 hover:text-[#0B7A5A] rounded-lg inline-flex items-center justify-center transition-colors"
              aria-label="Open Reading Arena"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </a>

            <button
              type="button"
              onClick={() => {
                setWriterCfpId(undefined);
                setWriterProgramId(undefined);
                setWriterFormat(undefined);
                setWriterOpen(true);
              }}
              className="px-4 py-2.5 bg-[#0B7A5A] hover:bg-[#096449] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <PenTool className="w-3.5 h-3.5" />
              <span>Submit Piece</span>
            </button>

            {isAdmin && (
              <div className="inline-flex rounded-lg border border-stone-300 bg-white overflow-hidden text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setMode('hub')}
                  className={`px-3 py-2 cursor-pointer transition-colors ${
                    mode === 'hub' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-stone-50'
                  }`}
                >
                  Reading Hub
                </button>
                <button
                  type="button"
                  onClick={() => setMode('newsroom')}
                  className={`px-3 py-2 inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    mode === 'newsroom' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-stone-50'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Newsroom</span>
                </button>
              </div>
            )}
          </div>
        </header>
      )}

      {loading ? (
        <div className="py-16 text-center space-y-3">
          <div className="w-6 h-6 border-2 border-[#0B7A5A] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs text-slate-500">Loading reading room...</p>
        </div>
      ) : activePub ? (
        <ArchivalReader
          publication={activePub}
          body={activeBody}
          author={activeAuthor}
          category={activeCategory}
          issue={activeIssue}
          settings={workspace.settings}
          org={currentOrg}
          linkedProgramName={linkedProgram?.name}
          onBack={() => {
            setActivePub(null);
            setActiveBody(null);
          }}
          onOpenProgram={(pid) => {
            setSelectedProgramId(pid);
            setActiveTab('program_details');
          }}
          onLiked={handlePublicationLiked}
        />
      ) : mode === 'newsroom' && isAdmin ? (
        <EditorialNewsroom
          org={currentOrg}
          accountId={user?.id}
          actorName={user?.username || user?.email}
          publications={workspace.publications}
          issues={workspace.issues}
          categories={workspace.categories}
          cfps={workspace.cfps}
          authors={workspace.authors}
          outreach={workspace.outreach}
          stats={workspace.stats}
          comments={workspace.comments}
          tokens={workspace.tokens}
          auditLogs={workspace.auditLogs}
          settings={workspace.settings}
          programs={programs.map((p) => ({
            id: p.id,
            name: p.name,
            date: p.date,
            place: p.place,
            description: p.description,
          }))}
          onRefresh={loadWorkspace}
          onOpenArticle={openArticle}
          onOpenWriter={() => setWriterOpen(true)}
          onLoadStarter={handleLoadStarter}
          isSeeding={isSeeding}
        />
      ) : (
        <EditorialFrontPage
          org={currentOrg}
          publications={workspace.publications}
          issues={workspace.issues}
          categories={workspace.categories}
          cfps={workspace.cfps}
          authors={workspace.authors}
          outreach={workspace.outreach}
          isAdmin={isAdmin}
          onOpenArticle={openArticle}
          onOpenOfflineArticle={openOfflineArticle}
          onOpenWriter={(cfpId) => {
            setWriterCfpId(cfpId);
            setWriterOpen(true);
          }}
          onLoadStarter={isAdmin ? handleLoadStarter : undefined}
          isSeeding={isSeeding}
          onSwitchToNewsroom={isAdmin ? () => setMode('newsroom') : undefined}
          onOpenPdfTemplate={openPdfTemplate}
          onLiked={handlePublicationLiked}
        />
      )}

      <WriterStudioModal
        isOpen={writerOpen}
        orgId={currentOrg.id}
        orgName={currentOrg.name}
        categories={workspace.categories}
        cfps={workspace.cfps}
        programs={programs.map((p) => ({ id: p.id, name: p.name, date: p.date }))}
        defaultCfpId={writerCfpId}
        defaultProgramId={writerProgramId}
        defaultFormat={writerFormat}
        onClose={() => setWriterOpen(false)}
        onSubmitted={() => {
          loadWorkspace();
        }}
      />

      {pdfModalPub && (
        <ArticlePdfTemplateModal
          isOpen={Boolean(pdfModalPub)}
          publication={pdfModalPub}
          body={pdfModalBody}
          org={currentOrg}
          issue={
            pdfModalPub.issueId
              ? workspace.issues.find((i) => i.id === pdfModalPub.issueId) || null
              : null
          }
          category={
            pdfModalPub.categoryId
              ? workspace.categories.find((c) => c.id === pdfModalPub.categoryId) || null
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
