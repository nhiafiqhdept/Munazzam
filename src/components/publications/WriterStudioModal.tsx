import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Upload,
  CheckCircle2,
  Eye,
  PenLine,
  FileText,
  Copy,
  Check,
  Crop,
} from 'lucide-react';
import {
  PublicationCategory,
  PublicationCFP,
  PublicationFormat,
  PublicationLanguage,
} from '../../types';
import {
  PUBLICATION_FORMAT_LABELS,
  PUBLICATION_LANGUAGES,
  STUDENT_AGES,
  getAgeGroupForAge,
  calculateReadTimeMinutes,
  detectTextDirection,
  parseSafeMarkdown,
} from '../../utils/publicationUtils';
import { publicationsService } from '../../services/publicationsService';
import { ImageCropModal } from '../ImageCropModal';

interface WriterStudioModalProps {
  isOpen: boolean;
  orgId: string;
  orgName: string;
  categories: PublicationCategory[];
  cfps: PublicationCFP[];
  programs: { id: string; name: string; date?: string }[];
  defaultCfpId?: string;
  defaultProgramId?: string;
  defaultFormat?: PublicationFormat;
  portalToken?: string;
  onClose: () => void;
  onSubmitted?: (trackingCode: string) => void;
}

const DRAFT_KEY_PREFIX = 'munazzam_pub_draft_';

