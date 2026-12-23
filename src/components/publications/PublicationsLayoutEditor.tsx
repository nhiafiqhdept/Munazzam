import React, { useEffect, useRef, useState } from 'react';
import {
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Eye,
  EyeOff,
  Save,
  RotateCcw,
  Pencil,
  Check,
  X,
  Upload,
  ExternalLink,
} from 'lucide-react';
import {
  CustomPublicationSection,
  Organization,
  PublicationBuiltInSectionsConfig,
  PublicationFormat,
  PublicationSettings,
} from '../../types';
import { PUBLICATION_FORMAT_LABELS } from '../../utils/publicationUtils';
import { publicationsService } from '../../services/publicationsService';

interface PublicationsLayoutEditorProps {
  org: Organization;
  settings: PublicationSettings | null;
  onSaved: () => Promise<void>;
  onSettingsUpdated?: (updated: PublicationSettings) => void;
  onPreviewHub?: () => void;
  onFlash: (type: 'ok' | 'err', msg: string) => void;
}

const ALL_FORMATS: PublicationFormat[] = [
  'article',
  'essay',
  'story',
  'writing',
  'diary',
  'poetry',
  'research',
  'newsletter',
  'outreach',
  'press_clipping',
  'audio_video',
];

const DEFAULT_SECTION_CONFIG: Required<PublicationBuiltInSectionsConfig> = {
  showCfpRibbon: true,
  showCoverStory: true,
  showFeatured: true,
  showArchiveShelf: true,
  showIssuesShelf: true,
  showOutreachShelf: true,
  showOfflineShelf: true,
  showEditorialBoard: true,
  featuredTitle: 'Featured Selections',
  featuredSubtitle: 'Curated essays, stories, writings & outreach reports',
  archiveTabLabel: 'Archive Index',
  issuesTabLabel: 'Issues & Volumes',
  outreachTabLabel: 'Outreach Reports',
  offlineTabLabel: 'Saved Offline',
  editorialBoardTitle: 'Editorial Board & Contributors',
};

function normalizeInputUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) return trimmed;
  if (trimmed.startsWith('data:image/')) return trimmed;
  if (/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(\/.*)?$/.test(trimmed)) {
    return `https://${trimmed}`;
  }
  return trimmed;
}

