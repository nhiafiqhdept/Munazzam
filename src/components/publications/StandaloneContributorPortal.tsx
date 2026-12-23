import React, { useEffect, useState } from 'react';
import { BookOpen, AlertCircle, PenTool } from 'lucide-react';
import { publicationsService, PublicPortalPayload } from '../../services/publicationsService';
import { WriterStudioModal } from './WriterStudioModal';

interface StandaloneContributorPortalProps {
  token: string;
}

export const StandaloneContributorPortal: React.FC<StandaloneContributorPortalProps> = ({ token }) => {
  const [payload, setPayload] = useState<PublicPortalPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [studioOpen, setStudioOpen] = useState(true);

  useEffect(() => {
    setLoading(true);
    publicationsService
      .fetchPublicPortal(token)
      .then((data) => {
        setPayload(data);
        setError('');
      })
      .catch((err: any) => {
        setError(err.message || 'This contributor portal link is invalid or expired.');
      })
      .finally(() => setLoading(false));
  }, [token]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF7F0] flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="w-7 h-7 border-2 border-[#0B7A5A] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs text-slate-600">Opening contributor submission desk...</p>
        </div>
      </div>
    );
  }

  if (error || !payload) {
    return (
      <div className="min-h-screen bg-[#FAF7F0] flex items-center justify-center p-6">
        <div className="bg-white border border-stone-200 rounded-2xl p-8 max-w-md w-full text-center space-y-4">
          <AlertCircle className="w-10 h-10 text-rose-600 mx-auto" />
          <h1 className="font-editorial-display text-2xl text-slate-900">Portal Unavailable</h1>
          <p className="text-xs text-slate-600 leading-relaxed">{error || 'Unable to load portal.'}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF7F0] px-4 py-10 flex flex-col items-center justify-center text-center space-y-5">
      <div className="space-y-2 max-w-lg">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#0B7A5A] inline-flex items-center gap-1.5">
          <BookOpen className="w-3.5 h-3.5" /> {payload.org.name}
        </p>
        <h1 className="font-editorial-display text-4xl text-slate-900">
          Contributor Submission Desk
        </h1>
        <p className="font-editorial-body text-sm text-slate-600">
          Submit essays, research papers, multilingual reflections, or outreach reports directly to the editorial board without creating an account.
        </p>
      </div>

      <button
        type="button"
        onClick={() => setStudioOpen(true)}
        className="px-6 py-3 bg-[#0B7A5A] hover:bg-[#096449] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-2 cursor-pointer"
      >
        <PenTool className="w-4 h-4" />
        Open Submission Form
      </button>

      <WriterStudioModal
        isOpen={studioOpen}
        orgId={payload.org.id}
        orgName={payload.org.name}
        categories={payload.categories}
        cfps={payload.cfps}
        programs={payload.programs}
        portalToken={token}
        onClose={() => setStudioOpen(false)}
      />
    </div>
  );
};
