import {
  Publication,
  PublicationBody,
  PublicationCategory,
  PublicationFormat,
  PublicationIssue,
  PublicationLanguage,
  PublicationStatus,
  StudentAgeGroup,
  OutreachCampaign,
  PublicationStats,
  Organization,
} from '../types';

// =====================================================================
// Format & Status Constants (Explicit text labels — never hue-only!)
// =====================================================================

export const PUBLICATION_FORMAT_LABELS: Record<PublicationFormat, string> = {
  article: 'Article',
  essay: 'Essay',
  story: 'Story',
  writing: 'Writing',
  diary: 'Diary',
  poetry: 'Poetry & Creative',
  research: 'Research Paper',
  newsletter: 'Newsletter',
  outreach: 'Outreach Report',
  press_clipping: 'Press Clipping',
  audio_video: 'Audio / Video',
};

export function getPublicationFormatLabel(
  pub?: Pick<Publication, 'format' | 'customTypeLabel'> | null
): string {
  if (!pub) return 'Writing';
  if (pub.customTypeLabel && pub.customTypeLabel.trim()) {
    return pub.customTypeLabel.trim();
  }
  const builtIn = (PUBLICATION_FORMAT_LABELS as Record<string, string>)[pub.format];
  if (builtIn) return builtIn;
  return String(pub.format || 'Writing')
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function slugifyWritingType(label: string): string {
  return String(label || 'writing')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 48) || 'writing';
}

export const STUDENT_AGE_GROUPS: { value: StudentAgeGroup; label: string }[] = [
  { value: '10-12', label: 'Ages 10–12' },
  { value: '13-15', label: 'Ages 13–15' },
  { value: '16-18', label: 'Ages 16–18' },
  { value: '19-20', label: 'Ages 19–20' },
];

export const STUDENT_AGES: number[] = [10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20];

export function getAgeGroupForAge(age?: number | null): StudentAgeGroup | undefined {
  if (typeof age !== 'number' || Number.isNaN(age)) return undefined;
  const rounded = Math.round(age);
  if (rounded >= 10 && rounded <= 12) return '10-12';
  if (rounded >= 13 && rounded <= 15) return '13-15';
  if (rounded >= 16 && rounded <= 18) return '16-18';
  if (rounded >= 19 && rounded <= 20) return '19-20';
  return undefined;
}

export function formatStudentAgeBadge(pub: Pick<Publication, 'studentAge' | 'studentAgeGroup'>): string {
  if (typeof pub.studentAge === 'number' && pub.studentAge >= 10 && pub.studentAge <= 20) {
    return `Age ${pub.studentAge}`;
  }
  if (pub.studentAgeGroup) {
    const match = STUDENT_AGE_GROUPS.find((g) => g.value === pub.studentAgeGroup);
    return match ? match.label : `Ages ${pub.studentAgeGroup}`;
  }
  return '';
}

export const DEFAULT_FORMAT_POINTS: Record<PublicationFormat, number> = {
  research: 30,
  outreach: 20,
  article: 15,
  essay: 15,
  audio_video: 15,
  story: 12,
  writing: 10,
  diary: 10,
  newsletter: 10,
  poetry: 10,
  press_clipping: 10,
};

export const FEATURED_COVER_BONUS_POINTS = 10;

export const PUBLICATION_LANGUAGES: PublicationLanguage[] = [
  'English',
  'Arabic',
  'Urdu',
  'Malayalam',
  'Bilingual',
  'Other',
];

export const PUBLICATION_STATUS_META: Record<
  PublicationStatus,
  { label: string; textClass: string; bgClass: string; borderClass: string }
> = {
  draft: {
    label: 'Draft',
    textClass: 'text-slate-700',
    bgClass: 'bg-slate-100',
    borderClass: 'border-slate-300',
  },
  submitted: {
    label: 'Submitted',
    textClass: 'text-blue-800',
    bgClass: 'bg-blue-50',
    borderClass: 'border-blue-200',
  },
  under_review: {
    label: 'Under Review',
    textClass: 'text-indigo-800',
    bgClass: 'bg-indigo-50',
    borderClass: 'border-indigo-200',
  },
  changes_required: {
    label: 'Changes Required',
    textClass: 'text-amber-900',
    bgClass: 'bg-amber-50',
    borderClass: 'border-amber-300',
  },
  faculty_endorsed: {
    label: 'Faculty Endorsed',
    textClass: 'text-teal-900',
    bgClass: 'bg-teal-50',
    borderClass: 'border-teal-300',
  },
  scheduled: {
    label: 'Scheduled',
    textClass: 'text-sky-900',
    bgClass: 'bg-sky-50',
    borderClass: 'border-sky-300',
  },
  published: {
    label: 'Published',
    textClass: 'text-emerald-900',
    bgClass: 'bg-emerald-50',
    borderClass: 'border-emerald-300',
  },
  rejected: {
    label: 'Rejected',
    textClass: 'text-rose-900',
    bgClass: 'bg-rose-50',
    borderClass: 'border-rose-300',
  },
  archived: {
    label: 'Archived',
    textClass: 'text-stone-700',
    bgClass: 'bg-stone-100',
    borderClass: 'border-stone-300',
  },
};

// =====================================================================
// Editorial State Machine Guards
// =====================================================================

const ALLOWED_TRANSITIONS: Record<PublicationStatus, PublicationStatus[]> = {
  draft: ['submitted', 'under_review', 'published'],
  submitted: ['under_review', 'changes_required', 'faculty_endorsed', 'rejected', 'scheduled', 'published'],
  under_review: ['changes_required', 'faculty_endorsed', 'rejected', 'scheduled', 'published', 'draft'],
  changes_required: ['submitted', 'under_review', 'rejected', 'draft'],
  faculty_endorsed: ['changes_required', 'scheduled', 'published', 'rejected'],
  scheduled: ['published', 'under_review', 'draft', 'archived'],
  published: ['archived', 'draft', 'changes_required'],
  rejected: ['draft', 'submitted', 'under_review'],
  archived: ['published', 'draft'],
};

export function canTransitionPublicationStatus(from: PublicationStatus, to: PublicationStatus): boolean {
  if (from === to) return true;
  return (ALLOWED_TRANSITIONS[from] || []).includes(to);
}

// =====================================================================
// Independent Reading Arena Share URL Builder
// =====================================================================

export function buildReadingArenaUrl(
  orgId: string,
  options?: {
    pub?: string;
    shelf?: 'archive' | 'issues' | 'outreach' | 'offline';
    origin?: string;
  }
): string {
  const baseOrigin =
    options?.origin ||
    (typeof window !== 'undefined' ? window.location.origin : '');
  const params = new URLSearchParams();
  params.set('reading_arena', orgId);
  if (options?.pub) params.set('pub', options.pub);
  if (options?.shelf) params.set('shelf', options.shelf);
  return `${baseOrigin}/?${params.toString()}`;
}

// =====================================================================
// Identifiers, Slugs, RTL Detection & Read Time
// =====================================================================

export function generateAccessionId(year: number, seq: number): string {
  const padded = String(Math.max(1, seq)).padStart(3, '0');
  return `MNZ-${year}-PUB-${padded}`;
}

export function generateTrackingCode(year: number): string {
  const suffix = String(Math.floor(100 + Math.random() * 900));
  return `SUB-${year}-${suffix}`;
}

export function slugifyPublicationTitle(title: string): string {
  const base = (title || 'publication')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 64);
  return base || `pub-${Date.now()}`;
}

export function detectTextDirection(text: string, language?: PublicationLanguage): 'ltr' | 'rtl' {
  if (language === 'Arabic' || language === 'Urdu') return 'rtl';
  if (!text) return 'ltr';
  const rtlMatches = text.match(/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/g) || [];
  const latinMatches = text.match(/[A-Za-z]/g) || [];
  return rtlMatches.length > latinMatches.length && rtlMatches.length >= 6 ? 'rtl' : 'ltr';
}

export function calculateReadTimeMinutes(markdown: string): number {
  if (!markdown || !markdown.trim()) return 1;
  const stripped = markdown
    .replace(/!\[[^\]]*\]\([^)]+\)/g, ' ')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[#*_>`~\-\[\]()]/g, ' ');
  const words = stripped.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

export function formatEditorialDate(dateStr?: string): string {
  if (!dateStr) return 'Undated';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return dateStr;
  }
}

export function sanitizeSafeUrl(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  if (trimmed.startsWith('data:image/')) return trimmed;
  try {
    const u = new URL(trimmed);
    if (u.protocol === 'https:' || u.protocol === 'http:') return u.href;
    return null;
  } catch {
    return null;
  }
}

// =====================================================================
// Safe Structured Markdown Parser (Zero raw HTML injection / XSS-safe)
// =====================================================================

export type SafeMarkdownBlock =
  | { type: 'h2'; id: string; text: string; dir: 'ltr' | 'rtl' }
  | { type: 'h3'; id: string; text: string; dir: 'ltr' | 'rtl' }
  | { type: 'p'; text: string; dir: 'ltr' | 'rtl' }
  | { type: 'blockquote'; text: string; dir: 'ltr' | 'rtl' }
  | { type: 'pullquote'; text: string; dir: 'ltr' | 'rtl' }
  | { type: 'ul'; items: string[]; dir: 'ltr' | 'rtl' }
  | { type: 'ol'; items: string[]; dir: 'ltr' | 'rtl' }
  | { type: 'figure'; alt: string; url: string; caption?: string }
  | { type: 'rtl_block'; text: string }
  | { type: 'hr' };

