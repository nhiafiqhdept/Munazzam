import {
  Publication,
  PublicationBody,
  PublicationRevision,
  PublicationIssue,
  PublicationAuthor,
  PublicationAuthorPrivate,
  PublicationCategory,
  PublicationCFP,
  OutreachCampaign,
  PublicationReviewToken,
  PublicationComment,
  PublicationStats,
  PublicationAuditLog,
  PublicationSettings,
  PublicationFormat,
  PublicationLanguage,
  StudentAgeGroup,
} from '../types';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { auth, db as firestoreDb, cleanFirestorePayload } from '../lib/firebase';
import { PUB_EDITORIAL_COVERS } from '../components/publications/pubMediaAssets';

export interface PublicationsWorkspacePayload {
  publications: Publication[];
  issues: PublicationIssue[];
  categories: PublicationCategory[];
  cfps: PublicationCFP[];
  authors: PublicationAuthor[];
  outreach: OutreachCampaign[];
  stats: PublicationStats | null;
  settings: PublicationSettings | null;
  comments: PublicationComment[];
  tokens: (Omit<PublicationReviewToken, 'tokenHash'> & { tokenPreview?: string })[];
  auditLogs: PublicationAuditLog[];
  authorPrivate: PublicationAuthorPrivate[];
}

export interface PublicPortalPayload {
  org: { id: string; name: string; college_name?: string; academic_year?: string };
  categories: PublicationCategory[];
  cfps: PublicationCFP[];
  programs: { id: string; name: string; date?: string }[];
  label?: string;
}

export interface PublicReviewPayload {
  publication: Publication;
  body: PublicationBody | null;
  org: { name: string; college_name?: string; logo?: string };
  reviewerName: string;
  expiresAt: string;
  lastAction?: string;
}

export interface ReadingArenaPayload {
  org: { id: string; name: string; college_name?: string; academic_year?: string; logo?: string };
  publications: Publication[];
  issues: PublicationIssue[];
  categories: PublicationCategory[];
  cfps: PublicationCFP[];
  authors: PublicationAuthor[];
  outreach: OutreachCampaign[];
  stats: PublicationStats | null;
  settings: PublicationSettings | null;
}

async function apiJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
    ...init,
  });
  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { message: text };
  }
  if (!res.ok) {
    throw new Error(data?.error || data?.message || `Request failed (${res.status})`);
  }
  return data as T;
}

const VALID_PUB_ID_RE = /^[a-zA-Z0-9_-]{1,120}$/;

async function fetchSettingsFromFirestore(orgId: string): Promise<PublicationSettings | null> {
  if (!orgId || !VALID_PUB_ID_RE.test(orgId)) return null;
  try {
    const snap = await getDoc(doc(firestoreDb, 'pub_settings', orgId));
    if (!snap.exists()) return null;
    return { ...(snap.data() as PublicationSettings), orgId };
  } catch {
    return null;
  }
}

function pickNewerSettings(
  a: PublicationSettings | null | undefined,
  b: PublicationSettings | null | undefined
): PublicationSettings | null {
  if (a && !b) return a;
  if (b && !a) return b;
  if (!a && !b) return null;
  const ta = a?.updatedAt ? new Date(a.updatedAt).getTime() : 0;
  const tb = b?.updatedAt ? new Date(b.updatedAt).getTime() : 0;
  if (Number.isFinite(tb) && (!Number.isFinite(ta) || tb >= ta)) return b!;
  return a!;
}

