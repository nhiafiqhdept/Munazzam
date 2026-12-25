import React, { useEffect, useRef, useState } from 'react';
import {
  Send,
  Upload,
  Image as ImageIcon,
  X,
  Check,
  Link2,
  BookOpen,
  FileDown,
  Plus,
} from 'lucide-react';
import { Publication, PublicationBody, PublicationLanguage } from '../../types';
import {
  buildReadingArenaUrl,
  slugifyWritingType,
} from '../../utils/publicationUtils';
import {
  DEFAULT_WRITING_TYPES,
  compressCoverImageToDataUrl,
  simplePublicationsService,
} from '../../services/simplePublicationsService';

interface SimplePublishFormProps {
  orgId: string;
  customTypes: string[];
  editingPub?: Publication | null;
  editingBody?: PublicationBody | null;
  onCancelEdit?: () => void;
  onPublished: (result: {
    publication: Publication;
    body: PublicationBody;
    customTypes: string[];
  }) => void;
  onOpenArticle: (pub: Publication, body: PublicationBody) => void;
  onOpenPdf: (pub: Publication, body: PublicationBody) => void;
}

const CUSTOM_OPTION = '__custom__';
const LANGUAGES: PublicationLanguage[] = [
  'English',
  'Arabic',
  'Urdu',
  'Malayalam',
  'Bilingual',
  'Other',
];

