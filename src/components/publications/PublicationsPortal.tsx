import React, { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  PenTool,
  Share2,
  Check,
  ExternalLink,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Publication, PublicationBody } from '../../types';
import { buildReadingArenaUrl } from '../../utils/publicationUtils';
import { simplePublicationsService } from '../../services/simplePublicationsService';
import { SimpleReadingArenaGrid } from './SimpleReadingArenaGrid';
import { SimplePublishForm } from './SimplePublishForm';
import { SimpleArticleReader } from './SimpleArticleReader';
import { ArticlePdfTemplateModal } from './ArticlePdfTemplateModal';

export const PublicationsPortal: React.FC = () => {
  const { currentOrg, isPublicView, user } = useApp();
  const orgId = currentOrg?.id || '';
  const isAdmin = !isPublicView && Boolean(user);

  const [tab, setTab] = useState<'arena' | 'publish'>('arena');
  const [publications, setPublications] = useState<Publication[]>([]);
  const [customTypes, setCustomTypes] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedArena, setCopiedArena] = useState(false);

  // Active reading view
  const [activePub, setActivePub] = useState<Publication | null>(null);
  const [activeBody, setActiveBody] = useState<PublicationBody | null>(null);
  const [loadingBody, setLoadingBody] = useState(false);

  // Editing state inside Publish tab
  const [editingPub, setEditingPub] = useState<Publication | null>(null);
  const [editingBody, setEditingBody] = useState<PublicationBody | null>(null);

  // PDF template modal
  const [pdfPub, setPdfPub] = useState<Publication | null>(null);
  const [pdfBody, setPdfBody] = useState<PublicationBody | null>(null);

  // Inline delete confirmation
  const [pendingDelete, setPendingDelete] = useState<Publication | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const loadArena = useCallback(async () => {
    if (!orgId) return;
    setLoading(true);
    try {
      const data = await simplePublicationsService.fetchSimpleArena(orgId);
      setPublications(data.publications);
      setCustomTypes(data.customTypes);
    } finally {
      setLoading(false);
    }
  }, [orgId]);

  useEffect(() => {
    loadArena();
  }, [loadArena]);

  const handleReadArticle = async (pub: Publication, knownBody?: PublicationBody | null) => {
    setActivePub(pub);
    setActiveBody(knownBody || null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (knownBody) return;
    setLoadingBody(true);
    try {
      const body = await simplePublicationsService.fetchArticleBody(pub);
      setActiveBody(body);
    } finally {
      setLoadingBody(false);
    }
  };

  const handleOpenPdf = async (pub: Publication, knownBody?: PublicationBody | null) => {
    setPdfPub(pub);
    setPdfBody(knownBody || (activePub?.id === pub.id ? activeBody : null));
    if (knownBody) return;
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

  const handleEdit = async (pub: Publication) => {
    setActivePub(null);
    setEditingPub(pub);
    setTab('publish');
    const body = await simplePublicationsService.fetchArticleBody(pub);
    setEditingBody(body);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await simplePublicationsService.deleteWriting(pendingDelete);
      setPublications((prev) => prev.filter((p) => p.id !== pendingDelete.id));
      if (activePub?.id === pendingDelete.id) {
        setActivePub(null);
        setActiveBody(null);
      }
      if (editingPub?.id === pendingDelete.id) {
        setEditingPub(null);
        setEditingBody(null);
      }
      setPendingDelete(null);
    } catch (err: any) {
      setDeleteError(err?.message || 'Could not delete writing.');
    } finally {
      setDeleting(false);
    }
  };

  const handlePublished = (result: {
    publication: Publication;
    body: PublicationBody;
    customTypes: string[];
  }) => {
    setCustomTypes(result.customTypes);
    setPublications((prev) => {
      const exists = prev.some((p) => p.id === result.publication.id);
      if (exists) {
        return prev.map((p) => (p.id === result.publication.id ? result.publication : p));
      }
      return [result.publication, ...prev];
    });
    if (editingPub?.id === result.publication.id) {
      setEditingPub(null);
      setEditingBody(null);
    }
  };

  if (!currentOrg) {
    return (
      <div className="py-20 text-center text-sm text-slate-500">
        Select an organization to open Publications.
      </div>
    );
  }

  const publicArenaUrl = buildReadingArenaUrl(currentOrg.id);

  return (
    <div className="max-w-6xl mx-auto px-3 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-stone-200">
        <div className="space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#0B7A5A] inline-flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5" />
            <span>{currentOrg.name}</span>
          </p>
          <h1 className="font-editorial-display text-3xl sm:text-4xl text-slate-900 tracking-tight leading-tight">
            Publications
          </h1>
          <p className="text-xs sm:text-sm text-slate-600">
            Publish edited writings directly and share a clean public Reading Arena with designed PDF downloads.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(publicArenaUrl).then(() => {
                setCopiedArena(true);
                setTimeout(() => setCopiedArena(false), 2000);
              });
            }}
            className="px-3.5 py-2 bg-white hover:border-[#0B7A5A] border border-stone-300 text-slate-700 hover:text-[#0B7A5A] text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            {copiedArena ? <Check className="w-3.5 h-3.5 text-[#0B7A5A]" /> : <Share2 className="w-3.5 h-3.5" />}
            <span>{copiedArena ? 'Public Link Copied' : 'Public Arena Link'}</span>
          </button>

          <a
            href={publicArenaUrl}
            target="_blank"
            rel="noreferrer"
            title="Open Public Reading Arena in a new tab"
            className="p-2 bg-white hover:border-[#0B7A5A] border border-stone-300 text-slate-700 hover:text-[#0B7A5A] rounded-lg inline-flex items-center justify-center transition-colors"
            aria-label="Open Public Reading Arena"
          >
            <ExternalLink className="w-4 h-4" />
          </a>
        </div>
      </header>

      {/* Two Sub-Sections Only: Reading Arena & Publish */}
      {isAdmin && (
        <nav className="flex items-center gap-2" aria-label="Publications sections">
          <button
            type="button"
            onClick={() => {
              setTab('arena');
              setActivePub(null);
            }}
            className={`px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors border ${
              tab === 'arena'
                ? 'bg-[#0B7A5A] border-[#0B7A5A] text-white'
                : 'bg-white border-stone-300 text-slate-700 hover:border-[#0B7A5A] hover:text-[#0B7A5A]'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Reading Arena</span>
            <span
              className={`ml-1 text-[11px] ${
                tab === 'arena' ? 'text-emerald-100' : 'text-slate-400'
              }`}
            >
              ({publications.length})
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActivePub(null);
              setTab('publish');
            }}
            className={`px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors border ${
              tab === 'publish'
                ? 'bg-[#0B7A5A] border-[#0B7A5A] text-white'
                : 'bg-white border-stone-300 text-slate-700 hover:border-[#0B7A5A] hover:text-[#0B7A5A]'
            }`}
          >
            <PenTool className="w-3.5 h-3.5" />
            <span>{editingPub ? 'Edit Writing' : 'Publish'}</span>
          </button>
        </nav>
      )}

      {/* Main Content */}
      {activePub ? (
        <SimpleArticleReader
          publication={activePub}
          body={activeBody}
          loadingBody={loadingBody}
          org={currentOrg}
          isAdmin={isAdmin}
          onBack={() => {
            setActivePub(null);
            setActiveBody(null);
          }}
          onOpenPdf={(pub) => handleOpenPdf(pub, activePub.id === pub.id ? activeBody : null)}
          onLikeChange={handleLikeChange}
          onEdit={isAdmin ? handleEdit : undefined}
          onDelete={isAdmin ? (pub) => { setDeleteError(''); setPendingDelete(pub); } : undefined}
        />
      ) : tab === 'publish' && isAdmin ? (
        <SimplePublishForm
          orgId={currentOrg.id}
          customTypes={customTypes}
          editingPub={editingPub}
          editingBody={editingBody}
          onCancelEdit={() => {
            setEditingPub(null);
            setEditingBody(null);
          }}
          onPublished={handlePublished}
          onOpenArticle={(pub, body) => {
            setTab('arena');
            handleReadArticle(pub, body);
          }}
          onOpenPdf={(pub, body) => handleOpenPdf(pub, body)}
        />
      ) : (
        <SimpleReadingArenaGrid
          publications={publications}
          customTypes={customTypes}
          loading={loading}
          isAdmin={isAdmin}
          onRead={(pub) => handleReadArticle(pub)}
          onOpenPdf={(pub) => handleOpenPdf(pub)}
          onLikeChange={handleLikeChange}
          onEdit={isAdmin ? handleEdit : undefined}
          onDelete={isAdmin ? (pub) => { setDeleteError(''); setPendingDelete(pub); } : undefined}
          emptyActionLabel={isAdmin ? 'Publish First Writing' : undefined}
          onEmptyAction={isAdmin ? () => setTab('publish') : undefined}
        />
      )}

      {/* Delete Confirmation Modal */}
      {pendingDelete && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-stone-200 max-w-sm w-full p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-lg bg-rose-50 text-rose-600 shrink-0">
                <Trash2 className="w-4 h-4" />
              </div>
              <div className="space-y-1">
                <h3 className="font-editorial-display text-xl text-slate-900">Delete this writing?</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  “{pendingDelete.title}” will be removed permanently from the Reading Arena.
                </p>
              </div>
            </div>
            {deleteError && (
              <p className="text-xs font-medium text-rose-700">{deleteError}</p>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setPendingDelete(null)}
                className="px-3.5 py-2 border border-stone-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-stone-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="px-3.5 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white rounded-lg text-xs font-semibold cursor-pointer"
              >
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Designed PDF Template Modal */}
      {pdfPub && (
        <ArticlePdfTemplateModal
          isOpen={Boolean(pdfPub)}
          publication={pdfPub}
          body={pdfBody}
          org={currentOrg}
          onClose={() => {
            setPdfPub(null);
            setPdfBody(null);
          }}
        />
      )}
    </div>
  );
};
