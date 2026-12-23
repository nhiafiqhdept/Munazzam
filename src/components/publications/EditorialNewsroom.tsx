import React, { useEffect, useMemo, useState } from 'react';
import {
  LayoutGrid,
  LayoutTemplate,
  Inbox,
  FileText,
  BookMarked,
  Megaphone,
  CalendarClock,
  Tag,
  Users,
  Settings2,
  MessageSquare,
  CheckCircle2,
  XCircle,
  Star,
  Download,
  Plus,
  Trash2,
  Pencil,
  Copy,
  Check,
  QrCode,
  ShieldCheck,
  X,
  Award,
  Sparkles,
  ExternalLink,
} from 'lucide-react';
import { collection, doc, getDoc, getDocs, query, setDoc, where } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import {
  Organization,
  Publication,
  PublicationBody,
  PublicationIssue,
  PublicationCategory,
  PublicationCFP,
  PublicationAuthor,
  OutreachCampaign,
  PublicationReviewToken,
  PublicationComment,
  PublicationSettings,
  PublicationStats,
  PublicationAuditLog,
  PublicationStatus,
  PublicationFormat,
} from '../../types';
import {
  PUBLICATION_FORMAT_LABELS,
  PUBLICATION_STATUS_META,
  DEFAULT_FORMAT_POINTS,
  FEATURED_COVER_BONUS_POINTS,
  buildReadingArenaUrl,
  formatEditorialDate,
  parseSafeMarkdown,
  downloadIssueAnthologyPdf,
  downloadOutreachImpactPdf,
} from '../../utils/publicationUtils';
import { publicationsService } from '../../services/publicationsService';
import { QRCodeView } from '../permissions/QRCodeView';
import { PublicationsLayoutEditor } from './PublicationsLayoutEditor';

export type NewsroomTab =
  | 'overview'
  | 'layout'
  | 'queue'
  | 'all'
  | 'issues'
  | 'outreach'
  | 'cfps'
  | 'categories'
  | 'authors'
  | 'comments'
  | 'settings';

interface EditorialNewsroomProps {
  org: Organization;
  accountId?: string;
  actorName?: string;
  publications: Publication[];
  issues: PublicationIssue[];
  categories: PublicationCategory[];
  cfps: PublicationCFP[];
  authors: PublicationAuthor[];
  outreach: OutreachCampaign[];
  stats: PublicationStats | null;
  comments: PublicationComment[];
  tokens: (Omit<PublicationReviewToken, 'tokenHash'> & { tokenPreview?: string })[];
  auditLogs: PublicationAuditLog[];
  settings: PublicationSettings | null;
  programs: { id: string; name: string; date?: string; place?: string; description?: string }[];
  onRefresh: () => Promise<void>;
  onOpenArticle: (pub: Publication) => void;
  onOpenWriter: () => void;
  onLoadStarter: () => Promise<void>;
  isSeeding: boolean;
  initialTab?: NewsroomTab;
  tabNonce?: number;
  onTabChange?: (tab: NewsroomTab) => void;
  onPreviewHub?: () => void;
  onSettingsUpdated?: (updated: PublicationSettings) => void;
}