export function parseSafeMarkdown(
  markdown: string,
  options?: { preserveLineBreaks?: boolean }
): SafeMarkdownBlock[] {
  if (!markdown) return [];
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const blocks: SafeMarkdownBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ type: 'hr' });
      i++;
      continue;
    }

    // Explicit RTL fenced block :::rtl ... :::
    if (trimmed === ':::rtl') {
      const buf: string[] = [];
      i++;
      while (i < lines.length && lines[i].trim() !== ':::') {
        buf.push(lines[i]);
        i++;
      }
      i++; // skip closing :::
      if (buf.join('\n').trim()) {
        blocks.push({ type: 'rtl_block', text: buf.join('\n').trim() });
      }
      continue;
    }

    // Pull quote marker: >> text
    if (trimmed.startsWith('>> ')) {
      const q = trimmed.slice(3).trim();
      blocks.push({ type: 'pullquote', text: q, dir: detectTextDirection(q) });
      i++;
      continue;
    }

    // Headings
    if (trimmed.startsWith('## ')) {
      const text = trimmed.slice(3).trim();
      blocks.push({
        type: 'h2',
        id: `sec-${slugifyPublicationTitle(text)}-${blocks.length}`,
        text,
        dir: detectTextDirection(text),
      });
      i++;
      continue;
    }
    if (trimmed.startsWith('### ')) {
      const text = trimmed.slice(4).trim();
      blocks.push({
        type: 'h3',
        id: `sub-${slugifyPublicationTitle(text)}-${blocks.length}`,
        text,
        dir: detectTextDirection(text),
      });
      i++;
      continue;
    }
    if (trimmed.startsWith('# ')) {
      const text = trimmed.slice(2).trim();
      blocks.push({
        type: 'h2',
        id: `sec-${slugifyPublicationTitle(text)}-${blocks.length}`,
        text,
        dir: detectTextDirection(text),
      });
      i++;
      continue;
    }

    // Figure syntax: ![alt](url){caption}
    const figMatch = trimmed.match(/^!\[([^\]]*)\]\(([^)]+)\)(?:\{([^}]*)\})?$/);
    if (figMatch) {
      const safeUrl = sanitizeSafeUrl(figMatch[2]);
      if (safeUrl) {
        blocks.push({
          type: 'figure',
          alt: figMatch[1] || 'Article figure',
          url: safeUrl,
          caption: figMatch[3]?.trim(),
        });
      }
      i++;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('> ')) {
      const qLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('> ')) {
        qLines.push(lines[i].trim().slice(2));
        i++;
      }
      const qText = qLines.join(' ').trim();
      blocks.push({ type: 'blockquote', text: qText, dir: detectTextDirection(qText) });
      continue;
    }

    // Unordered list
    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ''));
        i++;
      }
      blocks.push({ type: 'ul', items, dir: detectTextDirection(items.join(' ')) });
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i++;
      }
      blocks.push({ type: 'ol', items, dir: detectTextDirection(items.join(' ')) });
      continue;
    }

    // Regular paragraph (combine contiguous non-special lines)
    const pLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^(#{1,3}\s|>\s|>>\s|[-*]\s|\d+\.\s|!\[|:::rtl|-{3,}$|\*{3,}$)/.test(lines[i].trim())
    ) {
      pLines.push(lines[i].trim());
      i++;
    }
    const pText = pLines
      .join(options?.preserveLineBreaks ? '\n' : ' ')
      .trim();
    if (pText) {
      blocks.push({ type: 'p', text: pText, dir: detectTextDirection(pText) });
    }
  }

  return blocks;
}

// =====================================================================
// Academic Citation Builder (APA 7, MLA 9, Chicago, BibTeX)
// =====================================================================

export type CitationFormat = 'APA' | 'MLA' | 'Chicago' | 'BibTeX';

export function buildCitation(
  pub: Publication,
  body: PublicationBody | null,
  orgName: string,
  format: CitationFormat,
  articleUrl?: string
): string {
  const meta = body?.citationsMeta;
  const authors =
    meta?.authors?.trim() ||
    (pub.authorDisplayNames?.length ? pub.authorDisplayNames.join(', ') : 'Editorial Board');
  const d = pub.publishedAt ? new Date(pub.publishedAt) : new Date(pub.createdAt);
  const year = meta?.year || (isNaN(d.getTime()) ? String(new Date().getFullYear()) : String(d.getFullYear()));
  const journal = meta?.journalOrBook || `${orgName} Publications`;
  const accession = pub.accessionId ? ` (${pub.accessionId})` : '';
  const url = articleUrl || (typeof window !== 'undefined' ? `${window.location.origin}/public/publication/${pub.slug}` : '');
  const monthDay = isNaN(d.getTime())
    ? ''
    : d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

  switch (format) {
    case 'APA':
      return `${authors}. (${year}). ${pub.title}. ${journal}${accession}.${meta?.doi ? ` https://doi.org/${meta.doi}` : url ? ` ${url}` : ''}`;
    case 'MLA':
      return `${authors}. "${pub.title}." ${journal}, ${monthDay || year}${accession}${url ? `, ${url}` : ''}.`;
    case 'Chicago':
      return `${authors}. "${pub.title}." ${journal}, ${monthDay || year}${accession}.${url ? ` ${url}.` : ''}`;
    case 'BibTeX': {
      const key = `${slugifyPublicationTitle(authors.split(',')[0] || 'author').slice(0, 12)}${year}${slugifyPublicationTitle(pub.title).slice(0, 10)}`;
      return `@article{${key.replace(/[^a-z0-9]/gi, '')},\n  author = {${authors}},\n  title = {${pub.title}},\n  journal = {${journal}},\n  year = {${year}},\n  note = {${pub.accessionId || PUBLICATION_FORMAT_LABELS[pub.format]}}${meta?.doi ? `,\n  doi = {${meta.doi}}` : ''}${url ? `,\n  url = {${url}}` : ''}\n}`;
    }
  }
}

// =====================================================================
// Offline Reading Shelf (PWA local persistence)
// =====================================================================

const OFFLINE_SHELF_KEY = 'munazzam_offline_publications_v1';

export interface OfflineSavedArticle {
  publication: Publication;
  body: PublicationBody;
  savedAt: string;
}

