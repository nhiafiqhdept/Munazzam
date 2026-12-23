import React, { useState } from 'react';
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

export const PublicationsLayoutEditor: React.FC<PublicationsLayoutEditorProps> = ({
  org,
  settings,
  onSaved,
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

  const [saving, setSaving] = useState(false);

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

  const handleSaveCustomSection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!secTitle.trim()) return;
    if (editingSectionId) {
      setCustomSections((prev) =>
        prev.map((s) =>
          s.id === editingSectionId
            ? {
                ...s,
                eyebrow: secEyebrow.trim() || undefined,
                title: secTitle.trim(),
                body: secBody.trim(),
                imageUrl: secImageUrl.trim() || undefined,
                linkLabel: secLinkLabel.trim() || undefined,
                linkUrl: secLinkUrl.trim() || undefined,
                placement: secPlacement,
                tone: secTone,
              }
            : s
        )
      );
      onFlash('ok', 'Custom section updated. Click "Save Page Changes" to publish.');
    } else {
      const next: CustomPublicationSection = {
        id: `csec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        eyebrow: secEyebrow.trim() || undefined,
        title: secTitle.trim(),
        body: secBody.trim(),
        imageUrl: secImageUrl.trim() || undefined,
        linkLabel: secLinkLabel.trim() || undefined,
        linkUrl: secLinkUrl.trim() || undefined,
        placement: secPlacement,
        tone: secTone,
        visible: true,
      };
      setCustomSections((prev) => [...prev, next]);
      onFlash('ok', 'Custom section added. Click "Save Page Changes" to publish.');
    }
    resetSectionForm();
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
  };

  const moveCustom = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= customSections.length) return;
    setCustomSections((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const toggleFormat = (fmt: PublicationFormat) => {
    setEnabledFormats((prev) => {
      if (prev.includes(fmt)) {
        if (prev.length === 1) return prev; // Keep at least one format active
        return prev.filter((f) => f !== fmt);
      }
      return [...prev, fmt];
    });
  };

  const handleSaveAll = async () => {
    setSaving(true);
    try {
      await publicationsService.saveSettings(org.id, {
        orgName: org.name,
        collegeName: org.college_name || '',
        heroEyebrow: heroEyebrow.trim(),
        heroTitle: heroTitle.trim(),
        heroSubtitle: heroSubtitle.trim(),
        sectionConfig,
        customSections,
        enabledFormats,
      });
      await onSaved();
      onFlash('ok', 'Publications page layout & sections saved — live in both Reading Hub and Public Reading Arena.');
    } catch (err: any) {
      onFlash('err', err?.message || 'Failed to save page changes.');
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaults = () => {
    setHeroEyebrow('');
    setHeroTitle('');
    setHeroSubtitle('');
    setSectionConfig(DEFAULT_SECTION_CONFIG);
    setEnabledFormats(ALL_FORMATS);
    onFlash('ok', 'Defaults restored in editor. Click "Save Page Changes" to apply.');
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
      <div className="bg-white border border-stone-200 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-editorial-display text-2xl text-slate-900">
            Page &amp; Section Editor
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Add custom sections, hide or restore built-in sections, rename headings, edit masthead copy, and choose active formats. Changes update both the Publications Hub and the public Reading Arena.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleResetDefaults}
            className="px-3.5 py-2 border border-stone-300 bg-white hover:bg-stone-50 text-slate-700 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Defaults</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSaveAll}
            className="px-4 py-2 bg-[#0B7A5A] hover:bg-[#096449] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Saving...' : 'Save Page Changes'}</span>
          </button>
        </div>
      </div>

      {/* 1. Masthead Text */}
      <section className="bg-white border border-stone-200 rounded-xl p-5 space-y-4">
        <div>
          <h4 className="text-xs font-bold uppercase tracking-[0.14em] text-[#0B7A5A]">
            1 · Masthead &amp; Title
          </h4>
          <p className="text-xs text-slate-500 mt-0.5">
            Leave any field blank to use the default institutional text.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Eyebrow Label</label>
            <input
              type="text"
              value={heroEyebrow}
              onChange={(e) => setHeroEyebrow(e.target.value)}
              placeholder={`${org.name} · Press & Archive`}
              className="w-full px-3 py-2 border border-stone-300 rounded-lg text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Main Page Title</label>
            <input
              type="text"
              value={heroTitle}
              onChange={(e) => setHeroTitle(e.target.value)}
              placeholder="Publications & Outreach"
              className="w-full px-3 py-2 border border-stone-300 rounded-lg text-xs"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">Subtitle / Description</label>
            <textarea
              rows={2}
              value={heroSubtitle}
              onChange={(e) => setHeroSubtitle(e.target.value)}
              placeholder="Essays, stories, student writings, diaries, peer-reviewed research, and outreach field reports."
              className="w-full px-3 py-2 border border-stone-300 rounded-lg text-xs"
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
            Toggle any section off to remove it from the reading room without deleting your saved writings.
          </p>
        </div>

        <div className="divide-y divide-stone-100 border border-stone-200 rounded-xl">
          {builtInToggles.map((item) => {
            const isVisible = sectionConfig[item.key] !== false;
            return (
              <div
                key={item.key}
                className={`p-3.5 sm:p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 ${
                  isVisible ? 'bg-white' : 'bg-stone-50/80 opacity-75'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() =>
                      setSectionConfig((prev) => ({ ...prev, [item.key]: !isVisible }))
                    }
                    className={`mt-0.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0 ${
                      isVisible
                        ? 'border-emerald-300 bg-emerald-50 text-[#0B7A5A]'
                        : 'border-stone-300 bg-white text-slate-500'
                    }`}
                  >
                    {isVisible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    <span>{isVisible ? 'Shown' : 'Hidden'}</span>
                  </button>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900">{item.label}</div>
                    <div className="text-[11px] text-slate-500">{item.desc}</div>
                  </div>
                </div>

                {item.renameKey && (
                  <div className="md:w-64 shrink-0">
                    <input
                      type="text"
                      value={String(sectionConfig[item.renameKey] || '')}
                      onChange={(e) =>
                        setSectionConfig((prev) => ({ ...prev, [item.renameKey!]: e.target.value }))
                      }
                      placeholder={item.renamePlaceholder}
                      aria-label={`Rename ${item.label}`}
                      className="w-full px-3 py-1.5 border border-stone-300 bg-white rounded-lg text-xs"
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
              onChange={(e) =>
                setSectionConfig((prev) => ({ ...prev, featuredSubtitle: e.target.value }))
              }
              className="w-full px-3 py-2 border border-stone-300 rounded-lg text-xs"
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
            Add announcements, editor notes, student spotlights, writing contest rules, photo highlights, or resource links anywhere on the page.
          </p>
        </div>

        <form
          onSubmit={handleSaveCustomSection}
          className="bg-[#FAF7F0] border border-stone-200 rounded-xl p-4 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-800">
              {editingSectionId ? 'Edit Custom Section' : 'Add a New Section'}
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
              className="md:col-span-4 px-3 py-2 bg-white border border-stone-300 rounded-lg text-xs"
            />
            <input
              type="text"
              required
              value={secTitle}
              onChange={(e) => setSecTitle(e.target.value)}
              placeholder="Section Heading *"
              className="md:col-span-8 px-3 py-2 bg-white border border-stone-300 rounded-lg text-xs"
            />
            <textarea
              rows={3}
              value={secBody}
              onChange={(e) => setSecBody(e.target.value)}
              placeholder="Section content (write your message, rules, spotlight, or note)"
              className="md:col-span-12 px-3 py-2 bg-white border border-stone-300 rounded-lg text-xs leading-relaxed"
            />
            <input
              type="url"
              value={secImageUrl}
              onChange={(e) => setSecImageUrl(e.target.value)}
              placeholder="Optional image URL (https://...)"
              className="md:col-span-4 px-3 py-2 bg-white border border-stone-300 rounded-lg text-xs"
            />
            <input
              type="text"
              value={secLinkLabel}
              onChange={(e) => setSecLinkLabel(e.target.value)}
              placeholder="Button label (e.g. Read Guidelines)"
              className="md:col-span-4 px-3 py-2 bg-white border border-stone-300 rounded-lg text-xs"
            />
            <input
              type="url"
              value={secLinkUrl}
              onChange={(e) => setSecLinkUrl(e.target.value)}
              placeholder="Button URL (https://...)"
              className="md:col-span-4 px-3 py-2 bg-white border border-stone-300 rounded-lg text-xs"
            />
            <div className="md:col-span-4">
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Placement
              </label>
              <select
                value={secPlacement}
                onChange={(e) => setSecPlacement(e.target.value as any)}
                className="w-full px-3 py-2 bg-white border border-stone-300 rounded-lg text-xs"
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
                onChange={(e) => setSecTone(e.target.value as any)}
                className="w-full px-3 py-2 bg-white border border-stone-300 rounded-lg text-xs"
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
                className="w-full py-2 px-4 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {editingSectionId ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                <span>{editingSectionId ? 'Update Section' : 'Add Section'}</span>
              </button>
            </div>
          </div>
        </form>

        {customSections.length === 0 ? (
          <div className="py-8 text-center border border-dashed border-stone-300 rounded-xl text-xs text-slate-500">
            No custom sections added yet. Use the form above to add banners, notices, or spotlights.
          </div>
        ) : (
          <div className="divide-y divide-stone-200 border border-stone-200 rounded-xl">
            {customSections.map((sec, idx) => (
              <div
                key={sec.id}
                className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  sec.visible ? 'bg-white' : 'bg-stone-50 opacity-70'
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
                    disabled={idx === 0}
                    onClick={() => moveCustom(idx, -1)}
                    className="p-1.5 rounded border border-stone-200 text-slate-500 hover:text-slate-900 disabled:opacity-30 cursor-pointer"
                    aria-label="Move section up"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === customSections.length - 1}
                    onClick={() => moveCustom(idx, 1)}
                    className="p-1.5 rounded border border-stone-200 text-slate-500 hover:text-slate-900 disabled:opacity-30 cursor-pointer"
                    aria-label="Move section down"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setCustomSections((prev) =>
                        prev.map((x) => (x.id === sec.id ? { ...x, visible: !x.visible } : x))
                      )
                    }
                    className="p-1.5 rounded border border-stone-200 text-slate-600 hover:text-[#0B7A5A] cursor-pointer"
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
                    onClick={() => {
                      setCustomSections((prev) => prev.filter((x) => x.id !== sec.id));
                      if (editingSectionId === sec.id) resetSectionForm();
                    }}
                    className="p-1.5 rounded border border-stone-200 text-slate-400 hover:text-rose-600 cursor-pointer"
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
            Choose which writing formats appear in the Submission Studio and Archive filter.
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
    </div>
  );
};