export const EditorialNewsroom: React.FC<EditorialNewsroomProps> = ({
  org,
  accountId,
  actorName,
  publications,
  issues,
  categories,
  cfps,
  authors,
  outreach,
  stats,
  comments,
  tokens,
  auditLogs,
  settings,
  programs,
  onRefresh,
  onOpenArticle,
  onOpenWriter,
  onLoadStarter,
  isSeeding,
  initialTab,
  tabNonce,
  onTabChange,
  onPreviewHub,
  onSettingsUpdated,
}) => {
  const orgId = org.id;
  const [tab, setTab] = useState<NewsroomTab>(initialTab || 'overview');
  useEffect(() => {
    if (initialTab) {
      setTab(initialTab);
      onTabChange?.(initialTab);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialTab, tabNonce]);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [copiedId, setCopiedId] = useState('');

  // Inline Edit States for Newsroom Entities
  const [editingIssueId, setEditingIssueId] = useState<string | null>(null);
  const [editIssueDraft, setEditIssueDraft] = useState<{
    title: string;
    volume: string;
    issueNumber: string;
    editorsNote: string;
    status: PublicationIssue['status'];
  }>({ title: '', volume: '1', issueNumber: '1', editorsNote: '', status: 'published' });

  const [editingOutreachId, setEditingOutreachId] = useState<string | null>(null);
  const [editOutreachDraft, setEditOutreachDraft] = useState<{
    title: string;
    dateStart: string;
    location: string;
    beneficiariesCount: number;
    volunteersCount: number;
    summary: string;
    status: OutreachCampaign['status'];
  }>({
    title: '',
    dateStart: '',
    location: '',
    beneficiariesCount: 0,
    volunteersCount: 0,
    summary: '',
    status: 'published',
  });

  const [editingCfpId, setEditingCfpId] = useState<string | null>(null);
  const [editCfpDraft, setEditCfpDraft] = useState<{
    title: string;
    theme: string;
    deadline: string;
    guidelines: string;
    status: PublicationCFP['status'];
  }>({ title: '', theme: '', deadline: '', guidelines: '', status: 'open' });

  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [editCategoryDraft, setEditCategoryDraft] = useState<{
    name: string;
    description: string;
  }>({ name: '', description: '' });

  const [editingAuthorId, setEditingAuthorId] = useState<string | null>(null);
  const [editAuthorDraft, setEditAuthorDraft] = useState<{
    displayName: string;
    role: string;
    departmentOrClass: string;
    bio: string;
  }>({ displayName: '', role: '', departmentOrClass: '', bio: '' });

  // Review Modal State
  const [reviewPub, setReviewPub] = useState<Publication | null>(null);
  const [reviewBody, setReviewBody] = useState<PublicationBody | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');
  const [reviewFeedback, setReviewFeedback] = useState('');
  const [reviewChecklist, setReviewChecklist] = useState({
    originality: true,
    citations: false,
    clarity: false,
    mediaPermissions: false,
    sensitivityReview: false,
  });
  const [reviewIssueId, setReviewIssueId] = useState('');
  const [reviewFeaturedTier, setReviewFeaturedTier] = useState<'lead' | 'featured' | 'standard'>('standard');
  const [reviewScheduleDate, setReviewScheduleDate] = useState('');
  const [awardPointsEnabled, setAwardPointsEnabled] = useState(true);
  const [awardPointsAmount, setAwardPointsAmount] = useState<number>(15);
  const [isReviewSaving, setIsReviewSaving] = useState(false);

  // Faculty Review Token
  const [facultyName, setFacultyName] = useState('');
  const [generatedReviewLink, setGeneratedReviewLink] = useState('');

  // Portal Link
  const [portalLink, setPortalLink] = useState('');
  const [portalLabel, setPortalLabel] = useState('Student Contributor Portal');

  // Forms
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [issueTitle, setIssueTitle] = useState('');
  const [issueVol, setIssueVol] = useState('1');
  const [issueNum, setIssueNum] = useState('1');
  const [issueNote, setIssueNote] = useState('');
  const [cfpTitle, setCfpTitle] = useState('');
  const [cfpTheme, setCfpTheme] = useState('');
  const [cfpDeadline, setCfpDeadline] = useState('');
  const [cfpGuidelines, setCfpGuidelines] = useState('');
  const [authorName, setAuthorName] = useState('');
  const [authorRole, setAuthorRole] = useState('Editor');
  const [authorDept, setAuthorDept] = useState('');
  const [authorBio, setAuthorBio] = useState('');
  const [outTitle, setOutTitle] = useState('');
  const [outSummary, setOutSummary] = useState('');
  const [outDate, setOutDate] = useState(new Date().toISOString().slice(0, 10));
  const [outLoc, setOutLoc] = useState('');
  const [outBeneficiaries, setOutBeneficiaries] = useState(0);
  const [outVolunteers, setOutVolunteers] = useState(0);
  const [outProgramId, setOutProgramId] = useState('');

  // Settings
  const [openSubmissionsEnabled, setOpenSubmissionsEnabled] = useState(settings?.openSubmissionsEnabled ?? true);
  const [commentsEnabled, setCommentsEnabled] = useState(settings?.commentsEnabled ?? false);
  const [portalPasskey, setPortalPasskey] = useState(settings?.portalPasskey || '');
  const [savingSettings, setSavingSettings] = useState(false);

  // Shareable Reading Arena link shown right after publishing a writing or outreach
  const [publishedShare, setPublishedShare] = useState<{
    label: string;
    directUrl: string;
    arenaUrl: string;
  } | null>(null);
  const [copiedShareKey, setCopiedShareKey] = useState<'direct' | 'arena' | ''>('');

  const copyShareUrl = (key: 'direct' | 'arena', url: string) => {
    navigator.clipboard?.writeText(url).then(() => {
      setCopiedShareKey(key);
      setTimeout(() => setCopiedShareKey(''), 1800);
    });
  };

  const flash = (type: 'ok' | 'err', text: string) => {
    setBanner({ type, text });
    setTimeout(() => setBanner(null), 4000);
  };

  const copy = (id: string, val: string) => {
    navigator.clipboard?.writeText(val).then(() => {
      setCopiedId(id);
      setTimeout(() => setCopiedId(''), 1800);
    });
  };

  const queueItems = useMemo(
    () =>
      publications.filter(
        (p) => p.status === 'submitted' || p.status === 'under_review' || p.status === 'changes_required' || p.status === 'faculty_endorsed'
      ),
    [publications]
  );

  const publishedCount = useMemo(
    () => publications.filter((p) => p.status === 'published').length,
    [publications]
  );

  const totalViews = stats?.totalReads ?? publications.reduce((s, p) => s + (p.viewsCount || 0), 0);
  const totalAppreciations = stats?.totalAppreciations ?? publications.reduce((s, p) => s + (p.appreciationsCount || 0), 0);
  const pendingComments = useMemo(() => comments.filter((c) => c.status === 'pending'), [comments]);

  const openReviewModal = async (pub: Publication) => {
    setReviewPub(pub);
    const body = await publicationsService.fetchPublicationBody(pub.id);
    setReviewBody(body);
    setReviewNotes(body?.editorNotes || '');
    setReviewFeedback('');
    setReviewChecklist({
      originality: body?.checklistState?.originality ?? true,
      citations: body?.checklistState?.citations ?? false,
      clarity: body?.checklistState?.clarity ?? false,
      mediaPermissions: body?.checklistState?.mediaPermissions ?? false,
      sensitivityReview: body?.checklistState?.sensitivityReview ?? false,
    });
    setReviewIssueId(pub.issueId || '');
    setReviewFeaturedTier(pub.featuredTier || 'standard');
    setReviewScheduleDate(pub.scheduledFor || '');
    const basePts = DEFAULT_FORMAT_POINTS[pub.format] || 15;
    setAwardPointsAmount(basePts + (pub.featuredTier === 'lead' ? FEATURED_COVER_BONUS_POINTS : 0));
    setAwardPointsEnabled(true);
    setGeneratedReviewLink('');
  };

  const tryAwardStudentPoints = async (pub: Publication, points: number): Promise<string> => {
    if (!accountId || points <= 0) return '';
    try {
      const portalSnap = await getDoc(doc(db, 'sp_portals', accountId));
      if (!portalSnap.exists()) {
        return ' (No Student Points Portal linked yet — points skipped.)';
      }
      const studentsQ = query(collection(db, 'sp_students'), where('portalId', '==', accountId));
      const studentsSnap = await getDocs(studentsQ);
      const authorLower = (pub.authorDisplayNames?.[0] || '').trim().toLowerCase();
      const matched = studentsSnap.docs.find((d) => {
        const data = d.data() as any;
        return String(data.name || '').trim().toLowerCase() === authorLower;
      });
      if (!matched) {
        return ' (Author not matched in Student Points roster — award manually in Points.)';
      }
      const txId = `tx_pub_${pub.id}_${Date.now()}`;
      await setDoc(doc(db, 'sp_transactions', txId), {
        id: txId,
        portalId: accountId,
        orgId,
        studentId: matched.id,
        studentName: matched.data().name || authorLower,
        points,
        type: 'award',
        category: 'Publication',
        description: `Published ${PUBLICATION_FORMAT_LABELS[pub.format]}: ${pub.title}`,
        createdAt: new Date().toISOString(),
        createdBy: actorName || 'Editorial Board',
      });
      const logId = `log_pub_${pub.id}_${Date.now()}`;
      await setDoc(doc(db, 'sp_audit_logs', logId), {
        id: logId,
        portalId: accountId,
        action: 'publication_points_awarded',
        details: `Awarded ${points} pts to ${matched.data().name} for "${pub.title}"`,
        createdAt: new Date().toISOString(),
        actor: actorName || 'Editorial Board',
      });
      return ` (+${points} Student Points awarded to ${matched.data().name}!)`;
    } catch {
      return ' (Could not write to Student Points — award manually in Points.)';
    }
  };

  const handleReviewDecision = async (nextStatus: PublicationStatus) => {
    if (!reviewPub) return;
    setIsReviewSaving(true);
    try {
      await publicationsService.updatePublication(reviewPub.id, {
        publication: {
          status: nextStatus,
          issueId: reviewIssueId || undefined,
          featuredTier: reviewFeaturedTier,
          scheduledFor: nextStatus === 'scheduled' ? reviewScheduleDate : undefined,
          publishedAt:
            nextStatus === 'published'
              ? reviewPub.publishedAt || new Date().toISOString()
              : reviewPub.publishedAt,
        },
        body: {
          ...(reviewBody || {}),
          markdownContent: reviewBody?.markdownContent || reviewPub.deck || '',
          editorNotes: reviewNotes,
          checklistState: reviewChecklist,
        },
        actionNote: `Status changed to ${PUBLICATION_STATUS_META[nextStatus].label}`,
        feedback: reviewFeedback || undefined,
        actorName: actorName || 'Editorial Board',
        actorRole: 'Editorial Board',
      });
      let extra = '';
      if (nextStatus === 'published' && awardPointsEnabled && !reviewPub.pointsAwarded) {
        extra = await tryAwardStudentPoints(reviewPub, awardPointsAmount);
      }
      await onRefresh();
      const publishedTarget = reviewPub;
      setReviewPub(null);
      if (nextStatus === 'published') {
        setPublishedShare({
          label: `Published "${publishedTarget.title}" — anyone can read it without a passkey:`,
          directUrl: buildReadingArenaUrl(orgId, { pub: publishedTarget.slug || publishedTarget.id }),
          arenaUrl: buildReadingArenaUrl(orgId),
        });
      }
      flash('ok', `Updated status to "${PUBLICATION_STATUS_META[nextStatus].label}"${extra}`);
    } catch (err: any) {
      flash('err', err.message || 'Failed to update publication.');
    } finally {
      setIsReviewSaving(false);
    }
  };

  const handleGenerateFacultyToken = async () => {
    if (!reviewPub) return;
    try {
      const res = await publicationsService.createToken({
        orgId,
        scope: 'faculty_review',
        targetPublicationId: reviewPub.id,
        label: `Faculty review for ${reviewPub.title.slice(0, 40)}`,
        reviewerName: facultyName.trim() || 'Faculty Advisor',
        expiresInDays: 14,
      });
      const url = `${window.location.origin}/public/publication-review/${encodeURIComponent(res.rawToken)}`;
      setGeneratedReviewLink(url);
      await onRefresh();
      flash('ok', 'Faculty review link generated.');
    } catch (err: any) {
      flash('err', err.message || 'Failed to create review link.');
    }
  };

  const handleGeneratePortalLink = async () => {
    try {
      const res = await publicationsService.createToken({
        orgId,
        scope: 'contributor_portal',
        label: portalLabel.trim() || 'Student Contributor Portal',
        expiresInDays: 90,
      });
      const url = `${window.location.origin}/?pub_portal=${encodeURIComponent(res.rawToken)}`;
      setPortalLink(url);
      await onRefresh();
      flash('ok', 'Contributor portal link generated.');
    } catch (err: any) {
      flash('err', err.message || 'Failed to generate portal link.');
    }
  };

  const handleDeletePub = async (id: string) => {
    try {
      await publicationsService.deletePublication(id, orgId);
      await onRefresh();
      flash('ok', 'Publication deleted.');
    } catch (err: any) {
      flash('err', err.message || 'Delete failed.');
    }
  };

  const handleSetLead = async (pub: Publication) => {
    try {
      await publicationsService.updatePublication(pub.id, {
        publication: { featuredTier: 'lead' },
        actionNote: 'Promoted to Lead Cover Story',
      });
      await onRefresh();
      flash('ok', `"${pub.title}" set as Lead Cover Story.`);
    } catch (err: any) {
      flash('err', err.message || 'Update failed.');
    }
  };

  const handleDownloadIssue = async (iss: PublicationIssue) => {
    const issuePubs = publications.filter((p) => p.issueId === iss.id && p.status === 'published');
    const bodiesMap: Record<string, PublicationBody> = {};
    await Promise.all(
      issuePubs.map(async (p) => {
        const b = await publicationsService.fetchPublicationBody(p.id);
        if (b) bodiesMap[p.id] = b;
      })
    );
    await downloadIssueAnthologyPdf(iss, issuePubs, bodiesMap, org);
  };

  const handlePrefillOutreachFromProgram = (programId: string) => {
    setOutProgramId(programId);
    const prog = programs.find((p) => p.id === programId);
    if (!prog) return;
    setOutTitle(`${prog.name} — Field Impact Report`);
    setOutDate(prog.date || new Date().toISOString().slice(0, 10));
    setOutLoc(prog.place || '');
    setOutSummary(prog.description || '');
  };

  const navItems: { id: NewsroomTab; label: string; icon: React.FC<{ className?: string }>; count?: number }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutGrid },
    { id: 'layout', label: 'Page & Sections', icon: LayoutTemplate },
    { id: 'queue', label: 'Queue', icon: Inbox, count: queueItems.length },
    { id: 'all', label: 'All Pieces', icon: FileText, count: publications.length },
    { id: 'issues', label: 'Issues', icon: BookMarked, count: issues.length },
    { id: 'outreach', label: 'Outreach', icon: Megaphone, count: outreach.length },
    { id: 'cfps', label: 'CFPs', icon: CalendarClock, count: cfps.length },
    { id: 'categories', label: 'Categories', icon: Tag, count: categories.length },
    { id: 'authors', label: 'Authors', icon: Users, count: authors.length },
    { id: 'comments', label: 'Comments', icon: MessageSquare, count: pendingComments.length },
    { id: 'settings', label: 'Tokens & Settings', icon: Settings2 },
  ];

  const allFormats: PublicationFormat[] = [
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

  return (
    <div className="space-y-6 pb-10">
      {banner && (
        <div
          className={`px-4 py-3 rounded-xl border text-xs font-semibold ${
            banner.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          {banner.text}
        </div>
      )}

      {publishedShare && (
        <div className="bg-emerald-50 border border-emerald-300 rounded-xl p-4 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#0B7A5A]">
                Public Reading Arena Link Ready
              </p>
              <p className="text-xs font-semibold text-slate-900 mt-0.5">
                {publishedShare.label}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPublishedShare(null)}
              className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
              aria-label="Dismiss share link"
            >
              Dismiss
            </button>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              readOnly
              value={publishedShare.directUrl}
              onFocus={(e) => e.currentTarget.select()}
              className="flex-1 px-3 py-2 bg-white border border-emerald-200 rounded-lg text-[11px] font-mono text-slate-700"
            />
            <button
              type="button"
              onClick={() => copyShareUrl('direct', publishedShare.directUrl)}
              className="px-3.5 py-2 bg-[#0B7A5A] hover:bg-[#096449] text-white text-xs font-semibold rounded-lg cursor-pointer shrink-0"
            >
              {copiedShareKey === 'direct' ? 'Copied!' : 'Copy Direct Link'}
            </button>
            <button
              type="button"
              onClick={() => copyShareUrl('arena', publishedShare.arenaUrl)}
              className="px-3.5 py-2 bg-white hover:bg-emerald-100 border border-emerald-300 text-[#0B7A5A] text-xs font-semibold rounded-lg cursor-pointer shrink-0"
            >
              {copiedShareKey === 'arena' ? 'Copied!' : 'Copy Full Arena Link'}
            </button>
            <a
              href={publishedShare.directUrl}
              target="_blank"
              rel="noreferrer"
              className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg text-center shrink-0"
            >
              Open Arena ↗
            </a>
          </div>
        </div>
      )}

      <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-stone-200">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id);
                onTabChange?.(item.id);
              }}
              className={`shrink-0 px-3 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors tabular-nums ${
                active ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-stone-100'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
              {typeof item.count === 'number' && item.count > 0 && (
                <span className={`text-[10px] ${active ? 'text-emerald-300' : 'text-slate-400'}`}>
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* PAGE & SECTIONS EDITOR */}
      {tab === 'layout' && (
        <PublicationsLayoutEditor
          org={org}
          settings={settings}
          onSaved={onRefresh}
          onSettingsUpdated={onSettingsUpdated}
          onPreviewHub={onPreviewHub}
          onFlash={flash}
        />
      )}

      {/* OVERVIEW */}
      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Published Pieces', value: publishedCount },
              { label: 'Awaiting Review', value: queueItems.length },
              { label: 'Total Reads', value: totalViews },
              { label: 'Appreciations', value: totalAppreciations },
            ].map((kpi) => (
              <div key={kpi.label} className="bg-white border border-stone-200 rounded-xl p-4">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {kpi.label}
                </div>
                <div className="font-editorial-display text-3xl text-slate-900 mt-1 tabular-nums">
                  {kpi.value}
                </div>
              </div>
            ))}
          </div>

          <div className="bg-[#FAF7F0] border border-stone-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="font-editorial-display text-xl text-slate-900">Editorial Actions</h3>
              <p className="text-xs text-slate-600 mt-0.5">Create a new entry, open the review queue, or load a starter anthology.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onOpenWriter}
                className="px-4 py-2 bg-[#0B7A5A] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> New Publication
              </button>
              <button
                type="button"
                onClick={() => setTab('queue')}
                className="px-4 py-2 bg-white border border-stone-300 text-slate-800 text-xs font-semibold rounded-lg cursor-pointer"
              >
                Review Queue ({queueItems.length})
              </button>
              {publications.length === 0 && (
                <button
                  type="button"
                  disabled={isSeeding}
                  onClick={onLoadStarter}
                  className="px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {isSeeding ? 'Loading...' : 'Load Sample Anthology'}
                </button>
              )}
            </div>
          </div>

          {auditLogs.length > 0 && (
            <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Recent Editorial Activity
              </h3>
              <div className="divide-y divide-stone-100">
                {auditLogs.slice(0, 8).map((log) => (
                  <div key={log.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                    <span className="text-slate-800">
                      <strong>{log.actorName || 'Editor'}</strong> · {log.action}
                      {log.details ? ` — ${log.details}` : ''}
                    </span>
                    <span className="text-slate-400 shrink-0 tabular-nums">
                      {formatEditorialDate(log.timestamp)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* QUEUE */}
      {tab === 'queue' && (
        <div className="space-y-4">
          {queueItems.length === 0 ? (
            <div className="py-12 text-center bg-white border border-dashed border-stone-300 rounded-xl text-sm text-slate-500">
              No manuscripts awaiting review right now.
            </div>
          ) : (
            <div className="divide-y divide-stone-200 bg-white border border-stone-200 rounded-xl overflow-hidden">
              {queueItems.map((pub) => {
                const meta = PUBLICATION_STATUS_META[pub.status];
                return (
                  <div key={pub.id} className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="min-w-0 space-y-1">
                      <div className="text-[11px] text-slate-500 tabular-nums">
                        <span className={`font-semibold ${meta.textClass}`}>{meta.label}</span>
                        {' · '}{PUBLICATION_FORMAT_LABELS[pub.format]}
                        {pub.trackingCode ? ` · ${pub.trackingCode}` : ''}
                        {' · '}{formatEditorialDate(pub.createdAt)}
                      </div>
                      <h4 className="font-editorial-display text-xl text-slate-900 leading-snug">{pub.title}</h4>
                      <p className="text-xs text-slate-600">
                        By {pub.isAnonymousReview ? 'Blind-Review Author' : pub.authorDisplayNames?.join(', ') || 'Contributor'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openReviewModal(pub)}
                      className="shrink-0 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" /> Open Review Desk
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ALL PIECES */}
      {tab === 'all' && (
        <div className="bg-white border border-stone-200 rounded-xl overflow-hidden divide-y divide-stone-200">
          {publications.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">No publications created yet.</div>
          ) : (
            publications.map((pub) => {
              const meta = PUBLICATION_STATUS_META[pub.status];
              return (
                <div key={pub.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-[11px] text-slate-500 tabular-nums">
                      <span className={`font-semibold ${meta.textClass}`}>{meta.label}</span>
                      {pub.featuredTier === 'lead' ? ' · Lead Cover' : ''}
                      {' · '}{PUBLICATION_FORMAT_LABELS[pub.format]}
                      {pub.accessionId ? ` · ${pub.accessionId}` : ''}
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenArticle(pub)}
                      className="font-editorial-display text-lg text-slate-900 hover:text-[#0B7A5A] text-left cursor-pointer"
                    >
                      {pub.title}
                    </button>
                    <div className="text-xs text-slate-500">{pub.authorDisplayNames?.join(', ') || 'Editorial Board'}</div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {pub.status === 'published' && pub.featuredTier !== 'lead' && (
                      <button
                        type="button"
                        onClick={() => handleSetLead(pub)}
                        className="px-2.5 py-1.5 border border-stone-200 rounded-lg text-[11px] font-semibold text-slate-700 hover:bg-stone-50 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Star className="w-3 h-3" /> Set Lead
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openReviewModal(pub)}
                      className="px-2.5 py-1.5 border border-stone-200 rounded-lg text-[11px] font-semibold text-slate-700 hover:bg-stone-50 cursor-pointer"
                    >
                      Review / Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeletePub(pub.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                      aria-label="Delete publication"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* ISSUES */}
      {tab === 'issues' && (
        <div className="space-y-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!issueTitle.trim()) return;
              await publicationsService.createIssue({
                orgId,
                title: issueTitle.trim(),
                volume: issueVol.trim() || '1',
                issueNumber: issueNum.trim() || '1',
                editorsNote: issueNote.trim(),
                releaseDate: new Date().toISOString().slice(0, 10),
                status: 'published',
                sections: [],
              });
              setIssueTitle('');
              setIssueNote('');
              await onRefresh();
              flash('ok', 'Issue created.');
            }}
            className="bg-white border border-stone-200 rounded-xl p-5 grid grid-cols-1 md:grid-cols-12 gap-3"
          >
            <input
              type="text"
              required
              value={issueTitle}
              onChange={(e) => setIssueTitle(e.target.value)}
              placeholder="Issue Title (e.g. Spring Anthology)"
              className="md:col-span-5 px-3 py-2 border border-stone-300 rounded-lg text-xs"
            />
            <input
              type="text"
              value={issueVol}
              onChange={(e) => setIssueVol(e.target.value)}
              placeholder="Vol."
              className="md:col-span-2 px-3 py-2 border border-stone-300 rounded-lg text-xs"
            />
            <input
              type="text"
              value={issueNum}
              onChange={(e) => setIssueNum(e.target.value)}
              placeholder="No."
              className="md:col-span-2 px-3 py-2 border border-stone-300 rounded-lg text-xs"
            />
            <button
              type="submit"
              className="md:col-span-3 px-4 py-2 bg-[#0B7A5A] text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              Create Issue
            </button>
            <textarea
              rows={2}
              value={issueNote}
              onChange={(e) => setIssueNote(e.target.value)}
              placeholder="Editor's note for this volume (optional)"
              className="md:col-span-12 px-3 py-2 border border-stone-300 rounded-lg text-xs"
            />
          </form>

          <div className="divide-y divide-stone-200 bg-white border border-stone-200 rounded-xl">
            {issues.map((iss) => {
              const count = publications.filter((p) => p.issueId === iss.id).length;
              const isEditing = editingIssueId === iss.id;
              return (
                <div key={iss.id} className="p-4">
                  {isEditing ? (
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
                      <input
                        type="text"
                        value={editIssueDraft.title}
                        onChange={(e) => setEditIssueDraft((d) => ({ ...d, title: e.target.value }))}
                        placeholder="Issue title"
                        className="md:col-span-5 px-3 py-1.5 border border-stone-300 rounded-lg text-xs"
                      />
                      <input
                        type="text"
                        value={editIssueDraft.volume}
                        onChange={(e) => setEditIssueDraft((d) => ({ ...d, volume: e.target.value }))}
                        placeholder="Vol."
                        className="md:col-span-2 px-3 py-1.5 border border-stone-300 rounded-lg text-xs"
                      />
                      <input
                        type="text"
                        value={editIssueDraft.issueNumber}
                        onChange={(e) => setEditIssueDraft((d) => ({ ...d, issueNumber: e.target.value }))}
                        placeholder="No."
                        className="md:col-span-2 px-3 py-1.5 border border-stone-300 rounded-lg text-xs"
                      />
                      <select
                        value={editIssueDraft.status}
                        onChange={(e) =>
                          setEditIssueDraft((d) => ({
                            ...d,
                            status: e.target.value as PublicationIssue['status'],
                          }))
                        }
                        className="md:col-span-3 px-2.5 py-1.5 border border-stone-300 rounded-lg text-xs"
                      >
                        <option value="draft">Draft</option>
                        <option value="published">Published</option>
                        <option value="archived">Archived</option>
                      </select>
                      <textarea
                        rows={2}
                        value={editIssueDraft.editorsNote}
                        onChange={(e) => setEditIssueDraft((d) => ({ ...d, editorsNote: e.target.value }))}
                        placeholder="Editor's note"
                        className="md:col-span-9 px-3 py-1.5 border border-stone-300 rounded-lg text-xs"
                      />
                      <div className="md:col-span-3 flex items-end justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingIssueId(null)}
                          className="px-3 py-1.5 border border-stone-300 rounded-lg text-xs font-semibold text-slate-600 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            if (!editIssueDraft.title.trim()) return;
                            try {
                              await publicationsService.updateIssue(iss.id, {
                                title: editIssueDraft.title.trim(),
                                volume: editIssueDraft.volume.trim() || '1',
                                issueNumber: editIssueDraft.issueNumber.trim() || '1',
                                editorsNote: editIssueDraft.editorsNote.trim(),
                                status: editIssueDraft.status,
                              });
                              setEditingIssueId(null);
                              await onRefresh();
                              flash('ok', 'Issue updated.');
                            } catch (err: any) {
                              flash('err', err.message || 'Failed to update issue.');
                            }
                          }}
                          className="px-3 py-1.5 bg-[#0B7A5A] text-white rounded-lg text-xs font-semibold cursor-pointer"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="text-[11px] text-[#0B7A5A] font-semibold tabular-nums">
                          Vol. {iss.volume}, No. {iss.issueNumber} · {formatEditorialDate(iss.releaseDate)} · {count} pieces · {iss.status}
                        </div>
                        <div className="font-editorial-display text-lg text-slate-900">{iss.title}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleDownloadIssue(iss)}
                          className="px-3 py-1.5 border border-stone-300 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" /> Anthology PDF
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingIssueId(iss.id);
                            setEditIssueDraft({
                              title: iss.title || '',
                              volume: iss.volume || '1',
                              issueNumber: iss.issueNumber || '1',
                              editorsNote: iss.editorsNote || '',
                              status: iss.status || 'published',
                            });
                          }}
                          title="Edit issue"
                          className="p-1.5 text-slate-400 hover:text-[#0B7A5A] cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await publicationsService.deleteIssue(iss.id);
                            await onRefresh();
                            flash('ok', 'Issue removed.');
                          }}
                          title="Delete issue"
                          className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* OUTREACH */}
      {tab === 'outreach' && (
        <div className="space-y-6">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => downloadOutreachImpactPdf(outreach, stats, org)}
              className="px-3.5 py-2 bg-slate-900 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Export Combined Outreach Report PDF
            </button>
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!outTitle.trim()) return;
              await publicationsService.createOutreach({
                orgId,
                title: outTitle.trim(),
                campaignType: 'Community Outreach',
                summary: outSummary.trim(),
                dateStart: outDate,
                location: outLoc.trim(),
                beneficiariesCount: Number(outBeneficiaries) || 0,
                volunteersCount: Number(outVolunteers) || 0,
                partners: [],
                pressLinks: [],
                galleryUrls: [],
                linkedProgramId: outProgramId || undefined,
                status: 'published',
              });
              const savedTitle = outTitle.trim();
              setOutTitle('');
              setOutSummary('');
              setOutLoc('');
              setOutBeneficiaries(0);
              setOutVolunteers(0);
              setOutProgramId('');
              await onRefresh();
              setPublishedShare({
                label: `Published outreach report "${savedTitle}" — anyone can view it without a passkey:`,
                directUrl: buildReadingArenaUrl(orgId, { shelf: 'outreach' }),
                arenaUrl: buildReadingArenaUrl(orgId),
              });
              flash('ok', 'Outreach report published — public Reading Arena link is ready above.');
            }}
            className="bg-white border border-stone-200 rounded-xl p-5 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Record Outreach Campaign
              </h3>
              {programs.length > 0 && (
                <select
                  value={outProgramId}
                  onChange={(e) => handlePrefillOutreachFromProgram(e.target.value)}
                  className="px-2.5 py-1.5 border border-stone-300 rounded-lg text-xs"
                >
                  <option value="">Pre-fill from Program...</option>
                  {programs.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <input
                type="text"
                required
                value={outTitle}
                onChange={(e) => setOutTitle(e.target.value)}
                placeholder="Campaign title"
                className="md:col-span-2 px-3 py-2 border border-stone-300 rounded-lg text-xs"
              />
              <input
                type="date"
                value={outDate}
                onChange={(e) => setOutDate(e.target.value)}
                className="px-3 py-2 border border-stone-300 rounded-lg text-xs"
              />
              <input
                type="text"
                value={outLoc}
                onChange={(e) => setOutLoc(e.target.value)}
                placeholder="Location"
                className="px-3 py-2 border border-stone-300 rounded-lg text-xs"
              />
              <input
                type="number"
                min={0}
                value={outBeneficiaries}
                onChange={(e) => setOutBeneficiaries(Number(e.target.value))}
                placeholder="Beneficiaries"
                className="px-3 py-2 border border-stone-300 rounded-lg text-xs"
              />
              <input
                type="number"
                min={0}
                value={outVolunteers}
                onChange={(e) => setOutVolunteers(Number(e.target.value))}
                placeholder="Volunteers"
                className="px-3 py-2 border border-stone-300 rounded-lg text-xs"
              />
              <button
                type="submit"
                className="md:col-span-2 px-4 py-2 bg-[#0B7A5A] text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                Save Outreach Report
              </button>
              <textarea
                rows={2}
                value={outSummary}
                onChange={(e) => setOutSummary(e.target.value)}
                placeholder="Brief summary of activities, outcomes, and partner feedback"
                className="md:col-span-4 px-3 py-2 border border-stone-300 rounded-lg text-xs"
              />
            </div>
          </form>

          <div className="divide-y divide-stone-200 bg-white border border-stone-200 rounded-xl">
            {outreach.map((item) => {
              const isEditing = editingOutreachId === item.id;
              return (
                <div key={item.id} className="p-4">
                  {isEditing ? (
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5">
                      <input
                        type="text"
                        value={editOutreachDraft.title}
                        onChange={(e) => setEditOutreachDraft((d) => ({ ...d, title: e.target.value }))}
                        placeholder="Campaign title"
                        className="md:col-span-2 px-3 py-1.5 border border-stone-300 rounded-lg text-xs"
                      />
                      <input
                        type="date"
                        value={editOutreachDraft.dateStart}
                        onChange={(e) => setEditOutreachDraft((d) => ({ ...d, dateStart: e.target.value }))}
                        className="px-3 py-1.5 border border-stone-300 rounded-lg text-xs"
                      />
                      <select
                        value={editOutreachDraft.status}
                        onChange={(e) =>
                          setEditOutreachDraft((d) => ({
                            ...d,
                            status: e.target.value as OutreachCampaign['status'],
                          }))
                        }
                        className="px-2.5 py-1.5 border border-stone-300 rounded-lg text-xs"
                      >
                        <option value="draft">Draft</option>
                        <option value="published">Published</option>
                        <option value="archived">Archived</option>
                      </select>
                      <input
                        type="text"
                        value={editOutreachDraft.location}
                        onChange={(e) => setEditOutreachDraft((d) => ({ ...d, location: e.target.value }))}
                        placeholder="Location"
                        className="md:col-span-2 px-3 py-1.5 border border-stone-300 rounded-lg text-xs"
                      />
                      <input
                        type="number"
                        min={0}
                        value={editOutreachDraft.beneficiariesCount}
                        onChange={(e) =>
                          setEditOutreachDraft((d) => ({
                            ...d,
                            beneficiariesCount: Number(e.target.value),
                          }))
                        }
                        placeholder="Beneficiaries"
                        className="px-3 py-1.5 border border-stone-300 rounded-lg text-xs"
                      />
                      <input
                        type="number"
                        min={0}
                        value={editOutreachDraft.volunteersCount}
                        onChange={(e) =>
                          setEditOutreachDraft((d) => ({
                            ...d,
                            volunteersCount: Number(e.target.value),
                          }))
                        }
                        placeholder="Volunteers"
                        className="px-3 py-1.5 border border-stone-300 rounded-lg text-xs"
                      />
                      <textarea
                        rows={2}
                        value={editOutreachDraft.summary}
                        onChange={(e) => setEditOutreachDraft((d) => ({ ...d, summary: e.target.value }))}
                        placeholder="Summary"
                        className="md:col-span-3 px-3 py-1.5 border border-stone-300 rounded-lg text-xs"
                      />
                      <div className="flex items-end justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingOutreachId(null)}
                          className="px-3 py-1.5 border border-stone-300 rounded-lg text-xs font-semibold text-slate-600 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            if (!editOutreachDraft.title.trim()) return;
                            try {
                              await publicationsService.updateOutreach(item.id, {
                                title: editOutreachDraft.title.trim(),
                                dateStart: editOutreachDraft.dateStart,
                                location: editOutreachDraft.location.trim(),
                                beneficiariesCount: Number(editOutreachDraft.beneficiariesCount) || 0,
                                volunteersCount: Number(editOutreachDraft.volunteersCount) || 0,
                                summary: editOutreachDraft.summary.trim(),
                                status: editOutreachDraft.status,
                              });
                              setEditingOutreachId(null);
                              await onRefresh();
                              flash('ok', 'Outreach report updated.');
                            } catch (err: any) {
                              flash('err', err.message || 'Failed to update outreach report.');
                            }
                          }}
                          className="px-3 py-1.5 bg-[#0B7A5A] text-white rounded-lg text-xs font-semibold cursor-pointer"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="text-[11px] text-slate-500 tabular-nums">
                          {formatEditorialDate(item.dateStart)} · {item.beneficiariesCount ?? 0} beneficiaries · {item.volunteersCount ?? 0} volunteers · {item.status}
                        </div>
                        <div className="font-editorial-display text-lg text-slate-900">{item.title}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => downloadOutreachImpactPdf([item], stats, org)}
                          className="px-3 py-1.5 border border-stone-300 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" /> PDF
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingOutreachId(item.id);
                            setEditOutreachDraft({
                              title: item.title || '',
                              dateStart: item.dateStart || '',
                              location: item.location || '',
                              beneficiariesCount: Number(item.beneficiariesCount) || 0,
                              volunteersCount: Number(item.volunteersCount) || 0,
                              summary: item.summary || '',
                              status: item.status || 'published',
                            });
                          }}
                          title="Edit outreach report"
                          className="p-1.5 text-slate-400 hover:text-[#0B7A5A] cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await publicationsService.deleteOutreach(item.id);
                            await onRefresh();
                            flash('ok', 'Outreach report deleted.');
                          }}
                          title="Delete outreach report"
                          className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* CFPs */}
      {tab === 'cfps' && (
        <div className="space-y-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!cfpTitle.trim() || !cfpDeadline) return;
              await publicationsService.createCFP({
                orgId,
                title: cfpTitle.trim(),
                theme: cfpTheme.trim(),
                guidelines: cfpGuidelines.trim(),
                wordCountRange: '800–3,000 words',
                acceptedLanguages: ['English', 'Arabic', 'Urdu', 'Malayalam', 'Bilingual'],
                deadline: cfpDeadline,
                status: 'open',
                submissionCount: 0,
              });
              setCfpTitle('');
              setCfpTheme('');
              setCfpDeadline('');
              setCfpGuidelines('');
              await onRefresh();
              flash('ok', 'Call for Papers published.');
            }}
            className="bg-white border border-stone-200 rounded-xl p-5 grid grid-cols-1 md:grid-cols-12 gap-3"
          >
            <input
              type="text"
              required
              value={cfpTitle}
              onChange={(e) => setCfpTitle(e.target.value)}
              placeholder="CFP Title"
              className="md:col-span-4 px-3 py-2 border border-stone-300 rounded-lg text-xs"
            />
            <input
              type="text"
              value={cfpTheme}
              onChange={(e) => setCfpTheme(e.target.value)}
              placeholder="Theme"
              className="md:col-span-4 px-3 py-2 border border-stone-300 rounded-lg text-xs"
            />
            <input
              type="date"
              required
              value={cfpDeadline}
              onChange={(e) => setCfpDeadline(e.target.value)}
              className="md:col-span-2 px-3 py-2 border border-stone-300 rounded-lg text-xs"
            />
            <button
              type="submit"
              className="md:col-span-2 px-4 py-2 bg-[#0B7A5A] text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              Publish CFP
            </button>
            <textarea
              rows={2}
              value={cfpGuidelines}
              onChange={(e) => setCfpGuidelines(e.target.value)}
              placeholder="Submission guidelines or prompt"
              className="md:col-span-12 px-3 py-2 border border-stone-300 rounded-lg text-xs"
            />
          </form>

          <div className="divide-y divide-stone-200 bg-white border border-stone-200 rounded-xl">
            {cfps.map((cfp) => {
              const isEditing = editingCfpId === cfp.id;
              return (
                <div key={cfp.id} className="p-4">
                  {isEditing ? (
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
                      <input
                        type="text"
                        value={editCfpDraft.title}
                        onChange={(e) => setEditCfpDraft((d) => ({ ...d, title: e.target.value }))}
                        placeholder="CFP title"
                        className="md:col-span-4 px-3 py-1.5 border border-stone-300 rounded-lg text-xs"
                      />
                      <input
                        type="text"
                        value={editCfpDraft.theme}
                        onChange={(e) => setEditCfpDraft((d) => ({ ...d, theme: e.target.value }))}
                        placeholder="Theme"
                        className="md:col-span-4 px-3 py-1.5 border border-stone-300 rounded-lg text-xs"
                      />
                      <input
                        type="date"
                        value={editCfpDraft.deadline}
                        onChange={(e) => setEditCfpDraft((d) => ({ ...d, deadline: e.target.value }))}
                        className="md:col-span-2 px-3 py-1.5 border border-stone-300 rounded-lg text-xs"
                      />
                      <select
                        value={editCfpDraft.status}
                        onChange={(e) =>
                          setEditCfpDraft((d) => ({
                            ...d,
                            status: e.target.value as PublicationCFP['status'],
                          }))
                        }
                        className="md:col-span-2 px-2.5 py-1.5 border border-stone-300 rounded-lg text-xs"
                      >
                        <option value="open">Open</option>
                        <option value="closed">Closed</option>
                      </select>
                      <textarea
                        rows={2}
                        value={editCfpDraft.guidelines}
                        onChange={(e) => setEditCfpDraft((d) => ({ ...d, guidelines: e.target.value }))}
                        placeholder="Submission guidelines"
                        className="md:col-span-9 px-3 py-1.5 border border-stone-300 rounded-lg text-xs"
                      />
                      <div className="md:col-span-3 flex items-end justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingCfpId(null)}
                          className="px-3 py-1.5 border border-stone-300 rounded-lg text-xs font-semibold text-slate-600 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            if (!editCfpDraft.title.trim()) return;
                            try {
                              await publicationsService.updateCFP(cfp.id, {
                                title: editCfpDraft.title.trim(),
                                theme: editCfpDraft.theme.trim(),
                                deadline: editCfpDraft.deadline,
                                guidelines: editCfpDraft.guidelines.trim(),
                                status: editCfpDraft.status,
                              });
                              setEditingCfpId(null);
                              await onRefresh();
                              flash('ok', 'CFP updated.');
                            } catch (err: any) {
                              flash('err', err.message || 'Failed to update CFP.');
                            }
                          }}
                          className="px-3 py-1.5 bg-[#0B7A5A] text-white rounded-lg text-xs font-semibold cursor-pointer"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="text-[11px] text-[#0B7A5A] font-semibold uppercase tracking-wider">
                          {cfp.status} · Due {formatEditorialDate(cfp.deadline)}
                        </div>
                        <div className="font-editorial-display text-lg text-slate-900">{cfp.title}</div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCfpId(cfp.id);
                            setEditCfpDraft({
                              title: cfp.title || '',
                              theme: cfp.theme || '',
                              deadline: cfp.deadline || '',
                              guidelines: cfp.guidelines || '',
                              status: cfp.status || 'open',
                            });
                          }}
                          title="Edit CFP"
                          className="p-1.5 text-slate-400 hover:text-[#0B7A5A] cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await publicationsService.deleteCFP(cfp.id);
                            await onRefresh();
                            flash('ok', 'CFP deleted.');
                          }}
                          title="Delete CFP"
                          className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* CATEGORIES */}
      {tab === 'categories' && (
        <div className="space-y-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!catName.trim()) return;
              await publicationsService.createCategory({
                orgId,
                name: catName.trim(),
                description: catDesc.trim(),
                slug: catName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-'),
                defaultPoints: 15,
                allowedFormats: allFormats,
                displayOrder: categories.length + 1,
                active: true,
              });
              setCatName('');
              setCatDesc('');
              await onRefresh();
              flash('ok', 'Category added.');
            }}
            className="bg-white border border-stone-200 rounded-xl p-5 grid grid-cols-1 md:grid-cols-12 gap-3"
          >
            <input
              type="text"
              required
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="Category name"
              className="md:col-span-4 px-3 py-2 border border-stone-300 rounded-lg text-xs"
            />
            <input
              type="text"
              value={catDesc}
              onChange={(e) => setCatDesc(e.target.value)}
              placeholder="Short description"
              className="md:col-span-6 px-3 py-2 border border-stone-300 rounded-lg text-xs"
            />
            <button
              type="submit"
              className="md:col-span-2 px-4 py-2 bg-[#0B7A5A] text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              Add
            </button>
          </form>

          <div className="divide-y divide-stone-200 bg-white border border-stone-200 rounded-xl">
            {categories.map((cat) => {
              const isEditing = editingCategoryId === cat.id;
              return (
                <div key={cat.id} className="p-4">
                  {isEditing ? (
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
                      <input
                        type="text"
                        value={editCategoryDraft.name}
                        onChange={(e) => setEditCategoryDraft((d) => ({ ...d, name: e.target.value }))}
                        placeholder="Category name"
                        className="md:col-span-4 px-3 py-1.5 border border-stone-300 rounded-lg text-xs"
                      />
                      <input
                        type="text"
                        value={editCategoryDraft.description}
                        onChange={(e) =>
                          setEditCategoryDraft((d) => ({ ...d, description: e.target.value }))
                        }
                        placeholder="Short description"
                        className="md:col-span-5 px-3 py-1.5 border border-stone-300 rounded-lg text-xs"
                      />
                      <div className="md:col-span-3 flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingCategoryId(null)}
                          className="px-3 py-1.5 border border-stone-300 rounded-lg text-xs font-semibold text-slate-600 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            if (!editCategoryDraft.name.trim()) return;
                            try {
                              await publicationsService.updateCategory(cat.id, {
                                name: editCategoryDraft.name.trim(),
                                description: editCategoryDraft.description.trim(),
                                slug: editCategoryDraft.name
                                  .trim()
                                  .toLowerCase()
                                  .replace(/[^a-z0-9]+/g, '-'),
                              });
                              setEditingCategoryId(null);
                              await onRefresh();
                              flash('ok', 'Category updated.');
                            } catch (err: any) {
                              flash('err', err.message || 'Failed to update category.');
                            }
                          }}
                          className="px-3 py-1.5 bg-[#0B7A5A] text-white rounded-lg text-xs font-semibold cursor-pointer"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="text-sm font-semibold text-slate-900">{cat.name}</div>
                        {cat.description && <div className="text-xs text-slate-500">{cat.description}</div>}
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCategoryId(cat.id);
                            setEditCategoryDraft({
                              name: cat.name || '',
                              description: cat.description || '',
                            });
                          }}
                          title="Edit category"
                          className="p-1.5 text-slate-400 hover:text-[#0B7A5A] cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await publicationsService.deleteCategory(cat.id);
                            await onRefresh();
                            flash('ok', 'Category removed.');
                          }}
                          title="Delete category"
                          className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* AUTHORS */}
      {tab === 'authors' && (
        <div className="space-y-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!authorName.trim()) return;
              await publicationsService.createAuthor({
                orgId,
                displayName: authorName.trim(),
                role: authorRole.trim() || 'Editor',
                departmentOrClass: authorDept.trim(),
                bio: authorBio.trim(),
                publishedCount: 0,
                totalViews: 0,
                featured: true,
              });
              setAuthorName('');
              setAuthorDept('');
              setAuthorBio('');
              await onRefresh();
              flash('ok', 'Profile added.');
            }}
            className="bg-white border border-stone-200 rounded-xl p-5 grid grid-cols-1 md:grid-cols-12 gap-3"
          >
            <input
              type="text"
              required
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              placeholder="Display name"
              className="md:col-span-3 px-3 py-2 border border-stone-300 rounded-lg text-xs"
            />
            <input
              type="text"
              value={authorRole}
              onChange={(e) => setAuthorRole(e.target.value)}
              placeholder="Role (e.g. Editor)"
              className="md:col-span-3 px-3 py-2 border border-stone-300 rounded-lg text-xs"
            />
            <input
              type="text"
              value={authorDept}
              onChange={(e) => setAuthorDept(e.target.value)}
              placeholder="Department"
              className="md:col-span-4 px-3 py-2 border border-stone-300 rounded-lg text-xs"
            />
            <button
              type="submit"
              className="md:col-span-2 px-4 py-2 bg-[#0B7A5A] text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              Add Author
            </button>
            <textarea
              rows={2}
              value={authorBio}
              onChange={(e) => setAuthorBio(e.target.value)}
              placeholder="Short public biography"
              className="md:col-span-12 px-3 py-2 border border-stone-300 rounded-lg text-xs"
            />
          </form>

          <div className="divide-y divide-stone-200 bg-white border border-stone-200 rounded-xl">
            {authors.map((a) => {
              const isEditing = editingAuthorId === a.id;
              return (
                <div key={a.id} className="p-4">
                  {isEditing ? (
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
                      <input
                        type="text"
                        value={editAuthorDraft.displayName}
                        onChange={(e) =>
                          setEditAuthorDraft((d) => ({ ...d, displayName: e.target.value }))
                        }
                        placeholder="Display name"
                        className="md:col-span-4 px-3 py-1.5 border border-stone-300 rounded-lg text-xs"
                      />
                      <input
                        type="text"
                        value={editAuthorDraft.role}
                        onChange={(e) => setEditAuthorDraft((d) => ({ ...d, role: e.target.value }))}
                        placeholder="Role"
                        className="md:col-span-4 px-3 py-1.5 border border-stone-300 rounded-lg text-xs"
                      />
                      <input
                        type="text"
                        value={editAuthorDraft.departmentOrClass}
                        onChange={(e) =>
                          setEditAuthorDraft((d) => ({ ...d, departmentOrClass: e.target.value }))
                        }
                        placeholder="Department"
                        className="md:col-span-4 px-3 py-1.5 border border-stone-300 rounded-lg text-xs"
                      />
                      <textarea
                        rows={2}
                        value={editAuthorDraft.bio}
                        onChange={(e) => setEditAuthorDraft((d) => ({ ...d, bio: e.target.value }))}
                        placeholder="Short public biography"
                        className="md:col-span-9 px-3 py-1.5 border border-stone-300 rounded-lg text-xs"
                      />
                      <div className="md:col-span-3 flex items-end justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingAuthorId(null)}
                          className="px-3 py-1.5 border border-stone-300 rounded-lg text-xs font-semibold text-slate-600 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            if (!editAuthorDraft.displayName.trim()) return;
                            try {
                              await publicationsService.updateAuthor(a.id, {
                                displayName: editAuthorDraft.displayName.trim(),
                                role: editAuthorDraft.role.trim() || 'Editor',
                                departmentOrClass: editAuthorDraft.departmentOrClass.trim(),
                                bio: editAuthorDraft.bio.trim(),
                              });
                              setEditingAuthorId(null);
                              await onRefresh();
                              flash('ok', 'Author profile updated.');
                            } catch (err: any) {
                              flash('err', err.message || 'Failed to update author.');
                            }
                          }}
                          className="px-3 py-1.5 bg-[#0B7A5A] text-white rounded-lg text-xs font-semibold cursor-pointer"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="text-sm font-semibold text-slate-900">{a.displayName}</div>
                        <div className="text-xs text-slate-500">
                          {[a.role, a.departmentOrClass].filter(Boolean).join(' · ')}
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingAuthorId(a.id);
                            setEditAuthorDraft({
                              displayName: a.displayName || '',
                              role: a.role || '',
                              departmentOrClass: a.departmentOrClass || '',
                              bio: a.bio || '',
                            });
                          }}
                          title="Edit author"
                          className="p-1.5 text-slate-400 hover:text-[#0B7A5A] cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await publicationsService.deleteAuthor(a.id);
                            await onRefresh();
                            flash('ok', 'Author profile deleted.');
                          }}
                          title="Delete author"
                          className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* COMMENTS */}
      {tab === 'comments' && (
        <div className="bg-white border border-stone-200 rounded-xl divide-y divide-stone-200">
          {comments.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No reader responses submitted yet. Comments are {commentsEnabled ? 'enabled' : 'currently turned off'} in Settings.
            </div>
          ) : (
            comments.map((c) => (
              <div key={c.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="text-xs text-slate-500">
                    <strong className="text-slate-900">{c.authorName}</strong> · {c.status} · {formatEditorialDate(c.createdAt)}
                  </div>
                  <p className="text-xs text-slate-700">{c.body}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {c.status !== 'approved' && (
                    <button
                      type="button"
                      onClick={async () => {
                        await publicationsService.moderateComment(c.id, 'approved');
                        await onRefresh();
                        flash('ok', 'Comment approved.');
                      }}
                      className="px-2.5 py-1.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-lg text-xs font-semibold cursor-pointer"
                    >
                      Approve
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={async () => {
                      await publicationsService.deleteComment(c.id);
                      await onRefresh();
                      flash('ok', 'Comment removed.');
                    }}
                    className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* SETTINGS & TOKENS */}
      {tab === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-4">
            <h3 className="font-editorial-display text-xl text-slate-900">Editorial Policies</h3>

            <label className="flex items-start gap-3 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={openSubmissionsEnabled}
                onChange={(e) => setOpenSubmissionsEnabled(e.target.checked)}
                className="mt-0.5 accent-[#0B7A5A]"
              />
              <span>
                <strong className="block text-slate-900">Open Student Submissions</strong>
                Allow contributors to submit manuscripts directly for editorial review.
              </span>
            </label>

            <label className="flex items-start gap-3 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={commentsEnabled}
                onChange={(e) => setCommentsEnabled(e.target.checked)}
                className="mt-0.5 accent-[#0B7A5A]"
              />
              <span>
                <strong className="block text-slate-900">Moderated Reader Comments</strong>
                Off by default. When enabled, all responses require editor approval before appearing publicly.
              </span>
            </label>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Optional Portal Passkey
              </label>
              <input
                type="text"
                value={portalPasskey}
                onChange={(e) => setPortalPasskey(e.target.value)}
                placeholder="Leave blank for open submission portal"
                className="w-full px-3 py-2 border border-stone-300 rounded-lg text-xs"
              />
            </div>

            <button
              type="button"
              disabled={savingSettings}
              onClick={async () => {
                setSavingSettings(true);
                try {
                  await publicationsService.saveSettings(orgId, {
                    openSubmissionsEnabled,
                    commentsEnabled,
                    portalPasskey: portalPasskey.trim(),
                  });
                  await onRefresh();
                  flash('ok', 'Editorial settings saved.');
                } finally {
                  setSavingSettings(false);
                }
              }}
              className="px-4 py-2 bg-[#0B7A5A] text-white text-xs font-semibold rounded-lg cursor-pointer disabled:opacity-60"
            >
              {savingSettings ? 'Saving...' : 'Save Settings'}
            </button>
          </div>

          <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-4">
            <h3 className="font-editorial-display text-xl text-slate-900">Shareable Contributor Portal Link</h3>
            <div className="flex gap-2">
              <input
                type="text"
                value={portalLabel}
                onChange={(e) => setPortalLabel(e.target.value)}
                placeholder="Portal label"
                className="flex-1 px-3 py-2 border border-stone-300 rounded-lg text-xs"
              />
              <button
                type="button"
                onClick={handleGeneratePortalLink}
                className="px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
              >
                <QrCode className="w-3.5 h-3.5" /> Generate Link
              </button>
            </div>

            {portalLink && (
              <div className="p-4 bg-[#FAF7F0] border border-stone-200 rounded-xl space-y-3 text-center">
                <div className="flex justify-center">
                  <QRCodeView value={portalLink} size={140} />
                </div>
                <div className="flex items-center gap-2 bg-white border border-stone-200 rounded-lg px-2.5 py-2 text-xs">
                  <span className="truncate flex-1 text-left font-mono text-[11px]">{portalLink}</span>
                  <button
                    type="button"
                    onClick={() => copy('portal', portalLink)}
                    className="text-[#0B7A5A] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    {copiedId === 'portal' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedId === 'portal' ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>
            )}

            {tokens.length > 0 && (
              <div className="divide-y divide-stone-100 border-t border-stone-100 pt-2">
                {tokens.map((t) => (
                  <div key={t.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-medium text-slate-800 truncate">{t.label || t.scope}</div>
                      <div className="text-[11px] text-slate-400">
                        {t.scope} · {t.revoked ? 'Revoked' : t.lastAction || 'Active'}
                      </div>
                    </div>
                    {!t.revoked && (
                      <button
                        type="button"
                        onClick={async () => {
                          await publicationsService.revokeToken(t.id);
                          await onRefresh();
                          flash('ok', 'Link revoked.');
                        }}
                        className="text-[11px] font-semibold text-rose-600 hover:underline cursor-pointer"
                      >
                        Revoke
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SPLIT EDITORIAL REVIEW MODAL */}
      {reviewPub && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-2 sm:p-4"
          onClick={() => setReviewPub(null)}
        >
          <div
            className="bg-white rounded-2xl border border-stone-200 w-full max-w-6xl max-h-[94vh] flex flex-col overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-stone-200 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#0B7A5A]">
                  Editorial Review Desk · {PUBLICATION_STATUS_META[reviewPub.status].label}
                </p>
                <h3 className="font-editorial-display text-2xl text-slate-900 truncate">{reviewPub.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setReviewPub(null)}
                className="p-2 rounded-lg hover:bg-stone-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12">
              <div className="lg:col-span-7 p-6 bg-[#FAF7F0] border-b lg:border-b-0 lg:border-r border-stone-200 space-y-4">
                <p className="text-xs text-slate-500">
                  Author: <strong>{reviewPub.authorDisplayNames?.join(', ') || 'Contributor'}</strong>
                  {reviewPub.isAnonymousReview ? ' (blind-review requested for external faculty)' : ''}
                </p>
                <p className="font-editorial-body text-sm italic text-slate-700">{reviewPub.deck}</p>
                <hr className="border-stone-200" />
                <div className="font-editorial-body text-sm leading-[1.8] space-y-3 text-slate-900">
                  {parseSafeMarkdown(reviewBody?.markdownContent || reviewPub.deck || '').map((b, i) => {
                    if (b.type === 'h2') return <h2 key={i} className="font-editorial-display text-xl pt-2">{b.text}</h2>;
                    if (b.type === 'h3') return <h3 key={i} className="font-editorial-display text-lg pt-1">{b.text}</h3>;
                    if (b.type === 'blockquote' || b.type === 'pullquote') return <blockquote key={i} className="pl-3 border-l border-stone-300 italic">{b.text}</blockquote>;
                    if (b.type === 'rtl_block') return <p key={i} dir="rtl" className="font-editorial-rtl-ar text-right text-lg">{b.text}</p>;
                    if (b.type === 'ul') return <ul key={i} className="list-disc ps-5">{b.items.map((x, j) => <li key={j}>{x}</li>)}</ul>;
                    if (b.type === 'ol') return <ol key={i} className="list-decimal ps-5">{b.items.map((x, j) => <li key={j}>{x}</li>)}</ol>;
                    if (b.type === 'hr') return <hr key={i} className="border-stone-200" />;
                    if (b.type === 'figure') return <img key={i} src={b.url} alt={b.alt} className="rounded-lg max-h-52" />;
                    return <p key={i}>{b.text}</p>;
                  })}
                </div>
              </div>

              <div className="lg:col-span-5 p-6 space-y-5 overflow-y-auto">
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Quality Checklist</h4>
                  {([
                    ['originality', 'Originality & attribution checked'],
                    ['citations', 'Citations & sources verified'],
                    ['clarity', 'Language & editorial clarity'],
                    ['mediaPermissions', 'Media & photo permissions'],
                    ['sensitivityReview', 'Institutional sensitivity review'],
                  ] as const).map(([key, label]) => (
                    <label key={key} className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={reviewChecklist[key]}
                        onChange={(e) => setReviewChecklist((p) => ({ ...p, [key]: e.target.checked }))}
                        className="accent-[#0B7A5A]"
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Assign Issue</label>
                    <select
                      value={reviewIssueId}
                      onChange={(e) => setReviewIssueId(e.target.value)}
                      className="w-full px-2.5 py-2 border border-stone-300 rounded-lg text-xs"
                    >
                      <option value="">Standalone Archive</option>
                      {issues.map((i) => (
                        <option key={i.id} value={i.id}>Vol. {i.volume} No. {i.issueNumber}: {i.title}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Placement</label>
                    <select
                      value={reviewFeaturedTier}
                      onChange={(e) => setReviewFeaturedTier(e.target.value as any)}
                      className="w-full px-2.5 py-2 border border-stone-300 rounded-lg text-xs"
                    >
                      <option value="standard">Standard Archive</option>
                      <option value="featured">Featured Selection</option>
                      <option value="lead">Lead Cover Story</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-3">
                  <textarea
                    rows={2}
                    value={reviewNotes}
                    onChange={(e) => setReviewNotes(e.target.value)}
                    placeholder="Private editor notes (never shown publicly)"
                    className="w-full px-3 py-2 border border-stone-300 rounded-lg text-xs"
                  />
                  <textarea
                    rows={2}
                    value={reviewFeedback}
                    onChange={(e) => setReviewFeedback(e.target.value)}
                    placeholder="Feedback for author (if requesting revisions)"
                    className="w-full px-3 py-2 border border-stone-300 rounded-lg text-xs"
                  />
                </div>

                <div className="p-3.5 bg-stone-50 border border-stone-200 rounded-xl space-y-2.5">
                  <div className="text-xs font-semibold text-slate-800">Faculty / Peer Review Link</div>
                  <input
                    type="text"
                    value={facultyName}
                    onChange={(e) => setFacultyName(e.target.value)}
                    placeholder="Reviewer name (e.g. Dr. Ahmed)"
                    className="w-full px-2.5 py-1.5 bg-white border border-stone-300 rounded-lg text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleGenerateFacultyToken}
                    className="w-full py-2 bg-white border border-stone-300 hover:bg-stone-100 rounded-lg text-xs font-semibold cursor-pointer"
                  >
                    Generate Faculty Review Link &amp; QR
                  </button>
                  {generatedReviewLink && (
                    <div className="space-y-2 text-center pt-1">
                      <div className="flex justify-center">
                        <QRCodeView value={generatedReviewLink} size={120} />
                      </div>
                      <button
                        type="button"
                        onClick={() => copy('faclink', generatedReviewLink)}
                        className="text-xs font-semibold text-[#0B7A5A] inline-flex items-center gap-1 cursor-pointer"
                      >
                        {copiedId === 'faclink' ? <Check className="w-3.5 h-3.5" /> : <ExternalLink className="w-3.5 h-3.5" />}
                        {copiedId === 'faclink' ? 'Review Link Copied' : 'Copy Review Link'}
                      </button>
                    </div>
                  )}
                </div>

                <div className="p-3.5 bg-emerald-50/60 border border-emerald-200 rounded-xl flex items-center justify-between gap-3">
                  <label className="flex items-center gap-2 text-xs text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={awardPointsEnabled}
                      onChange={(e) => setAwardPointsEnabled(e.target.checked)}
                      className="accent-[#0B7A5A]"
                    />
                    <Award className="w-4 h-4 text-[#0B7A5A]" />
                    <span>Award Student Points on publish</span>
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={200}
                    value={awardPointsAmount}
                    onChange={(e) => setAwardPointsAmount(Number(e.target.value))}
                    className="w-16 px-2 py-1 bg-white border border-emerald-300 rounded text-xs text-center tabular-nums"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    value={reviewScheduleDate}
                    onChange={(e) => setReviewScheduleDate(e.target.value)}
                    className="flex-1 px-2.5 py-2 border border-stone-300 rounded-lg text-xs"
                  />
                  <button
                    type="button"
                    disabled={isReviewSaving || !reviewScheduleDate}
                    onClick={() => handleReviewDecision('scheduled')}
                    className="px-3 py-2 border border-stone-300 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    Schedule
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-stone-200">
                  <button
                    type="button"
                    disabled={isReviewSaving}
                    onClick={() => handleReviewDecision('changes_required')}
                    className="py-2.5 px-3 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 rounded-lg text-xs font-semibold cursor-pointer"
                  >
                    Request Changes
                  </button>
                  <button
                    type="button"
                    disabled={isReviewSaving}
                    onClick={() => handleReviewDecision('rejected')}
                    className="py-2.5 px-3 bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5" /> Reject
                  </button>
                  <button
                    type="button"
                    disabled={isReviewSaving}
                    onClick={() => handleReviewDecision('published')}
                    className="py-2.5 px-3 bg-[#0B7A5A] hover:bg-[#096449] text-white rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Publish Now
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