export function getOfflineArticles(): OfflineSavedArticle[] {
  try {
    const raw = localStorage.getItem(OFFLINE_SHELF_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function isArticleSavedOffline(publicationId: string): boolean {
  return getOfflineArticles().some((a) => a.publication.id === publicationId);
}

export function saveArticleOffline(publication: Publication, body: PublicationBody): void {
  const existing = getOfflineArticles().filter((a) => a.publication.id !== publication.id);
  const next = [{ publication, body, savedAt: new Date().toISOString() }, ...existing].slice(0, 30);
  localStorage.setItem(OFFLINE_SHELF_KEY, JSON.stringify(next));
}

export function removeArticleOffline(publicationId: string): void {
  const next = getOfflineArticles().filter((a) => a.publication.id !== publicationId);
  localStorage.setItem(OFFLINE_SHELF_KEY, JSON.stringify(next));
}

// =====================================================================
// Quote-to-Share Graphic Generator (HTML5 Canvas: 4:5 or 1:1)
// =====================================================================

export function generateQuoteCardDataUrl(params: {
  quote: string;
  authorName: string;
  title: string;
  orgName: string;
  accessionId?: string;
  aspect?: '4:5' | '1:1';
  theme?: 'navy' | 'cream' | 'emerald';
}): string {
  const width = 1080;
  const height = params.aspect === '1:1' ? 1080 : 1350;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const palettes = {
    navy: { bg: '#0F2744', fg: '#F8FAFC', muted: '#94A3B8', accent: '#34D399', rule: '#1E3A5F' },
    cream: { bg: '#FBF9F5', fg: '#1C1917', muted: '#78716C', accent: '#047857', rule: '#D6CEBE' },
    emerald: { bg: '#064E3B', fg: '#F8FAFC', muted: '#A7F3D0', accent: '#FBBF24', rule: '#065F46' },
  };
  const p = palettes[params.theme || 'navy'];

  // Background
  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle archival frame
  ctx.strokeStyle = p.rule;
  ctx.lineWidth = 3;
  ctx.strokeRect(56, 56, width - 112, height - 112);

  // Header masthead
  ctx.fillStyle = p.muted;
  ctx.font = '600 22px Montserrat, sans-serif';
  ctx.fillText(params.orgName.toUpperCase(), 110, 140);

  if (params.accessionId) {
    ctx.textAlign = 'right';
    ctx.fillText(params.accessionId, width - 110, 140);
    ctx.textAlign = 'left';
  }

  ctx.strokeStyle = p.rule;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(110, 175);
  ctx.lineTo(width - 110, 175);
  ctx.stroke();

  // Opening quotation glyph
  ctx.fillStyle = p.accent;
  ctx.font = '700 130px Georgia, serif';
  ctx.fillText('“', 100, 310);

  // Word-wrap quote
  const isRtl = detectTextDirection(params.quote) === 'rtl';
  ctx.fillStyle = p.fg;
  ctx.font = isRtl ? '500 44px "Noto Naskh Arabic", serif' : 'italic 500 46px Georgia, serif';
  const maxWidth = width - 220;
  const words = params.quote.trim().slice(0, 320).split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);

  const lineHeight = 68;
  const startY = Math.max(360, height / 2 - (lines.length * lineHeight) / 2);
  ctx.textAlign = isRtl ? 'right' : 'left';
  const xPos = isRtl ? width - 110 : 110;
  lines.slice(0, 8).forEach((l, idx) => {
    ctx.fillText(l, xPos, startY + idx * lineHeight);
  });

  // Footer attribution
  ctx.textAlign = 'left';
  ctx.strokeStyle = p.rule;
  ctx.beginPath();
  ctx.moveTo(110, height - 240);
  ctx.lineTo(width - 110, height - 240);
  ctx.stroke();

  ctx.fillStyle = p.fg;
  ctx.font = '700 30px Montserrat, sans-serif';
  ctx.fillText(params.authorName || 'Contributor', 110, height - 180);

  ctx.fillStyle = p.muted;
  ctx.font = '500 24px Georgia, serif';
  ctx.fillText(params.title.slice(0, 56), 110, height - 135);

  return canvas.toDataURL('image/png');
}

// =====================================================================
// PDF Exports (Certificate, Issue Anthology, Outreach Impact Report)
// =====================================================================

export async function downloadPublicationCertificatePdf(
  pub: Publication,
  org: Organization,
  authorName?: string
): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const w = pdf.internal.pageSize.getWidth();
  const h = pdf.internal.pageSize.getHeight();

  // Warm paper background
  pdf.setFillColor(251, 249, 245);
  pdf.rect(0, 0, w, h, 'F');

  // Outer navy border + inner bronze frame
  pdf.setDrawColor(15, 39, 68);
  pdf.setLineWidth(1.8);
  pdf.rect(12, 12, w - 24, h - 24);
  pdf.setDrawColor(120, 53, 15);
  pdf.setLineWidth(0.5);
  pdf.rect(16, 16, w - 32, h - 32);

  // Header
  pdf.setTextColor(15, 39, 68);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(12);
  pdf.text((org.college_name || org.name).toUpperCase(), w / 2, 38, { align: 'center' });
  pdf.setFontSize(10);
  pdf.setTextColor(4, 120, 87);
  pdf.text(org.name.toUpperCase(), w / 2, 46, { align: 'center' });

  // Title
  pdf.setTextColor(15, 39, 68);
  pdf.setFont('times', 'bold');
  pdf.setFontSize(34);
  pdf.text('Certificate of Publication', w / 2, 70, { align: 'center' });

  pdf.setDrawColor(214, 206, 190);
  pdf.setLineWidth(0.6);
  pdf.line(w / 2 - 55, 78, w / 2 + 55, 78);

  // Body
  pdf.setFont('times', 'italic');
  pdf.setFontSize(14);
  pdf.setTextColor(87, 83, 78);
  pdf.text('This certifies that', w / 2, 94, { align: 'center' });

  const displayAuthor = authorName || pub.authorDisplayNames.join(', ') || 'Contributor';
  pdf.setFont('times', 'bold');
  pdf.setFontSize(26);
  pdf.setTextColor(15, 39, 68);
  pdf.text(displayAuthor, w / 2, 108, { align: 'center' });

  pdf.setFont('times', 'normal');
  pdf.setFontSize(13);
  pdf.setTextColor(41, 37, 36);
  pdf.text(`has successfully published the ${PUBLICATION_FORMAT_LABELS[pub.format]} titled`, w / 2, 122, {
    align: 'center',
  });

  pdf.setFont('times', 'bolditalic');
  pdf.setFontSize(18);
  pdf.setTextColor(4, 120, 87);
  const titleLines = pdf.splitTextToSize(`“${pub.title}”`, w - 80);
  pdf.text(titleLines, w / 2, 134, { align: 'center' });

  // Metadata strip
  const metaY = 152 + (titleLines.length - 1) * 7;
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(10);
  pdf.setTextColor(87, 83, 78);
  const pubDate = formatEditorialDate(pub.publishedAt || pub.createdAt);
  pdf.text(
    `Accession No: ${pub.accessionId || 'N/A'}   ·   Date: ${pubDate}   ·   Language: ${pub.language}`,
    w / 2,
    metaY,
    { align: 'center' }
  );

  // Signature lines
  pdf.setDrawColor(100, 116, 139);
  pdf.setLineWidth(0.4);
  pdf.line(42, 178, 102, 178);
  pdf.line(w - 102, 178, w - 42, 178);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(10);
  pdf.setTextColor(15, 39, 68);
  pdf.text('Chief Editor', 72, 184, { align: 'center' });
  pdf.text('President / Faculty Advisor', w - 72, 184, { align: 'center' });

  // Verification note
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8);
  pdf.setTextColor(120, 113, 108);
  const verifyUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/public/publication/${pub.slug}`
      : `/public/publication/${pub.slug}`;
  pdf.text(`Verify online: ${verifyUrl}`, w / 2, 192, { align: 'center' });

  pdf.save(`certificate-${pub.accessionId || pub.slug}.pdf`);
}

export async function downloadIssueAnthologyPdf(
  issue: PublicationIssue,
  publications: Publication[],
  bodiesMap: Record<string, PublicationBody>,
  org: Organization
): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const w = pdf.internal.pageSize.getWidth();
  const h = pdf.internal.pageSize.getHeight();
  const pubById = new Map(publications.map((p) => [p.id, p]));

  // Cover Page
  pdf.setFillColor(15, 39, 68);
  pdf.rect(0, 0, w, h, 'F');
  pdf.setDrawColor(214, 206, 190);
  pdf.setLineWidth(0.6);
  pdf.rect(14, 14, w - 28, h - 28);

  pdf.setTextColor(167, 243, 208);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(11);
  pdf.text(org.name.toUpperCase(), w / 2, 52, { align: 'center' });

  pdf.setTextColor(255, 255, 255);
  pdf.setFont('times', 'bold');
  pdf.setFontSize(34);
  const tLines = pdf.splitTextToSize(issue.title, w - 50);
  pdf.text(tLines, w / 2, 108, { align: 'center' });

  pdf.setTextColor(226, 232, 240);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(12);
  pdf.text(`Volume ${issue.volume} · Issue ${issue.issueNumber}`, w / 2, 142, { align: 'center' });
  pdf.text(formatEditorialDate(issue.releaseDate), w / 2, 152, { align: 'center' });
  if (issue.serialCode) {
    pdf.text(`Serial: ${issue.serialCode}`, w / 2, 162, { align: 'center' });
  }

  pdf.setFontSize(10);
  pdf.setTextColor(203, 213, 225);
  pdf.text(org.college_name || '', w / 2, h - 30, { align: 'center' });

  // Editor's Note & Table of Contents
  pdf.addPage();
  pdf.setTextColor(15, 39, 68);
  pdf.setFont('times', 'bold');
  pdf.setFontSize(20);
  pdf.text("Editor's Note", 20, 28);
  pdf.setDrawColor(203, 213, 225);
  pdf.line(20, 32, w - 20, 32);

  pdf.setFont('times', 'normal');
  pdf.setFontSize(11);
  pdf.setTextColor(41, 37, 36);
  const noteLines = pdf.splitTextToSize(issue.editorsNote || 'Welcome to this curated institutional edition.', w - 40);
  pdf.text(noteLines, 20, 42);

  let y = 42 + noteLines.length * 6 + 16;
  pdf.setFont('times', 'bold');
  pdf.setFontSize(18);
  pdf.setTextColor(15, 39, 68);
  pdf.text('Contents', 20, y);
  y += 6;
  pdf.line(20, y, w - 20, y);
  y += 10;

  let articleNum = 1;
  for (const section of issue.sections) {
    if (y > h - 30) {
      pdf.addPage();
      y = 26;
    }
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10);
    pdf.setTextColor(4, 120, 87);
    pdf.text(section.heading.toUpperCase(), 20, y);
    y += 7;
    for (const pid of section.publicationIds) {
      const p = pubById.get(pid);
      if (!p) continue;
      if (y > h - 22) {
        pdf.addPage();
        y = 26;
      }
      pdf.setFont('times', 'bold');
      pdf.setFontSize(11);
      pdf.setTextColor(15, 23, 42);
      pdf.text(`${articleNum}. ${p.title.slice(0, 68)}`, 24, y);
      pdf.setFont('times', 'italic');
      pdf.setFontSize(9.5);
      pdf.setTextColor(100, 116, 139);
      pdf.text(`${p.authorDisplayNames.join(', ')} · ${p.readTimeMin} min read`, 28, y + 5);
      y += 13;
      articleNum++;
    }
    y += 4;
  }

  // Articles
  for (const section of issue.sections) {
    for (const pid of section.publicationIds) {
      const p = pubById.get(pid);
      if (!p) continue;
      const body = bodiesMap[pid];
      pdf.addPage();
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(9);
      pdf.setTextColor(4, 120, 87);
      pdf.text(`${section.heading.toUpperCase()}  ·  ${p.accessionId || PUBLICATION_FORMAT_LABELS[p.format]}`, 20, 22);

      pdf.setFont('times', 'bold');
      pdf.setFontSize(20);
      pdf.setTextColor(15, 39, 68);
      const artTitle = pdf.splitTextToSize(p.title, w - 40);
      pdf.text(artTitle, 20, 34);
      let ay = 34 + artTitle.length * 8 + 2;

      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(10);
      pdf.setTextColor(100, 116, 139);
      pdf.text(`By ${p.authorDisplayNames.join(', ')}  ·  ${formatEditorialDate(p.publishedAt || p.createdAt)}`, 20, ay);
      ay += 6;
      pdf.setDrawColor(226, 232, 240);
      pdf.line(20, ay, w - 20, ay);
      ay += 10;

      const rawText = (body?.markdownContent || p.deck || '')
        .replace(/[#>*_`~]/g, '')
        .replace(/!\[[^\]]*\]\([^)]+\)(\{[^}]*\})?/g, '');
      pdf.setFont('times', 'normal');
      pdf.setFontSize(11);
      pdf.setTextColor(28, 25, 23);
      const paras = rawText.split(/\n{2,}/);
      for (const para of paras) {
        const clean = para.trim();
        if (!clean) continue;
        const wrapped = pdf.splitTextToSize(clean, w - 40);
        for (const line of wrapped) {
          if (ay > h - 22) {
            pdf.addPage();
            ay = 24;
          }
          pdf.text(line, 20, ay);
          ay += 6;
        }
        ay += 3;
      }
    }
  }

  // Colophon
  pdf.addPage();
  pdf.setTextColor(15, 39, 68);
  pdf.setFont('times', 'bold');
  pdf.setFontSize(16);
  pdf.text('Colophon', w / 2, h / 2 - 12, { align: 'center' });
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(10);
  pdf.setTextColor(100, 116, 139);
  pdf.text(`Published by ${org.name}`, w / 2, h / 2, { align: 'center' });
  pdf.text(org.college_name || '', w / 2, h / 2 + 8, { align: 'center' });
  pdf.text(`Generated via Munazzam Publishing Studio`, w / 2, h / 2 + 18, { align: 'center' });

  pdf.save(`${slugifyPublicationTitle(issue.title)}-vol${issue.volume}-iss${issue.issueNumber}.pdf`);
}

