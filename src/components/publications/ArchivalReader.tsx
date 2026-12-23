import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  Heart,
  Share2,
  Award,
  Volume2,
  Pause,
  Square,
  Copy,
  Check,
  ExternalLink,
  MessageSquare,
  FileText,
  X,
  Download,
} from 'lucide-react';
import {
  Organization,
  Publication,
  PublicationBody,
  PublicationAuthor,
  PublicationCategory,
  PublicationIssue,
  PublicationComment,
  PublicationSettings,
} from '../../types';
import {
  PUBLICATION_FORMAT_LABELS,
  formatStudentAgeBadge,
  formatEditorialDate,
  buildReadingArenaUrl,
  detectTextDirection,
  parseSafeMarkdown,
  buildCitation,
  CitationFormat,
  isArticleSavedOffline,
  saveArticleOffline,
  removeArticleOffline,
  generateQuoteCardDataUrl,
  downloadPublicationCertificatePdf,
  sanitizeSafeUrl,
} from '../../utils/publicationUtils';
import { publicationsService } from '../../services/publicationsService';
import { getFallbackCoverForFormat } from './pubMediaAssets';
import { ArticlePdfTemplateModal } from './ArticlePdfTemplateModal';

interface ArchivalReaderProps {
  publication: Publication;
  body: PublicationBody | null;
  author?: PublicationAuthor | null;
  category?: PublicationCategory | null;
  issue?: PublicationIssue | null;
  settings?: PublicationSettings | null;
  org: Organization;
  linkedProgramName?: string;
  onBack: () => void;
  onOpenProgram?: (programId: string) => void;
  onLiked?: (pubId: string, newCount: number) => void;
}

type PaperTheme = 'paper' | 'cream' | 'night';

