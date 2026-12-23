import React, { useMemo, useState } from 'react';
import { X, Download, Printer, FileText, Check } from 'lucide-react';
import {
  Organization,
  Publication,
  PublicationBody,
  PublicationCategory,
  PublicationIssue,
} from '../../types';
import {
  ArticlePdfTemplateStyle,
  PUBLICATION_FORMAT_LABELS,
  formatStudentAgeBadge,
  buildCitation,
  buildReadingArenaUrl,
  detectTextDirection,
  downloadArticleTemplatePdf,
  formatEditorialDate,
  parseSafeMarkdown,
} from '../../utils/publicationUtils';
import { getFallbackCoverForFormat } from './pubMediaAssets';

interface ArticlePdfTemplateModalProps {
  isOpen: boolean;
  publication: Publication;
  body: PublicationBody | null;
  org: Organization;
  issue?: PublicationIssue | null;
  category?: PublicationCategory | null;
  onClose: () => void;
}

const TEMPLATE_OPTIONS: {
  id: ArticlePdfTemplateStyle;
  label: string;
  subtitle: string;
}[] = [
  {
    id: 'monograph',
    label: 'Classic Monograph',
    subtitle: 'Navy masthead, bronze hairline border, warm archival paper',
  },
  {
    id: 'journal',
    label: 'Academic Journal',
    subtitle: 'Crisp white sheet, emerald bar, structured abstract box',
  },
  {
    id: 'broadsheet',
    label: 'Editorial Broadsheet',
    subtitle: 'Deep forest banner, bold magazine headline, cream ground',
  },
];

