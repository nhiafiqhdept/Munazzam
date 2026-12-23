import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Heart,
  FileDown,
  Link2,
  Check,
  MessageSquare,
  Send,
  Trash2,
  Pencil,
  Clock,
  Calendar,
  ExternalLink,
  User,
} from 'lucide-react';
import { Organization, Publication, PublicationBody, PublicationComment } from '../../types';
import {
  buildReadingArenaUrl,
  detectTextDirection,
  formatEditorialDate,
  getPublicationFormatLabel,
  parseSafeMarkdown,
  sanitizeSafeUrl,
} from '../../utils/publicationUtils';
import {
  getLikedPublicationIds,
  simplePublicationsService,
} from '../../services/simplePublicationsService';

interface SimpleArticleReaderProps {
  publication: Publication;
  body: PublicationBody | null;
  loadingBody?: boolean;
  org: Organization;
  isAdmin?: boolean;
  onBack: () => void;
  onOpenPdf: (pub: Publication) => void;
  onLikeChange: (pubId: string, newCount: number) => void;
  onEdit?: (pub: Publication) => void;
  onDelete?: (pub: Publication) => void;
}

export const SimpleArticleReader: React.FC<SimpleArticleReaderProps> = ({
  publication,
  body,
  loadingBody = false,
  org,
  isAdmin = false,
  onBack,
  onOpenPdf,
  onLikeChange,
  onEdit,
  onDelete,
}) => {
  const [liked, setLiked] = useState<boolean>(() =>
    getLikedPublicationIds().has(publication.id)
  );
  const [likeBusy, setLikeBusy] = useState(false);
  const [likeCount, setLikeCount] = useState<number>(
    Number(publication.appreciationsCount) || 0
  );
  const [copiedLink, setCopiedLink] = useState(false);

  const [comments, setComments] = useState<PublicationComment[]>([]);
  const [loadingComments, setLoadingComments] = useState(true);
  const [commentAuthor, setCommentAuthor] = useState('');
  const [commentBody, setCommentBody] = useState('');
  const [postingComment, setPostingComment] = useState(false);
  const [commentError, setCommentError] = useState('');
  const [commentSuccess, setCommentSuccess] = useState('');

  useEffect(() => {
    setLiked(getLikedPublicationIds().has(publication.id));
    setLikeCount(Number(publication.appreciationsCount) || 0);
  }, [publication.id, publication.appreciationsCount]);

  useEffect(() => {
    let cancelled = false;
    simplePublicationsService.recordView(publication);
    setLoadingComments(true);
    simplePublicationsService
      .fetchComments(publication)
      .then((list) => {
        if (!cancelled) setComments(list);
      })
      .finally(() => {
        if (!cancelled) setLoadingComments(false);
      });
    return () => {
      cancelled = true;
    };
  }, [publication.id]);

  const directUrl = useMemo(
    () =>
      buildReadingArenaUrl(publication.orgId, {
        pub: publication.slug || publication.id,
      }),
    [publication.orgId, publication.slug, publication.id]
  );

  const formatLabel = getPublicationFormatLabel(publication);
  const authorDisplay = publication.authorDisplayNames?.filter(Boolean).join(', ') || 'Author';
  const markdownText = body?.markdownContent || publication.deck || '';
  const isVerseOrDiary =
    publication.format === 'poetry' ||
    publication.format === 'diary' ||
    formatLabel.toLowerCase().includes('poem') ||
    formatLabel.toLowerCase().includes('diary');

  const dir = detectTextDirection(
    `${publication.title} ${markdownText.slice(0, 160)}`,
    publication.language
  );
  const blocks = useMemo(
    () =>
      parseSafeMarkdown(markdownText, {
        preserveLineBreaks: isVerseOrDiary,
      }),
    [markdownText, isVerseOrDiary]
  );

  const safeCover = sanitizeSafeUrl(publication.coverUrl);
  const safeExternalUrl = sanitizeSafeUrl(publication.externalUrl);

  const handleToggleLike = async () => {
    if (likeBusy) return;
    const nextLiked = !liked;
    const optimistic = Math.max(0, likeCount + (nextLiked ? 1 : -1));
    setLiked(nextLiked);
    setLikeCount(optimistic);
    onLikeChange(publication.id, optimistic);
    setLikeBusy(true);
    try {
      const serverCount = await simplePublicationsService.toggleLike(
        { ...publication, appreciationsCount: likeCount },
        nextLiked
      );
      setLikeCount(serverCount);
      onLikeChange(publication.id, serverCount);
    } catch {
      // revert on error
      setLiked(!nextLiked);
      setLikeCount(likeCount);
      onLikeChange(publication.id, likeCount);
    } finally {
      setLikeBusy(false);
    }
  };

  const handleCopyDirectLink = () => {
    navigator.clipboard?.writeText(directUrl).then(() => {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    });
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    setCommentError('');
    setCommentSuccess('');
    if (!commentAuthor.trim()) {
      setCommentError('Please enter your name.');
      return;
    }
    if (!commentBody.trim()) {
      setCommentError('Please enter your comment.');
      return;
    }
    setPostingComment(true);
    try {
      const created = await simplePublicationsService.addComment(
        publication,
        commentAuthor,
        commentBody
      );
      setComments((prev) => [...prev, created]);
      setCommentBody('');
      setCommentSuccess('Your comment has been posted.');
      setTimeout(() => setCommentSuccess(''), 3000);
    } catch (err: any) {
      setCommentError(err?.message || 'Could not post comment right now.');
    } finally {
      setPostingComment(false);
    }
  };

  const handleDeleteComment = async (cmt: PublicationComment) => {
    try {
      await simplePublicationsService.deleteComment(cmt);
      setComments((prev) => prev.filter((c) => c.id !== cmt.id));
    } catch (err: any) {
      setCommentError(err?.message || 'Could not remove comment.');
    }
  };

  const renderInline = (text: string) => {
    const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g);
    return parts.map((part, idx) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return <strong key={idx} className="font-semibold text-slate-900">{part.slice(2, -2)}</strong>;
      }
      if (part.startsWith('*') && part.endsWith('*')) {
        return <em key={idx} className="italic">{part.slice(1, -1)}</em>;
      }
      if (part.startsWith('`') && part.endsWith('`')) {
        return (
          <code key={idx} className="px-1.5 py-0.5 bg-stone-100 rounded text-[0.9em] font-mono">
            {part.slice(1, -1)}
          </code>
        );
      }
      return <React.Fragment key={idx}>{part}</React.Fragment>;
    });
  };

  return (
    <article className="max-w-3xl mx-auto pb-16">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-stone-200 mb-8">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-[#0B7A5A] cursor-pointer transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Reading Arena</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleToggleLike}
            disabled={likeBusy}
            className={`px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              liked
                ? 'bg-rose-50 border-rose-300 text-rose-700'
                : 'bg-white border-stone-300 text-slate-700 hover:border-rose-300 hover:text-rose-700'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${liked ? 'fill-rose-600 text-rose-600' : ''}`} />
            <span>{likeCount}</span>
          </button>

          <button
            type="button"
            onClick={handleCopyDirectLink}
            className="px-3 py-1.5 rounded-lg border border-stone-300 bg-white hover:border-[#0B7A5A] text-slate-700 hover:text-[#0B7A5A] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            {copiedLink ? <Check className="w-3.5 h-3.5 text-[#0B7A5A]" /> : <Link2 className="w-3.5 h-3.5" />}
            <span>{copiedLink ? 'Link Copied' : 'Direct Link'}</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenPdf(publication)}
            className="px-3.5 py-1.5 rounded-lg bg-[#0B7A5A] hover:bg-[#096449] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>Download PDF</span>
          </button>

          {isAdmin && onEdit && (
            <button
              type="button"
              onClick={() => onEdit(publication)}
              className="p-1.5 rounded-lg border border-stone-300 bg-white hover:border-[#0B7A5A] text-slate-600 hover:text-[#0B7A5A] cursor-pointer"
              title="Edit writing"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
          )}

          {isAdmin && onDelete && (
            <button
              type="button"
              onClick={() => onDelete(publication)}
              className="p-1.5 rounded-lg border border-stone-300 bg-white hover:border-rose-400 text-slate-600 hover:text-rose-600 cursor-pointer"
              title="Delete writing"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Article Header */}
      <header className="space-y-4 mb-8" dir={dir}>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0B7A5A]">
          <span>{formatLabel}</span>
          {publication.language && publication.language !== 'English' && (
            <>
              <span className="text-stone-300">·</span>
              <span className="text-slate-500">{publication.language}</span>
            </>
          )}
        </div>

        <h1 className="font-editorial-display text-3xl sm:text-5xl text-slate-900 leading-[1.12] tracking-tight">
          {publication.title}
        </h1>

        {publication.deck && publication.deck !== publication.title && (
          <p className="font-editorial-body text-base sm:text-lg text-slate-600 leading-relaxed">
            {publication.deck}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-3 border-t border-stone-200 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
            <User className="w-3.5 h-3.5 text-[#0B7A5A]" />
            <span>{authorDisplay}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-stone-400" />
            <span>{formatEditorialDate(publication.publishedAt || publication.createdAt)}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-stone-400" />
            <span>{Math.max(1, publication.readTimeMin || 2)} min read</span>
          </span>
          <span className="text-stone-400">{org.name}</span>
        </div>
      </header>

      {/* Cover Image */}
      {safeCover && (
        <figure className="mb-9">
          <img
            src={safeCover}
            alt={publication.title}
            className="w-full max-h-[460px] object-cover rounded-xl border border-stone-200"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).style.display = 'none';
            }}
          />
        </figure>
      )}

      {/* Body Content */}
      <div
        dir={dir}
        className={`font-editorial-body text-[17px] leading-[1.85] text-slate-800 space-y-5 ${
          isVerseOrDiary ? 'max-w-xl mx-auto text-center' : ''
        }`}
      >
        {loadingBody && !body ? (
          <div className="py-10 text-center text-sm text-slate-500">Loading writing...</div>
        ) : (
          blocks.map((block, idx) => {
            if (block.type === 'h2') {
              return (
                <h2
                  key={idx}
                  className="font-editorial-display text-2xl sm:text-3xl text-slate-900 pt-5 leading-snug"
                >
                  {block.text}
                </h2>
              );
            }
            if (block.type === 'h3') {
              return (
                <h3
                  key={idx}
                  className="font-editorial-display text-xl sm:text-2xl text-slate-900 pt-3 leading-snug"
                >
                  {block.text}
                </h3>
              );
            }
            if (block.type === 'blockquote' || block.type === 'pullquote') {
              return (
                <blockquote
                  key={idx}
                  className="my-6 py-4 px-5 border-y border-stone-200 font-editorial-display italic text-xl text-slate-800 text-center"
                >
                  “{renderInline(block.text || '')}”
                </blockquote>
              );
            }
            if (block.type === 'rtl_block') {
              return (
                <p
                  key={idx}
                  dir="rtl"
                  className="text-right text-lg leading-[2] py-3 px-4 bg-[#FAF7F0] rounded-lg border border-stone-200"
                >
                  {block.text}
                </p>
              );
            }
            if (block.type === 'figure') {
              const figUrl = sanitizeSafeUrl(block.url);
              if (!figUrl) return null;
              return (
                <figure key={idx} className="my-6 space-y-2 text-center">
                  <img
                    src={figUrl}
                    alt={block.alt || block.caption || 'Illustration'}
                    className="max-h-[420px] mx-auto rounded-xl border border-stone-200 object-contain"
                  />
                  {block.caption && (
                    <figcaption className="text-xs italic text-slate-500">{block.caption}</figcaption>
                  )}
                </figure>
              );
            }
            if (block.type === 'ul') {
              return (
                <ul key={idx} className="list-disc ps-6 space-y-1.5 text-start">
                  {(block.items || []).map((item, i) => (
                    <li key={i}>{renderInline(item)}</li>
                  ))}
                </ul>
              );
            }
            if (block.type === 'ol') {
              return (
                <ol key={idx} className="list-decimal ps-6 space-y-1.5 text-start">
                  {(block.items || []).map((item, i) => (
                    <li key={i}>{renderInline(item)}</li>
                  ))}
                </ol>
              );
            }
            if (block.type === 'hr') {
              return <hr key={idx} className="my-8 border-stone-200 w-24 mx-auto" />;
            }
            return (
              <p key={idx} className="whitespace-pre-line">
                {renderInline(block.text || '')}
              </p>
            );
          })
        )}

        {safeExternalUrl && (
          <div className="pt-4">
            <a
              href={safeExternalUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B7A5A] hover:underline"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Open linked document / source</span>
            </a>
          </div>
        )}
      </div>

      {/* Bottom Engagement Strip */}
      <div className="mt-12 pt-6 border-t border-stone-200 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleToggleLike}
            disabled={likeBusy}
            className={`px-4 py-2 rounded-lg border text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors ${
              liked
                ? 'bg-rose-50 border-rose-300 text-rose-700'
                : 'bg-white border-stone-300 text-slate-700 hover:border-rose-300 hover:text-rose-700'
            }`}
          >
            <Heart className={`w-4 h-4 ${liked ? 'fill-rose-600 text-rose-600' : ''}`} />
            <span>{liked ? 'Liked' : 'Like this writing'} ({likeCount})</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenPdf(publication)}
            className="px-4 py-2 rounded-lg bg-[#0B7A5A] hover:bg-[#096449] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
          >
            <FileDown className="w-4 h-4" />
            <span>Get Designed PDF</span>
          </button>
        </div>

        <button
          type="button"
          onClick={handleCopyDirectLink}
          className="px-3.5 py-2 rounded-lg border border-stone-300 bg-white hover:border-[#0B7A5A] text-xs font-semibold text-slate-700 hover:text-[#0B7A5A] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
        >
          {copiedLink ? <Check className="w-3.5 h-3.5 text-[#0B7A5A]" /> : <Link2 className="w-3.5 h-3.5" />}
          <span>{copiedLink ? 'Direct link copied' : 'Copy direct link'}</span>
        </button>
      </div>

      {/* Comments Section */}
      <section className="mt-12 pt-8 border-t border-stone-200 space-y-6">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-[#0B7A5A]" />
          <h2 className="font-editorial-display text-2xl text-slate-900">
            Comments <span className="text-base text-slate-400 font-sans">({comments.length})</span>
          </h2>
        </div>

        <form onSubmit={handlePostComment} className="bg-[#FAF7F0] border border-stone-200 rounded-xl p-4 sm:p-5 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">Your Name</label>
              <input
                type="text"
                value={commentAuthor}
                onChange={(e) => setCommentAuthor(e.target.value)}
                maxLength={80}
                placeholder="Enter your name"
                className="w-full px-3 py-2 bg-white border border-stone-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:border-[#0B7A5A]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">Comment</label>
            <textarea
              value={commentBody}
              onChange={(e) => setCommentBody(e.target.value)}
              maxLength={1000}
              rows={3}
              placeholder="Share your thoughts on this writing..."
              className="w-full px-3 py-2 bg-white border border-stone-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:border-[#0B7A5A] resize-y"
            />
          </div>

          {commentError && (
            <p className="text-xs font-medium text-rose-700">{commentError}</p>
          )}
          {commentSuccess && (
            <p className="text-xs font-medium text-[#0B7A5A]">{commentSuccess}</p>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={postingComment}
              className="px-4 py-2 bg-[#0B7A5A] hover:bg-[#096449] disabled:opacity-60 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{postingComment ? 'Posting...' : 'Post Comment'}</span>
            </button>
          </div>
        </form>

        {loadingComments ? (
          <p className="text-xs text-slate-500">Loading comments...</p>
        ) : comments.length === 0 ? (
          <p className="text-xs text-slate-500 py-4">No comments yet. Be the first to share a thought.</p>
        ) : (
          <div className="divide-y divide-stone-200 border-t border-stone-200">
            {comments.map((cmt) => (
              <div key={cmt.id} className="py-4 flex items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-slate-900">{cmt.authorName}</span>
                    <span className="text-[11px] text-slate-400">
                      {formatEditorialDate(cmt.createdAt)}
                    </span>
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap break-words">
                    {cmt.body}
                  </p>
                </div>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => handleDeleteComment(cmt)}
                    title="Delete comment"
                    className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </article>
  );
};