export async function downloadOutreachImpactPdf(
  campaigns: OutreachCampaign[],
  stats: PublicationStats | null,
  org: Organization
): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const w = pdf.internal.pageSize.getWidth();
  const h = pdf.internal.pageSize.getHeight();

  pdf.setFillColor(15, 39, 68);
  pdf.rect(0, 0, w, 36, 'F');
  pdf.setTextColor(255, 255, 255);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(16);
  pdf.text('Outreach & Community Impact Report', 18, 17);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(10);
  pdf.setTextColor(167, 243, 208);
  pdf.text(`${org.name} · ${org.college_name || ''} · ${org.academic_year || new Date().getFullYear()}`, 18, 26);

  const totalBen = campaigns.reduce((s, c) => s + (c.beneficiariesCount || 0), 0);
  const totalVol = campaigns.reduce((s, c) => s + (c.volunteersCount || 0), 0);
  const totalPress = campaigns.reduce((s, c) => s + (c.pressLinks?.length || 0), 0);

  let y = 50;
  pdf.setTextColor(15, 23, 42);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(11);
  pdf.text(`Drives: ${campaigns.length}    ·    Beneficiaries Reached: ${totalBen.toLocaleString()}    ·    Volunteers: ${totalVol.toLocaleString()}    ·    Press Features: ${totalPress}`, 18, y);
  if (stats) {
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9.5);
    pdf.setTextColor(100, 116, 139);
    pdf.text(`Published Works: ${stats.publishedTotal} · Total Reads: ${stats.totalReads.toLocaleString()}`, 18, y + 7);
    y += 14;
  } else {
    y += 8;
  }

  pdf.setDrawColor(226, 232, 240);
  pdf.line(18, y, w - 18, y);
  y += 10;

  for (const c of campaigns) {
    if (y > h - 38) {
      pdf.addPage();
      y = 22;
    }
    pdf.setFont('times', 'bold');
    pdf.setFontSize(13);
    pdf.setTextColor(15, 39, 68);
    pdf.text(c.title, 18, y);
    y += 6;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9.5);
    pdf.setTextColor(100, 116, 139);
    pdf.text(`${c.campaignType} · ${formatEditorialDate(c.dateStart)} · ${c.location} · ${c.beneficiariesCount} beneficiaries · ${c.volunteersCount} volunteers`, 18, y);
    y += 6;
    pdf.setTextColor(41, 37, 36);
    pdf.setFont('times', 'normal');
    pdf.setFontSize(10.5);
    const lines = pdf.splitTextToSize(c.summary || '', w - 36);
    pdf.text(lines.slice(0, 5), 18, y);
    y += Math.min(lines.length, 5) * 5 + 8;
    pdf.setDrawColor(241, 245, 249);
    pdf.line(18, y - 3, w - 18, y - 3);
  }

  pdf.save(`${slugifyPublicationTitle(org.name)}-outreach-impact-report.pdf`);
}

// =====================================================================
// Format-Specific Editorial PDF Template Suite (9 Bespoke Designs)
// =====================================================================

export type ArticlePdfTemplateStyle =
  | 'storybook'
  | 'diary'
  | 'notebook'
  | 'verse'
  | 'monograph'
  | 'journal'
  | 'outreach'
  | 'broadsheet'
  | 'newsletter';

export interface PdfTemplateMeta {
  id: ArticlePdfTemplateStyle;
  label: string;
  subtitle: string;
  bestFor: string;
  formats: PublicationFormat[];
  paperHex: string;
  headerHex: string;
  accentHex: string;
}

export const PDF_TEMPLATE_CATALOG: PdfTemplateMeta[] = [
  {
    id: 'storybook',
    label: 'Literary Storybook',
    subtitle: 'Ivory chapbook frame, drop cap, ornamental scene breaks',
    bestFor: 'Stories',
    formats: ['story'],
    paperHex: '#FBF8F2',
    headerHex: '#1C2434',
    accentHex: '#8C6239',
  },
  {
    id: 'diary',
    label: 'Personal Journal',
    subtitle: 'Warm parchment sheet, corner date stamp, closing sign-off',
    bestFor: 'Diaries',
    formats: ['diary'],
    paperHex: '#F9F6EE',
    headerHex: '#2F3E3B',
    accentHex: '#7C5C3E',
  },
  {
    id: 'notebook',
    label: 'Clean Notebook',
    subtitle: 'Alabaster Swiss editorial layout with crisp hairline rhythm',
    bestFor: 'Writings',
    formats: ['writing'],
    paperHex: '#FCFCFB',
    headerHex: '#111827',
    accentHex: '#1E4D40',
  },
  {
    id: 'verse',
    label: 'Verse Folio',
    subtitle: 'Centered fine-press stanzas with generous cotton-rag margins',
    bestFor: 'Poetry',
    formats: ['poetry'],
    paperHex: '#FAF8F4',
    headerHex: '#1F1D24',
    accentHex: '#7D6344',
  },
  {
    id: 'monograph',
    label: 'Classic Monograph',
    subtitle: 'University press navy header, double bronze frame, archival cream',
    bestFor: 'Essays',
    formats: ['essay'],
    paperHex: '#FBF9F5',
    headerHex: '#0F2744',
    accentHex: '#78350F',
  },
  {
    id: 'journal',
    label: 'Academic Journal',
    subtitle: 'Structured white sheet, metadata ledger, numbered headings & abstract',
    bestFor: 'Research',
    formats: ['research'],
    paperHex: '#FFFFFF',
    headerHex: '#0B7A5A',
    accentHex: '#0B7A5A',
  },
  {
    id: 'outreach',
    label: 'Impact Field Report',
    subtitle: 'Deep pine report masthead, executive summary, details strip',
    bestFor: 'Outreach',
    formats: ['outreach'],
    paperHex: '#FFFFFF',
    headerHex: '#064E3B',
    accentHex: '#065F46',
  },
  {
    id: 'broadsheet',
    label: 'Editorial Broadsheet',
    subtitle: 'Double-ruled magazine masthead, bold serif lead, warm cream ground',
    bestFor: 'Articles & Press',
    formats: ['article', 'press_clipping'],
    paperHex: '#FAF7F0',
    headerHex: '#111827',
    accentHex: '#78350F',
  },
  {
    id: 'newsletter',
    label: 'Dispatch Digest',
    subtitle: 'Clean slate bulletin banner with crisp structured sections',
    bestFor: 'Newsletters & Media',
    formats: ['newsletter', 'audio_video'],
    paperHex: '#FFFFFF',
    headerHex: '#1E293B',
    accentHex: '#0B7A5A',
  },
];

export function getDefaultTemplateForFormat(format: PublicationFormat): ArticlePdfTemplateStyle {
  const match = PDF_TEMPLATE_CATALOG.find((tpl) => tpl.formats.includes(format));
  return match ? match.id : 'notebook';
}

export function getPdfTemplateMeta(style: ArticlePdfTemplateStyle): PdfTemplateMeta {
  return PDF_TEMPLATE_CATALOG.find((t) => t.id === style) || PDF_TEMPLATE_CATALOG[0];
}

