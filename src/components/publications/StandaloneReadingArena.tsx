import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BookOpen, Share2, Check } from 'lucide-react';
import { Organization, Publication, PublicationBody } from '../../types';
import { buildReadingArenaUrl } from '../../utils/publicationUtils';
import { simplePublicationsService } from '../../services/simplePublicationsService';
import { SimpleReadingArenaGrid } from './SimpleReadingArenaGrid';
import { SimpleArticleReader } from './SimpleArticleReader';
import { ArticlePdfTemplateModal } from './ArticlePdfTemplateModal';

interface StandaloneReadingArenaProps {
  orgId: string;
  initialPubKey?: string | null;
  initialShelf?: 'archive' | 'issues' | 'outreach' | 'offline';
}

export const StandaloneReadingArena: React.FC<StandaloneReadingArenaProps> = ({
  orgId,
  initialPubKey,
}) => {
  const [publications, setPublications] = useState<Publication[]>([]);
  const [customTypes, setCustomTypes] = useState<string[]>([]);
  const [orgMeta, setOrgMeta] = useState<{
    id: string;
    name: string;
    college_name?: string;
    logo?: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [activePub, setActivePub] = useState<Publication | null>(null);
  const [activeBody, setActiveBody] = useState<PublicationBody | null>(null);
  const [loadingBody, setLoadingBody] = useState(false);

  const [pdfPub, setPdfPub] = useState<Publication | null>(null);
  const [pdfBody, setPdfBody] = useState<PublicationBody | null>(null);
  const [copiedArenaLink, setCopiedArenaLink] = useState(false);

  const loadArena = useCallback(async () => {
    setLoading(true);
    try {
      const data = await simplePublicationsService.fetchSimpleArena(orgId);
      setPublications(data.publications);
      setCustomTypes(data.customTypes);
      setOrgMeta(data.orgMeta);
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
    setActiveBody(null);
    setLoadingBody(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('pub', pub.slug || pub.id);
      window.history.replaceState({}, '', url.toString());
    }
    try {
      const body = await simplePublicationsService.fetchArticleBody(pub);
      setActiveBody(body);
    } finally {
      setLoadingBody(false);
    }
  }, []);

  const handleBackToArena = useCallback(() => {
    setActivePub(null);
    setActiveBody(null);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('pub');
      window.history.replaceState({}, '', url.toString());
    }
  }, []);

  // Automatically jump directly into the requested article if ?pub= is present
  useEffect(() => {
    if (!initialPubKey || !publications.length || activePub) return;
    const matched = publications.find(
      (p) => p.slug === initialPubKey || p.id === initialPubKey
    );
    if (matched) openArticle(matched);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPubKey, publications.length]);

  const openPdf = async (pub: Publication) => {
    setPdfPub(pub);
    setPdfBody(activePub?.id === pub.id ? activeBody : null);
    const body = await simplePublicationsService.fetchArticleBody(pub);
    setPdfBody(body);
  };

  const handleLikeChange = useCallback((pubId: string, newCount: number) => {
    setPublications((prev) =>
      prev.map((p) => (p.id === pubId ? { ...p, appreciationsCount: newCount } : p))
    );
    setActivePub((prev) =>
      prev && prev.id === pubId ? { ...prev, appreciationsCount: newCount } : prev
    );
    setPdfPub((prev) =>
      prev && prev.id === pubId ? { ...prev, appreciationsCount: newCount } : prev
    );
  }, []);

  const org: Organization = useMemo(
    () =>
      ({
        id: orgMeta?.id || orgId,
        name: orgMeta?.name || 'Publications Reading Arena',
        college_name: orgMeta?.college_name || '',
        logo: orgMeta?.logo || '',
        motto: '',
        mission: '',
        academic_year: String(new Date().getFullYear()),
        created_at: '',
        updated_at: '',
      } as Organization),
    [orgMeta, orgId]
  );

  const arenaUrl = buildReadingArenaUrl(orgId);

  return (
    <div className="min-h-screen bg-[#FAF7F0] text-slate-900">
      {/* Clean Public Masthead */}
      <header className="bg-white border-b border-stone-200 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={handleBackToArena}
            className="flex items-center gap-2.5 text-left min-w-0 cursor-pointer"
          >
            <div className="w-8 h-8 rounded-lg bg-[#0B7A5A] text-white flex items-center justify-center shrink-0">
              <BookOpen className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="font-editorial-display text-lg text-slate-900 leading-none truncate">
                {org.name}
              </p>
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#0B7A5A] mt-0.5">
                Reading Arena
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(arenaUrl).then(() => {
                setCopiedArenaLink(true);
                setTimeout(() => setCopiedArenaLink(false), 2000);
              });
            }}
            className="px-3 py-1.5 rounded-lg border border-stone-300 bg-white hover:border-[#0B7A5A] text-xs font-semibold text-slate-700 hover:text-[#0B7A5A] inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
          >
            {copiedArenaLink ? <Check className="w-3.5 h-3.5 text-[#0B7A5A]" /> : <Share2 className="w-3.5 h-3.5" />}
            <span>{copiedArenaLink ? 'Copied' : 'Share Arena'}</span>
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
        {error ? (
          <div className="max-w-md mx-auto bg-white border border-stone-200 rounded-2xl p-8 text-center space-y-2">
            <h2 className="font-editorial-display text-2xl text-slate-900">Reading Arena unavailable</h2>
            <p className="text-xs text-slate-600">{error}</p>
          </div>
        ) : activePub ? (
          <div className="bg-white border border-stone-200 rounded-2xl p-5 sm:p-10">
            <SimpleArticleReader
              publication={activePub}
              body={activeBody}
              loadingBody={loadingBody}
              org={org}
              isAdmin={false}
              onBack={handleBackToArena}
              onOpenPdf={openPdf}
              onLikeChange={handleLikeChange}
            />
          </div>
        ) : (
          <div className="space-y-8">
            <div className="space-y-1.5">
              <h1 className="font-editorial-display text-3xl sm:text-5xl text-slate-900 tracking-tight">
                Published Writings
              </h1>
              <p className="text-sm text-slate-600 max-w-2xl">
                Read any article directly, download a well-structured PDF copy, leave a like, or share a comment with the author.
              </p>
            </div>

            <SimpleReadingArenaGrid
              publications={publications}
              customTypes={customTypes}
              loading={loading}
              isAdmin={false}
              onRead={openArticle}
              onOpenPdf={openPdf}
              onLikeChange={handleLikeChange}
            />
          </div>
        )}
      </main>

      {pdfPub && (
        <ArticlePdfTemplateModal
          isOpen={Boolean(pdfPub)}
          publication={pdfPub}
          body={pdfBody}
          org={org}
          onClose={() => {
            setPdfPub(null);
            setPdfBody(null);
          }}
        />
      )}
    </div>
  );
};
