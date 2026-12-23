import React, { useEffect, useState } from 'react';
import { ShieldCheck, CheckCircle2, AlertCircle, BookOpen } from 'lucide-react';
import { publicationsService, PublicReviewPayload } from '../../services/publicationsService';
import {
  PUBLICATION_FORMAT_LABELS,
  detectTextDirection,
  parseSafeMarkdown,
} from '../../utils/publicationUtils';

interface PublicFacultyReviewViewProps {
  token: string;
}

export const PublicFacultyReviewView: React.FC<PublicFacultyReviewViewProps> = ({ token }) => {
  const [payload, setPayload] = useState<PublicReviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reviewerName, setReviewerName] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [doneStatus, setDoneStatus] = useState('');

  useEffect(() => {
    setLoading(true);
    publicationsService
      .fetchPublicReview(token)
      .then((data) => {
        setPayload(data);
        setReviewerName(data.reviewerName || '');
        setError('');
      })
      .catch((err: any) => {
        setError(err.message || 'This review link is invalid, expired, or has been revoked.');
      })
      .finally(() => setLoading(false));
  }, [token]);

  const handleSubmit = async (selected: 'endorse' | 'revisions' | 'reject') => {
    if (!reviewerName.trim()) {
      setError('Please enter your name before submitting your review.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await publicationsService.submitPublicReviewAction(token, {
        decision: selected,
        notes: notes.trim(),
        reviewerName: reviewerName.trim(),
      });
      setDoneStatus(
        selected === 'endorse'
          ? 'Manuscript Endorsed for Publication'
          : selected === 'revisions'
          ? 'Revisions Requested'
          : 'Manuscript Declined'
      );
    } catch (err: any) {
      setError(err.message || 'Could not submit review decision.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF7F0] flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="w-7 h-7 border-2 border-[#0B7A5A] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs text-slate-600">Loading manuscript for review...</p>
        </div>
      </div>
    );
  }

  if (!payload) {
    return (
      <div className="min-h-screen bg-[#FAF7F0] flex items-center justify-center p-6">
        <div className="bg-white border border-stone-200 rounded-2xl p-8 max-w-md w-full text-center space-y-3">
          <AlertCircle className="w-10 h-10 text-rose-600 mx-auto" />
          <h1 className="font-editorial-display text-2xl text-slate-900">Review Link Unavailable</h1>
          <p className="text-xs text-slate-600">{error || 'Unable to load review dossier.'}</p>
        </div>
      </div>
    );
  }

  if (doneStatus) {
    return (
      <div className="min-h-screen bg-[#FAF7F0] flex items-center justify-center p-6">
        <div className="bg-white border border-stone-200 rounded-2xl p-8 max-w-md w-full text-center space-y-4">
          <CheckCircle2 className="w-12 h-12 text-[#0B7A5A] mx-auto" />
          <h1 className="font-editorial-display text-3xl text-slate-900">Review Recorded</h1>
          <p className="text-sm text-slate-700 font-medium">{doneStatus}</p>
          <p className="text-xs text-slate-500">
            Thank you, {reviewerName}. Your editorial recommendation has been logged for {payload.org.name}.
          </p>
        </div>
      </div>
    );
  }

  const markdownText = payload.body?.markdownContent || payload.publication.deck || '';
  const dir = detectTextDirection(payload.publication.title, payload.publication.language);
  const blocks = parseSafeMarkdown(markdownText);

  return (
    <div className="min-h-screen bg-[#FAF7F0] py-8 px-4 sm:px-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <header className="border-b border-stone-200 pb-4 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#0B7A5A] inline-flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5" /> {payload.org.name} · Peer Review Portal
            </p>
            <h1 className="font-editorial-display text-3xl text-slate-900 mt-1">
              Faculty Manuscript Review
            </h1>
          </div>
          {payload.publication.isAnonymousReview && (
            <span className="text-xs font-semibold text-slate-600 inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#0B7A5A]" /> Double-Blind Review Active
            </span>
          )}
        </header>

        {error && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800 font-medium">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <article className="lg:col-span-8 bg-white border border-stone-200 rounded-2xl p-6 sm:p-10 space-y-5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {PUBLICATION_FORMAT_LABELS[payload.publication.format]} · {payload.publication.language}
            </div>
            <h2
              dir={dir}
              className={`text-3xl text-slate-900 leading-tight ${
                payload.publication.language === 'Arabic' ? 'font-editorial-rtl-ar font-bold' : 'font-editorial-display'
              }`}
            >
              {payload.publication.title}
            </h2>
            <p className="text-xs text-slate-500">
              Author: <strong>{payload.publication.authorDisplayNames?.join(', ') || 'Contributor'}</strong>
            </p>
            <p className="font-editorial-body text-sm italic text-slate-600 border-y border-stone-200 py-3">
              {payload.publication.deck}
            </p>
            <div dir={dir} className="font-editorial-body text-base leading-[1.82] space-y-4 text-slate-900">
              {blocks.map((b, i) => {
                if (b.type === 'h2') return <h3 key={i} className="font-editorial-display text-2xl pt-2">{b.text}</h3>;
                if (b.type === 'h3') return <h4 key={i} className="font-editorial-display text-xl pt-1">{b.text}</h4>;
                if (b.type === 'blockquote' || b.type === 'pullquote') return <blockquote key={i} className="pl-4 border-l border-stone-300 italic">{b.text}</blockquote>;
                if (b.type === 'rtl_block') return <p key={i} dir="rtl" className="font-editorial-rtl-ar text-right text-lg">{b.text}</p>;
                if (b.type === 'ul') return <ul key={i} className="list-disc ps-5">{b.items.map((x, j) => <li key={j}>{x}</li>)}</ul>;
                if (b.type === 'ol') return <ol key={i} className="list-decimal ps-5">{b.items.map((x, j) => <li key={j}>{x}</li>)}</ol>;
                if (b.type === 'hr') return <hr key={i} className="border-stone-200" />;
                if (b.type === 'figure') return <img key={i} src={b.url} alt={b.alt} className="rounded-lg max-h-64" />;
                return <p key={i}>{b.text}</p>;
              })}
            </div>
          </article>

          <aside className="lg:col-span-4 bg-white border border-stone-200 rounded-2xl p-6 space-y-4 lg:sticky lg:top-6">
            <h3 className="font-editorial-display text-xl text-slate-900">Your Evaluation</h3>
            <input
              type="text"
              required
              value={reviewerName}
              onChange={(e) => setReviewerName(e.target.value)}
              placeholder="Reviewer full name *"
              className="w-full px-3 py-2 border border-stone-300 rounded-lg text-xs"
            />
            <textarea
              rows={5}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Comments for the editorial board and author..."
              className="w-full px-3 py-2 border border-stone-300 rounded-lg text-xs"
            />
            <div className="space-y-2 pt-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleSubmit('endorse')}
                className="w-full py-2.5 bg-[#0B7A5A] hover:bg-[#096449] text-white text-xs font-semibold rounded-lg cursor-pointer disabled:opacity-60"
              >
                Endorse for Publication
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleSubmit('revisions')}
                className="w-full py-2.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-semibold rounded-lg cursor-pointer disabled:opacity-60"
              >
                Request Revisions
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleSubmit('reject')}
                className="w-full py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 text-xs font-semibold rounded-lg cursor-pointer disabled:opacity-60"
              >
                Decline Manuscript
              </button>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};