function stripInlineMarkdownForPdf(input: string): string {
  return input
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/__(.+?)__/g, '$1')
    .replace(/\*(.+?)\*/g, '$1')
    .replace(/_(.+?)_/g, '$1')
    .replace(/`(.+?)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
}

function formatDiaryDateParts(iso?: string): { day: string; monthYear: string; full: string } {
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

async function loadImageAsDataUrl(url?: string): Promise<{ dataUrl: string; width: number; height: number } | null> {
  if (!url) return null;
  if (url.startsWith('data:image/')) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve({ dataUrl: url, width: img.naturalWidth || 1600, height: img.naturalHeight || 900 });
      img.onerror = () => resolve(null);
      img.src = url;
    });
  }
  try {
    return await new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          const maxW = 1400;
          const scale = Math.min(1, maxW / (img.naturalWidth || maxW));
          canvas.width = Math.max(1, Math.round((img.naturalWidth || 1200) * scale));
          canvas.height = Math.max(1, Math.round((img.naturalHeight || 675) * scale));
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(null);
            return;
          }
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve({
            dataUrl: canvas.toDataURL('image/jpeg', 0.88),
            width: canvas.width,
            height: canvas.height,
          });
        } catch {
          resolve(null);
        }
      };
      img.onerror = () => resolve(null);
      img.src = url;
    });
  } catch {
    return null;
  }
}

export async function downloadArticleTemplatePdf(
  pub: Publication,
  body: PublicationBody | null,
  org: Organization,
  options?: {
    style?: ArticlePdfTemplateStyle;
    issue?: PublicationIssue | null;
    category?: PublicationCategory | null;
    includeCover?: boolean;
    includeAbstract?: boolean;
    includeCitation?: boolean;
    fallbackCoverUrl?: string;
  }
): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const style: ArticlePdfTemplateStyle = options?.style || getDefaultTemplateForFormat(pub.format);
  const includeCover = options?.includeCover ?? true;
  const includeAbstract = options?.includeAbstract ?? true;
  const includeCitation = options?.includeCitation ?? true;

  type Palette = {
    bg: [number, number, number];
    band: [number, number, number];
    primary: [number, number, number];
    accent: [number, number, number];
    body: [number, number, number];
    muted: [number, number, number];
    rule: [number, number, number];
    tint: [number, number, number];
    bandText: [number, number, number];
  };

  const PALETTES: Record<ArticlePdfTemplateStyle, Palette> = {
    storybook: {
      bg: [251, 248, 242],
      band: [28, 36, 52],
      primary: [28, 36, 52],
      accent: [140, 98, 57],
      body: [41, 37, 36],
      muted: [120, 113, 108],
      rule: [214, 203, 184],
      tint: [244, 239, 229],
      bandText: [241, 234, 219],
    },
    diary: {
      bg: [249, 246, 238],
      band: [47, 62, 59],
      primary: [47, 62, 59],
      accent: [124, 92, 62],
      body: [55, 53, 47],
      muted: [120, 113, 108],
      rule: [216, 208, 194],
      tint: [241, 236, 224],
      bandText: [232, 227, 216],
    },
    notebook: {
      bg: [252, 252, 251],
      band: [17, 24, 39],
      primary: [17, 24, 39],
      accent: [30, 77, 64],
      body: [31, 41, 55],
      muted: [100, 116, 139],
      rule: [226, 232, 240],
      tint: [244, 246, 245],
      bandText: [241, 245, 249],
    },
    verse: {
      bg: [250, 248, 244],
      band: [31, 29, 36],
      primary: [31, 29, 36],
      accent: [125, 99, 68],
      body: [44, 41, 48],
      muted: [113, 107, 98],
      rule: [220, 213, 201],
      tint: [244, 240, 233],
      bandText: [235, 230, 222],
    },
    monograph: {
      bg: [251, 249, 245],
      band: [15, 39, 68],
      primary: [15, 39, 68],
      accent: [120, 53, 15],
      body: [28, 25, 23],
      muted: [100, 116, 139],
      rule: [214, 206, 190],
      tint: [243, 239, 230],
      bandText: [226, 232, 240],
    },
    journal: {
      bg: [255, 255, 255],
      band: [11, 122, 90],
      primary: [15, 23, 42],
      accent: [11, 122, 90],
      body: [30, 41, 59],
      muted: [71, 85, 105],
      rule: [203, 213, 225],
      tint: [242, 249, 246],
      bandText: [255, 255, 255],
    },
    outreach: {
      bg: [255, 255, 255],
      band: [6, 78, 59],
      primary: [17, 24, 39],
      accent: [6, 95, 70],
      body: [31, 41, 55],
      muted: [75, 85, 99],
      rule: [209, 213, 219],
      tint: [241, 245, 243],
      bandText: [209, 250, 229],
    },
    broadsheet: {
      bg: [250, 247, 240],
      band: [17, 24, 39],
      primary: [17, 24, 39],
      accent: [120, 53, 15],
      body: [28, 25, 23],
      muted: [87, 83, 78],
      rule: [214, 206, 190],
      tint: [244, 239, 229],
      bandText: [254, 243, 199],
    },
    newsletter: {
      bg: [255, 255, 255],
      band: [30, 41, 59],
      primary: [15, 23, 42],
      accent: [11, 122, 90],
      body: [30, 41, 59],
      muted: [100, 116, 139],
      rule: [226, 232, 240],
      tint: [248, 250, 252],
      bandText: [226, 232, 240],
    },
  };

  const palette = PALETTES[style];
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const w = pdf.internal.pageSize.getWidth();
  const h = pdf.internal.pageSize.getHeight();
  const isCenteredDoc = style === 'storybook' || style === 'verse' || style === 'monograph';
  const marginX = style === 'verse' ? 28 : style === 'storybook' || style === 'diary' ? 24 : 20;
  const contentW = w - marginX * 2;
  const safeBottom = h - 24;
  const pageTopAfterFirst = 28;

  const authorDisplay = pub.authorDisplayNames?.join(', ') || 'Editorial Board';
  const issueLabel = options?.issue ? `Vol. ${options.issue.volume}, No. ${options.issue.issueNumber}` : '';
  const catLabel = options?.category?.name || pub.categoryName || '';
  const pubDateIso = pub.publishedAt || pub.createdAt;
  const pubDateLabel = formatEditorialDate(pubDateIso);
  const diaryDate = formatDiaryDateParts(pubDateIso);
  const isPoetry = style === 'verse' || pub.format === 'poetry';
  const useDropCap =
    (style === 'storybook' || style === 'monograph' || style === 'broadsheet') &&
    detectTextDirection(body?.markdownContent || pub.deck || '', pub.language) === 'ltr' &&
    !isPoetry;

  const paintPageFrame = (pageNum: number) => {
    pdf.setFillColor(...palette.bg);
    pdf.rect(0, 0, w, h, 'F');

    if (style === 'monograph') {
      pdf.setDrawColor(...palette.rule);
      pdf.setLineWidth(0.4);
      pdf.rect(10, 10, w - 20, h - 20);
      pdf.setDrawColor(...palette.accent);
      pdf.setLineWidth(0.18);
      pdf.rect(11.8, 11.8, w - 23.6, h - 23.6);
    } else if (style === 'storybook') {
      pdf.setDrawColor(...palette.rule);
      pdf.setLineWidth(0.35);
      pdf.rect(11, 11, w - 22, h - 22);
      // Subtle corner accent ticks
      const c = 4;
      pdf.setDrawColor(...palette.accent);
      pdf.setLineWidth(0.4);
      // Top-left
      pdf.line(11, 11, 11 + c, 11);
      pdf.line(11, 11, 11, 11 + c);
      // Top-right
      pdf.line(w - 11 - c, 11, w - 11, 11);
      pdf.line(w - 11, 11, w - 11, 11 + c);
      // Bottom-left
      pdf.line(11, h - 11, 11 + c, h - 11);
      pdf.line(11, h - 11 - c, 11, h - 11);
      // Bottom-right
      pdf.line(w - 11 - c, h - 11, w - 11, h - 11);
      pdf.line(w - 11, h - 11 - c, w - 11, h - 11);
    } else if (style === 'diary') {
      // Quiet left binder guide rule
      pdf.setDrawColor(...palette.rule);
      pdf.setLineWidth(0.25);
      pdf.line(16, 16, 16, h - 18);
    } else if (style === 'verse') {
      // Minimal quiet inner frame
      pdf.setDrawColor(...palette.rule);
      pdf.setLineWidth(0.2);
      pdf.rect(14, 14, w - 28, h - 28);
    }

    if (pageNum > 1) {
      pdf.setFont(style === 'storybook' || style === 'verse' || style === 'diary' ? 'times' : 'helvetica', style === 'storybook' || style === 'verse' ? 'italic' : 'bold');
      pdf.setFontSize(7.5);
      pdf.setTextColor(...palette.muted);
      if (style === 'storybook' || style === 'verse') {
        pdf.text(pub.title.slice(0, 52), marginX, 19);
        pdf.text(authorDisplay.slice(0, 32), w - marginX, 19, { align: 'right' });
      } else {
        pdf.text(org.name.toUpperCase(), marginX, 16.5);
        pdf.text(pub.title.slice(0, 52), w - marginX, 16.5, { align: 'right' });
      }
      pdf.setDrawColor(...palette.rule);
      pdf.setLineWidth(0.25);
      pdf.line(marginX, style === 'storybook' || style === 'verse' ? 21.5 : 19, w - marginX, style === 'storybook' || style === 'verse' ? 21.5 : 19);
    }
  };

  paintPageFrame(1);

  let y = 0;
  const ensureSpace = (needed: number) => {
    if (y + needed > safeBottom) {
      pdf.addPage();
      paintPageFrame(pdf.getNumberOfPages());
      y = pageTopAfterFirst;
    }
  };

  // ===================================================================
  // 1. TEMPLATE-SPECIFIC MASTHEAD & HEADER BLOCK
  // ===================================================================
  if (style === 'storybook') {
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.5);
    pdf.setTextColor(...palette.muted);
    pdf.text(org.name.toUpperCase(), w / 2, 22, { align: 'center' });
    pdf.setDrawColor(...palette.rule);
    pdf.setLineWidth(0.25);
    pdf.line(w / 2 - 22, 25.5, w / 2 + 22, 25.5);

    y = 42;
    pdf.setFont('times', 'italic');
    pdf.setFontSize(10);
    pdf.setTextColor(...palette.accent);
    pdf.text(
      [getPublicationFormatLabel(pub), catLabel].filter(Boolean).join('  ·  '),
      w / 2,
      y,
      { align: 'center' }
    );
    y += 10;

    pdf.setFont('times', 'bold');
    pdf.setFontSize(26);
    pdf.setTextColor(...palette.primary);
    const titleLines = pdf.splitTextToSize(pub.title, contentW - 8);
    pdf.text(titleLines, w / 2, y, { align: 'center' });
    y += titleLines.length * 10.5 + 3;

    // Small diamond ornament
    pdf.setDrawColor(...palette.accent);
    pdf.setLineWidth(0.3);
    pdf.line(w / 2 - 26, y, w / 2 - 5, y);
    pdf.line(w / 2 + 5, y, w / 2 + 26, y);
    pdf.setFillColor(...palette.accent);
    pdf.circle(w / 2, y, 0.9, 'F');
    y += 7;

    pdf.setFont('times', 'italic');
    pdf.setFontSize(11);
    pdf.setTextColor(...palette.muted);
    pdf.text(`by ${authorDisplay}`, w / 2, y, { align: 'center' });
    y += 5.5;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.5);
    pdf.text([pubDateLabel, `${pub.readTimeMin || 1} min read`, issueLabel].filter(Boolean).join('   ·   '), w / 2, y, { align: 'center' });
    y += 10;
  } else if (style === 'diary') {
    y = 22;
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.5);
    pdf.setTextColor(...palette.muted);
    pdf.text(`${org.name.toUpperCase()}  ·  PERSONAL JOURNAL`, marginX, y);

    // Date Stamp Block on right
    pdf.setFont('times', 'bold');
    pdf.setFontSize(28);
    pdf.setTextColor(...palette.accent);
    pdf.text(diaryDate.day, w - marginX, y + 6, { align: 'right' });
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.2);
    pdf.setTextColor(...palette.muted);
    pdf.text(diaryDate.monthYear.toUpperCase(), w - marginX, y + 11.5, { align: 'right' });

    y += 15;
    pdf.setDrawColor(...palette.rule);
    pdf.setLineWidth(0.35);
    pdf.line(marginX, y, w - marginX, y);
    y += 9;

    pdf.setFont('times', 'italic');
    pdf.setFontSize(9.5);
    pdf.setTextColor(...palette.accent);
    pdf.text(diaryDate.full, marginX, y);
    y += 8.5;

    pdf.setFont('times', 'bold');
    pdf.setFontSize(22);
    pdf.setTextColor(...palette.primary);
    const titleLines = pdf.splitTextToSize(pub.title, contentW);
    pdf.text(titleLines, marginX, y);
    y += titleLines.length * 9 + 2;

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.5);
    pdf.setTextColor(...palette.muted);
    pdf.text([`Entry by ${authorDisplay}`, catLabel, pub.accessionId].filter(Boolean).join('   ·   '), marginX, y);
    y += 5;
    pdf.setDrawColor(...palette.rule);
    pdf.setLineWidth(0.25);
    pdf.line(marginX, y, w - marginX, y);
    y += 9;
  } else if (style === 'verse') {
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.5);
    pdf.setTextColor(...palette.muted);
    pdf.text([org.name, issueLabel || 'Verse Anthology'].filter(Boolean).join('  ·  ').toUpperCase(), w / 2, 24, { align: 'center' });
    y = 46;

    pdf.setFont('times', 'italic');
    pdf.setFontSize(9.5);
    pdf.setTextColor(...palette.accent);
    pdf.text([getPublicationFormatLabel(pub), catLabel].filter(Boolean).join('  ·  '), w / 2, y, { align: 'center' });
    y += 10;

    pdf.setFont('times', 'bold');
    pdf.setFontSize(26);
    pdf.setTextColor(...palette.primary);
    const titleLines = pdf.splitTextToSize(pub.title, contentW);
    pdf.text(titleLines, w / 2, y, { align: 'center' });
    y += titleLines.length * 10.5 + 3;

    pdf.setFont('times', 'italic');
    pdf.setFontSize(11);
    pdf.setTextColor(...palette.muted);
    pdf.text(authorDisplay, w / 2, y, { align: 'center' });
    y += 7;

    // Quiet centered hairline
    pdf.setDrawColor(...palette.accent);
    pdf.setLineWidth(0.3);
    pdf.line(w / 2 - 14, y, w / 2 + 14, y);
    y += 11;
  } else if (style === 'notebook') {
    y = 18;
    pdf.setDrawColor(...palette.primary);
    pdf.setLineWidth(0.8);
    pdf.line(marginX, y, w - marginX, y);
    y += 6;
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.5);
    pdf.setTextColor(...palette.primary);
    pdf.text(org.name.toUpperCase(), marginX, y);
    pdf.setFont('helvetica', 'normal');
    pdf.setTextColor(...palette.muted);
    pdf.text([getPublicationFormatLabel(pub), pubDateLabel].filter(Boolean).join('  ·  ').toUpperCase(), w - marginX, y, { align: 'right' });
    y += 4;
    pdf.setDrawColor(...palette.rule);
    pdf.setLineWidth(0.25);
    pdf.line(marginX, y, w - marginX, y);
    y += 14;

    if (catLabel || pub.accessionId) {
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(7.8);
      pdf.setTextColor(...palette.accent);
      pdf.text([catLabel, pub.accessionId].filter(Boolean).join('   ·   ').toUpperCase(), marginX, y);
      y += 7;
    }

    pdf.setFont('times', 'bold');
    pdf.setFontSize(23);
    pdf.setTextColor(...palette.primary);
    const titleLines = pdf.splitTextToSize(pub.title, contentW);
    pdf.text(titleLines, marginX, y);
    y += titleLines.length * 9.5 + 3;

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.5);
    pdf.setTextColor(...palette.muted);
    pdf.text(`By ${authorDisplay}   ·   ${pub.readTimeMin || 1} min read${issueLabel ? `   ·   ${issueLabel}` : ''}`, marginX, y);
    y += 5;
    pdf.setDrawColor(...palette.rule);
    pdf.setLineWidth(0.25);
    pdf.line(marginX, y, w - marginX, y);
    y += 9;
  } else if (style === 'journal') {
    pdf.setFillColor(...palette.band);
    pdf.rect(0, 0, w, 10, 'F');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.5);
    pdf.setTextColor(255, 255, 255);
    pdf.text(`${org.name.toUpperCase()}  ·  RESEARCH & ARCHIVE`, marginX, 6.5);
    if (pub.accessionId) {
      pdf.text(pub.accessionId, w - marginX, 6.5, { align: 'right' });
    }
    y = 22;
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.8);
    pdf.setTextColor(...palette.accent);
    pdf.text(
      [getPublicationFormatLabel(pub), catLabel, issueLabel]
        .filter(Boolean)
        .join('   ·   ')
        .toUpperCase(),
      marginX,
      y
    );
    y += 7;
    pdf.setFont('times', 'bold');
    pdf.setFontSize(20);
    pdf.setTextColor(...palette.primary);
    const titleLines = pdf.splitTextToSize(pub.title, contentW);
    pdf.text(titleLines, marginX, y);
    y += titleLines.length * 8.2 + 3;

    // Structured Metadata Ledger Grid
    const ledgerRows = [
      ['AUTHOR(S)', authorDisplay, 'PUBLISHED', pubDateLabel],
      ['CATEGORY', catLabel || 'General', 'READING TIME', `${pub.readTimeMin || 1} min read`],
      ['LANGUAGE', pub.language || 'English', 'REFERENCE ID', pub.accessionId || 'Archival Edition'],
    ];
    const rowH = 6.2;
    const ledgerH = ledgerRows.length * rowH + 2;
    pdf.setFillColor(...palette.tint);
    pdf.setDrawColor(...palette.rule);
    pdf.setLineWidth(0.25);
    pdf.rect(marginX, y, contentW, ledgerH, 'FD');
    ledgerRows.forEach((row, rIdx) => {
      const ry = y + 4.8 + rIdx * rowH;
      if (rIdx > 0) {
        pdf.setDrawColor(...palette.rule);
        pdf.line(marginX, ry - 4.2, w - marginX, ry - 4.2);
      }
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(6.5);
      pdf.setTextColor(...palette.muted);
      pdf.text(row[0], marginX + 3, ry);
      pdf.text(row[2], marginX + contentW / 2 + 3, ry);

      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(7.6);
      pdf.setTextColor(...palette.primary);
      pdf.text(row[1].slice(0, 36), marginX + 26, ry);
      pdf.text(row[3].slice(0, 32), marginX + contentW / 2 + 28, ry);
    });
    y += ledgerH + 8;
  } else if (style === 'outreach') {
    pdf.setFillColor(...palette.band);
    pdf.rect(0, 0, w, 30, 'F');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.5);
    pdf.setTextColor(...palette.bandText);
    pdf.text(`${org.name.toUpperCase()}  ·  OUTREACH & FIELD REPORT`, marginX, 12);
    pdf.setFont('helvetica', 'normal');
    pdf.text([pubDateLabel, pub.accessionId].filter(Boolean).join('   ·   '), w - marginX, 12, { align: 'right' });

    pdf.setFont('times', 'bold');
    pdf.setFontSize(18);
    pdf.setTextColor(255, 255, 255);
    const titleShort = pdf.splitTextToSize(pub.title, contentW)[0] || pub.title;
    pdf.text(titleShort, marginX, 22.5);

    y = 40;
    const fullTitleLines = pdf.splitTextToSize(pub.title, contentW);
    if (fullTitleLines.length > 1) {
      pdf.setFont('times', 'bold');
      pdf.setFontSize(18);
      pdf.setTextColor(...palette.primary);
      pdf.text(fullTitleLines, marginX, y);
      y += fullTitleLines.length * 7.8 + 4;
    }

    // 4-column clean details strip
    const cols = [
      { label: 'PREPARED BY', value: authorDisplay },
      { label: 'CATEGORY', value: catLabel || 'Outreach' },
      { label: 'DATE', value: pubDateLabel },
      { label: 'LENGTH', value: `${pub.readTimeMin || 1} min read` },
    ];
    const colW = contentW / 4;
    pdf.setFillColor(...palette.tint);
    pdf.setDrawColor(...palette.rule);
    pdf.setLineWidth(0.25);
    pdf.rect(marginX, y, contentW, 13, 'FD');
    cols.forEach((c, ci) => {
      const cx = marginX + ci * colW + 3.5;
      if (ci > 0) {
        pdf.setDrawColor(...palette.rule);
        pdf.line(marginX + ci * colW, y, marginX + ci * colW, y + 13);
      }
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(6.2);
      pdf.setTextColor(...palette.accent);
      pdf.text(c.label, cx, y + 4.8);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(7.6);
      pdf.setTextColor(...palette.primary);
      pdf.text(c.value.slice(0, 22), cx, y + 9.8);
    });
    y += 20;
  } else if (style === 'broadsheet') {
    y = 18;
    pdf.setDrawColor(...palette.primary);
    pdf.setLineWidth(1.1);
    pdf.line(marginX, y, w - marginX, y);
    pdf.setLineWidth(0.25);
    pdf.line(marginX, y + 1.4, w - marginX, y + 1.4);
    y += 9;
    pdf.setFont('times', 'bold');
    pdf.setFontSize(17);
    pdf.setTextColor(...palette.primary);
    pdf.text(org.name.toUpperCase(), w / 2, y, { align: 'center' });
    y += 5;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.5);
    pdf.setTextColor(...palette.muted);
    pdf.text(
      [org.college_name || 'Editorial Press', issueLabel || pubDateLabel, pub.accessionId].filter(Boolean).join('   ·   ').toUpperCase(),
      w / 2,
      y,
      { align: 'center' }
    );
    y += 3.5;
    pdf.setDrawColor(...palette.primary);
    pdf.setLineWidth(0.3);
    pdf.line(marginX, y, w - marginX, y);
    y += 10;

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.8);
    pdf.setTextColor(...palette.accent);
    pdf.text([getPublicationFormatLabel(pub), catLabel].filter(Boolean).join('   ·   ').toUpperCase(), marginX, y);
    y += 7;

    pdf.setFont('times', 'bold');
    pdf.setFontSize(25);
    pdf.setTextColor(...palette.primary);
    const titleLines = pdf.splitTextToSize(pub.title, contentW);
    pdf.text(titleLines, marginX, y);
    y += titleLines.length * 10 + 2;

    pdf.setDrawColor(...palette.rule);
    pdf.setLineWidth(0.3);
    pdf.line(marginX, y, w - marginX, y);
    y += 5.5;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.5);
    pdf.setTextColor(...palette.muted);
    pdf.text(`By ${authorDisplay}   ·   ${pubDateLabel}   ·   ${pub.readTimeMin || 1} min read`, marginX, y);
    y += 3.5;
    pdf.line(marginX, y, w - marginX, y);
    y += 8;
  } else if (style === 'newsletter') {
    pdf.setFillColor(...palette.band);
    pdf.rect(0, 0, w, 24, 'F');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(12);
    pdf.setTextColor(255, 255, 255);
    pdf.text(org.name.toUpperCase(), marginX, 12.5);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.5);
    pdf.setTextColor(...palette.bandText);
    pdf.text([issueLabel || 'Edition Dispatch', pubDateLabel].filter(Boolean).join('   ·   '), marginX, 18.5);
    if (pub.accessionId) {
      pdf.text(pub.accessionId, w - marginX, 12.5, { align: 'right' });
    }
    y = 35;

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.8);
    pdf.setTextColor(...palette.accent);
    pdf.text([getPublicationFormatLabel(pub), catLabel].filter(Boolean).join('   ·   ').toUpperCase(), marginX, y);
    y += 7;

    pdf.setFont('times', 'bold');
    pdf.setFontSize(22);
    pdf.setTextColor(...palette.primary);
    const titleLines = pdf.splitTextToSize(pub.title, contentW);
    pdf.text(titleLines, marginX, y);
    y += titleLines.length * 8.8 + 2.5;

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.5);
    pdf.setTextColor(...palette.muted);
    pdf.text(`By ${authorDisplay}   ·   ${pub.readTimeMin || 1} min read`, marginX, y);
    y += 4.5;
    pdf.setDrawColor(...palette.rule);
    pdf.setLineWidth(0.3);
    pdf.line(marginX, y, w - marginX, y);
    y += 8;
  } else {
    // Classic Monograph
    pdf.setFillColor(...palette.band);
    pdf.rect(10, 10, w - 20, 22, 'F');
    pdf.setTextColor(255, 255, 255);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9.5);
    pdf.text(org.name.toUpperCase(), w / 2, 19.5, { align: 'center' });
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.5);
    pdf.setTextColor(...palette.bandText);
    pdf.text(
      [org.college_name || 'ACADEMIC ARCHIVE', issueLabel || org.academic_year || ''].filter(Boolean).join('   ·   '),
      w / 2,
      26,
      { align: 'center' }
    );
    y = 44;

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.8);
    pdf.setTextColor(...palette.accent);
    const kicker = [getPublicationFormatLabel(pub), catLabel, pub.language !== 'English' ? pub.language : '', pub.accessionId]
      .filter(Boolean)
      .join('   ·   ')
      .toUpperCase();
    pdf.text(kicker, w / 2, y, { align: 'center' });
    y += 8;

    pdf.setFont('times', 'bold');
    pdf.setFontSize(22);
    pdf.setTextColor(...palette.primary);
    const titleLines = pdf.splitTextToSize(pub.title, contentW);
    pdf.text(titleLines, w / 2, y, { align: 'center' });
    y += titleLines.length * 9 + 2;

    pdf.setDrawColor(...palette.rule);
    pdf.setLineWidth(0.35);
    pdf.line(marginX + 8, y, w - marginX - 8, y);
    y += 5.5;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.5);
    pdf.setTextColor(...palette.muted);
    pdf.text(`By ${authorDisplay}   ·   ${pubDateLabel}   ·   ${pub.readTimeMin || 1} min read`, w / 2, y, { align: 'center' });
    y += 3.5;
    pdf.line(marginX + 8, y, w - marginX - 8, y);
    y += 9;
  }

  // ===================================================================
  // 2. OPTIONAL COVER PHOTOGRAPH (clean framed mat, aspect-safe)
  // ===================================================================
  if (includeCover) {
    const imgAsset = await loadImageAsDataUrl(pub.coverUrl || options?.fallbackCoverUrl);
    if (imgAsset) {
      const maxH = style === 'verse' ? 50 : style === 'outreach' || style === 'broadsheet' ? 74 : 64;
      const drawW = style === 'verse' ? contentW * 0.78 : contentW;
      const drawX = (w - drawW) / 2;
      const targetH = Math.min(maxH, (drawW * imgAsset.height) / imgAsset.width);
      ensureSpace(targetH + (pub.coverCaption ? 12 : 8));
      if (style === 'diary') {
        pdf.setFillColor(255, 255, 255);
        pdf.setDrawColor(...palette.rule);
        pdf.setLineWidth(0.3);
        pdf.rect(drawX - 1.5, y - 1.5, drawW + 3, targetH + 3, 'FD');
      }
      pdf.addImage(imgAsset.dataUrl, 'JPEG', drawX, y, drawW, targetH, undefined, 'FAST');
      pdf.setDrawColor(...palette.rule);
      pdf.setLineWidth(0.25);
      pdf.rect(drawX, y, drawW, targetH);
      y += targetH + 4;
      if (pub.coverCaption) {
        pdf.setFont('times', 'italic');
        pdf.setFontSize(8);
        pdf.setTextColor(...palette.muted);
        const capLines = pdf.splitTextToSize(pub.coverCaption, drawW);
        pdf.text(capLines, w / 2, y, { align: 'center' });
        y += capLines.length * 3.8 + 4;
      } else {
        y += 5;
      }
    }
  }

  // ===================================================================
  // 3. OPTIONAL SUMMARY / ABSTRACT BOX (clean hairlines — no thick left stripe)
  // ===================================================================
  if (includeAbstract && pub.deck) {
    const absLabel =
      style === 'journal'
        ? 'ABSTRACT'
        : style === 'outreach'
        ? 'EXECUTIVE SUMMARY'
        : style === 'newsletter'
        ? 'IN THIS EDITION'
        : style === 'storybook'
        ? 'A NOTE ON THIS STORY'
        : style === 'diary'
        ? 'REFLECTION'
        : 'SUMMARY';

    pdf.setFont('times', 'italic');
    pdf.setFontSize(10);
    const absLines = pdf.splitTextToSize(stripInlineMarkdownForPdf(pub.deck), contentW - (isCenteredDoc ? 18 : 14));
    const boxH = absLines.length * 5.1 + 12;
    ensureSpace(boxH + 6);

    if (style === 'storybook' || style === 'verse') {
      pdf.setDrawColor(...palette.rule);
      pdf.setLineWidth(0.25);
      pdf.line(marginX + 12, y, w - marginX - 12, y);
      pdf.setFont('times', 'italic');
      pdf.setFontSize(10.2);
      pdf.setTextColor(...palette.muted);
      pdf.text(absLines, w / 2, y + 6.5, { align: 'center' });
      y += absLines.length * 5.1 + 8;
      pdf.line(marginX + 12, y, w - marginX - 12, y);
      y += 9;
    } else {
      pdf.setFillColor(...palette.tint);
      pdf.setDrawColor(...palette.rule);
      pdf.setLineWidth(0.25);
      pdf.rect(marginX, y, contentW, boxH, 'FD');
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(6.8);
      pdf.setTextColor(...palette.accent);
      pdf.text(absLabel, isCenteredDoc ? w / 2 : marginX + 7, y + 5.3, {
        align: isCenteredDoc ? 'center' : 'left',
      });
      pdf.setFont('times', 'italic');
      pdf.setFontSize(10);
      pdf.setTextColor(...palette.primary);
      pdf.text(absLines, isCenteredDoc ? w / 2 : marginX + 7, y + 10.6, {
        align: isCenteredDoc ? 'center' : 'left',
      });
      y += boxH + 8;
    }
  }

  // ===================================================================
  // 4. BODY BLOCKS (with drop cap, inline images, stanza formatting, numbering)
  // ===================================================================
  const blocks = parseSafeMarkdown(body?.markdownContent || pub.deck || '', {
    preserveLineBreaks: isPoetry || style === 'diary',
  });
  let sectionIndex = 0;
  let firstParagraphRendered = false;

  for (const block of blocks) {
    if (block.type === 'h2') {
      sectionIndex++;
      const headingText =
        style === 'journal' || style === 'outreach'
          ? `${sectionIndex}. ${stripInlineMarkdownForPdf(block.text)}`
          : stripInlineMarkdownForPdf(block.text);
      pdf.setFont('times', 'bold');
      pdf.setFontSize(style === 'storybook' ? 14.5 : 13.5);
      const lines = pdf.splitTextToSize(headingText, contentW);
      // Orphan protection: keep heading attached to at least ~20mm of following text
      ensureSpace(lines.length * 6.2 + 24);
      y += 4;
      pdf.setTextColor(...palette.primary);
      if (isCenteredDoc) {
        pdf.text(lines, w / 2, y, { align: 'center' });
        y += lines.length * 6.2 + 1.5;
        pdf.setDrawColor(...palette.accent);
        pdf.setLineWidth(0.25);
        pdf.line(w / 2 - 14, y, w / 2 + 14, y);
      } else {
        pdf.text(lines, marginX, y);
        y += lines.length * 6.2 + 1.5;
        pdf.setDrawColor(...palette.rule);
        pdf.setLineWidth(0.3);
        pdf.line(marginX, y, w - marginX, y);
      }
      y += 5.5;
    } else if (block.type === 'h3') {
      pdf.setFont('times', 'bold');
      pdf.setFontSize(11.5);
      const lines = pdf.splitTextToSize(stripInlineMarkdownForPdf(block.text), contentW);
      ensureSpace(lines.length * 5.4 + 18);
      y += 2;
      pdf.setTextColor(...palette.accent);
      pdf.text(lines, isCenteredDoc ? w / 2 : marginX, y, {
        align: isCenteredDoc ? 'center' : 'left',
      });
      y += lines.length * 5.4 + 2.8;
    } else if (block.type === 'pullquote') {
      pdf.setFont('times', 'bolditalic');
      pdf.setFontSize(12);
      const qClean = stripInlineMarkdownForPdf(block.text);
      const lines = pdf.splitTextToSize(`“${qClean}”`, contentW - 20);
      const qh = lines.length * 6 + 11;
      ensureSpace(qh + 6);
      y += 3;
      pdf.setDrawColor(...palette.accent);
      pdf.setLineWidth(0.35);
      pdf.line(marginX + 16, y, w - marginX - 16, y);
      pdf.setTextColor(...palette.primary);
      pdf.text(lines, w / 2, y + 7.2, { align: 'center' });
      y += qh;
      pdf.line(marginX + 16, y - 3, w - marginX - 16, y - 3);
      y += 6;
    } else if (block.type === 'blockquote' || block.type === 'rtl_block') {
      pdf.setFont('times', 'italic');
      pdf.setFontSize(10.2);
      const bClean = stripInlineMarkdownForPdf(block.text);
      const lines = pdf.splitTextToSize(bClean, contentW - 16);
      const bh = lines.length * 5.1 + 8;
      ensureSpace(bh + 5);
      pdf.setFillColor(...palette.tint);
      pdf.setDrawColor(...palette.rule);
      pdf.setLineWidth(0.2);
      pdf.rect(marginX + 2, y - 1.5, contentW - 4, bh, 'FD');
      pdf.setTextColor(...palette.muted);
      pdf.text(lines, marginX + 8, y + 4.2);
      y += bh + 4.5;
    } else if (block.type === 'ul' || block.type === 'ol') {
      block.items.forEach((item, idx) => {
        const marker = block.type === 'ol' ? `${idx + 1}.` : '–';
        pdf.setFont('times', 'normal');
        pdf.setFontSize(10.4);
        const lines = pdf.splitTextToSize(stripInlineMarkdownForPdf(item), contentW - 9);
        ensureSpace(lines.length * 5.2 + 2.5);
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(9.5);
        pdf.setTextColor(...palette.accent);
        pdf.text(marker, marginX + 2, y);
        pdf.setFont('times', 'normal');
        pdf.setFontSize(10.4);
        pdf.setTextColor(...palette.body);
        pdf.text(lines, marginX + 8, y);
        y += lines.length * 5.2 + 1.8;
      });
      y += 2.5;
    } else if (block.type === 'figure') {
      const figAsset = await loadImageAsDataUrl(block.url);
      if (figAsset) {
        const drawW = contentW * 0.92;
        const drawX = (w - drawW) / 2;
        const targetH = Math.min(72, (drawW * figAsset.height) / figAsset.width);
        ensureSpace(targetH + 14);
        y += 2;
        pdf.addImage(figAsset.dataUrl, 'JPEG', drawX, y, drawW, targetH, undefined, 'FAST');
        pdf.setDrawColor(...palette.rule);
        pdf.setLineWidth(0.25);
        pdf.rect(drawX, y, drawW, targetH);
        y += targetH + 4;
        if (block.caption) {
          pdf.setFont('times', 'italic');
          pdf.setFontSize(8);
          pdf.setTextColor(...palette.muted);
          const cap = pdf.splitTextToSize(block.caption, drawW);
          pdf.text(cap, w / 2, y, { align: 'center' });
          y += cap.length * 3.8 + 4;
        } else {
          y += 3;
        }
      }
    } else if (block.type === 'hr') {
      ensureSpace(12);
      y += 2;
      if (style === 'storybook' || style === 'verse') {
        pdf.setFont('times', 'normal');
        pdf.setFontSize(11);
        pdf.setTextColor(...palette.accent);
        pdf.text('*    *    *', w / 2, y + 2, { align: 'center' });
        y += 8;
      } else {
        pdf.setDrawColor(...palette.rule);
        pdf.setLineWidth(0.3);
        pdf.line(marginX + 22, y + 2, w - marginX - 22, y + 2);
        y += 8;
      }
    } else if (block.type === 'p') {
      const clean = stripInlineMarkdownForPdf(block.text);
      if (isPoetry) {
        // Preserve every verse line inside stanza cleanly centered
        const stanzaLines = clean.split('\n');
        pdf.setFont('times', 'normal');
        pdf.setFontSize(11.4);
        const wrappedAll: string[] = [];
        for (const sl of stanzaLines) {
          const wLines = pdf.splitTextToSize(sl.trim(), contentW - 8);
          wrappedAll.push(...wLines);
        }
        const stanzaH = wrappedAll.length * 6.4;
        ensureSpace(stanzaH < safeBottom - pageTopAfterFirst ? stanzaH + 4 : 8);
        pdf.setTextColor(...palette.body);
        for (const wl of wrappedAll) {
          ensureSpace(7);
          pdf.text(wl, w / 2, y, { align: 'center' });
          y += 6.4;
        }
        y += 5.5;
      } else if (style === 'diary') {
        const diaryLines = clean.split('\n');
        pdf.setFont('times', 'normal');
        pdf.setFontSize(10.8);
        pdf.setTextColor(...palette.body);
        for (const dl of diaryLines) {
          const wrapped = pdf.splitTextToSize(dl.trim(), contentW);
          for (const line of wrapped) {
            ensureSpace(6);
            pdf.text(line, marginX, y);
            y += 5.7;
          }
        }
        y += 3.5;
      } else if (!firstParagraphRendered && useDropCap && clean.length > 25 && /^[A-Za-z]/.test(clean)) {
        // Crisp optical vector drop cap on the very first paragraph
        firstParagraphRendered = true;
        const firstLetter = clean.charAt(0).toUpperCase();
        const rest = clean.slice(1);
        const capIndent = 10.5;
        ensureSpace(18);
        pdf.setFont('times', 'bold');
        pdf.setFontSize(34);
        pdf.setTextColor(...palette.accent);
        pdf.text(firstLetter, marginX, y + 6.8);

        pdf.setFont('times', 'normal');
        pdf.setFontSize(10.8);
        pdf.setTextColor(...palette.body);
        const firstPartLines = pdf.splitTextToSize(rest, contentW - capIndent);
        const lineH = 5.6;
        // First 2 lines flow beside the drop cap
        const besideLines = firstPartLines.slice(0, 2);
        besideLines.forEach((bl: string, bi: number) => {
          pdf.text(bl, marginX + capIndent, y + bi * lineH);
        });
        const remainingWords = firstPartLines.slice(2).join(' ');
        y += besideLines.length * lineH;
        if (remainingWords.trim()) {
          const restLines = pdf.splitTextToSize(remainingWords, contentW);
          for (const rl of restLines) {
            ensureSpace(6.2);
            pdf.text(rl, marginX, y);
            y += lineH;
          }
        }
        y += 3.5;
      } else {
        firstParagraphRendered = true;
        pdf.setFont('times', 'normal');
        pdf.setFontSize(10.6);
        pdf.setTextColor(...palette.body);
        const lines = pdf.splitTextToSize(clean, contentW);
        for (const line of lines) {
          ensureSpace(6);
          pdf.text(line, marginX, y);
          y += 5.5;
        }
        y += 3.3;
      }
    }
  }

  // ===================================================================
  // 5. FORMAT-SPECIFIC CLOSING ORNAMENT / SIGN-OFF
  // ===================================================================
  if (style === 'storybook') {
    ensureSpace(18);
    y += 4;
    pdf.setDrawColor(...palette.rule);
    pdf.setLineWidth(0.25);
    pdf.line(w / 2 - 22, y, w / 2 + 22, y);
    y += 6;
    pdf.setFont('times', 'italic');
    pdf.setFontSize(10.5);
    pdf.setTextColor(...palette.accent);
    pdf.text('The End', w / 2, y, { align: 'center' });
    y += 8;
  } else if (style === 'diary') {
    ensureSpace(20);
    y += 5;
    pdf.setDrawColor(...palette.rule);
    pdf.setLineWidth(0.25);
    pdf.line(marginX, y, marginX + 46, y);
    y += 6;
    pdf.setFont('times', 'italic');
    pdf.setFontSize(10.5);
    pdf.setTextColor(...palette.primary);
    pdf.text(`— ${authorDisplay}`, marginX, y);
    y += 4.5;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.5);
    pdf.setTextColor(...palette.muted);
    pdf.text(pubDateLabel, marginX, y);
    y += 8;
  } else if (style === 'verse') {
    ensureSpace(16);
    y += 4;
    pdf.setDrawColor(...palette.accent);
    pdf.setLineWidth(0.25);
    pdf.line(w / 2 - 10, y, w / 2 + 10, y);
    y += 5.5;
    pdf.setFont('times', 'italic');
    pdf.setFontSize(9);
    pdf.setTextColor(...palette.muted);
    pdf.text([authorDisplay, pubDateLabel].filter(Boolean).join('  ·  '), w / 2, y, { align: 'center' });
    y += 8;
  }

  // Footnotes
  if (body?.footnotes && body.footnotes.length > 0) {
    ensureSpace(20);
    y += 3;
    pdf.setDrawColor(...palette.rule);
    pdf.setLineWidth(0.3);
    pdf.line(marginX, y, w - marginX, y);
    y += 6;
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.2);
    pdf.setTextColor(...palette.accent);
    pdf.text('NOTES & REFERENCES', marginX, y);
    y += 5;
    pdf.setFont('times', 'normal');
    pdf.setFontSize(8.8);
    pdf.setTextColor(...palette.muted);
    body.footnotes.forEach((fn, idx) => {
      const fnLines = pdf.splitTextToSize(`${fn.marker || idx + 1}. ${stripInlineMarkdownForPdf(fn.text)}`, contentW);
      ensureSpace(fnLines.length * 4.2 + 2);
      pdf.text(fnLines, marginX, y);
      y += fnLines.length * 4.2 + 1.5;
    });
  }

  // Academic Citation Footer Box
  if (includeCitation) {
    const shareUrl =
      typeof window !== 'undefined'
        ? buildReadingArenaUrl(pub.orgId, { pub: pub.slug || pub.id })
        : `/?reading_arena=${encodeURIComponent(pub.orgId)}&pub=${encodeURIComponent(pub.slug || pub.id)}`;
    const cite = buildCitation(pub, body, org.name, 'APA', shareUrl);
    pdf.setFont('courier', 'normal');
    pdf.setFontSize(7.5);
    const cLines = pdf.splitTextToSize(cite, contentW - 10);
    const cH = cLines.length * 3.7 + 11;
    ensureSpace(cH + 6);
    y += 5;
    pdf.setFillColor(...palette.tint);
    pdf.setDrawColor(...palette.rule);
    pdf.setLineWidth(0.25);
    pdf.rect(marginX, y, contentW, cH, 'FD');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(6.6);
    pdf.setTextColor(...palette.accent);
    pdf.text('HOW TO CITE (APA)', marginX + 5, y + 4.8);
    pdf.setFont('courier', 'normal');
    pdf.setFontSize(7.4);
    pdf.setTextColor(...palette.primary);
    pdf.text(cLines, marginX + 5, y + 9.2);
  }

  // Page Numbers & Bottom Colophon across all pages
  const totalPages = pdf.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    pdf.setPage(p);
    if (style === 'storybook' || style === 'verse') {
      pdf.setFont('times', 'italic');
      pdf.setFontSize(8.5);
      pdf.setTextColor(...palette.muted);
      pdf.text(`— ${p} —`, w / 2, h - 14.5, { align: 'center' });
    } else {
      pdf.setDrawColor(...palette.rule);
      pdf.setLineWidth(0.25);
      pdf.line(marginX, h - 16, w - marginX, h - 16);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(7.2);
      pdf.setTextColor(...palette.muted);
      pdf.text(
        `${org.name}${pub.accessionId ? `  ·  ${pub.accessionId}` : ''}${issueLabel ? `  ·  ${issueLabel}` : ''}`,
        marginX,
        h - 11.5
      );
      pdf.text(`Page ${p} of ${totalPages}`, w - marginX, h - 11.5, { align: 'right' });
    }
  }

  pdf.save(`${slugifyPublicationTitle(pub.title)}-${style}.pdf`);
}