export const WriterStudioModal: React.FC<WriterStudioModalProps> = ({
  isOpen,
  orgId,
  orgName,
  categories,
  cfps,
  programs,
  defaultCfpId,
  defaultProgramId,
  defaultFormat,
  portalToken,
  onClose,
  onSubmitted,
}) => {
  const draftKey = `${DRAFT_KEY_PREFIX}${orgId}`;
  const [title, setTitle] = useState('');
  const [deck, setDeck] = useState('');
  const [format, setFormat] = useState<PublicationFormat>(defaultFormat || 'article');
  const [studentAge, setStudentAge] = useState<string>('');
  const [language, setLanguage] = useState<PublicationLanguage>('English');
  const [categoryId, setCategoryId] = useState('');
  const [cfpId, setCfpId] = useState(defaultCfpId || '');
  const [programId, setProgramId] = useState(defaultProgramId || '');
  const [keywordsText, setKeywordsText] = useState('');
  const [markdownContent, setMarkdownContent] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [pdfUrl, setPdfUrl] = useState('');
  const [authorName, setAuthorName] = useState('');
  const [authorEmail, setAuthorEmail] = useState('');
  const [authorDepartment, setAuthorDepartment] = useState('');
  const [isAnonymousReview, setIsAnonymousReview] = useState(false);
  const [declarationAccepted, setDeclarationAccepted] = useState(false);

  const [pane, setPane] = useState<'write' | 'preview'>('write');
  const [isUploadingCover, setIsUploadingCover] = useState(false);
  const [isUploadingPdf, setIsUploadingPdf] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [trackingCode, setTrackingCode] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  const [cropSrc, setCropSrc] = useState('');
  const [isCropOpen, setIsCropOpen] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setTrackingCode('');
    setErrorMsg('');
    if (defaultCfpId) setCfpId(defaultCfpId);
    if (defaultProgramId) setProgramId(defaultProgramId);
    if (defaultFormat) setFormat(defaultFormat);
    try {
      const saved = localStorage.getItem(draftKey);
      if (saved) {
        const d = JSON.parse(saved);
        if (d.title && !title) setTitle(d.title);
        if (d.deck && !deck) setDeck(d.deck);
        if (d.markdownContent && !markdownContent) setMarkdownContent(d.markdownContent);
        if (d.authorName && !authorName) setAuthorName(d.authorName);
      }
    } catch {
      // ignore
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, defaultCfpId, defaultProgramId, defaultFormat]);

  useEffect(() => {
    if (!isOpen || trackingCode) return;
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(draftKey, JSON.stringify({ title, deck, markdownContent, authorName }));
      } catch {
        // ignore
      }
    }, 600);
    return () => clearTimeout(timer);
  }, [isOpen, trackingCode, draftKey, title, deck, markdownContent, authorName]);

  const wordCount = useMemo(
    () => (markdownContent.trim() ? markdownContent.trim().split(/\s+/).length : 0),
    [markdownContent]
  );
  const readTime = useMemo(() => calculateReadTimeMinutes(markdownContent), [markdownContent]);
  const previewBlocks = useMemo(() => parseSafeMarkdown(markdownContent), [markdownContent]);
  const dir = detectTextDirection(`${title} ${markdownContent.slice(0, 120)}`, language);

  if (!isOpen) return null;

  const handleCoverSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setCropSrc(String(reader.result || ''));
      setIsCropOpen(true);
    };
    reader.readAsDataURL(file);
  };

  const handleCropDone = async (croppedDataUrl: string, croppedFile?: File) => {
    setIsCropOpen(false);
    setIsUploadingCover(true);
    setErrorMsg('');
    try {
      if (croppedFile) {
        const uploaded = await publicationsService.uploadMedia(croppedFile, orgId);
        setCoverUrl(uploaded.url);
      } else {
        setCoverUrl(croppedDataUrl);
      }
    } catch {
      setCoverUrl(croppedDataUrl);
    } finally {
      setIsUploadingCover(false);
    }
  };

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingPdf(true);
    setErrorMsg('');
    try {
      const uploaded = await publicationsService.uploadMedia(file, orgId);
      setPdfUrl(uploaded.url);
    } catch (err: any) {
      setErrorMsg(err.message || 'Could not upload PDF file.');
    } finally {
      setIsUploadingPdf(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!title.trim() || !deck.trim() || !authorName.trim()) {
      setErrorMsg('Please complete title, summary deck, and author name.');
      return;
    }
    if (!declarationAccepted) {
      setErrorMsg('Please confirm the originality declaration before submitting.');
      return;
    }
    setIsSubmitting(true);
    try {
      const selectedCat = categories.find((c) => c.id === categoryId);
      const res = await publicationsService.submitPublicArticle({
        orgId,
        portalToken,
        title: title.trim(),
        deck: deck.trim(),
        format,
        ...(studentAge
          ? {
              studentAge: Number(studentAge),
              studentAgeGroup: getAgeGroupForAge(Number(studentAge)),
            }
          : {}),
        categoryId: categoryId || 'general',
        categoryName: selectedCat?.name,
        language,
        textDirection: dir,
        markdownContent: markdownContent.trim() || deck.trim(),
        coverUrl: coverUrl || undefined,
        pdfUrl: pdfUrl || undefined,
        authorName: authorName.trim(),
        authorEmail: authorEmail.trim() || undefined,
        authorDepartment: authorDepartment.trim() || undefined,
        isAnonymousReview,
        cfpId: cfpId || undefined,
        programId: programId || undefined,
        keywords: keywordsText
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        declarationAccepted,
      });
      setTrackingCode(res.trackingCode);
      try {
        localStorage.removeItem(draftKey);
      } catch {
        // ignore
      }
      onSubmitted?.(res.trackingCode);
    } catch (err: any) {
      setErrorMsg(err.message || 'Submission failed. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetAndClose = () => {
    if (trackingCode) {
      setTitle('');
      setDeck('');
      setMarkdownContent('');
      setCoverUrl('');
      setPdfUrl('');
      setKeywordsText('');
      setStudentAge('');
      setDeclarationAccepted(false);
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Manuscript Submission Studio"
    >
      <div className="bg-[#FAF7F0] text-slate-900 rounded-2xl border border-stone-200 shadow-2xl w-full max-w-5xl max-h-[94vh] flex flex-col overflow-hidden">
        <div className="px-5 sm:px-6 py-4 bg-white border-b border-stone-200 flex items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0B7A5A]">
              Contributor Desk · {orgName}
            </p>
            <h2 className="font-editorial-display text-2xl text-slate-900 leading-tight">
              Submit a Publication
            </h2>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            className="p-2 rounded-lg hover:bg-stone-100 text-slate-500 cursor-pointer"
            aria-label="Close studio"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {trackingCode ? (
          <div className="p-8 sm:p-14 text-center space-y-5 flex-1 overflow-y-auto">
            <div className="w-14 h-14 rounded-full bg-emerald-50 text-[#0B7A5A] border border-emerald-200 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <div className="space-y-2 max-w-md mx-auto">
              <h3 className="font-editorial-display text-3xl text-slate-900">
                Manuscript Received
              </h3>
              <p className="font-editorial-body text-sm text-slate-600 leading-relaxed">
                Your submission is now in the editorial review queue. Save the tracking code below for reference.
              </p>
            </div>
            <div className="inline-flex items-center gap-3 px-5 py-3 bg-white border border-stone-300 rounded-xl">
              <span className="font-mono text-lg font-bold tracking-wider text-slate-900 tabular-nums">
                {trackingCode}
              </span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(trackingCode);
                  setCopiedCode(true);
                  setTimeout(() => setCopiedCode(false), 1800);
                }}
                className="text-xs font-semibold text-[#0B7A5A] inline-flex items-center gap-1 cursor-pointer"
              >
                {copiedCode ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copiedCode ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            <div>
              <button
                type="button"
                onClick={resetAndClose}
                className="px-6 py-2.5 bg-slate-900 text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                Return to Publications
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
            {errorMsg && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg text-xs font-medium">
                {errorMsg}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-6">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Title *</label>
                <input
                  type="text"
                  required
                  dir={dir}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Enter a clear title for your story, writing, diary, or article"
                  className="w-full px-3.5 py-2.5 bg-white border border-stone-300 rounded-lg text-sm font-editorial-display focus:outline-none focus:border-[#0B7A5A]"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Format</label>
                <select
                  value={format}
                  onChange={(e) => setFormat(e.target.value as PublicationFormat)}
                  className="w-full px-3 py-2.5 bg-white border border-stone-300 rounded-lg text-xs"
                >
                  {(Object.keys(PUBLICATION_FORMAT_LABELS) as PublicationFormat[]).map((f) => (
                    <option key={f} value={f}>{PUBLICATION_FORMAT_LABELS[f]}</option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Student Age</label>
                <select
                  value={studentAge}
                  onChange={(e) => setStudentAge(e.target.value)}
                  className="w-full px-3 py-2.5 bg-white border border-stone-300 rounded-lg text-xs"
                >
                  <option value="">Any / Not set</option>
                  {STUDENT_AGES.map((age) => (
                    <option key={age} value={String(age)}>
                      Age {age}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Language</label>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as PublicationLanguage)}
                  className="w-full px-3 py-2.5 bg-white border border-stone-300 rounded-lg text-xs"
                >
                  {PUBLICATION_LANGUAGES.map((l) => (
                    <option key={l} value={l}>{l}</option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-12">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Summary Deck / Abstract *</label>
                <textarea
                  rows={2}
                  required
                  dir={dir}
                  value={deck}
                  onChange={(e) => setDeck(e.target.value)}
                  placeholder="2–3 sentences summarizing your argument, findings, or outreach report"
                  className="w-full px-3.5 py-2 bg-white border border-stone-300 rounded-lg text-xs leading-relaxed"
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-4 text-xs">
                  <button
                    type="button"
                    onClick={() => setPane('write')}
                    className={`inline-flex items-center gap-1.5 cursor-pointer pb-1 border-b-2 ${
                      pane === 'write' ? 'border-[#0B7A5A] text-slate-900 font-semibold' : 'border-transparent text-slate-500'
                    }`}
                  >
                    <PenLine className="w-3.5 h-3.5" /> Write
                  </button>
                  <button
                    type="button"
                    onClick={() => setPane('preview')}
                    className={`inline-flex items-center gap-1.5 cursor-pointer pb-1 border-b-2 ${
                      pane === 'preview' ? 'border-[#0B7A5A] text-slate-900 font-semibold' : 'border-transparent text-slate-500'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" /> Preview
                  </button>
                </div>
                <span className="text-[11px] text-slate-500 tabular-nums">
                  {wordCount} words · ~{readTime} min read · Draft auto-saved locally
                </span>
              </div>

              {pane === 'write' ? (
                <textarea
                  rows={10}
                  dir={dir}
                  value={markdownContent}
                  onChange={(e) => setMarkdownContent(e.target.value)}
                  placeholder={`Write your manuscript here. Formatting tips:\n## Section Heading\n> Blockquote\n>> Pull quote\n- Bullet list\n:::rtl Arabic/Urdu passage :::`}
                  className={`w-full p-4 bg-white border border-stone-300 rounded-xl text-sm leading-[1.75] focus:outline-none focus:border-[#0B7A5A] ${
                    language === 'Arabic' ? 'font-editorial-rtl-ar' : language === 'Urdu' ? 'font-editorial-rtl-ur' : 'font-mono text-xs sm:text-sm'
                  }`}
                />
              ) : (
                <div
                  dir={dir}
                  className={`min-h-[240px] max-h-[380px] overflow-y-auto p-6 bg-white border border-stone-300 rounded-xl space-y-4 leading-[1.8] ${
                    language === 'Arabic' ? 'font-editorial-rtl-ar' : language === 'Urdu' ? 'font-editorial-rtl-ur' : 'font-editorial-body'
                  }`}
                >
                  {previewBlocks.length === 0 ? (
                    <p className="text-xs text-slate-400 font-sans">Start writing to see live editorial preview.</p>
                  ) : (
                    previewBlocks.map((b, i) => {
                      if (b.type === 'h2') return <h2 key={i} className="font-editorial-display text-2xl">{b.text}</h2>;
                      if (b.type === 'h3') return <h3 className="font-editorial-display text-xl" key={i}>{b.text}</h3>;
                      if (b.type === 'blockquote' || b.type === 'pullquote') {
                        return <blockquote key={i} className="pl-4 border-l border-stone-300 italic text-slate-700">{b.text}</blockquote>;
                      }
                      if (b.type === 'rtl_block') return <p key={i} dir="rtl" className="font-editorial-rtl-ar text-right text-lg">{b.text}</p>;
                      if (b.type === 'ul') return <ul key={i} className="list-disc ps-5">{b.items.map((x, j) => <li key={j}>{x}</li>)}</ul>;
                      if (b.type === 'ol') return <ol key={i} className="list-decimal ps-5">{b.items.map((x, j) => <li key={j}>{x}</li>)}</ol>;
                      if (b.type === 'hr') return <hr key={i} className="border-stone-200" />;
                      if (b.type === 'figure') return <img key={i} src={b.url} alt={b.alt} className="rounded-lg max-h-60" />;
                      return <p key={i}>{b.text}</p>;
                    })
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-stone-200">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-stone-300 rounded-lg text-xs"
                >
                  <option value="">General Editorial</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Open Call for Papers</label>
                <select
                  value={cfpId}
                  onChange={(e) => setCfpId(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-stone-300 rounded-lg text-xs"
                >
                  <option value="">Open Submission</option>
                  {cfps.filter((c) => c.status === 'open').map((c) => (
                    <option key={c.id} value={c.id}>{c.title}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Linked Program (optional)</label>
                <select
                  value={programId}
                  onChange={(e) => setProgramId(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-stone-300 rounded-lg text-xs"
                >
                  <option value="">None</option>
                  {programs.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-3.5 bg-white border border-stone-200 rounded-xl flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-800">Cover Image (optional)</p>
                  <p className="text-[11px] text-slate-500 truncate">
                    {coverUrl ? 'Cover attached' : 'Crop & upload JPEG/PNG/WebP'}
                  </p>
                </div>
                <label className="shrink-0 px-3 py-2 bg-stone-100 hover:bg-stone-200 text-slate-800 rounded-lg text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5">
                  <Crop className="w-3.5 h-3.5" />
                  <span>{isUploadingCover ? 'Uploading...' : coverUrl ? 'Replace' : 'Upload'}</span>
                  <input type="file" accept="image/*" className="hidden" onChange={handleCoverSelect} />
                </label>
              </div>

              <div className="p-3.5 bg-white border border-stone-200 rounded-xl flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-800">PDF Manuscript (optional)</p>
                  <p className="text-[11px] text-slate-500 truncate">
                    {pdfUrl ? 'PDF attached' : 'Attach formatted paper or press clipping'}
                  </p>
                </div>
                <label className="shrink-0 px-3 py-2 bg-stone-100 hover:bg-stone-200 text-slate-800 rounded-lg text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5">
                  {pdfUrl ? <FileText className="w-3.5 h-3.5 text-[#0B7A5A]" /> : <Upload className="w-3.5 h-3.5" />}
                  <span>{isUploadingPdf ? 'Uploading...' : pdfUrl ? 'Replace PDF' : 'Upload PDF'}</span>
                  <input type="file" accept="application/pdf" className="hidden" onChange={handlePdfUpload} />
                </label>
              </div>
            </div>

            <div className="pt-2 border-t border-stone-200 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
                Author Attribution (Private email stays hidden from public readers)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                <input
                  type="text"
                  required
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  placeholder="Full Name *"
                  className="px-3 py-2 bg-white border border-stone-300 rounded-lg text-xs"
                />
                <input
                  type="email"
                  value={authorEmail}
                  onChange={(e) => setAuthorEmail(e.target.value)}
                  placeholder="Email (private)"
                  className="px-3 py-2 bg-white border border-stone-300 rounded-lg text-xs"
                />
                <input
                  type="text"
                  value={authorDepartment}
                  onChange={(e) => setAuthorDepartment(e.target.value)}
                  placeholder="Department / Wing"
                  className="px-3 py-2 bg-white border border-stone-300 rounded-lg text-xs"
                />
                <input
                  type="text"
                  value={keywordsText}
                  onChange={(e) => setKeywordsText(e.target.value)}
                  placeholder="Keywords (comma-separated)"
                  className="px-3 py-2 bg-white border border-stone-300 rounded-lg text-xs"
                />
              </div>

              <div className="space-y-2 pt-1">
                <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isAnonymousReview}
                    onChange={(e) => setIsAnonymousReview(e.target.checked)}
                    className="mt-0.5 accent-[#0B7A5A]"
                  />
                  <span>Request blind faculty review (hide my name from external reviewers until decision)</span>
                </label>

                <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    required
                    checked={declarationAccepted}
                    onChange={(e) => setDeclarationAccepted(e.target.checked)}
                    className="mt-0.5 accent-[#0B7A5A]"
                  />
                  <span>
                    I confirm this work is original, properly cites external sources, and grants {orgName} permission to archive and publish it upon editorial approval.
                  </span>
                </label>
              </div>
            </div>

            <div className="pt-4 border-t border-stone-200 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={resetAndClose}
                className="px-4 py-2.5 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-6 py-2.5 bg-[#0B7A5A] hover:bg-[#096449] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-60"
              >
                {isSubmitting ? 'Submitting...' : 'Submit for Editorial Review'}
              </button>
            </div>
          </form>
        )}
      </div>

      <ImageCropModal
        isOpen={isCropOpen}
        imageSrc={cropSrc}
        onClose={() => setIsCropOpen(false)}
        onCropComplete={handleCropDone}
      />
    </div>
  );
};