export const ArchivalReader: React.FC<ArchivalReaderProps> = ({
  publication,
  body,
  author,
  category,
  issue,
  settings,
  org,
  linkedProgramName,
  onBack,
  onOpenProgram,
  onLiked,
}) => {
  const [paperTheme, setPaperTheme] = useState<PaperTheme>('cream');
  const [fontScale, setFontScale] = useState<number>(18);
  const [progress, setProgress] = useState<number>(0);
  const [savedOffline, setSavedOffline] = useState<boolean>(() => isArticleSavedOffline(publication.id));
  const [appreciationsCount, setAppreciationsCount] = useState<number>(publication.appreciationsCount || 0);
  const [appreciated, setAppreciated] = useState<boolean>(() => {
    try {
      return localStorage.getItem(`munazzam_pub_liked_${publication.id}`) === '1';
    } catch {
      return false;
    }
  });
  const [citationFmt, setCitationFmt] = useState<CitationFormat>('APA');
  const [copiedKey, setCopiedKey] = useState<string>('');
  const [comments, setComments] = useState<PublicationComment[]>([]);
  const [commentName, setCommentName] = useState('');
  const [commentText, setCommentText] = useState('');
  const [commentFeedback, setCommentFeedback] = useState('');
  const [isPostingComment, setIsPostingComment] = useState(false);

  // Audio Read-Aloud
  const [speechState, setSpeechState] = useState<'idle' | 'playing' | 'paused'>('idle');
  const [speechRate, setSpeechRate] = useState<number>(1);
  const speechSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  // Quote-to-Share & PDF Template Modals
  const [showQuoteModal, setShowQuoteModal] = useState(false);
  const [showPdfModal, setShowPdfModal] = useState(false);
  const [quoteText, setQuoteText] = useState(publication.deck || publication.title);
  const [quoteRatio, setQuoteRatio] = useState<'4:5' | '1:1'>('4:5');
  const [quoteTheme, setQuoteTheme] = useState<'emerald' | 'cream' | 'navy'>('cream');
  const authorDisplay = publication.authorDisplayNames?.join(', ') || author?.displayName || 'Editorial Board';

  const quoteDataUrl = useMemo(() => {
    if (!showQuoteModal) return '';
    return generateQuoteCardDataUrl({
      quote: quoteText,
      title: publication.title,
      authorName: authorDisplay,
      orgName: org.name,
      accessionId: publication.accessionId,
      aspect: quoteRatio,
      theme: quoteTheme,
    });
  }, [showQuoteModal, quoteText, quoteRatio, quoteTheme, publication.title, publication.accessionId, authorDisplay, org.name]);

  const articleRef = useRef<HTMLDivElement | null>(null);
  const markdownText = body?.markdownContent || publication.deck || '';

  const dir = detectTextDirection(`${publication.title} ${markdownText.slice(0, 200)}`, publication.language);
  const blocks = useMemo(() => parseSafeMarkdown(markdownText), [markdownText]);
  const toc = useMemo(() => blocks.filter((b) => b.type === 'h2' || b.type === 'h3'), [blocks]);

  useEffect(() => {
    if (publication.status === 'published') {
      publicationsService.recordView(publication.id).catch(() => {});
    }
    if (settings?.commentsEnabled) {
      publicationsService.fetchComments(publication.id).then(setComments);
    }
    return () => {
      if (speechSupported) window.speechSynthesis.cancel();
    };
  }, [publication.id, publication.status, settings?.commentsEnabled, speechSupported]);

  useEffect(() => {
    const handleScroll = () => {
      const el = articleRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const total = Math.max(1, el.offsetHeight - window.innerHeight * 0.5);
      const passed = Math.max(0, -rect.top);
      setProgress(Math.min(1, passed / total));
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handleToggleOffline = () => {
    if (savedOffline) {
      removeArticleOffline(publication.id);
      setSavedOffline(false);
    } else {
      const safeBody: PublicationBody = body || {
        publicationId: publication.id,
        orgId: publication.orgId,
        markdownContent: publication.deck || '',
        footnotes: [],
        pullQuotes: [],
        figureCaptions: [],
        updatedAt: new Date().toISOString(),
      };
      saveArticleOffline(publication, safeBody);
      setSavedOffline(true);
    }
  };

  const handleAppreciate = async () => {
    if (appreciated) return;
    const optimistic = appreciationsCount + 1;
    setAppreciationsCount(optimistic);
    setAppreciated(true);
    try {
      localStorage.setItem(`munazzam_pub_liked_${publication.id}`, '1');
    } catch {
      // ignore
    }
    try {
      const res = await publicationsService.appreciate(publication.id);
      const nextCount =
        typeof res?.appreciationsCount === 'number' ? res.appreciationsCount : optimistic;
      setAppreciationsCount(nextCount);
      onLiked?.(publication.id, nextCount);
    } catch {
      onLiked?.(publication.id, optimistic);
    }
  };

  const copyText = (key: string, text: string) => {
    navigator.clipboard?.writeText(text).then(() => {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(''), 1800);
    });
  };

  const handleSpeechToggle = () => {
    if (!speechSupported) return;
    if (speechState === 'playing') {
      window.speechSynthesis.pause();
      setSpeechState('paused');
      return;
    }
    if (speechState === 'paused') {
      window.speechSynthesis.resume();
      setSpeechState('playing');
      return;
    }
    window.speechSynthesis.cancel();
    const plain = `${publication.title}. ${markdownText}`
      .replace(/[#>*_`[\]()]/g, ' ')
      .replace(/:::rtl|:::/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const utterance = new SpeechSynthesisUtterance(plain);
    utterance.rate = speechRate;
    if (publication.language === 'Arabic') utterance.lang = 'ar';
    else if (publication.language === 'Urdu') utterance.lang = 'ur';
    else utterance.lang = 'en-US';
    utterance.onend = () => setSpeechState('idle');
    utterance.onerror = () => setSpeechState('idle');
    window.speechSynthesis.speak(utterance);
    setSpeechState('playing');
  };

  const handleSpeechStop = () => {
    if (!speechSupported) return;
    window.speechSynthesis.cancel();
    setSpeechState('idle');
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentName.trim() || !commentText.trim()) return;
    setIsPostingComment(true);
    setCommentFeedback('');
    try {
      await publicationsService.postComment({
        publicationId: publication.id,
        orgId: publication.orgId,
        authorName: commentName.trim(),
        body: commentText.trim(),
      });
      setCommentName('');
      setCommentText('');
      setCommentFeedback('Submitted for editorial moderation.');
    } catch (err: any) {
      setCommentFeedback(err.message || 'Unable to post comment right now.');
    } finally {
      setIsPostingComment(false);
    }
  };

  const shareUrl = buildReadingArenaUrl(publication.orgId, {
    pub: publication.slug || publication.id,
  });
  const citationText = buildCitation(publication, body, org.name, citationFmt, shareUrl);
  const safePdfUrl = sanitizeSafeUrl(publication.pdfUrl);

  const themeClasses =
    paperTheme === 'night'
      ? 'bg-slate-950 text-slate-100 border-slate-800'
      : paperTheme === 'cream'
      ? 'bg-[#FAF7F0] text-slate-900 border-stone-200'
      : 'bg-white text-slate-900 border-stone-200';
  const mutedText = paperTheme === 'night' ? 'text-slate-400' : 'text-slate-500';
  const ruleClass = paperTheme === 'night' ? 'border-slate-800' : 'border-stone-200';
  const dropCapClass =
    dir === 'rtl'
      ? ''
      : paperTheme === 'night'
      ? 'editorial-drop-cap-dark'
      : paperTheme === 'cream'
      ? 'editorial-drop-cap-cream'
      : 'editorial-drop-cap';

  const bodyFontClass =
    publication.language === 'Arabic'
      ? 'font-editorial-rtl-ar'
      : publication.language === 'Urdu'
      ? 'font-editorial-rtl-ur'
      : 'font-editorial-body';

  const headingFontClass =
    publication.language === 'Arabic'
      ? 'font-editorial-rtl-ar font-bold'
      : publication.language === 'Urdu'
      ? 'font-editorial-rtl-ur'
      : 'font-editorial-display';

  return (
    <div ref={articleRef} className={`rounded-2xl border overflow-hidden transition-colors ${themeClasses}`}>
      <div className="sticky top-0 z-30 h-0.5 bg-transparent w-full">
        <div
          className="h-full bg-[#0B7A5A] origin-left transition-transform duration-150"
          style={{ transform: `scaleX(${progress})` }}
        />
      </div>

      {/* Controls Bar */}
      <div className={`px-4 sm:px-8 py-3 border-b flex flex-wrap items-center justify-between gap-3 ${ruleClass}`}>
        <button
          type="button"
          onClick={onBack}
          className={`text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:text-[#0B7A5A] transition-colors ${mutedText}`}
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Publications</span>
        </button>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <div className={`inline-flex items-center rounded-lg border overflow-hidden text-[11px] font-medium ${ruleClass}`}>
            {(['paper', 'cream', 'night'] as PaperTheme[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setPaperTheme(t)}
                className={`px-2.5 py-1 capitalize cursor-pointer transition-colors ${
                  paperTheme === t
                    ? 'bg-[#0B7A5A] text-white'
                    : paperTheme === 'night'
                    ? 'text-slate-300 hover:bg-slate-800'
                    : 'text-slate-600 hover:bg-stone-100'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className={`inline-flex items-center rounded-lg border text-[11px] font-semibold ${ruleClass}`}>
            <button
              type="button"
              onClick={() => setFontScale((s) => Math.max(15, s - 2))}
              className="px-2 py-1 cursor-pointer hover:opacity-75"
              aria-label="Decrease font size"
            >
              A-
            </button>
            <button
              type="button"
              onClick={() => setFontScale((s) => Math.min(26, s + 2))}
              className={`px-2 py-1 border-l cursor-pointer hover:opacity-75 ${ruleClass}`}
              aria-label="Increase font size"
            >
              A+
            </button>
          </div>

          {speechSupported && (
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={handleSpeechToggle}
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${ruleClass}`}
              >
                {speechState === 'playing' ? <Pause className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                <span className="hidden sm:inline">{speechState === 'playing' ? 'Pause' : 'Listen'}</span>
              </button>
              {speechState !== 'idle' && (
                <>
                  <button
                    type="button"
                    onClick={() => setSpeechRate((r) => (r >= 1.5 ? 0.75 : Number((r + 0.25).toFixed(2))))}
                    className={`px-1.5 py-1 rounded border text-[10px] tabular-nums cursor-pointer ${ruleClass}`}
                  >
                    {speechRate}x
                  </button>
                  <button
                    type="button"
                    onClick={handleSpeechStop}
                    className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                    aria-label="Stop narration"
                  >
                    <Square className="w-3 h-3" />
                  </button>
                </>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => setShowPdfModal(true)}
            className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer hover:border-[#0B7A5A] hover:text-[#0B7A5A] ${ruleClass}`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">PDF Template</span>
          </button>

          <button
            type="button"
            onClick={handleToggleOffline}
            className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
              savedOffline ? 'border-[#0B7A5A] text-[#0B7A5A]' : ruleClass
            }`}
          >
            {savedOffline ? <BookmarkCheck className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{savedOffline ? 'Saved' : 'Save Offline'}</span>
          </button>
        </div>
      </div>

      {/* Article Header */}
      <header className="max-w-3xl mx-auto px-5 sm:px-8 pt-10 sm:pt-14 pb-8 text-center space-y-5">
        <div className={`text-[11px] font-semibold uppercase tracking-[0.16em] ${paperTheme === 'night' ? 'text-emerald-400' : 'text-[#0B7A5A]'}`}>
          {PUBLICATION_FORMAT_LABELS[publication.format]}
          {formatStudentAgeBadge(publication) ? ` · ${formatStudentAgeBadge(publication)}` : ''}
          {category || publication.categoryName ? ` · ${category?.name || publication.categoryName}` : ''}
          {issue ? ` · Vol. ${issue.volume}, No. ${issue.issueNumber}` : ''}
          {publication.accessionId ? ` · ${publication.accessionId}` : ''}
        </div>

        <h1 dir={dir} className={`text-3xl sm:text-5xl leading-[1.12] tracking-tight ${headingFontClass}`}>
          {publication.title}
        </h1>

        {publication.deck && (
          <p dir={dir} className={`text-base sm:text-xl leading-relaxed ${bodyFontClass} ${mutedText}`}>
            {publication.deck}
          </p>
        )}

        <div className={`text-xs sm:text-sm flex flex-wrap items-center justify-center gap-x-2 gap-y-1 pt-2 tabular-nums ${mutedText}`}>
          <span className={`font-semibold ${paperTheme === 'night' ? 'text-slate-100' : 'text-slate-900'}`}>
            {authorDisplay}
          </span>
          {author?.role && (
            <>
              <span>·</span>
              <span>{author.role}</span>
            </>
          )}
          <span>·</span>
          <span>{formatEditorialDate(publication.publishedAt || publication.createdAt)}</span>
          {publication.readTimeMin ? (
            <>
              <span>·</span>
              <span>{publication.readTimeMin} min read</span>
            </>
          ) : null}
          {publication.language !== 'English' && (
            <>
              <span>·</span>
              <span>{publication.language}</span>
            </>
          )}
        </div>
      </header>

      {/* Cover Image */}
      <figure className="max-w-4xl mx-auto px-5 sm:px-8 pb-10">
        <div className={`aspect-[16/9] rounded-xl overflow-hidden border ${ruleClass}`}>
          <img
            src={publication.coverUrl || getFallbackCoverForFormat(publication.format)}
            alt={publication.title}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
            onError={(e) => {
              (e.target as HTMLImageElement).src = getFallbackCoverForFormat(publication.format);
            }}
          />
        </div>
        {publication.coverCaption && (
          <figcaption className={`text-xs text-center mt-2 ${mutedText}`}>{publication.coverCaption}</figcaption>
        )}
      </figure>

      {/* Body + TOC */}
      <div className="max-w-5xl mx-auto px-5 sm:px-8 pb-12 grid grid-cols-1 lg:grid-cols-12 gap-10">
        {toc.length >= 2 && (
          <aside className="lg:col-span-3 order-2 lg:order-1">
            <div className={`lg:sticky lg:top-20 pt-4 lg:pt-0 border-t lg:border-t-0 ${ruleClass} space-y-2.5`}>
              <div className={`text-[11px] font-semibold uppercase tracking-[0.14em] ${mutedText}`}>
                Contents
              </div>
              <nav className="space-y-1.5">
                {toc.map((heading, idx) => (
                  <a
                    key={idx}
                    href={`#${heading.type === 'h2' || heading.type === 'h3' ? heading.id : `pub-sec-${idx}`}`}
                    className={`block text-xs leading-snug hover:text-[#0B7A5A] transition-colors ${
                      heading.type === 'h3' ? 'pl-3' : ''
                    } ${mutedText}`}
                  >
                    {heading.type === 'h2' || heading.type === 'h3' ? heading.text : ''}
                  </a>
                ))}
              </nav>
            </div>
          </aside>
        )}

        <article
          dir={dir}
          style={{ fontSize: `${fontScale}px` }}
          className={`${toc.length >= 2 ? 'lg:col-span-8' : 'lg:col-span-10 lg:col-start-2'} max-w-2xl mx-auto w-full order-1 lg:order-2 space-y-6 leading-[1.82] ${bodyFontClass}`}
        >
          {blocks.map((block, idx) => {
            if (block.type === 'h2') {
              return (
                <h2 key={idx} id={block.id} className={`text-2xl sm:text-3xl pt-4 leading-tight ${headingFontClass}`}>
                  {block.text}
                </h2>
              );
            }
            if (block.type === 'h3') {
              return (
                <h3 key={idx} id={block.id} className={`text-xl sm:text-2xl pt-2 leading-tight ${headingFontClass}`}>
                  {block.text}
                </h3>
              );
            }
            if (block.type === 'pullquote') {
              return (
                <figure key={idx} className={`my-8 py-6 border-y text-center space-y-3 ${ruleClass}`}>
                  <blockquote className={`text-xl sm:text-2xl leading-relaxed ${headingFontClass}`}>
                    “{block.text}”
                  </blockquote>
                  <button
                    type="button"
                    onClick={() => {
                      setQuoteText(block.text);
                      setShowQuoteModal(true);
                    }}
                    className={`text-[11px] font-sans font-semibold hover:text-[#0B7A5A] cursor-pointer inline-flex items-center gap-1 ${mutedText}`}
                  >
                    <Share2 className="w-3 h-3" /> Create quote card
                  </button>
                </figure>
              );
            }
            if (block.type === 'blockquote') {
              return (
                <blockquote
                  key={idx}
                  className={`pl-5 border-l italic ${ruleClass} ${paperTheme === 'night' ? 'text-slate-300' : 'text-slate-700'}`}
                >
                  {block.text}
                </blockquote>
              );
            }
            if (block.type === 'rtl_block') {
              return (
                <div
                  key={idx}
                  dir="rtl"
                  className={`py-5 px-6 rounded-xl border text-right text-xl leading-[2] font-editorial-rtl-ar ${
                    paperTheme === 'night' ? 'bg-slate-900 border-slate-800' : 'bg-white/70 border-stone-200'
                  }`}
                >
                  {block.text}
                </div>
              );
            }
            if (block.type === 'ul') {
              return (
                <ul key={idx} className="list-disc ps-6 space-y-2">
                  {block.items.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              );
            }
            if (block.type === 'ol') {
              return (
                <ol key={idx} className="list-decimal ps-6 space-y-2">
                  {block.items.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ol>
              );
            }
            if (block.type === 'figure') {
              return (
                <figure key={idx} className="my-6 space-y-2">
                  <img
                    src={block.url}
                    alt={block.alt}
                    referrerPolicy="no-referrer"
                    className={`w-full rounded-lg border ${ruleClass}`}
                  />
                  {block.caption && (
                    <figcaption className={`text-xs font-sans text-center ${mutedText}`}>
                      {block.caption}
                    </figcaption>
                  )}
                </figure>
              );
            }
            if (block.type === 'hr') {
              return <hr key={idx} className={`my-8 border-t ${ruleClass}`} />;
            }
            return (
              <p key={idx} className={idx === 0 ? dropCapClass : ''}>
                {block.text}
              </p>
            );
          })}

          {safePdfUrl && (
            <div className={`mt-8 p-4 rounded-xl border space-y-3 font-sans ${ruleClass}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold inline-flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-[#0B7A5A]" /> Attached Manuscript PDF
                </span>
                <a
                  href={safePdfUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs font-semibold text-[#0B7A5A] hover:underline inline-flex items-center gap-1"
                >
                  Open PDF <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
              <iframe
                src={safePdfUrl}
                title="Attached PDF document"
                className="w-full h-[460px] rounded-lg border border-stone-200 bg-white"
              />
            </div>
          )}

          {body?.footnotes && body.footnotes.length > 0 && (
            <section className={`mt-10 pt-6 border-t space-y-2 font-sans ${ruleClass}`}>
              <h3 className={`text-[11px] font-semibold uppercase tracking-[0.14em] ${mutedText}`}>
                Notes &amp; References
              </h3>
              <ol className={`list-decimal ps-5 space-y-1.5 text-xs leading-relaxed ${mutedText}`}>
                {body.footnotes.map((note) => (
                  <li key={note.id}>{note.text}</li>
                ))}
              </ol>
            </section>
          )}

          {publication.programId && onOpenProgram && (
            <div className={`mt-8 p-4 rounded-xl border flex items-center justify-between gap-3 font-sans ${ruleClass}`}>
              <div>
                <div className={`text-[11px] uppercase tracking-wider ${mutedText}`}>Related Campus Program</div>
                <div className="text-sm font-semibold">{linkedProgramName || 'View linked program dossier'}</div>
              </div>
              <button
                type="button"
                onClick={() => onOpenProgram(publication.programId!)}
                className="px-3 py-1.5 bg-[#0B7A5A] text-white text-xs font-semibold rounded-lg cursor-pointer shrink-0"
              >
                Open Program
              </button>
            </div>
          )}
        </article>
      </div>

      {/* Footer Actions */}
      <div className={`border-t px-5 sm:px-8 py-8 space-y-8 ${ruleClass}`}>
        <div className="max-w-3xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleAppreciate}
              className={`px-4 py-2 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors tabular-nums ${
                appreciated ? 'border-[#0B7A5A] bg-[#0B7A5A]/10 text-[#0B7A5A]' : ruleClass
              }`}
            >
              <Heart className={`w-4 h-4 ${appreciated ? 'fill-current' : ''}`} />
              <span>{appreciated ? 'Appreciated' : 'Appreciate'}</span>
              {appreciationsCount > 0 && <span>· {appreciationsCount}</span>}
            </button>

            <button
              type="button"
              onClick={() => {
                setQuoteText(publication.deck || publication.title);
                setShowQuoteModal(true);
              }}
              className={`px-4 py-2 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${ruleClass}`}
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Quote Card</span>
            </button>

            <button
              type="button"
              onClick={() => setShowPdfModal(true)}
              className="px-4 py-2 rounded-lg bg-[#0B7A5A] hover:bg-[#096449] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>PDF Template</span>
            </button>

            <button
              type="button"
              onClick={() => downloadPublicationCertificatePdf(publication, org, authorDisplay)}
              className={`px-4 py-2 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${ruleClass}`}
            >
              <Award className="w-3.5 h-3.5" />
              <span>Certificate PDF</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => copyText('link', shareUrl)}
            className="text-xs font-semibold text-[#0B7A5A] hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            {copiedKey === 'link' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedKey === 'link' ? 'Link Copied' : 'Copy Share Link'}</span>
          </button>
        </div>

        {/* Citations */}
        <div className={`max-w-3xl mx-auto p-5 rounded-xl border space-y-3 ${ruleClass}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className={`text-[11px] font-semibold uppercase tracking-[0.14em] ${mutedText}`}>
              Cite This Work
            </span>
            <div className="flex items-center gap-2">
              {(['APA', 'MLA', 'Chicago', 'BibTeX'] as CitationFormat[]).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setCitationFmt(fmt)}
                  className={`text-xs cursor-pointer ${
                    citationFmt === fmt ? 'font-bold text-[#0B7A5A] underline underline-offset-4' : mutedText
                  }`}
                >
                  {fmt}
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-start gap-3">
            <pre className={`flex-1 text-xs leading-relaxed whitespace-pre-wrap break-words font-mono p-3 rounded-lg border ${ruleClass}`}>
              {citationText}
            </pre>
            <button
              type="button"
              onClick={() => copyText('cite', citationText)}
              className="shrink-0 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
            >
              {copiedKey === 'cite' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedKey === 'cite' ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
        </div>

        {/* Optional Moderated Comments */}
        {settings?.commentsEnabled && (
          <div className="max-w-3xl mx-auto space-y-5">
            <h3 className="font-editorial-display text-2xl inline-flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-[#0B7A5A]" />
              Reader Responses ({comments.length})
            </h3>

            <form onSubmit={handlePostComment} className="space-y-3">
              <input
                type="text"
                required
                value={commentName}
                onChange={(e) => setCommentName(e.target.value)}
                placeholder="Your name"
                className={`w-full sm:w-1/2 px-3 py-2 text-xs rounded-lg border bg-transparent ${ruleClass}`}
              />
              <textarea
                rows={3}
                required
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Share a thoughtful academic response (reviewed by editors before appearing)."
                className={`w-full px-3 py-2 text-xs rounded-lg border bg-transparent ${ruleClass}`}
              />
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs text-[#0B7A5A]">{commentFeedback}</span>
                <button
                  type="submit"
                  disabled={isPostingComment}
                  className="px-4 py-2 bg-[#0B7A5A] text-white text-xs font-semibold rounded-lg cursor-pointer disabled:opacity-60"
                >
                  {isPostingComment ? 'Submitting...' : 'Submit Response'}
                </button>
              </div>
            </form>

            {comments.length > 0 && (
              <div className={`divide-y border-t ${ruleClass}`}>
                {comments.map((c) => (
                  <div key={c.id} className="py-4 space-y-1">
                    <div className="text-xs">
                      <span className="font-semibold">{c.authorName}</span>
                      <span className={mutedText}> · {formatEditorialDate(c.createdAt)}</span>
                    </div>
                    <p className={`text-sm leading-relaxed ${paperTheme === 'night' ? 'text-slate-300' : 'text-slate-700'}`}>
                      {c.body}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Quote-to-Share Modal */}
      {showQuoteModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
          onClick={() => setShowQuoteModal(false)}
        >
          <div
            className="bg-white text-slate-900 rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-stone-200 pb-3">
              <h3 className="font-editorial-display text-2xl">Quote-to-Share Card</h3>
              <button
                type="button"
                onClick={() => setShowQuoteModal(false)}
                className="p-2 rounded-lg hover:bg-stone-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
              <div className="space-y-3">
                <label className="block text-xs font-semibold text-slate-700">
                  Selected Excerpt
                  <textarea
                    rows={5}
                    value={quoteText}
                    onChange={(e) => setQuoteText(e.target.value)}
                    className="mt-1 w-full px-3 py-2 text-xs border border-stone-300 rounded-lg"
                  />
                </label>

                <div className="flex items-center gap-3 text-xs">
                  <span className="font-semibold text-slate-600">Ratio:</span>
                  {(['4:5', '1:1'] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setQuoteRatio(r)}
                      className={`px-3 py-1 rounded border cursor-pointer ${quoteRatio === r ? 'border-[#0B7A5A] bg-emerald-50 text-[#0B7A5A] font-semibold' : 'border-stone-200'}`}
                    >
                      {r}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-3 text-xs">
                  <span className="font-semibold text-slate-600">Paper:</span>
                  {(['cream', 'emerald', 'navy'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setQuoteTheme(t)}
                      className={`px-3 py-1 rounded border capitalize cursor-pointer ${quoteTheme === t ? 'border-[#0B7A5A] bg-emerald-50 text-[#0B7A5A] font-semibold' : 'border-stone-200'}`}
                    >
                      {t}
                    </button>
                  ))}
                </div>

                {quoteDataUrl && (
                  <a
                    href={quoteDataUrl}
                    download={`munazzam-quote-${publication.slug || publication.id}.png`}
                    className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-2"
                  >
                    <Download className="w-4 h-4" />
                    Download PNG Card
                  </a>
                )}
              </div>

              <div className="bg-stone-100 rounded-xl p-3 border border-stone-200 flex items-center justify-center">
                {quoteDataUrl && (
                  <img
                    src={quoteDataUrl}
                    alt="Quote share preview"
                    className="max-h-[380px] w-auto rounded-lg shadow-sm"
                  />
                )}
              </div>
            </div>
          </div>
        </div>
      )}
      <ArticlePdfTemplateModal
        isOpen={showPdfModal}
        publication={publication}
        body={body}
        org={org}
        issue={issue}
        category={category}
        onClose={() => setShowPdfModal(false)}
      />
    </div>
  );
};