export const PublicationsLayoutEditor: React.FC<PublicationsLayoutEditorProps> = ({
  org,
  settings,
  onSaved,
  onSettingsUpdated,
  onPreviewHub,
  onFlash,
}) => {
  const [heroEyebrow, setHeroEyebrow] = useState(settings?.heroEyebrow || '');
  const [heroTitle, setHeroTitle] = useState(settings?.heroTitle || '');
  const [heroSubtitle, setHeroSubtitle] = useState(settings?.heroSubtitle || '');

  const [sectionConfig, setSectionConfig] = useState<Required<PublicationBuiltInSectionsConfig>>({
    ...DEFAULT_SECTION_CONFIG,
    ...(settings?.sectionConfig || {}),
  });

  const [customSections, setCustomSections] = useState<CustomPublicationSection[]>(
    Array.isArray(settings?.customSections) ? settings!.customSections! : []
  );

  const [enabledFormats, setEnabledFormats] = useState<PublicationFormat[]>(
    Array.isArray(settings?.enabledFormats) && settings!.enabledFormats!.length > 0
      ? settings!.enabledFormats!
      : ALL_FORMATS
  );

  // Add / Edit custom section draft form
  const [editingSectionId, setEditingSectionId] = useState<string | null>(null);
  const [secEyebrow, setSecEyebrow] = useState('');
  const [secTitle, setSecTitle] = useState('');
  const [secBody, setSecBody] = useState('');
  const [secImageUrl, setSecImageUrl] = useState('');
  const [secLinkLabel, setSecLinkLabel] = useState('');
  const [secLinkUrl, setSecLinkUrl] = useState('');
  const [secPlacement, setSecPlacement] = useState<'top' | 'middle' | 'bottom'>('top');
  const [secTone, setSecTone] = useState<'cream' | 'white' | 'emerald' | 'navy'>('cream');
  const [uploadingImage, setUploadingImage] = useState(false);

  const [saving, setSaving] = useState(false);
  const [hasUnsavedText, setHasUnsavedText] = useState(false);
  const [inlineStatus, setInlineStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const lastSyncedRef = useRef<string>(`${org.id}:${settings?.updatedAt || ''}`);
  const customFormRef = useRef<HTMLFormElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  // Keep form synced whenever org changes or external settings refresh (without overwriting active typing)
  useEffect(() => {
    const syncKey = `${org.id}:${settings?.updatedAt || ''}`;
    if (syncKey === lastSyncedRef.current) return;
    if (hasUnsavedText && syncKey.startsWith(`${org.id}:`)) return;
    lastSyncedRef.current = syncKey;
    setHeroEyebrow(settings?.heroEyebrow || '');
    setHeroTitle(settings?.heroTitle || '');
    setHeroSubtitle(settings?.heroSubtitle || '');
    setSectionConfig({
      ...DEFAULT_SECTION_CONFIG,
      ...(settings?.sectionConfig || {}),
    });
    setCustomSections(Array.isArray(settings?.customSections) ? settings!.customSections! : []);
    setEnabledFormats(
      Array.isArray(settings?.enabledFormats) && settings!.enabledFormats!.length > 0
        ? settings!.enabledFormats!
        : ALL_FORMATS
    );
    setHasUnsavedText(false);
  }, [org.id, settings, hasUnsavedText]);

  const showStatus = (type: 'ok' | 'err', text: string) => {
    setInlineStatus({ type, text });
    onFlash(type, text);
    setTimeout(() => {
      setInlineStatus((prev) => (prev?.text === text ? null : prev));
    }, 3800);
  };

  const persistSnapshot = async (
    overrides?: Partial<{
      heroEyebrow: string;
      heroTitle: string;
      heroSubtitle: string;
      sectionConfig: Required<PublicationBuiltInSectionsConfig>;
      customSections: CustomPublicationSection[];
      enabledFormats: PublicationFormat[];
    }>,
    successMsg?: string
  ) => {
    const nextEyebrow = overrides?.heroEyebrow ?? heroEyebrow;
    const nextTitle = overrides?.heroTitle ?? heroTitle;
    const nextSubtitle = overrides?.heroSubtitle ?? heroSubtitle;
    const nextSectionConfig = overrides?.sectionConfig ?? sectionConfig;
    const nextCustomSections = overrides?.customSections ?? customSections;
    const nextEnabledFormats = overrides?.enabledFormats ?? enabledFormats;

    setSaving(true);
    try {
      const updated = await publicationsService.saveSettings(org.id, {
        orgName: org.name,
        collegeName: org.college_name || '',
        heroEyebrow: nextEyebrow.trim(),
        heroTitle: nextTitle.trim(),
        heroSubtitle: nextSubtitle.trim(),
        sectionConfig: nextSectionConfig,
        customSections: nextCustomSections,
        enabledFormats: nextEnabledFormats,
      });
      lastSyncedRef.current = `${org.id}:${updated?.updatedAt || ''}`;
      setHasUnsavedText(false);
      onSettingsUpdated?.(updated);
      await onSaved();
      showStatus(
        'ok',
        successMsg || 'Saved — live in both Reading Hub and Public Reading Arena.'
      );
    } catch (err: any) {
      showStatus('err', err?.message || 'Could not save section changes. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const resetSectionForm = () => {
    setEditingSectionId(null);
    setSecEyebrow('');
    setSecTitle('');
    setSecBody('');
    setSecImageUrl('');
    setSecLinkLabel('');
    setSecLinkUrl('');
    setSecPlacement('top');
    setSecTone('cream');
  };

  const handleSaveCustomSection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!secTitle.trim()) {
      showStatus('err', 'Please enter a section heading.');
      return;
    }

    const cleanImageUrl = normalizeInputUrl(secImageUrl);
    const cleanLinkUrl = normalizeInputUrl(secLinkUrl);

    let nextList: CustomPublicationSection[];
    let msg: string;
    if (editingSectionId) {
      nextList = customSections.map((s) =>
        s.id === editingSectionId
          ? {
              ...s,
              eyebrow: secEyebrow.trim() || undefined,
              title: secTitle.trim(),
              body: secBody.trim(),
              imageUrl: cleanImageUrl || undefined,
              linkLabel: secLinkLabel.trim() || undefined,
              linkUrl: cleanLinkUrl || undefined,
              placement: secPlacement,
              tone: secTone,
            }
          : s
      );
      msg = 'Custom section updated and saved live.';
    } else {
      const nextItem: CustomPublicationSection = {
        id: `csec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        eyebrow: secEyebrow.trim() || undefined,
        title: secTitle.trim(),
        body: secBody.trim(),
        imageUrl: cleanImageUrl || undefined,
        linkLabel: secLinkLabel.trim() || undefined,
        linkUrl: cleanLinkUrl || undefined,
        placement: secPlacement,
        tone: secTone,
        visible: true,
      };
      nextList = [...customSections, nextItem];
      msg = 'Custom section added and saved live.';
    }

    setCustomSections(nextList);
    resetSectionForm();
    await persistSnapshot({ customSections: nextList }, msg);
  };

  const handleUploadSectionImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingImage(true);
    try {
      const uploaded = await publicationsService.uploadMedia(file, org.id);
      if (uploaded.url) {
        setSecImageUrl(uploaded.url);
        showStatus('ok', 'Section image uploaded. Click Add/Update Section to save.');
      }
    } catch (err: any) {
      showStatus('err', err?.message || 'Image upload failed.');
    } finally {
      setUploadingImage(false);
    }
  };

  const startEditCustom = (s: CustomPublicationSection) => {
    setEditingSectionId(s.id);
    setSecEyebrow(s.eyebrow || '');
    setSecTitle(s.title);
    setSecBody(s.body || '');
    setSecImageUrl(s.imageUrl || '');
    setSecLinkLabel(s.linkLabel || '');
    setSecLinkUrl(s.linkUrl || '');
    setSecPlacement(s.placement);
    setSecTone(s.tone);
    setTimeout(() => {
      customFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 50);
  };

  const moveCustom = async (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= customSections.length) return;
    const copy = [...customSections];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    setCustomSections(copy);
    await persistSnapshot({ customSections: copy }, 'Section order updated.');
  };

  const toggleCustomVisibility = async (secId: string) => {
    const nextList = customSections.map((x) =>
      x.id === secId ? { ...x, visible: !x.visible } : x
    );
    setCustomSections(nextList);
    await persistSnapshot({ customSections: nextList }, 'Section visibility updated.');
  };

  const deleteCustomSection = async (secId: string) => {
    const nextList = customSections.filter((x) => x.id !== secId);
    setCustomSections(nextList);
    if (editingSectionId === secId) resetSectionForm();
    await persistSnapshot({ customSections: nextList }, 'Custom section deleted.');
  };

  const toggleBuiltInSection = async (key: keyof PublicationBuiltInSectionsConfig) => {
    const nextVal = sectionConfig[key] === false;
    const nextCfg = { ...sectionConfig, [key]: nextVal };
    setSectionConfig(nextCfg);
    await persistSnapshot(
      { sectionConfig: nextCfg },
      nextVal ? 'Section shown on Reading Hub & Arena.' : 'Section hidden from Reading Hub & Arena.'
    );
  };

  const toggleFormat = async (fmt: PublicationFormat) => {
    let nextFormats: PublicationFormat[];
    if (enabledFormats.includes(fmt)) {
      if (enabledFormats.length === 1) {
        showStatus('err', 'At least one publication format must stay active.');
        return;
      }
      nextFormats = enabledFormats.filter((f) => f !== fmt);
    } else {
      nextFormats = [...enabledFormats, fmt];
    }
    setEnabledFormats(nextFormats);
    await persistSnapshot({ enabledFormats: nextFormats }, 'Active writing formats updated.');
  };

  const handleResetDefaults = async () => {
    setHeroEyebrow('');
    setHeroTitle('');
    setHeroSubtitle('');
    setSectionConfig(DEFAULT_SECTION_CONFIG);
    setEnabledFormats(ALL_FORMATS);
    await persistSnapshot(
      {
        heroEyebrow: '',
        heroTitle: '',
        heroSubtitle: '',
        sectionConfig: DEFAULT_SECTION_CONFIG,
        enabledFormats: ALL_FORMATS,
      },
      'Default masthead, built-in sections, and formats restored.'
    );
  };

  const builtInToggles: {
    key: keyof PublicationBuiltInSectionsConfig;
    label: string;
    desc: string;
    renameKey?: keyof PublicationBuiltInSectionsConfig;
    renamePlaceholder?: string;
  }[] = [
    {
      key: 'showCfpRibbon',
      label: 'Call for Papers Banner',
      desc: 'Top announcement strip for open submission calls.',
    },
    {
      key: 'showCoverStory',
      label: 'Lead Cover Story',
      desc: 'Large hero story spotlight with image, summary, Like & PDF buttons.',
    },
    {
      key: 'showFeatured',
      label: 'Featured Selections Grid',
      desc: '3-column editorial picks section below the cover story.',
      renameKey: 'featuredTitle',
      renamePlaceholder: 'Featured Selections',
    },
    {
      key: 'showArchiveShelf',
      label: 'Archive Index Tab',
      desc: 'Searchable list of all writings with format, category & language filters.',
      renameKey: 'archiveTabLabel',
      renamePlaceholder: 'Archive Index',
    },
    {
      key: 'showIssuesShelf',
      label: 'Issues & Volumes Tab',
      desc: 'Published digital magazines & downloadable anthology PDFs.',
      renameKey: 'issuesTabLabel',
      renamePlaceholder: 'Issues & Volumes',
    },
    {
      key: 'showOutreachShelf',
      label: 'Outreach Reports Tab',
      desc: 'Field reports, beneficiaries & community outreach documentation.',
      renameKey: 'outreachTabLabel',
      renamePlaceholder: 'Outreach Reports',
    },
    {
      key: 'showOfflineShelf',
      label: 'Saved Offline Tab',
      desc: 'Articles saved locally in the reader’s browser for offline reading.',
      renameKey: 'offlineTabLabel',
      renamePlaceholder: 'Saved Offline',
    },
    {
      key: 'showEditorialBoard',
      label: 'Editorial Board & Contributors',
      desc: 'Grid of author & editor profiles at the bottom of the page.',
      renameKey: 'editorialBoardTitle',
      renamePlaceholder: 'Editorial Board & Contributors',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="bg-white border border-stone-200 rounded-xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="space-y-1">
          <h3 className="font-editorial-display text-2xl text-slate-900">
            Page &amp; Section Editor
          </h3>
          <p className="text-xs text-slate-500">
            Toggles, custom sections, ordering, and format switches save instantly. Use{' '}
            <strong className="text-slate-700">Save Text Changes</strong> after editing the masthead or renaming headings.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onPreviewHub && (
            <button
              type="button"
              onClick={onPreviewHub}
              className="px-3.5 py-2 border border-stone-300 bg-white hover:bg-stone-50 text-slate-700 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Preview Hub</span>
            </button>
          )}
          <button
            type="button"
            disabled={saving}
            onClick={handleResetDefaults}
            className="px-3.5 py-2 border border-stone-300 bg-white hover:bg-stone-50 text-slate-700 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Defaults</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() =>
              persistSnapshot(
                undefined,
                'All masthead and section changes saved live.'
              )
            }
            className="px-4 py-2 bg-[#0B7A5A] hover:bg-[#096449] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Saving...' : hasUnsavedText ? 'Save Text Changes *' : 'Save Page Changes'}</span>
          </button>
        </div>
      </div>

      {inlineStatus && (
        <div
          className={`px-4 py-2.5 rounded-xl border text-xs font-semibold ${
            inlineStatus.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          {inlineStatus.text}
        </div>
      )}

      {/* 1. Masthead Text */}
      <section className="bg-white border border-stone-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-xs font-bold uppercase tracking-[0.14em] text-[#0B7A5A]">
              1 · Masthead &amp; Title
            </h4>
            <p className="text-xs text-slate-500 mt-0.5">
              Leave any field blank to use the default institutional text.
            </p>
          </div>
          {hasUnsavedText && (
            <span className="text-[11px] font-semibold text-amber-700">
              Unsaved text edits — click Save Text Changes
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Eyebrow Label</label>
            <input
              type="text"
              value={heroEyebrow}
              onChange={(e) => {
                setHeroEyebrow(e.target.value);
                setHasUnsavedText(true);
              }}
              placeholder={`${org.name} · Press & Archive`}
              className="w-full px-3 py-2 border border-stone-300 rounded-lg text-xs focus:outline-none focus:border-[#0B7A5A]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Main Page Title</label>
            <input
              type="text"
              value={heroTitle}
              onChange={(e) => {
                setHeroTitle(e.target.value);
                setHasUnsavedText(true);
              }}
              placeholder="Publications & Outreach"
              className="w-full px-3 py-2 border border-stone-300 rounded-lg text-xs focus:outline-none focus:border-[#0B7A5A]"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">Subtitle / Description</label>
            <textarea
              rows={2}
              value={heroSubtitle}
              onChange={(e) => {
                setHeroSubtitle(e.target.value);
                setHasUnsavedText(true);
              }}
              placeholder="Essays, stories, student writings, diaries, peer-reviewed research, and outreach field reports."
              className="w-full px-3 py-2 border border-stone-300 rounded-lg text-xs focus:outline-none focus:border-[#0B7A5A]"
            />
          </div>
        </div>
      </section>

      {/* 2. Built-In Sections Show/Hide + Rename */}
      <section className="bg-white border border-stone-200 rounded-xl p-5 space-y-4">
        <div>
          <h4 className="text-xs font-bold uppercase tracking-[0.14em] text-[#0B7A5A]">
            2 · Show, Hide &amp; Rename Built-In Sections
          </h4>
          <p className="text-xs text-slate-500 mt-0.5">
            Clicking Shown/Hidden updates the reading room right away without deleting your saved writings.
          </p>
        </div>

        <div className="divide-y divide-stone-100 border border-stone-200 rounded-xl overflow-hidden">
          {builtInToggles.map((item) => {
            const isVisible = sectionConfig[item.key] !== false;
            return (
              <div
                key={item.key}
                className={`p-3.5 sm:p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 ${
                  isVisible ? 'bg-white' : 'bg-stone-50/90'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => toggleBuiltInSection(item.key)}
                    className={`mt-0.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0 disabled:opacity-60 ${
                      isVisible
                        ? 'border-emerald-300 bg-emerald-50 text-[#0B7A5A]'
                        : 'border-stone-300 bg-white text-slate-500'
                    }`}
                  >
                    {isVisible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    <span>{isVisible ? 'Shown' : 'Hidden'}</span>
                  </button>
                  <div className="min-w-0">
                    <div className={`text-xs font-semibold ${isVisible ? 'text-slate-900' : 'text-slate-500'}`}>
                      {item.label}
                    </div>
                    <div className="text-[11px] text-slate-500">{item.desc}</div>
                  </div>
                </div>

                {item.renameKey && (
                  <div className="md:w-64 shrink-0">
                    <input
                      type="text"
                      value={String(sectionConfig[item.renameKey] || '')}
                      onChange={(e) => {
                        setSectionConfig((prev) => ({ ...prev, [item.renameKey!]: e.target.value }));
                        setHasUnsavedText(true);
                      }}
                      placeholder={item.renamePlaceholder}
                      aria-label={`Rename ${item.label}`}
                      className="w-full px-3 py-1.5 border border-stone-300 bg-white rounded-lg text-xs focus:outline-none focus:border-[#0B7A5A]"
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {sectionConfig.showFeatured && (
          <div className="pt-1">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Featured Selections Subtitle
            </label>
            <input
              type="text"
              value={sectionConfig.featuredSubtitle}
              onChange={(e) => {
                setSectionConfig((prev) => ({ ...prev, featuredSubtitle: e.target.value }));
                setHasUnsavedText(true);
              }}
              className="w-full px-3 py-2 border border-stone-300 rounded-lg text-xs focus:outline-none focus:border-[#0B7A5A]"
            />
          </div>
        )}
      </section>

      {/* 3. Custom Sections Builder */}
      <section className="bg-white border border-stone-200 rounded-xl p-5 space-y-5">
        <div>
          <h4 className="text-xs font-bold uppercase tracking-[0.14em] text-[#0B7A5A]">
            3 · Custom Sections ({customSections.length})
          </h4>
          <p className="text-xs text-slate-500 mt-0.5">
            Add announcements, editor notes, student spotlights, contest rules, photo highlights, or resource links. Every change saves immediately.
          </p>
        </div>

        <form
          ref={customFormRef}
          onSubmit={handleSaveCustomSection}
          className={`bg-[#FAF7F0] border rounded-xl p-4 space-y-3 ${
            editingSectionId ? 'border-[#0B7A5A]' : 'border-stone-200'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-800">
              {editingSectionId ? 'Editing Custom Section' : 'Add a New Section'}
            </span>
            {editingSectionId && (
              <button
                type="button"
                onClick={resetSectionForm}
                className="text-xs text-slate-500 hover:text-slate-800 inline-flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" /> Cancel Edit
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <input
              type="text"
              value={secEyebrow}
              onChange={(e) => setSecEyebrow(e.target.value)}
              placeholder="Small label (e.g. Announcement, Welcome)"
              className="md:col-span-4 px-3 py-2 bg-white border border-stone-300 rounded-lg text-xs focus:outline-none focus:border-[#0B7A5A]"
            />
            <input
              type="text"
              required
              value={secTitle}
              onChange={(e) => setSecTitle(e.target.value)}
              placeholder="Section Heading *"
              className="md:col-span-8 px-3 py-2 bg-white border border-stone-300 rounded-lg text-xs focus:outline-none focus:border-[#0B7A5A]"
            />
            <textarea
              rows={3}
              value={secBody}
              onChange={(e) => setSecBody(e.target.value)}
              placeholder="Section content (write your message, rules, spotlight, or note)"
              className="md:col-span-12 px-3 py-2 bg-white border border-stone-300 rounded-lg text-xs leading-relaxed focus:outline-none focus:border-[#0B7A5A]"
            />
            <div className="md:col-span-4 flex gap-1.5">
              <input
                type="text"
                value={secImageUrl}
                onChange={(e) => setSecImageUrl(e.target.value)}
                placeholder="Image URL or /uploads/..."
                className="flex-1 min-w-0 px-3 py-2 bg-white border border-stone-300 rounded-lg text-xs focus:outline-none focus:border-[#0B7A5A]"
              />
              <input
                ref={imageInputRef}
                type="file"
                accept="image/*"
                onChange={handleUploadSectionImage}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploadingImage}
                onClick={() => imageInputRef.current?.click()}
                title="Upload image"
                className="px-2.5 py-2 bg-white hover:bg-stone-100 border border-stone-300 rounded-lg text-slate-700 inline-flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-60"
              >
                <Upload className="w-3.5 h-3.5" />
              </button>
            </div>
            <input
              type="text"
              value={secLinkLabel}
              onChange={(e) => setSecLinkLabel(e.target.value)}
              placeholder="Button label (e.g. Read Guidelines)"
              className="md:col-span-4 px-3 py-2 bg-white border border-stone-300 rounded-lg text-xs focus:outline-none focus:border-[#0B7A5A]"
            />
            <input
              type="text"
              value={secLinkUrl}
              onChange={(e) => setSecLinkUrl(e.target.value)}
              placeholder="Button link (https://... or /...)"
              className="md:col-span-4 px-3 py-2 bg-white border border-stone-300 rounded-lg text-xs focus:outline-none focus:border-[#0B7A5A]"
            />
            <div className="md:col-span-4">
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Placement
              </label>
              <select
                value={secPlacement}
                onChange={(e) => setSecPlacement(e.target.value as 'top' | 'middle' | 'bottom')}
                className="w-full px-3 py-2 bg-white border border-stone-300 rounded-lg text-xs focus:outline-none focus:border-[#0B7A5A]"
              >
                <option value="top">Top (Above Cover Story)</option>
                <option value="middle">Middle (Above Archive)</option>
                <option value="bottom">Bottom (Below Editorial Board)</option>
              </select>
            </div>
            <div className="md:col-span-4">
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Card Style
              </label>
              <select
                value={secTone}
                onChange={(e) =>
                  setSecTone(e.target.value as 'cream' | 'white' | 'emerald' | 'navy')
                }
                className="w-full px-3 py-2 bg-white border border-stone-300 rounded-lg text-xs focus:outline-none focus:border-[#0B7A5A]"
              >
                <option value="cream">Archival Cream</option>
                <option value="white">Clean White</option>
                <option value="emerald">Deep Emerald</option>
                <option value="navy">Institutional Navy</option>
              </select>
            </div>
            <div className="md:col-span-4 flex items-end">
              <button
                type="submit"
                disabled={saving}
                className="w-full py-2 px-4 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {editingSectionId ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                <span>
                  {saving
                    ? 'Saving...'
                    : editingSectionId
                    ? 'Update & Save Section'
                    : 'Add & Save Section'}
                </span>
              </button>
            </div>
          </div>
        </form>

        {customSections.length === 0 ? (
          <div className="py-8 text-center border border-dashed border-stone-300 rounded-xl text-xs text-slate-500">
            No custom sections added yet. Use the form above to add banners, notices, or spotlights.
          </div>
        ) : (
          <div className="divide-y divide-stone-200 border border-stone-200 rounded-xl overflow-hidden">
            {customSections.map((sec, idx) => (
              <div
                key={sec.id}
                className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  editingSectionId === sec.id
                    ? 'bg-emerald-50/50'
                    : sec.visible
                    ? 'bg-white'
                    : 'bg-stone-50 opacity-75'
                }`}
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#0B7A5A]">
                    {sec.placement} · {sec.tone} {sec.eyebrow ? `· ${sec.eyebrow}` : ''}
                    {!sec.visible ? ' · Hidden' : ''}
                  </div>
                  <div className="font-editorial-display text-lg text-slate-900 truncate">
                    {sec.title}
                  </div>
                  {sec.body && (
                    <p className="text-xs text-slate-500 line-clamp-1">{sec.body}</p>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0 || saving}
                    onClick={() => moveCustom(idx, -1)}
                    className="p-1.5 rounded border border-stone-200 text-slate-500 hover:text-slate-900 disabled:opacity-30 cursor-pointer"
                    aria-label="Move section up"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === customSections.length - 1 || saving}
                    onClick={() => moveCustom(idx, 1)}
                    className="p-1.5 rounded border border-stone-200 text-slate-500 hover:text-slate-900 disabled:opacity-30 cursor-pointer"
                    aria-label="Move section down"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => toggleCustomVisibility(sec.id)}
                    className="p-1.5 rounded border border-stone-200 text-slate-600 hover:text-[#0B7A5A] disabled:opacity-40 cursor-pointer"
                    aria-label={sec.visible ? 'Hide section' : 'Show section'}
                  >
                    {sec.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => startEditCustom(sec)}
                    className="p-1.5 rounded border border-stone-200 text-slate-600 hover:text-[#0B7A5A] cursor-pointer"
                    aria-label="Edit section"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => deleteCustomSection(sec.id)}
                    className="p-1.5 rounded border border-stone-200 text-slate-400 hover:text-rose-600 disabled:opacity-40 cursor-pointer"
                    aria-label="Delete section"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 4. Enabled Formats */}
      <section className="bg-white border border-stone-200 rounded-xl p-5 space-y-4">
        <div>
          <h4 className="text-xs font-bold uppercase tracking-[0.14em] text-[#0B7A5A]">
            4 · Active Publication Formats
          </h4>
          <p className="text-xs text-slate-500 mt-0.5">
            Choose which writing formats appear in the Submission Studio and Archive filter. Updates save immediately.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
          {ALL_FORMATS.map((fmt) => {
            const active = enabledFormats.includes(fmt);
            return (
              <label
                key={fmt}
                className={`flex items-center gap-2 p-2.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                  active
                    ? 'border-[#0B7A5A] bg-emerald-50/60 text-slate-900'
                    : 'border-stone-200 bg-stone-50 text-slate-400'
                }`}
              >
                <input
                  type="checkbox"
                  disabled={saving}
                  checked={active}
                  onChange={() => toggleFormat(fmt)}
                  className="accent-[#0B7A5A]"
                />
                <span>{PUBLICATION_FORMAT_LABELS[fmt]}</span>
              </label>
            );
          })}
        </div>
      </section>

      {/* Bottom Save Bar */}
      <div className="bg-white border border-stone-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs text-slate-500">
          {inlineStatus
            ? inlineStatus.text
            : hasUnsavedText
            ? 'You have unsaved masthead or renamed heading text.'
            : 'All changes are synced with Reading Hub and Public Reading Arena.'}
        </span>
        <button
          type="button"
          disabled={saving}
          onClick={() =>
            persistSnapshot(undefined, 'All masthead and section changes saved live.')
          }
          className="px-4 py-2 bg-[#0B7A5A] hover:bg-[#096449] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap"
        >
          <Save className="w-3.5 h-3.5" />
          <span>{saving ? 'Saving...' : 'Save Page Changes'}</span>
        </button>
      </div>
    </div>
  );
};