export const ArticlePdfTemplateModal: React.FC<ArticlePdfTemplateModalProps> = ({
  isOpen,
  publication,
  body,
  org,
  issue,
  category,
  onClose,
}) => {
  const [style, setStyle] = useState<ArticlePdfTemplateStyle>('monograph');
  const [includeCover, setIncludeCover] = useState(true);
  const [includeAbstract, setIncludeAbstract] = useState(true);
  const [includeCitation, setIncludeCitation] = useState(true);
  const [isDownloading, setIsDownloading] = useState(false);

  const markdownText = body?.markdownContent || publication.deck || '';
  const blocks = useMemo(() => parseSafeMarkdown(markdownText), [markdownText]);
  const dir = detectTextDirection(`${publication.title} ${markdownText.slice(0, 120)}`, publication.language);
  const isNonLatin =
    publication.language === 'Arabic' ||
    publication.language === 'Urdu' ||
    publication.language === 'Malayalam' ||
    dir === 'rtl';

  const authorDisplay = publication.authorDisplayNames?.join(', ') || 'Editorial Board';
  const issueLabel = issue ? `Vol. ${issue.volume}, No. ${issue.issueNumber}` : '';
  const catLabel = category?.name || publication.categoryName || '';
  const shareUrl = buildReadingArenaUrl(publication.orgId, {
    pub: publication.slug || publication.id,
  });
  const citation = useMemo(
    () => buildCitation(publication, body, org.name, 'APA', shareUrl),
    [publication, body, org.name, shareUrl]
  );

  if (!isOpen) return null;

  const handleDownloadPdf = async () => {
    setIsDownloading(true);
    try {
      await downloadArticleTemplatePdf(publication, body, org, {
        style,
        issue,
        category,
        includeCover,
        includeAbstract,
        includeCitation,
        fallbackCoverUrl: getFallbackCoverForFormat(publication.format),
      });
    } finally {
      setIsDownloading(false);
    }
  };

  const handlePrint = () => {
    document.body.classList.add('printing-article-pdf');
    const cleanup = () => {
      document.body.classList.remove('printing-article-pdf');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.print();
    setTimeout(cleanup, 1200);
  };

  const headingFont =
    publication.language === 'Arabic'
      ? 'font-editorial-rtl-ar font-bold'
      : publication.language === 'Urdu'
      ? 'font-editorial-rtl-ur'
      : 'font-editorial-display';
  const bodyFont =
    publication.language === 'Arabic'
      ? 'font-editorial-rtl-ar'
      : publication.language === 'Urdu'
      ? 'font-editorial-rtl-ur'
      : 'font-editorial-body';

  const sheetBg =
    style === 'journal'
      ? 'bg-white'
      : style === 'broadsheet'
      ? 'bg-[#FAF7F0]'
      : 'bg-[#FBF9F5]';
  const accentText =
    style === 'journal' ? 'text-[#0B7A5A]' : 'text-[#78350F]';
  const ruleColor =
    style === 'journal' ? 'border-slate-200' : 'border-[#D6CEBE]';
  const abstractTint =
    style === 'journal'
      ? 'bg-emerald-50/70 border-[#0B7A5A]'
      : 'bg-[#F3EFE6] border-[#78350F]';

  return (
    <div
      className="fixed inset-0 z-[70] bg-slate-950/65 backdrop-blur-[2px] flex items-center justify-center p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Editorial PDF Template Studio"
      onClick={onClose}
    >
      <div
        className="bg-slate-100 rounded-2xl border border-slate-300 shadow-2xl w-full max-w-6xl max-h-[94vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Top Toolbar (hidden on print) */}
        <div className="no-print bg-white border-b border-slate-200 px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0B7A5A] inline-flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5" />
              Editorial PDF Template
            </p>
            <h2 className="text-sm sm:text-base font-bold text-slate-900 truncate font-heading">
              {publication.title}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="px-3.5 py-2 bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / Save PDF</span>
            </button>
            <button
              type="button"
              disabled={isDownloading}
              onClick={handleDownloadPdf}
              className="px-4 py-2 bg-[#0B7A5A] hover:bg-[#096449] text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isDownloading ? 'Building PDF...' : 'Download PDF'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              aria-label="Close template preview"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body: Controls + Live A4 Sheet Preview */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12">
          {/* Left Controls */}
          <aside className="no-print lg:col-span-3 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 p-4 sm:p-5 space-y-5">
            <div className="space-y-2.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Choose Template
              </div>
              {TEMPLATE_OPTIONS.map((opt) => {
                const active = style === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setStyle(opt.id)}
                    className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                      active
                        ? 'border-[#0B7A5A] bg-emerald-50/60'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900">{opt.label}</span>
                      {active && <Check className="w-3.5 h-3.5 text-[#0B7A5A]" />}
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">{opt.subtitle}</p>
                  </button>
                );
              })}
            </div>

            <div className="space-y-2.5 pt-3 border-t border-slate-100">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Include Sections
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeCover}
                  onChange={(e) => setIncludeCover(e.target.checked)}
                  className="accent-[#0B7A5A]"
                />
                <span>Cover photograph</span>
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeAbstract}
                  onChange={(e) => setIncludeAbstract(e.target.checked)}
                  className="accent-[#0B7A5A]"
                />
                <span>Summary / abstract box</span>
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeCitation}
                  onChange={(e) => setIncludeCitation(e.target.checked)}
                  className="accent-[#0B7A5A]"
                />
                <span>Citation footer block</span>
              </label>
            </div>

            {isNonLatin && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 leading-relaxed">
                For crisp <strong>{publication.language}</strong> script shaping in your saved PDF, use <strong>Print / Save PDF</strong> above.
              </div>
            )}
          </aside>

          {/* Right Live A4 Sheet Preview */}
          <div className="lg:col-span-9 p-4 sm:p-8 flex justify-center overflow-y-auto">
            <div
              dir={dir}
              className={`article-pdf-print-sheet w-full max-w-[794px] shadow-xl rounded-sm overflow-hidden text-slate-900 ${sheetBg} ${
                style === 'monograph' ? 'p-4 sm:p-6' : ''
              }`}
            >
              <div
                className={
                  style === 'monograph'
                    ? 'border border-[#D6CEBE] p-1.5 h-full'
                    : ''
                }
              >
                <div
                  className={
                    style === 'monograph'
                      ? 'border border-[#78350F]/40 overflow-hidden'
                      : ''
                  }
                >
                  {/* MASTHEAD */}
                  {style === 'broadsheet' && (
                    <div className="bg-[#064E3B] text-white px-7 sm:px-12 py-6">
                      <div className="font-editorial-display text-lg sm:text-xl tracking-wide uppercase">
                        {org.name}
                      </div>
                      <div className="text-[11px] text-amber-100 mt-1 tabular-nums">
                        {[org.college_name, issueLabel, publication.accessionId]
                          .filter(Boolean)
                          .join('  ·  ')}
                      </div>
                    </div>
                  )}

                  {style === 'journal' && (
                    <div className="bg-[#0B7A5A] text-white px-7 sm:px-12 py-2.5 flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.14em] tabular-nums">
                      <span>{org.name} · Publications &amp; Archive</span>
                      {publication.accessionId && <span>{publication.accessionId}</span>}
                    </div>
                  )}

                  {style === 'monograph' && (
                    <div className="bg-[#0F2744] text-white px-6 py-5 text-center space-y-1">
                      <div className="text-xs font-bold uppercase tracking-[0.18em]">
                        {org.name}
                      </div>
                      <div className="text-[11px] text-slate-200 tabular-nums">
                        {[org.college_name || 'Academic Archive', issueLabel || org.academic_year]
                          .filter(Boolean)
                          .join('  ·  ')}
                      </div>
                    </div>
                  )}

                  {/* CONTENT BODY */}
                  <div className="px-6 sm:px-12 py-8 sm:py-10 space-y-6">
                    {/* Header */}
                    <div
                      className={`space-y-3 ${
                        style === 'monograph' ? 'text-center' : 'text-left'
                      }`}
                    >
                      <div
                        className={`text-[10px] font-bold uppercase tracking-[0.16em] tabular-nums ${accentText}`}
                      >
                        {[
                          PUBLICATION_FORMAT_LABELS[publication.format],
                          formatStudentAgeBadge(publication),
                          catLabel,
                          publication.language !== 'English' ? publication.language : '',
                          publication.accessionId,
                        ]
                          .filter(Boolean)
                          .join('  ·  ')}
                      </div>

                      <h1
                        className={`text-2xl sm:text-4xl leading-[1.15] text-slate-900 ${headingFont}`}
                      >
                        {publication.title}
                      </h1>

                      <div
                        className={`py-2.5 border-y text-xs text-slate-600 tabular-nums ${ruleColor}`}
                      >
                        By <strong className="text-slate-900">{authorDisplay}</strong>
                        {'  ·  '}
                        {formatEditorialDate(publication.publishedAt || publication.createdAt)}
                        {'  ·  '}
                        {publication.readTimeMin || 1} min read
                      </div>
                    </div>

                    {/* Cover Image */}
                    {includeCover && (
                      <figure className="space-y-1.5">
                        <div className={`aspect-[16/9] overflow-hidden border ${ruleColor}`}>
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
                          <figcaption className="text-[11px] italic text-slate-500 text-center">
                            {publication.coverCaption}
                          </figcaption>
                        )}
                      </figure>
                    )}

                    {/* Abstract / Summary Box */}
                    {includeAbstract && publication.deck && (
                      <div className={`border-l-2 px-5 py-4 space-y-1 ${abstractTint}`}>
                        <div className={`text-[10px] font-bold uppercase tracking-[0.14em] ${accentText}`}>
                          {style === 'journal' ? 'Abstract' : 'Summary'}
                        </div>
                        <p className={`text-sm sm:text-[15px] italic text-slate-800 leading-relaxed ${bodyFont}`}>
                          {publication.deck}
                        </p>
                      </div>
                    )}

                    {/* Full Formatted Writing */}
                    <div className={`space-y-4 text-[15px] leading-[1.82] text-slate-900 ${bodyFont}`}>
                      {blocks.map((block, idx) => {
                        if (block.type === 'h2') {
                          return (
                            <h2
                              key={idx}
                              className={`text-xl sm:text-2xl pt-3 pb-1 border-b text-slate-900 ${headingFont} ${ruleColor}`}
                            >
                              {block.text}
                            </h2>
                          );
                        }
                        if (block.type === 'h3') {
                          return (
                            <h3
                              key={idx}
                              className={`text-lg sm:text-xl pt-2 ${headingFont} ${accentText}`}
                            >
                              {block.text}
                            </h3>
                          );
                        }
                        if (block.type === 'pullquote') {
                          return (
                            <blockquote
                              key={idx}
                              className={`my-5 py-4 px-6 border-y text-center text-lg sm:text-xl leading-relaxed text-slate-900 ${headingFont} ${ruleColor}`}
                            >
                              “{block.text}”
                            </blockquote>
                          );
                        }
                        if (block.type === 'blockquote') {
                          return (
                            <blockquote
                              key={idx}
                              className={`px-4 py-3 italic text-slate-700 ${abstractTint} border-l-2`}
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
                              className={`p-4 text-right text-lg leading-[2] font-editorial-rtl-ar border ${ruleColor} bg-white/60`}
                            >
                              {block.text}
                            </div>
                          );
                        }
                        if (block.type === 'ul') {
                          return (
                            <ul key={idx} className="list-disc ps-6 space-y-1.5">
                              {block.items.map((item, i) => (
                                <li key={i}>{item}</li>
                              ))}
                            </ul>
                          );
                        }
                        if (block.type === 'ol') {
                          return (
                            <ol key={idx} className="list-decimal ps-6 space-y-1.5">
                              {block.items.map((item, i) => (
                                <li key={i}>{item}</li>
                              ))}
                            </ol>
                          );
                        }
                        if (block.type === 'figure') {
                          return (
                            <figure key={idx} className="my-4 space-y-1">
                              <img
                                src={block.url}
                                alt={block.alt}
                                referrerPolicy="no-referrer"
                                className={`w-full border ${ruleColor}`}
                              />
                              {block.caption && (
                                <figcaption className="text-[11px] text-slate-500 text-center">
                                  {block.caption}
                                </figcaption>
                              )}
                            </figure>
                          );
                        }
                        if (block.type === 'hr') {
                          return <hr key={idx} className={`my-5 ${ruleColor}`} />;
                        }
                        const isLead = idx === 0 && dir === 'ltr';
                        return (
                          <p
                            key={idx}
                            className={
                              isLead
                                ? style === 'monograph'
                                  ? 'editorial-drop-cap editorial-drop-cap-cream'
                                  : 'editorial-drop-cap'
                                : ''
                            }
                          >
                            {block.text}
                          </p>
                        );
                      })}
                    </div>

                    {/* Footnotes */}
                    {body?.footnotes && body.footnotes.length > 0 && (
                      <section className={`pt-4 border-t space-y-1.5 ${ruleColor}`}>
                        <div className={`text-[10px] font-bold uppercase tracking-[0.14em] ${accentText}`}>
                          Notes &amp; References
                        </div>
                        <ol className="list-decimal ps-5 text-xs text-slate-600 space-y-1">
                          {body.footnotes.map((fn) => (
                            <li key={fn.id}>{fn.text}</li>
                          ))}
                        </ol>
                      </section>
                    )}

                    {/* Citation Block */}
                    {includeCitation && (
                      <section className={`p-4 border text-[11px] space-y-1 ${ruleColor} bg-white/50`}>
                        <div className={`text-[10px] font-bold uppercase tracking-[0.14em] ${accentText}`}>
                          How to Cite (APA)
                        </div>
                        <p className="font-mono text-[10.5px] leading-relaxed text-slate-800 break-words">
                          {citation}
                        </p>
                      </section>
                    )}

                    {/* Colophon Footer */}
                    <footer className={`pt-3 border-t flex items-center justify-between text-[10px] text-slate-500 tabular-nums ${ruleColor}`}>
                      <span>
                        {org.name}
                        {publication.accessionId ? ` · ${publication.accessionId}` : ''}
                      </span>
                      <span>Formatted Editorial Edition</span>
                    </footer>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