function toDateInputValue(iso?: string): string {
  const d = iso ? new Date(iso) : new Date();
  const valid = Number.isNaN(d.getTime()) ? new Date() : d;
  const year = valid.getFullYear();
  const month = String(valid.getMonth() + 1).padStart(2, '0');
  const day = String(valid.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function dateInputToIso(value: string): string | undefined {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec((value || '').trim());
  if (!m) return undefined;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const d = new Date(year, month - 1, day, 12, 0, 0);
  if (Number.isNaN(d.getTime())) return undefined;
  return d.toISOString();
}

export const SimplePublishForm: React.FC<SimplePublishFormProps> = ({
  orgId,
  customTypes,
  editingPub,
  editingBody,
  onCancelEdit,
  onPublished,
  onOpenArticle,
  onOpenPdf,
}) => {
  const [title, setTitle] = useState('');
  const [authorName, setAuthorName] = useState('');
  const [selectedType, setSelectedType] = useState<string>('article');
  const [customTypeName, setCustomTypeName] = useState('');
  const [language, setLanguage] = useState<PublicationLanguage>('English');
  const [publicationDate, setPublicationDate] = useState<string>('');
  const [deck, setDeck] = useState('');
  const [content, setContent] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [externalUrl, setExternalUrl] = useState('');

  const [uploadingCover, setUploadingCover] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [lastPublished, setLastPublished] = useState<{
    publication: Publication;
    body: PublicationBody;
  } | null>(null);
  const [copiedDirect, setCopiedDirect] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const coverInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (editingPub) {
      setTitle(editingPub.title || '');
      setAuthorName(editingPub.authorDisplayNames?.join(', ') || '');
      const isBuiltIn = DEFAULT_WRITING_TYPES.some((t) => t.value === editingPub.format);
      if (isBuiltIn) {
        setSelectedType(editingPub.format);
        setCustomTypeName('');
      } else if (editingPub.customTypeLabel) {
        const matchedCustom = customTypes.find(
          (c) => c.toLowerCase() === editingPub.customTypeLabel!.toLowerCase()
        );
        if (matchedCustom) {
          setSelectedType(`custom:${matchedCustom}`);
          setCustomTypeName('');
        } else {
          setSelectedType(CUSTOM_OPTION);
          setCustomTypeName(editingPub.customTypeLabel);
        }
      } else {
        setSelectedType(CUSTOM_OPTION);
        setCustomTypeName(editingPub.format);
      }
      setLanguage(editingPub.language || 'English');
      setPublicationDate(toDateInputValue(editingPub.publishedAt || editingPub.createdAt));
      setDeck(editingPub.deck || '');
      setContent(editingBody?.markdownContent || '');
      setCoverUrl(editingPub.coverUrl || '');
      setExternalUrl(editingPub.externalUrl || '');
      setLastPublished(null);
      setErrorMsg('');
    }
  }, [editingPub, editingBody, customTypes]);

  const resetForm = () => {
    setTitle('');
    setAuthorName('');
    setSelectedType('article');
    setCustomTypeName('');
    setLanguage('English');
    setPublicationDate('');
    setDeck('');
    setContent('');
    setCoverUrl('');
    setExternalUrl('');
    setErrorMsg('');
  };

  const handleImportTextFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    try {
      const text = await file.text();
      if (!title.trim()) {
        const base = file.name.replace(/\.(md|txt|markdown)$/i, '').replace(/[-_]+/g, ' ').trim();
        if (base) setTitle(base);
      }
      setContent(text);
    } catch {
      setErrorMsg('Could not read that file. Please upload a .txt or .md file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please select a valid image file (JPG, PNG, or WebP).');
      e.target.value = '';
      return;
    }
    setUploadingCover(true);
    try {
      const dataUrl = await compressCoverImageToDataUrl(file);
      setCoverUrl(dataUrl);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not process cover image.');
    } finally {
      setUploadingCover(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const isAddingCustom = selectedType === CUSTOM_OPTION;
    const isSavedCustom = selectedType.startsWith('custom:');
    let typeValue = selectedType;
    let customLabel = '';

    if (isAddingCustom) {
      customLabel = customTypeName.trim();
      if (!customLabel) {
        setErrorMsg('Please enter the name of the new writing type.');
        return;
      }
      typeValue = slugifyWritingType(customLabel);
    } else if (isSavedCustom) {
      customLabel = selectedType.slice('custom:'.length);
      typeValue = slugifyWritingType(customLabel);
    }

    const resolvedPublishedAt = dateInputToIso(publicationDate);
    if (!resolvedPublishedAt) {
      setErrorMsg('Please select the specific publication date for this writing.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await simplePublicationsService.publishWriting(
        {
          existing: editingPub,
          orgId,
          title,
          authorName,
          typeValue,
          customTypeLabel: customLabel || undefined,
          deck,
          language,
          markdownContent: content,
          coverUrl: coverUrl.trim() || undefined,
          externalUrl: externalUrl.trim() || undefined,
          publishedAt: resolvedPublishedAt,
        },
        customTypes
      );
      onPublished(result);
      setLastPublished({ publication: result.publication, body: result.body });
      resetForm();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not publish right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const publishedDirectUrl = lastPublished
    ? buildReadingArenaUrl(lastPublished.publication.orgId, {
        pub: lastPublished.publication.slug || lastPublished.publication.id,
      })
    : '';

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-12">
      {lastPublished && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-5 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#0B7A5A]">
                {editingPub ? 'Changes Saved Live' : 'Published Immediately'}
              </p>
              <h3 className="font-editorial-display text-xl text-slate-900 mt-0.5">
                {lastPublished.publication.title}
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                By {lastPublished.publication.authorDisplayNames?.join(', ')} · Available now in the Reading Arena
              </p>
            </div>
            <button
              type="button"
              onClick={() => setLastPublished(null)}
              className="text-slate-400 hover:text-slate-700 cursor-pointer"
              aria-label="Dismiss notice"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(publishedDirectUrl).then(() => {
                  setCopiedDirect(true);
                  setTimeout(() => setCopiedDirect(false), 2000);
                });
              }}
              className="px-3 py-1.5 bg-white border border-emerald-300 hover:border-[#0B7A5A] text-xs font-semibold text-slate-800 rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
            >
              {copiedDirect ? <Check className="w-3.5 h-3.5 text-[#0B7A5A]" /> : <Link2 className="w-3.5 h-3.5 text-[#0B7A5A]" />}
              <span>{copiedDirect ? 'Direct Link Copied' : 'Copy Direct Link'}</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenArticle(lastPublished.publication, lastPublished.body)}
              className="px-3 py-1.5 bg-white border border-stone-300 hover:border-[#0B7A5A] text-xs font-semibold text-slate-800 rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Read Now</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenPdf(lastPublished.publication, lastPublished.body)}
              className="px-3 py-1.5 bg-[#0B7A5A] hover:bg-[#096449] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>Download PDF</span>
            </button>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white border border-stone-200 rounded-2xl p-5 sm:p-8 space-y-5">
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-stone-200">
          <div>
            <h2 className="font-editorial-display text-2xl sm:text-3xl text-slate-900">
              {editingPub ? 'Edit Published Writing' : 'Publish a Writing'}
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Upload your already-edited article, story, essay, diary, or any other writing — it goes live immediately under the author’s name.
            </p>
          </div>
          {editingPub && onCancelEdit && (
            <button
              type="button"
              onClick={() => {
                resetForm();
                onCancelEdit();
              }}
              className="px-3 py-1.5 border border-stone-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-stone-50 cursor-pointer shrink-0"
            >
              Cancel Edit
            </button>
          )}
        </div>

        {/* Title */}
        <div>
          <label className="block text-xs font-semibold text-slate-800 mb-1.5">
            Title <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={240}
            required
            placeholder="Enter the title of the writing"
            className="w-full px-3.5 py-2.5 bg-white border border-stone-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:border-[#0B7A5A]"
          />
        </div>

        {/* Author + Date + Type + Language */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-800 mb-1.5">
              Author Name <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              maxLength={120}
              required
              placeholder="e.g., Amina Rahman"
              className="w-full px-3.5 py-2.5 bg-white border border-stone-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:border-[#0B7A5A]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-800 mb-1.5">
              Publication Date <span className="text-rose-500">*</span>
            </label>
            <input
              type="date"
              value={publicationDate}
              onChange={(e) => setPublicationDate(e.target.value)}
              required
              aria-label="Publication Date"
              className="w-full px-3.5 py-2.5 bg-white border border-stone-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:border-[#0B7A5A]"
            />
            <p className="text-[11px] text-slate-400 mt-1">
              Pick the exact date to show on this writing and PDF.
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-800 mb-1.5">
              Type of Writing <span className="text-rose-500">*</span>
            </label>
            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              className="w-full px-3 py-2.5 bg-white border border-stone-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:border-[#0B7A5A]"
            >
              {DEFAULT_WRITING_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
              {customTypes.length > 0 && (
                <optgroup label="Custom Types">
                  {customTypes.map((ct) => (
                    <option key={ct} value={`custom:${ct}`}>
                      {ct}
                    </option>
                  ))}
                </optgroup>
              )}
              <option value={CUSTOM_OPTION}>+ Add custom type...</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-800 mb-1.5">Language</label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as PublicationLanguage)}
              className="w-full px-3 py-2.5 bg-white border border-stone-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:border-[#0B7A5A]"
            >
              {LANGUAGES.map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Inline Custom Writing Type Input */}
        {selectedType === CUSTOM_OPTION && (
          <div className="bg-[#FAF7F0] border border-stone-200 rounded-xl p-4 space-y-2">
            <label className="block text-xs font-semibold text-slate-800 flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5 text-[#0B7A5A]" />
              <span>New Writing Type Name</span>
            </label>
            <input
              type="text"
              value={customTypeName}
              onChange={(e) => setCustomTypeName(e.target.value)}
              maxLength={48}
              required
              placeholder="e.g., Memoir, Speech, Travelogue, Book Review"
              className="w-full px-3.5 py-2 bg-white border border-stone-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:border-[#0B7A5A]"
            />
            <p className="text-[11px] text-slate-500">
              This type will be saved and automatically available in the dropdown next time.
            </p>
          </div>
        )}

        {/* Short Summary */}
        <div>
          <label className="block text-xs font-semibold text-slate-800 mb-1.5">
            Short Summary <span className="font-normal text-slate-400">(optional)</span>
          </label>
          <input
            type="text"
            value={deck}
            onChange={(e) => setDeck(e.target.value)}
            maxLength={500}
            placeholder="Brief subtitle or intro (auto-generated from your opening text if left blank)"
            className="w-full px-3.5 py-2.5 bg-white border border-stone-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:border-[#0B7A5A]"
          />
        </div>

        {/* Content */}
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="block text-xs font-semibold text-slate-800">
              Full Writing Content <span className="text-rose-500">*</span>
            </label>
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.md,.markdown,text/plain,text/markdown"
                onChange={handleImportTextFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-2.5 py-1 border border-stone-300 bg-white hover:border-[#0B7A5A] rounded-md text-[11px] font-semibold text-slate-700 hover:text-[#0B7A5A] inline-flex items-center gap-1 cursor-pointer transition-colors"
              >
                <Upload className="w-3 h-3" />
                <span>Import .txt / .md</span>
              </button>
            </div>
          </div>

          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            required
            rows={14}
            placeholder="Paste your edited writing here... Use ## for headings, > for quotes, and blank lines between paragraphs."
            className="w-full px-3.5 py-3 bg-white border border-stone-300 rounded-lg text-sm font-editorial-body leading-relaxed text-slate-900 focus:outline-none focus:border-[#0B7A5A] resize-y"
          />
          <p className="text-[11px] text-slate-400">
            Supports clean Markdown (## headings, **bold**, *italic*, &gt; quotes, lists) as well as Arabic, Urdu, and Malayalam text.
          </p>
        </div>

        {/* Cover Image */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-800">
              Cover Image <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={coverUrl.startsWith('data:') ? '' : coverUrl}
                onChange={(e) => setCoverUrl(e.target.value)}
                placeholder={coverUrl.startsWith('data:') ? 'Uploaded image ready' : 'Paste image URL or upload'}
                className="flex-1 min-w-0 px-3 py-2 bg-white border border-stone-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:border-[#0B7A5A]"
              />
              <input
                ref={coverInputRef}
                type="file"
                accept="image/*"
                onChange={handleCoverUpload}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploadingCover}
                onClick={() => coverInputRef.current?.click()}
                className="px-3 py-2 border border-stone-300 bg-white hover:border-[#0B7A5A] rounded-lg text-xs font-semibold text-slate-700 inline-flex items-center gap-1 cursor-pointer shrink-0 disabled:opacity-60"
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>{uploadingCover ? '...' : 'Upload'}</span>
              </button>
            </div>
            {coverUrl && (
              <div className="relative mt-2 inline-block">
                <img
                  src={coverUrl}
                  alt="Cover preview"
                  className="h-24 w-40 object-cover rounded-lg border border-stone-200"
                />
                <button
                  type="button"
                  onClick={() => setCoverUrl('')}
                  className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-slate-900 text-white flex items-center justify-center cursor-pointer"
                  aria-label="Remove cover"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-800">
              External PDF / Source Link <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              type="text"
              value={externalUrl}
              onChange={(e) => setExternalUrl(e.target.value)}
              placeholder="https://... (if you also want to link an external file)"
              className="w-full px-3 py-2 bg-white border border-stone-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:border-[#0B7A5A]"
            />
          </div>
        </div>

        {errorMsg && (
          <div className="px-3.5 py-2.5 bg-rose-50 border border-rose-200 rounded-lg text-xs font-medium text-rose-800">
            {errorMsg}
          </div>
        )}

        <div className="pt-3 border-t border-stone-200 flex items-center justify-end gap-3">
          {!editingPub && (
            <button
              type="button"
              onClick={resetForm}
              className="px-4 py-2.5 border border-stone-300 rounded-lg text-xs font-semibold text-slate-600 hover:bg-stone-50 cursor-pointer"
            >
              Clear
            </button>
          )}
          <button
            type="submit"
            disabled={submitting || uploadingCover}
            className="px-5 py-2.5 bg-[#0B7A5A] hover:bg-[#096449] disabled:opacity-60 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-2 cursor-pointer transition-colors"
          >
            <Send className="w-3.5 h-3.5" />
            <span>
              {submitting
                ? 'Publishing...'
                : editingPub
                ? 'Save Changes'
                : 'Publish Directly'}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
};
