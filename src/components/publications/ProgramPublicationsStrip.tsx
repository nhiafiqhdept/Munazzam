import React, { useEffect, useState } from 'react';
import { BookOpen, ArrowUpRight, PenTool } from 'lucide-react';
import { Publication } from '../../types';
import { publicationsService } from '../../services/publicationsService';
import { PUBLICATION_FORMAT_LABELS, formatEditorialDate } from '../../utils/publicationUtils';
import { useApp } from '../../context/AppContext';

interface ProgramPublicationsStripProps {
  orgId: string;
  programId: string;
  isAdmin: boolean;
}

export const ProgramPublicationsStrip: React.FC<ProgramPublicationsStripProps> = ({
  orgId,
  programId,
  isAdmin,
}) => {
  const { setActiveTab } = useApp();
  const [linked, setLinked] = useState<Publication[]>([]);

  useEffect(() => {
    if (!orgId || !programId) return;
    publicationsService
      .fetchWorkspace(orgId, 'public')
      .then((ws) => {
        setLinked(ws.publications.filter((p) => p.programId === programId));
      })
      .catch(() => {});
  }, [orgId, programId]);

  const handleOpenArticle = (pub: Publication) => {
    const url = new URL(window.location.href);
    url.searchParams.set('tab', 'publications');
    url.searchParams.set('pub', pub.slug || pub.id);
    window.history.replaceState({}, '', url.toString());
    setActiveTab('publications');
  };

  const handleDraftCoverage = () => {
    const url = new URL(window.location.href);
    url.searchParams.set('tab', 'publications');
    url.searchParams.set('pub_program', programId);
    window.history.replaceState({}, '', url.toString());
    setActiveTab('publications');
  };

  if (linked.length === 0 && !isAdmin) return null;

  return (
    <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4 mx-1">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-[#0B7A5A]" />
          <h3 className="text-sm sm:text-base font-bold text-slate-900 font-heading">
            Published Stories &amp; Outreach Coverage
          </h3>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={handleDraftCoverage}
            className="px-3 py-1.5 bg-[#0B7A5A] hover:bg-[#096449] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
          >
            <PenTool className="w-3.5 h-3.5" />
            <span>Write Outreach Report</span>
          </button>
        )}
      </div>

      {linked.length === 0 ? (
        <p className="text-xs text-slate-500">
          No published reports or essays are linked to this program yet.
        </p>
      ) : (
        <div className="divide-y divide-slate-100">
          {linked.map((pub) => (
            <button
              key={pub.id}
              type="button"
              onClick={() => handleOpenArticle(pub)}
              className="w-full py-3 text-left flex items-center justify-between gap-3 group cursor-pointer"
            >
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900 group-hover:text-[#0B7A5A] truncate">
                  {pub.title}
                </div>
                <div className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                  {PUBLICATION_FORMAT_LABELS[pub.format]} · {pub.authorDisplayNames?.join(', ') || 'Editorial Board'} · {formatEditorialDate(pub.publishedAt || pub.createdAt)}
                </div>
              </div>
              <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-[#0B7A5A] shrink-0" />
            </button>
          ))}
        </div>
      )}
    </section>
  );
};
