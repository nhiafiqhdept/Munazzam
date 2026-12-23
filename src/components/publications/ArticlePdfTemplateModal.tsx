import React, { useEffect, useMemo, useState } from 'react';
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
  PDF_TEMPLATE_CATALOG,
  PdfTemplateMeta,
  PUBLICATION_FORMAT_LABELS,
  buildCitation,
  buildReadingArenaUrl,
  detectTextDirection,
  downloadArticleTemplatePdf,
  formatEditorialDate,
  getDefaultTemplateForFormat,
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

function formatDiaryDate(iso?: string) {
  const d = iso ? new Date(iso) : new Date();
  const valid = Number.isNaN(d.getTime()) ? new Date() : d;
  return {
    day: String(valid.getDate()).padStart(2, '0'),
    monthYear: valid.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
    full: valid.toLocaleDateString('en-US', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }),
  };
}

export const ArticlePdfTemplateModal: React.FC<ArticlePdfTemplateModalProps> = ({
  isOpen,
  publication,
  body,
  org,
  issue,
  category,
  onClose,
}) => {
  const recommendedStyle = useMemo(
    () => getDefaultTemplateForFormat(publication.format),
    [publication.format]
  );

  const [style, setStyle] = useState<ArticlePdfTemplateStyle>(recommendedStyle);
  const [includeCover, setIncludeCover] = useState(true);
  const [includeAbstract, setIncludeAbstract] = useState(true);
  const [includeCitation, setIncludeCitation] = useState(true);
  const [isDownloading, setIsDownloading] = useState(false);

  // Auto-select the best template for each writing type when opening a different piece
  useEffect(() => {
    if (isOpen) {
      setStyle(recommendedStyle);
    }
  }, [isOpen, publication.id, recommendedStyle]);

  const isPoetry = style === 'verse' || publication.format === 'poetry';
  const markdownText = body?.markdownContent || publication.deck || '';
  const blocks = useMemo(
    () =>
      parseSafeMarkdown(markdownText, {
        preserveLineBreaks: isPoetry || style === 'diary',
      }),
    [markdownText, isPoetry, style]
  );

  const dir = detectTextDirection(
    `${publication.title} ${markdownText.slice(0, 120)}`,
    publication.language
  );
  const isNonLatin =
    publication.language === 'Arabic' ||
    publication.language === 'Urdu' ||
    publication.language === 'Malayalam' ||
    dir === 'rtl';

  const authorDisplay = publication.authorDisplayNames?.join(', ') || 'Editorial Board';
  const issueLabel = issue ? `Vol. ${issue.volume}, No. ${issue.issueNumber}` : '';
  const catLabel = category?.name || publication.categoryName || '';
  const pubDateIso = publication.publishedAt || publication.createdAt;
  const pubDateLabel = formatEditorialDate(pubDateIso);
  const diaryDate = useMemo(() => formatDiaryDate(pubDateIso), [pubDateIso]);
  const formatLabel = PUBLICATION_FORMAT_LABELS[publication.format] || 'Writing';

  const shareUrl = buildReadingArenaUrl(publication.orgId, {
    pub: publication.slug || publication.id,
  });
  const citation = useMemo(
    () => buildCitation(publication, body, org.name, 'APA', shareUrl),
    [publication, body, org.name, shareUrl]
  );

  const orderedTemplates = useMemo(() => {
    const rec = PDF_TEMPLATE_CATALOG.find((t) => t.id === recommendedStyle);
    const rest = PDF_TEMPLATE_CATALOG.filter((t) => t.id !== recommendedStyle);
    return rec ? [rec, ...rest] : PDF_TEMPLATE_CATALOG;
  }, [recommendedStyle]);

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

  const isCenteredDoc = style === 'storybook' || style === 'verse' || style === 'monograph';

  const sheetClasses =
    style === 'storybook'
      ? 'bg-[#FBF8F2] p-4 sm:p-6'
      : style === 'diary'
      ? 'bg-[#F9F6EE]'
      : style === 'notebook'
      ? 'bg-[#FCFCFB]'
      : style === 'verse'
      ? 'bg-[#FAF8F4] p-4 sm:p-7'
      : style === 'monograph'
      ? 'bg-[#FBF9F5] p-4 sm:p-6'
      : style === 'journal'
      ? 'bg-white'
      : style === 'outreach'
      ? 'bg-white'
      : style === 'broadsheet'
      ? 'bg-[#FAF7F0]'
      : 'bg-white';

  const ruleColor =
    style === 'storybook'
      ? 'border-[#D6CBB8]'
      : style === 'diary'
      ? 'border-[#D8D0C2]'
      : style === 'verse'
      ? 'border-[#DCD5C9]'
      : style === 'monograph' || style === 'broadsheet'
      ? 'border-[#D6CEBE]'
      : 'border-slate-200';

  const accentText =
    style === 'storybook'
      ? 'text-[#8C6239]'
      : style === 'diary'
      ? 'text-[#7C5C3E]'
      : style === 'notebook'
      ? 'text-[#1E4D40]'
      : style === 'verse'
      ? 'text-[#7D6344]'
      : style === 'monograph' || style === 'broadsheet'
      ? 'text-[#78350F]'
      : style === 'outreach'
      ? 'text-[#065F46]'
      : 'text-[#0B7A5A]';

  const tintBg =
    style === 'storybook' || style === 'broadsheet'
      ? 'bg-[#F4EFE5]'
      : style === 'diary'
      ? 'bg-[#F1ECE0]'
      : style === 'notebook'
      ? 'bg-[#F4F6F5]'
      : style === 'verse'
      ? 'bg-[#F4F0E9]'
      : style === 'monograph'
      ? 'bg-[#F3EFE6]'
      : style === 'journal'
      ? 'bg-[#F2F9F6]'
      : style === 'outreach'
      ? 'bg-[#F1F5F3]'
      : 'bg-slate-50';

  const abstractLabel =
    style === 'journal'
      ? 'Abstract'
      : style === 'outreach'
      ? 'Executive Summary'
      : style === 'newsletter'
      ? 'In This Edition'
      : style === 'storybook'
      ? 'A Note on This Story'
      : style === 'diary'
      ? 'Reflection'
      : 'Summary';

  let h2Counter = 0;
  let firstLeadUsed = false;

  const renderTemplateSwatch = (tpl: PdfTemplateMeta) => (
    <div
      className="w-8 h-10 shrink-0 rounded-[3px] border border-slate-300 overflow-hidden flex flex-col"
      style={{ backgroundColor: tpl.paperHex }}
      aria-hidden="true"
    >
      <div className="h-2.5 w-full" style={{ backgroundColor: tpl.headerHex }} />
      <div className="flex-1 p-1 flex flex-col justify-center gap-0.5">
        <div className="h-[2px] w-4 rounded-full" style={{ backgroundColor: tpl.accentHex }} />
        <div className="h-[1.5px] w-full bg-slate-300" />
        <div className="h-[1.5px] w-5/6 bg-slate-300" />
        <div className="h-[1.5px] w-4/6 bg-slate-200" />
      </div>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-[70] bg-slate-950/65 backdrop-blur-[2px] flex items-center justify-center p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Editorial PDF Template Studio"
      onClick={onClose}
    >
      <div
        className="bg-stone-100 rounded-2xl border border-stone-300 shadow-2xl w-full max-w-6xl max-h-[94vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Toolbar (hidden on print) */}
        <div className="no-print bg-white border-b border-stone-200 px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold tracking-[0.08em] text-[#0B7A5A] inline-flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5" />
              <span>PDF Edition Studio · {formatLabel}</span>
            </p>
            <h2 className="text-sm sm:text-base font-bold text-slate-900 truncate font-heading">
              {publication.title}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="px-3.5 py-2 bg-white hover:bg-stone-50 border border-stone-300 text-slate-800 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / Save PDF</span>
            </button>
            <button
              type="button"
              disabled={isDownloading}
              onClick={handleDownloadPdf}
              className="px-4 py-2 bg-[#0B7A5A] hover:bg-[#096449] text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isDownloading ? 'Preparing PDF...' : 'Download PDF'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-500 hover:bg-stone-100 cursor-pointer"
              aria-label="Close template preview"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Main Workspace: Template Selector Rail + Live A4 Sheet */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12">
          {/* Left Controls */}
          <aside className="no-print lg:col-span-3 bg-white border-b lg:border-b-0 lg:border-r border-stone-200 p-4 space-y-5 lg:overflow-y-auto">
            <div className="space-y-2">
              <div className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase px-1">
                Templates ({PDF_TEMPLATE_CATALOG.length})
              </div>
              <div className="space-y-1.5">
                {orderedTemplates.map((tpl) => {
                  const active = style === tpl.id;
                  const isRecommended = tpl.id === recommendedStyle;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => setStyle(tpl.id)}
                      className={`w-full text-left p-2.5 rounded-xl border transition-colors cursor-pointer flex items-start gap-2.5 ${
                        active
                          ? 'border-[#0B7A5A] bg-emerald-50/55'
                          : 'border-stone-200 hover:bg-stone-50'
                      }`}
                    >
                      {renderTemplateSwatch(tpl)}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-xs font-semibold text-slate-900 truncate">
                            {tpl.label}
                          </span>
                          {active && <Check className="w-3.5 h-3.5 text-[#0B7A5A] shrink-0" />}
                        </div>
                        <div className="text-[10.5px] text-slate-500 mt-0.5 leading-snug">
                          {isRecommended ? (
                            <span className="text-[#0B7A5A] font-medium">
                              Matched for {formatLabel} ·{' '}
                            </span>
                          ) : (
                            <span>For {tpl.bestFor} · </span>
                          )}
                          <span>{tpl.subtitle}</span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2.5 pt-3 border-t border-stone-200 px-1">
              <div className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                Page Options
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
                <span>{abstractLabel} block</span>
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
                For exact <strong>{publication.language}</strong> script shaping in your PDF, click{' '}
                <strong>Print / Save PDF</strong> above and choose Save as PDF.
              </div>
            )}
          </aside>

          {/* Right Live A4 Sheet Preview */}
          <div className="lg:col-span-9 p-4 sm:p-8 flex justify-center items-start overflow-y-auto">
            <div
              dir={dir}
              className={`article-pdf-print-sheet w-full max-w-[794px] shadow-xl rounded-sm overflow-hidden text-slate-900 ${sheetClasses}`}
            >
              {/* Frame Wrapper for Storybook / Monograph / Verse */}
              <div
                className={
                  style === 'monograph'
                    ? 'border border-[#D6CEBE] p-1.5'
                    : style === 'storybook'
                    ? 'border border-[#D6CBB8] relative'
                    : style === 'verse'
                    ? 'border border-[#DCD5C9]'
                    : style === 'diary'
                    ? 'border-l border-[#D8D0C2] sm:ml-6'
                    : ''
                }
              >
                <div
                  className={
                    style === 'monograph'
                      ? 'border border-[#78350F]/40 overflow-hidden'
                      : 'overflow-hidden'
                  }
                >
                  {/* ==================== 1. MASTHEAD ==================== */}

                  {style === 'storybook' && (
                    <div className="px-7 sm:px-14 pt-9 pb-2 text-center space-y-5">
                      <div className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-stone-500">
                        {org.name}
                      </div>
                      <div className="w-20 h-px bg-[#D6CBB8] mx-auto" />
                      <div className="space-y-3 pt-2">
                        <div className={`text-sm italic font-editorial-body ${accentText}`}>
                          {[formatLabel, catLabel].filter(Boolean).join(' · ')}
                        </div>
                        <h1 className={`text-3xl sm:text-5xl text-[#1C2434] leading-[1.12] ${headingFont}`}>
                          {publication.title}
                        </h1>
                        <div className="flex items-center justify-center gap-3 pt-1">
                          <span className="w-12 h-px bg-[#8C6239]/50" />
                          <span className="w-1.5 h-1.5 rotate-45 bg-[#8C6239]" />
                          <span className="w-12 h-px bg-[#8C6239]/50" />
                        </div>
                        <div className="font-editorial-body italic text-base text-stone-600 pt-1">
                          by {authorDisplay}
                        </div>
                        <div className="text-[11px] text-stone-500 tabular-nums">
                          {[pubDateLabel, `${publication.readTimeMin || 1} min read`, issueLabel]
                            .filter(Boolean)
                            .join(' · ')}
                        </div>
                      </div>
                    </div>
                  )}

                  {style === 'diary' && (
                    <div className="px-7 sm:px-12 pt-8 pb-5 space-y-5 border-b border-[#D8D0C2]">
                      <div className="flex items-start justify-between gap-4 border-b border-[#D8D0C2] pb-4">
                        <div className="space-y-1">
                          <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-stone-500">
                            {org.name} · Personal Journal
                          </div>
                          <div className={`text-sm italic font-editorial-body ${accentText}`}>
                            {diaryDate.full}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className={`text-4xl font-editorial-display leading-none tabular-nums ${accentText}`}>
                            {diaryDate.day}
                          </div>
                          <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-stone-500 mt-1">
                            {diaryDate.monthYear}
                          </div>
                        </div>
                      </div>
                      <div className="space-y-2">
                        <h1 className={`text-2xl sm:text-4xl text-[#2F3E3B] leading-[1.16] ${headingFont}`}>
                          {publication.title}
                        </h1>
                        <div className="text-xs text-stone-500 tabular-nums">
                          {[
                            `Entry by ${authorDisplay}`,
                            catLabel,
                            publication.accessionId,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </div>
                      </div>
                    </div>
                  )}

                  {style === 'verse' && (
                    <div className="px-8 sm:px-16 pt-12 pb-4 text-center space-y-4">
                      <div className="text-[10px] font-medium uppercase tracking-[0.22em] text-stone-500">
                        {[org.name, issueLabel || 'Verse Anthology'].filter(Boolean).join(' · ')}
                      </div>
                      <div className={`text-xs italic font-editorial-body pt-3 ${accentText}`}>
                        {[formatLabel, catLabel].filter(Boolean).join(' · ')}
                      </div>
                      <h1 className={`text-3xl sm:text-5xl text-[#1F1D24] leading-[1.15] ${headingFont}`}>
                        {publication.title}
                      </h1>
                      <div className="font-editorial-body italic text-base text-stone-600">
                        {authorDisplay}
                      </div>
                      <div className="w-12 h-px bg-[#7D6344]/60 mx-auto pt-1" />
                    </div>
                  )}

                  {style === 'notebook' && (
                    <div className="px-7 sm:px-12 pt-8 pb-5 space-y-5">
                      <div className="border-t-2 border-slate-900 border-b border-b-slate-200 py-2.5 flex items-center justify-between gap-2 text-[10.5px] tabular-nums">
                        <span className="font-bold uppercase tracking-[0.14em] text-slate-900">
                          {org.name}
                        </span>
                        <span className="text-slate-500">
                          {[formatLabel, pubDateLabel].filter(Boolean).join(' · ')}
                        </span>
                      </div>
                      <div className="space-y-2.5 pt-2 border-b border-slate-200 pb-5">
                        {(catLabel || publication.accessionId) && (
                          <div className={`text-[11px] font-semibold tracking-wider uppercase ${accentText}`}>
                            {[catLabel, publication.accessionId].filter(Boolean).join(' · ')}
                          </div>
                        )}
                        <h1 className={`text-3xl sm:text-4xl text-slate-900 leading-[1.14] ${headingFont}`}>
                          {publication.title}
                        </h1>
                        <div className="text-xs text-slate-600 tabular-nums">
                          {[
                            `By ${authorDisplay}`,
                            `${publication.readTimeMin || 1} min read`,
                            issueLabel,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </div>
                      </div>
                    </div>
                  )}

                  {style === 'monograph' && (
                    <>
                      <div className="bg-[#0F2744] text-white px-6 py-5 text-center space-y-1">
                        <div className="text-xs font-bold uppercase tracking-[0.18em]">
                          {org.name}
                        </div>
                        <div className="text-[11px] text-slate-200 tabular-nums">
                          {[org.college_name || 'Academic Archive', issueLabel || org.academic_year]
                            .filter(Boolean)
                            .join(' · ')}
                        </div>
                      </div>
                      <div className="px-7 sm:px-12 pt-8 pb-2 text-center space-y-3">
                        <div className={`text-[10px] font-bold uppercase tracking-[0.16em] ${accentText}`}>
                          {[
                            formatLabel,
                            catLabel,
                            publication.language !== 'English' ? publication.language : '',
                            publication.accessionId,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </div>
                        <h1 className={`text-2xl sm:text-4xl text-[#0F2744] leading-[1.15] ${headingFont}`}>
                          {publication.title}
                        </h1>
                        <div className={`py-2.5 border-y text-xs text-slate-600 tabular-nums ${ruleColor}`}>
                          By <strong className="text-slate-900">{authorDisplay}</strong>
                          {' · '}
                          {pubDateLabel}
                          {' · '}
                          {publication.readTimeMin || 1} min read
                        </div>
                      </div>
                    </>
                  )}

                  {style === 'journal' && (
                    <>
                      <div className="bg-[#0B7A5A] text-white px-7 sm:px-12 py-2.5 flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.14em] tabular-nums">
                        <span>{org.name} · Research &amp; Archive</span>
                        {publication.accessionId && <span>{publication.accessionId}</span>}
                      </div>
                      <div className="px-7 sm:px-12 pt-7 pb-2 space-y-4">
                        <div className="space-y-2">
                          <div className={`text-[10.5px] font-bold uppercase tracking-[0.14em] ${accentText}`}>
                            {[formatLabel, catLabel, issueLabel].filter(Boolean).join(' · ')}
                          </div>
                          <h1 className={`text-2xl sm:text-4xl text-slate-900 leading-[1.16] ${headingFont}`}>
                            {publication.title}
                          </h1>
                        </div>
                        {/* Structured Metadata Ledger */}
                        <dl className="grid grid-cols-1 sm:grid-cols-2 border border-slate-200 bg-[#F2F9F6] text-xs divide-y sm:divide-y-0 divide-slate-200">
                          <div className="px-3.5 py-2 flex items-center justify-between gap-2 border-b border-slate-200 sm:border-r">
                            <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Author(s)</dt>
                            <dd className="font-medium text-slate-900 text-right truncate">{authorDisplay}</dd>
                          </div>
                          <div className="px-3.5 py-2 flex items-center justify-between gap-2 border-b border-slate-200">
                            <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Published</dt>
                            <dd className="font-medium text-slate-900 tabular-nums">{pubDateLabel}</dd>
                          </div>
                          <div className="px-3.5 py-2 flex items-center justify-between gap-2 border-b border-slate-200 sm:border-r">
                            <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Category</dt>
                            <dd className="font-medium text-slate-900 truncate">{catLabel || 'General'}</dd>
                          </div>
                          <div className="px-3.5 py-2 flex items-center justify-between gap-2 border-b border-slate-200">
                            <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Reading Time</dt>
                            <dd className="font-medium text-slate-900 tabular-nums">{publication.readTimeMin || 1} min read</dd>
                          </div>
                          <div className="px-3.5 py-2 flex items-center justify-between gap-2 sm:border-r border-slate-200">
                            <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Language</dt>
                            <dd className="font-medium text-slate-900">{publication.language || 'English'}</dd>
                          </div>
                          <div className="px-3.5 py-2 flex items-center justify-between gap-2">
                            <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Reference ID</dt>
                            <dd className="font-mono text-[11px] text-slate-800">{publication.accessionId || 'Archival Edition'}</dd>
                          </div>
                        </dl>
                      </div>
                    </>
                  )}

                  {style === 'outreach' && (
                    <>
                      <div className="bg-[#064E3B] text-white px-7 sm:px-12 py-7 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-emerald-100 tabular-nums">
                          <span>{org.name} · Outreach &amp; Field Report</span>
                          <span>{[pubDateLabel, publication.accessionId].filter(Boolean).join(' · ')}</span>
                        </div>
                        <h1 className={`text-2xl sm:text-4xl text-white leading-[1.15] ${headingFont}`}>
                          {publication.title}
                        </h1>
                      </div>
                      <div className="px-7 sm:px-12 pt-5">
                        <div className="grid grid-cols-2 sm:grid-cols-4 border border-slate-200 bg-[#F1F5F3] divide-x divide-slate-200">
                          {[
                            { label: 'Prepared by', value: authorDisplay },
                            { label: 'Category', value: catLabel || 'Outreach' },
                            { label: 'Date', value: pubDateLabel },
                            { label: 'Length', value: `${publication.readTimeMin || 1} min read` },
                          ].map((cell) => (
                            <div key={cell.label} className="px-3.5 py-2.5 min-w-0">
                              <div className="text-[9.5px] font-bold uppercase tracking-wider text-[#065F46]">
                                {cell.label}
                              </div>
                              <div className="text-xs font-semibold text-slate-900 truncate mt-0.5 tabular-nums">
                                {cell.value}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </>
                  )}

                  {style === 'broadsheet' && (
                    <div className="px-7 sm:px-12 pt-8 pb-2 space-y-5">
                      <div className="border-t-4 border-slate-900 pt-1 border-b border-b-slate-900 pb-3 text-center space-y-1">
                        <div className="border-t border-slate-900 pt-3 font-editorial-display text-xl sm:text-2xl uppercase tracking-[0.06em] text-slate-900">
                          {org.name}
                        </div>
                        <div className="text-[10px] uppercase tracking-[0.16em] text-stone-500 tabular-nums">
                          {[org.college_name || 'Editorial Press', issueLabel || pubDateLabel, publication.accessionId]
                            .filter(Boolean)
                            .join(' · ')}
                        </div>
                      </div>
                      <div className="space-y-2.5">
                        <div className={`text-[10.5px] font-bold uppercase tracking-[0.15em] ${accentText}`}>
                          {[formatLabel, catLabel].filter(Boolean).join(' · ')}
                        </div>
                        <h1 className={`text-3xl sm:text-5xl text-slate-900 leading-[1.08] ${headingFont}`}>
                          {publication.title}
                        </h1>
                        <div className="py-2 border-y border-[#D6CEBE] text-xs text-stone-600 tabular-nums">
                          By <strong className="text-slate-900">{authorDisplay}</strong>
                          {' · '}
                          {pubDateLabel}
                          {' · '}
                          {publication.readTimeMin || 1} min read
                        </div>
                      </div>
                    </div>
                  )}

                  {style === 'newsletter' && (
                    <>
                      <div className="bg-[#1E293B] text-white px-7 sm:px-12 py-5 flex items-center justify-between gap-3">
                        <div className="space-y-0.5">
                          <div className="text-sm font-bold uppercase tracking-[0.14em]">
                            {org.name}
                          </div>
                          <div className="text-[11px] text-slate-300 tabular-nums">
                            {[issueLabel || 'Edition Dispatch', pubDateLabel].filter(Boolean).join(' · ')}
                          </div>
                        </div>
                        {publication.accessionId && (
                          <div className="text-[10.5px] font-mono text-emerald-300 shrink-0">
                            {publication.accessionId}
                          </div>
                        )}
                      </div>
                      <div className="px-7 sm:px-12 pt-7 pb-2 space-y-2 border-b border-slate-200">
                        <div className={`text-[10.5px] font-bold uppercase tracking-[0.14em] ${accentText}`}>
                          {[formatLabel, catLabel].filter(Boolean).join(' · ')}
                        </div>
                        <h1 className={`text-2xl sm:text-4xl text-slate-900 leading-[1.15] ${headingFont}`}>
                          {publication.title}
                        </h1>
                        <div className="text-xs text-slate-500 pb-4 tabular-nums">
                          By {authorDisplay} · {publication.readTimeMin || 1} min read
                        </div>
                      </div>
                    </>
                  )}

                  {/* ==================== 2. CONTENT BODY ==================== */}
                  <div
                    className={`py-7 sm:py-8 space-y-6 ${
                      style === 'verse'
                        ? 'px-8 sm:px-16'
                        : style === 'storybook'
                        ? 'px-7 sm:px-14'
                        : 'px-7 sm:px-12'
                    }`}
                  >
                    {/* Cover Photograph */}
                    {includeCover && (
                      <figure className="pdf-avoid-break space-y-2">
                        <div
                          className={`overflow-hidden border mx-auto ${ruleColor} ${
                            style === 'verse' ? 'max-w-[78%] aspect-[16/9]' : 'aspect-[16/9]'
                          } ${style === 'diary' ? 'p-1.5 bg-white' : ''}`}
                        >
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
                          <figcaption className="text-[11px] italic text-stone-500 text-center">
                            {publication.coverCaption}
                          </figcaption>
                        )}
                      </figure>
                    )}

                    {/* Abstract / Summary Block — clean hairline border, zero thick left stripe */}
                    {includeAbstract && publication.deck && (
                      style === 'storybook' || style === 'verse' ? (
                        <div className={`pdf-avoid-break py-4 px-6 border-y text-center ${ruleColor}`}>
                          <p className={`text-sm sm:text-[15px] italic text-stone-600 leading-relaxed max-w-xl mx-auto ${bodyFont}`}>
                            {publication.deck}
                          </p>
                        </div>
                      ) : (
                        <div className={`pdf-avoid-break border px-5 py-4 space-y-1 ${tintBg} ${ruleColor} ${isCenteredDoc ? 'text-center' : ''}`}>
                          <div className={`text-[10px] font-bold uppercase tracking-[0.14em] ${accentText}`}>
                            {abstractLabel}
                          </div>
                          <p className={`text-sm sm:text-[15px] italic text-slate-800 leading-relaxed ${bodyFont}`}>
                            {publication.deck}
                          </p>
                        </div>
                      )
                    )}

                    {/* Formatted Writing Blocks */}
                    <div
                      className={`text-[15px] text-stone-900 ${bodyFont} ${
                        isPoetry
                          ? 'space-y-6 leading-[2] text-center'
                          : style === 'storybook' || style === 'diary'
                          ? 'space-y-4 leading-[1.88]'
                          : 'space-y-4 leading-[1.8]'
                      }`}
                    >
                      {blocks.map((block, idx) => {
                        if (block.type === 'h2') {
                          h2Counter++;
                          const headingLabel =
                            style === 'journal' || style === 'outreach'
                              ? `${h2Counter}. ${block.text}`
                              : block.text;
                          return (
                            <h2
                              key={idx}
                              className={`pdf-heading-keep text-xl sm:text-2xl pt-3 pb-1.5 text-slate-900 ${headingFont} ${
                                isCenteredDoc
                                  ? `text-center border-b max-w-xs mx-auto ${ruleColor}`
                                  : `border-b ${ruleColor}`
                              }`}
                            >
                              {headingLabel}
                            </h2>
                          );
                        }
                        if (block.type === 'h3') {
                          return (
                            <h3
                              key={idx}
                              className={`pdf-heading-keep text-lg sm:text-xl pt-2 ${headingFont} ${accentText} ${
                                isCenteredDoc ? 'text-center' : ''
                              }`}
                            >
                              {block.text}
                            </h3>
                          );
                        }
                        if (block.type === 'pullquote') {
                          return (
                            <blockquote
                              key={idx}
                              className={`pdf-avoid-break my-6 py-4 px-6 border-y text-center text-lg sm:text-xl leading-relaxed text-slate-900 ${headingFont} ${ruleColor}`}
                            >
                              “{block.text}”
                            </blockquote>
                          );
                        }
                        if (block.type === 'blockquote') {
                          return (
                            <blockquote
                              key={idx}
                              className={`pdf-avoid-break px-5 py-3.5 border italic text-stone-700 ${tintBg} ${ruleColor}`}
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
                              className={`pdf-avoid-break p-4 text-right text-lg leading-[2] font-editorial-rtl-ar border bg-white/70 ${ruleColor}`}
                            >
                              {block.text}
                            </div>
                          );
                        }
                        if (block.type === 'ul') {
                          return (
                            <ul key={idx} className="list-disc ps-6 space-y-1.5 text-left">
                              {block.items.map((item, i) => (
                                <li key={i}>{item}</li>
                              ))}
                            </ul>
                          );
                        }
                        if (block.type === 'ol') {
                          return (
                            <ol key={idx} className="list-decimal ps-6 space-y-1.5 text-left">
                              {block.items.map((item, i) => (
                                <li key={i}>{item}</li>
                              ))}
                            </ol>
                          );
                        }
                        if (block.type === 'figure') {
                          return (
                            <figure key={idx} className="pdf-avoid-break my-5 space-y-1.5">
                              <img
                                src={block.url}
                                alt={block.alt}
                                referrerPolicy="no-referrer"
                                className={`w-full border ${ruleColor}`}
                              />
                              {block.caption && (
                                <figcaption className="text-[11px] italic text-stone-500 text-center">
                                  {block.caption}
                                </figcaption>
                              )}
                            </figure>
                          );
                        }
                        if (block.type === 'hr') {
                          return style === 'storybook' || style === 'verse' ? (
                            <div
                              key={idx}
                              className={`my-6 text-center text-sm tracking-[0.5em] ${accentText}`}
                              aria-hidden="true"
                            >
                              ***
                            </div>
                          ) : (
                            <hr key={idx} className={`my-5 ${ruleColor}`} />
                          );
                        }

                        // Poetry stanzas preserve every verse line
                        if (isPoetry) {
                          return (
                            <p key={idx} className="whitespace-pre-line text-center leading-[2]">
                              {block.text}
                            </p>
                          );
                        }

                        // Diary keeps manual line breaks cleanly
                        if (style === 'diary') {
                          return (
                            <p key={idx} className="whitespace-pre-line">
                              {block.text}
                            </p>
                          );
                        }

                        // Drop cap strictly on first LTR prose paragraph for literary/editorial templates
                        const shouldDropCap =
                          !firstLeadUsed &&
                          (style === 'storybook' || style === 'monograph' || style === 'broadsheet') &&
                          dir === 'ltr' &&
                          block.text.length > 25 &&
                          /^[A-Za-z]/.test(block.text);
                        firstLeadUsed = true;

                        return (
                          <p
                            key={idx}
                            className={
                              shouldDropCap
                                ? style === 'monograph' || style === 'storybook'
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

                    {/* Format-specific Closing Ornament / Sign-off */}
                    {style === 'storybook' && (
                      <div className="pdf-avoid-break pt-6 pb-2 text-center space-y-2.5">
                        <div className="w-16 h-px bg-[#D6CBB8] mx-auto" />
                        <div className={`font-editorial-body italic text-sm ${accentText}`}>
                          The End
                        </div>
                      </div>
                    )}

                    {style === 'diary' && (
                      <div className="pdf-avoid-break pt-6 pb-2 space-y-1">
                        <div className="w-24 h-px bg-[#D8D0C2]" />
                        <div className="font-editorial-body italic text-base text-[#2F3E3B] pt-1">
                          — {authorDisplay}
                        </div>
                        <div className="text-[11px] text-stone-500 tabular-nums">{pubDateLabel}</div>
                      </div>
                    )}

                    {style === 'verse' && (
                      <div className="pdf-avoid-break pt-6 pb-2 text-center space-y-2">
                        <div className="w-10 h-px bg-[#7D6344]/60 mx-auto" />
                        <div className="font-editorial-body italic text-xs text-stone-500 tabular-nums">
                          {[authorDisplay, pubDateLabel].filter(Boolean).join(' · ')}
                        </div>
                      </div>
                    )}

                    {/* Footnotes */}
                    {body?.footnotes && body.footnotes.length > 0 && (
                      <section className={`pdf-avoid-break pt-4 border-t space-y-1.5 ${ruleColor}`}>
                        <div className={`text-[10px] font-bold uppercase tracking-[0.14em] ${accentText}`}>
                          Notes &amp; References
                        </div>
                        <ol className="list-decimal ps-5 text-xs text-stone-600 space-y-1">
                          {body.footnotes.map((fn) => (
                            <li key={fn.id}>{fn.text}</li>
                          ))}
                        </ol>
                      </section>
                    )}

                    {/* Citation Block */}
                    {includeCitation && (
                      <section className={`pdf-avoid-break p-4 border text-[11px] space-y-1 ${ruleColor} ${tintBg}`}>
                        <div className={`text-[10px] font-bold uppercase tracking-[0.14em] ${accentText}`}>
                          How to Cite (APA)
                        </div>
                        <p className="font-mono text-[10.5px] leading-relaxed text-slate-800 break-words">
                          {citation}
                        </p>
                      </section>
                    )}

                    {/* Colophon Footer */}
                    {style === 'storybook' || style === 'verse' ? (
                      <footer className="pt-4 text-center text-[11px] italic font-editorial-body text-stone-500 tabular-nums">
                        — 1 —
                      </footer>
                    ) : (
                      <footer
                        className={`pt-3 border-t flex items-center justify-between text-[10px] text-stone-500 tabular-nums ${ruleColor}`}
                      >
                        <span>
                          {[org.name, publication.accessionId, issueLabel]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                        <span>Page 1</span>
                      </footer>
                    )}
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