export const publicationsService = {
  async uploadMedia(file: File, orgId: string): Promise<{ url: string; filename?: string; mimeType?: string; sizeBytes?: number }> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('orgId', orgId);
    const res = await fetch('/api/publications/upload', {
      method: 'POST',
      body: formData,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.error || 'Upload failed');
    }
    return {
      url: data.url || data.fileUrl || '',
      filename: data.filename || file.name,
      mimeType: data.mimeType || file.type,
      sizeBytes: data.sizeBytes || file.size,
    };
  },

  async fetchWorkspace(orgId: string, mode: 'public' | 'admin' = 'public'): Promise<PublicationsWorkspacePayload> {
    const [data, fsSettings] = await Promise.all([
      apiJson<any>(`/api/publications/workspace?orgId=${encodeURIComponent(orgId)}&mode=${mode}`),
      fetchSettingsFromFirestore(orgId),
    ]);
    return {
      publications: Array.isArray(data.publications) ? data.publications : [],
      issues: Array.isArray(data.issues) ? data.issues : [],
      categories: Array.isArray(data.categories) ? data.categories : [],
      cfps: Array.isArray(data.cfps) ? data.cfps : [],
      authors: Array.isArray(data.authors) ? data.authors : [],
      outreach: Array.isArray(data.outreach) ? data.outreach : [],
      stats: data.stats && !Array.isArray(data.stats) ? data.stats : null,
      settings: pickNewerSettings(data.settings || null, fsSettings),
      comments: Array.isArray(data.comments) ? data.comments : [],
      tokens: Array.isArray(data.tokens) ? data.tokens : [],
      auditLogs: Array.isArray(data.auditLogs) ? data.auditLogs : [],
      authorPrivate: Array.isArray(data.authorPrivate) ? data.authorPrivate : [],
    };
  },

  async fetchReadingArena(orgId: string): Promise<ReadingArenaPayload> {
    const [data, fsSettings] = await Promise.all([
      apiJson<any>(`/api/public/reading-arena/${encodeURIComponent(orgId)}`),
      fetchSettingsFromFirestore(orgId),
    ]);
    return {
      org: data.org || { id: orgId, name: 'Publications Reading Arena' },
      publications: Array.isArray(data.publications) ? data.publications : [],
      issues: Array.isArray(data.issues) ? data.issues : [],
      categories: Array.isArray(data.categories) ? data.categories : [],
      cfps: Array.isArray(data.cfps) ? data.cfps : [],
      authors: Array.isArray(data.authors) ? data.authors : [],
      outreach: Array.isArray(data.outreach) ? data.outreach : [],
      stats: data.stats && !Array.isArray(data.stats) ? data.stats : null,
      settings: pickNewerSettings(data.settings || null, fsSettings),
    };
  },

  async fetchPublicationBody(id: string, mode?: 'public'): Promise<PublicationBody | null> {
    try {
      const suffix = mode === 'public' ? '?mode=public' : '';
      const data = await apiJson<any>(`/api/publications/${encodeURIComponent(id)}/body${suffix}`);
      return data?.body || data || null;
    } catch {
      return null;
    }
  },

  async fetchRevisions(id: string): Promise<PublicationRevision[]> {
    try {
      const data = await apiJson<any>(`/api/publications/${encodeURIComponent(id)}/revisions`);
      return Array.isArray(data) ? data : data?.revisions || [];
    } catch {
      return [];
    }
  },

  async createPublication(payload: {
    publication: Partial<Publication>;
    body?: Partial<PublicationBody>;
    actorName?: string;
    actorRole?: string;
  }): Promise<Publication> {
    const data = await apiJson<any>('/api/publications', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return data?.publication || data;
  },

  async updatePublication(
    id: string,
    payload: {
      publication: Partial<Publication>;
      body?: Partial<PublicationBody>;
      actionNote?: string;
      feedback?: string;
      actorName?: string;
      actorRole?: string;
    }
  ): Promise<Publication> {
    const data = await apiJson<any>(`/api/publications/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    return data?.publication || data;
  },

  async deletePublication(id: string, orgId?: string): Promise<void> {
    const query = orgId ? `?orgId=${encodeURIComponent(orgId)}` : '';
    await apiJson<void>(`/api/publications/${encodeURIComponent(id)}${query}`, {
      method: 'DELETE',
    });
  },

  async submitPublicArticle(payload: {
    orgId: string;
    portalToken?: string;
    title: string;
    deck: string;
    format: PublicationFormat;
    studentAge?: number;
    studentAgeGroup?: StudentAgeGroup;
    categoryId?: string;
    categoryName?: string;
    language: PublicationLanguage;
    textDirection: 'ltr' | 'rtl';
    markdownContent: string;
    coverUrl?: string;
    pdfUrl?: string;
    authorName: string;
    authorEmail?: string;
    authorDepartment?: string;
    isAnonymousReview?: boolean;
    cfpId?: string;
    programId?: string;
    keywords?: string[];
    declarationAccepted: boolean;
  }): Promise<{ trackingCode: string; publication: Publication }> {
    return apiJson('/api/public/publications/submit', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  // Issues
  async createIssue(payload: Partial<PublicationIssue>): Promise<PublicationIssue> {
    return apiJson<PublicationIssue>('/api/publication-issues', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  async updateIssue(id: string, payload: Partial<PublicationIssue>): Promise<PublicationIssue> {
    return apiJson<PublicationIssue>(`/api/publication-issues/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },
  async deleteIssue(id: string): Promise<void> {
    await apiJson(`/api/publication-issues/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  // Categories
  async createCategory(payload: Partial<PublicationCategory>): Promise<PublicationCategory> {
    return apiJson<PublicationCategory>('/api/pub-categories', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  async updateCategory(id: string, payload: Partial<PublicationCategory>): Promise<PublicationCategory> {
    return apiJson<PublicationCategory>(`/api/pub-categories/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },
  async deleteCategory(id: string): Promise<void> {
    await apiJson(`/api/pub-categories/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  // CFPs
  async createCFP(payload: Partial<PublicationCFP>): Promise<PublicationCFP> {
    return apiJson<PublicationCFP>('/api/pub-cfps', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  async updateCFP(id: string, payload: Partial<PublicationCFP>): Promise<PublicationCFP> {
    return apiJson<PublicationCFP>(`/api/pub-cfps/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },
  async deleteCFP(id: string): Promise<void> {
    await apiJson(`/api/pub-cfps/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  // Authors
  async createAuthor(payload: Partial<PublicationAuthor>): Promise<PublicationAuthor> {
    return apiJson<PublicationAuthor>('/api/pub-authors', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  async updateAuthor(id: string, payload: Partial<PublicationAuthor>): Promise<PublicationAuthor> {
    return apiJson<PublicationAuthor>(`/api/pub-authors/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },
  async deleteAuthor(id: string): Promise<void> {
    await apiJson(`/api/pub-authors/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  // Outreach Campaigns
  async createOutreach(payload: Partial<OutreachCampaign>): Promise<OutreachCampaign> {
    return apiJson<OutreachCampaign>('/api/outreach', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  async updateOutreach(id: string, payload: Partial<OutreachCampaign>): Promise<OutreachCampaign> {
    return apiJson<OutreachCampaign>(`/api/outreach/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },
  async deleteOutreach(id: string): Promise<void> {
    await apiJson(`/api/outreach/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  // Tokens
  async createToken(payload: {
    orgId: string;
    scope: 'faculty_review' | 'contributor_portal';
    targetPublicationId?: string;
    label?: string;
    reviewerName?: string;
    expiresInDays?: number;
  }): Promise<{ rawToken: string; token: PublicationReviewToken }> {
    return apiJson('/api/pub-tokens', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  async revokeToken(id: string): Promise<void> {
    await apiJson(`/api/pub-tokens/${encodeURIComponent(id)}/revoke`, { method: 'PUT' });
  },

  // Standalone public portals
  async fetchPublicPortal(token: string): Promise<PublicPortalPayload> {
    return apiJson<PublicPortalPayload>(`/api/public/pub-portal/${encodeURIComponent(token)}`);
  },
  async fetchPublicReview(token: string): Promise<PublicReviewPayload> {
    return apiJson<PublicReviewPayload>(`/api/public/pub-review/${encodeURIComponent(token)}`);
  },
  async submitPublicReviewAction(
    token: string,
    payload: {
      decision: 'endorse' | 'revisions' | 'reject';
      notes?: string;
      reviewerName?: string;
    }
  ): Promise<{ success: boolean; status: string }> {
    return apiJson(`/api/public/pub-review/${encodeURIComponent(token)}/action`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  // Interactions
  async recordView(publicationId: string): Promise<{ viewsCount?: number } | null> {
    try {
      return await apiJson('/api/pub-interactions/view', {
        method: 'POST',
        body: JSON.stringify({ publicationId }),
      });
    } catch {
      return null;
    }
  },
  async appreciate(publicationId: string): Promise<{ appreciationsCount?: number } | null> {
    return apiJson('/api/pub-interactions/appreciate', {
      method: 'POST',
      body: JSON.stringify({ publicationId }),
    });
  },
  async fetchComments(publicationId: string): Promise<PublicationComment[]> {
    try {
      const data = await apiJson<any>(
        `/api/pub-interactions/comments?publicationId=${encodeURIComponent(publicationId)}`
      );
      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    }
  },
  async postComment(payload: {
    publicationId: string;
    orgId: string;
    authorName: string;
    body: string;
  }): Promise<{ success: boolean; comment: PublicationComment }> {
    return apiJson('/api/pub-interactions/comments', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  async moderateComment(id: string, status: 'approved' | 'hidden'): Promise<void> {
    await apiJson(`/api/pub-comments/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    });
  },
  async deleteComment(id: string): Promise<void> {
    await apiJson(`/api/pub-comments/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  // Settings (persisted to Firestore for durability across serverless cold starts, and mirrored to the API)
  async saveSettings(orgId: string, payload: Partial<PublicationSettings>): Promise<PublicationSettings> {
    const now = new Date().toISOString();
    let firestoreSaved: PublicationSettings | null = null;
    let apiSaved: PublicationSettings | null = null;
    let apiError: Error | null = null;
    let firestoreError: Error | null = null;

    if (auth.currentUser && VALID_PUB_ID_RE.test(orgId)) {
      try {
        const ref = doc(firestoreDb, 'pub_settings', orgId);
        const fsPayload = cleanFirestorePayload({
          orgId,
          accountId: auth.currentUser.uid,
          ...payload,
          updatedAt: now,
        });
        await setDoc(ref, fsPayload, { merge: true });
        const snap = await getDoc(ref);
        firestoreSaved = snap.exists()
          ? ({ ...(snap.data() as PublicationSettings), orgId } as PublicationSettings)
          : ({ orgId, ...payload, updatedAt: now } as PublicationSettings);
      } catch (err: any) {
        firestoreError = err instanceof Error ? err : new Error(String(err));
        console.warn('Firestore pub_settings save notice:', firestoreError.message);
      }
    }

    try {
      apiSaved = await apiJson<PublicationSettings>(`/api/pub-settings/${encodeURIComponent(orgId)}`, {
        method: 'PUT',
        body: JSON.stringify({ ...payload, updatedAt: now }),
      });
    } catch (err: any) {
      apiError = err instanceof Error ? err : new Error(String(err));
      console.warn('API pub-settings save notice:', apiError.message);
    }

    if (firestoreSaved && apiSaved) {
      return { ...apiSaved, ...firestoreSaved, updatedAt: firestoreSaved.updatedAt || apiSaved.updatedAt || now };
    }
    if (firestoreSaved) return firestoreSaved;
    if (apiSaved) return apiSaved;

    const rawMsg = apiError?.message || firestoreError?.message || 'Could not save publication settings.';
    if (rawMsg.includes('FUNCTION_INVOCATION_FAILED')) {
      throw new Error('The server encountered an error while saving settings. Please redeploy the latest update or try again shortly.');
    }
    throw new Error(rawMsg);
  },

  // Explicit user-triggered starter collection (never runs on mount)
  async seedStarterCollection(orgId: string, orgName: string, academicYear: string): Promise<void> {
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
    const catResearch = await this.createCategory({
      orgId,
      name: 'Research & Jurisprudence',
      slug: 'research-jurisprudence',
      description: 'Peer-reviewed inquiries, legal briefs, and archival commentaries.',
      defaultPoints: 30,
      allowedFormats: allFormats,
      displayOrder: 1,
      active: true,
    });
    const catEssay = await this.createCategory({
      orgId,
      name: 'Essays & Reflections',
      slug: 'essays-reflections',
      description: 'Longform academic essays, cultural critiques, and editorial notes.',
      defaultPoints: 15,
      allowedFormats: allFormats,
      displayOrder: 2,
      active: true,
    });
    const catOutreach = await this.createCategory({
      orgId,
      name: 'Community Outreach',
      slug: 'community-outreach',
      description: 'Civic field reports, campus workshops, and social impact records.',
      defaultPoints: 20,
      allowedFormats: allFormats,
      displayOrder: 3,
      active: true,
    });
    const catMultilingual = await this.createCategory({
      orgId,
      name: 'Arabic & Urdu Studies',
      slug: 'arabic-urdu-studies',
      description: 'Original articles, translations, and literary manuscripts in RTL scripts.',
      defaultPoints: 15,
      allowedFormats: allFormats,
      displayOrder: 4,
      active: true,
    });

    const author1 = await this.createAuthor({
      orgId,
      displayName: 'Tariq Mahmood',
      role: 'Editor-in-Chief',
      departmentOrClass: 'Department of Fiqh & Jurisprudence',
      batch: academicYear,
      bio: 'Final-year scholar researching institutional endowments and civic ethics.',
      publishedCount: 0,
      totalViews: 0,
      featured: true,
    });
    const author2 = await this.createAuthor({
      orgId,
      displayName: 'Zainab Rahman',
      role: 'Research Fellow',
      departmentOrClass: 'Comparative Literature & Arabic',
      batch: academicYear,
      bio: 'Writes on manuscript preservation, campus reading circles, and translation.',
      publishedCount: 0,
      totalViews: 0,
      featured: true,
    });
    const author3 = await this.createAuthor({
      orgId,
      displayName: 'Salman Nadwi',
      role: 'Outreach Coordinator',
      departmentOrClass: 'Community & Civic Initiatives',
      batch: academicYear,
      bio: 'Leads literacy drives, legal-aid clinics, and annual relief assessments.',
      publishedCount: 0,
      totalViews: 0,
      featured: false,
    });

    const issue = await this.createIssue({
      orgId,
      title: 'The Civic Scholar — Annual Anthology',
      volume: '12',
      issueNumber: '1',
      serialCode: `MNZ-${new Date().getFullYear()}-V12N1`,
      releaseDate: new Date().toISOString().slice(0, 10),
      status: 'published',
      coverUrl: PUB_EDITORIAL_COVERS.lead,
      editorsNote: `Published by ${orgName}, this annual edition gathers original jurisprudence essays, field documentation, and bilingual literary reflections from across our campus wings.`,
      sections: [],
    });

    const pubLead = await this.createPublication({
      publication: {
        orgId,
        title: 'Custodianship & Shared Knowledge: Notes from a Living Archive',
        deck: 'An institutional essay tracing fifty years of student journals, annotated notebooks, and public reading rooms, arguing that careful editorial stewardship turns transient campus work into durable public scholarship.',
        format: 'essay',
        language: 'English',
        textDirection: 'ltr',
        categoryId: catEssay.id,
        categoryName: catEssay.name,
        issueId: issue.id,
        authorIds: [author1.id],
        authorDisplayNames: [author1.displayName],
        academicYear,
        status: 'published',
        featuredTier: 'lead',
        coverUrl: PUB_EDITORIAL_COVERS.lead,
        readTimeMin: 4,
        keywords: ['Archives', 'Editorial Practice', 'Institutional Memory'],
        publishedAt: new Date().toISOString(),
      },
      body: {
        markdownContent: `Every academic society speaks twice: once in the lecture hall, and a second time on the printed page. Lectures carry immediacy and debate, yet the minutes of a symposium vanish quickly unless an editorial desk gathers, edits, and archives them with discipline.

## The Architecture of a Campus Reading Room

When student journals succeed over decades, they share three quiet habits. First, they separate urgent announcements from considered prose. Second, they preserve attribution accurately—recording not only the speaker's name, but the committee, date, and source text. Third, they make every volume easy to revisit years later.

>> An archive is never a warehouse of yesterday's papers; it is a quiet covenant with readers who have not yet arrived.

## Bilingual Craft and Careful Editing

In our department, a single issue often moves effortlessly from English policy analysis to Arabic juridical commentary and Urdu literary essays. Treating right-to-left scripts with equal typographic dignity signals that scholarship belongs to every tradition represented in our halls.

:::rtl
تُحفظ المعرفة حين تُكتب بأمانة وتُراجع بعناية وتُتاح للأجيال القادمة بوضوحٍ واتزان.
:::

## Looking Toward the Next Volume

By linking every published report back to the campus seminar or outreach drive that produced it, ${orgName} ensures that ideas and action remain visibly connected.`,
        footnotes: [
          { id: 'fn1', marker: '1', text: 'Adapted from the inaugural editorial note delivered at the annual archival symposium.' },
          { id: 'fn2', marker: '2', text: 'All accession records follow the MNZ-YYYY-PUB-NNN catalog standard.' },
        ],
        pullQuotes: ["An archive is never a warehouse of yesterday's papers; it is a quiet covenant with readers who have not yet arrived."],
      },
    });

    const pubResearch = await this.createPublication({
      publication: {
        orgId,
        title: 'Primary Sources and Footnote Rigor in Undergraduate Jurisprudence',
        deck: 'A four-step verification rubric spanning manuscript editions, glossaries, cross-references, and blind peer review for student researchers.',
        format: 'research',
        language: 'English',
        textDirection: 'ltr',
        categoryId: catResearch.id,
        categoryName: catResearch.name,
        issueId: issue.id,
        authorIds: [author2.id],
        authorDisplayNames: [author2.displayName],
        academicYear,
        status: 'published',
        featuredTier: 'featured',
        coverUrl: PUB_EDITORIAL_COVERS.research,
        readTimeMin: 5,
        keywords: ['Methodology', 'Peer Review', 'Citations'],
        publishedAt: new Date(Date.now() - 86400000 * 3).toISOString(),
      },
      body: {
        markdownContent: `Reliable scholarship rests on traceable references. When undergraduate writers encounter classical digests through secondary summaries, subtle shifts in wording can accumulate across citations.

## Four Checks Before Submitting

1. Consult the earliest reliable print edition available in the departmental library.
2. Verify book, chapter, and paragraph numbers alongside page numbers.
3. Separate direct translations from interpretive commentary inside footnotes.
4. Invite a peer reviewer unfamiliar with the draft to trace at least two core citations.

> Clarity of citation is an act of generosity toward the reader who wants to think further.`,
        footnotes: [
          { id: 'fn1', marker: '1', text: 'Prepared in consultation with the departmental research review committee.' },
        ],
      },
    });

    const pubOutreach = await this.createPublication({
      publication: {
        orgId,
        title: 'Autumn Literacy & Legal-Aid Field Report',
        deck: 'Over 420 residents participated in bilingual reading workshops, scholarship guidance desks, and document clinics led by student volunteers.',
        format: 'outreach',
        language: 'English',
        textDirection: 'ltr',
        categoryId: catOutreach.id,
        categoryName: catOutreach.name,
        issueId: issue.id,
        authorIds: [author3.id],
        authorDisplayNames: [author3.displayName],
        academicYear,
        status: 'published',
        featuredTier: 'featured',
        coverUrl: PUB_EDITORIAL_COVERS.outreach,
        readTimeMin: 3,
        keywords: ['Civic Outreach', 'Field Report', 'Literacy'],
        publishedAt: new Date(Date.now() - 86400000 * 7).toISOString(),
      },
      body: {
        markdownContent: `Field reports serve as a vital counterweight to theoretical writing. Across three consecutive Saturdays, volunteer teams established quiet consultation desks at two municipal reading rooms and a partner secondary school.

## Measuring Durable Impact

- 420 direct beneficiaries attended clinic sessions across 3 sites.
- 38 student volunteers completed pre-clinic orientation and recordkeeping training.
- 160 curated reading packets were placed in community school libraries.`,
      },
    });

    const pubArabic = await this.createPublication({
      publication: {
        orgId,
        title: 'أدب الكتابة المؤسسية وأثرها في بناء الذاكرة الأكاديمية',
        deck: 'قراءة في أهمية التوثيق المنهجي للأنشطة والبحوث الطلابية وتحويلها إلى رصيد معرفي قابل للرجوع.',
        format: 'article',
        language: 'Arabic',
        textDirection: 'rtl',
        categoryId: catMultilingual.id,
        categoryName: catMultilingual.name,
        issueId: issue.id,
        authorIds: [author2.id],
        authorDisplayNames: [author2.displayName],
        academicYear,
        status: 'published',
        featuredTier: 'standard',
        coverUrl: PUB_EDITORIAL_COVERS.essay,
        readTimeMin: 3,
        keywords: ['توثيق', 'كتابة أكاديمية', 'ذاكرة'],
        publishedAt: new Date(Date.now() - 86400000 * 11).toISOString(),
      },
      body: {
        markdownContent: `إنّ الكتابة المؤسسية الرصينة لا تكتفي بسرد الوقائع اليومية، بل ترتقي بها إلى سجلّ ثقافي متماسك يُعين الباحثين الجدد على فهم المسار الذي قطعته هيئاتهم الطلابية.

## ركائز النشر الرصين

تقوم تجربة النشر الناجحة في الكليات على وضوح المنهج، ودقة التوثيق، واحترام القارئ عبر إخراج طباعي ورقمي هادئ يخلو من التشتيت البصري.

> كل عددٍ يصدرُ بعنايةٍ هو جسرٌ يربط بين همة الجيل الحاضر وتطلعات الجيل القادم.`,
      },
    });

    await this.updateIssue(issue.id, {
      sections: [
        {
          heading: 'Cover Essays & Lead Research',
          publicationIds: [pubLead.id, pubResearch.id],
        },
        {
          heading: 'Outreach & Multilingual Notes',
          publicationIds: [pubOutreach.id, pubArabic.id],
        },
      ],
    });

    await this.createOutreach({
      orgId,
      title: 'Autumn Community Literacy & Scholarship Drive',
      campaignType: 'Education & Literacy',
      dateStart: new Date(Date.now() - 86400000 * 7).toISOString().slice(0, 10),
      location: 'Partner Municipal Reading Rooms & District School',
      beneficiariesCount: 420,
      volunteersCount: 38,
      partners: ['District Reading Circle', 'Alumni Civic Trust'],
      summary: 'Three-site weekend initiative pairing student researchers with neighborhood schools for reading clinics and scholarship guidance.',
      pressLinks: [
        {
          id: 'press_1',
          title: 'Campus Volunteers Lead Weekend Literacy Clinics',
          outlet: 'Local Academic Chronicle',
          date: new Date(Date.now() - 86400000 * 5).toISOString().slice(0, 10),
          url: '',
        },
      ],
      galleryUrls: [PUB_EDITORIAL_COVERS.outreach],
      status: 'published',
    });

    await this.createCFP({
      orgId,
      title: `Call for Papers — Spring Anthology ${academicYear}`,
      theme: 'Civic Stewardship, Classical Archives & Campus Ethics',
      guidelines: 'Submit clean Markdown or plain prose with source citations verified. Blind review option is available for all peer-reviewed tracks.',
      wordCountRange: '800–3,500 words',
      acceptedLanguages: ['English', 'Arabic', 'Urdu', 'Malayalam', 'Bilingual'],
      deadline: new Date(Date.now() + 86400000 * 45).toISOString().slice(0, 10),
      status: 'open',
      submissionCount: 0,
    });
  },
};
