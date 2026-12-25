import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, cleanFirestorePayload } from '../lib/firebase';
import {
  Publication,
  PublicationBody,
  PublicationComment,
  PublicationFormat,
  PublicationLanguage,
} from '../types';
import {
  PUBLICATION_FORMAT_LABELS,
  detectTextDirection,
  calculateReadTimeMinutes,
  slugifyPublicationTitle,
  slugifyWritingType,
} from '../utils/publicationUtils';

export enum PubOperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: PubOperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
  };
}

function handlePubFirestoreError(
  error: unknown,
  operationType: PubOperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: auth.currentUser?.uid || null,
      email: auth.currentUser?.email || null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
    },
  };
  console.error('Publications Firestore Error:', JSON.stringify(errInfo));
  throw new Error(error instanceof Error ? error.message : 'Database operation failed.');
}

const VALID_ID_RE = /^[a-zA-Z0-9_-]{1,120}$/;

export const DEFAULT_WRITING_TYPES: { value: string; label: string }[] = [
  { value: 'article', label: PUBLICATION_FORMAT_LABELS.article },
  { value: 'essay', label: PUBLICATION_FORMAT_LABELS.essay },
  { value: 'story', label: PUBLICATION_FORMAT_LABELS.story },
  { value: 'writing', label: PUBLICATION_FORMAT_LABELS.writing },
  { value: 'diary', label: PUBLICATION_FORMAT_LABELS.diary },
  { value: 'poetry', label: PUBLICATION_FORMAT_LABELS.poetry },
  { value: 'research', label: PUBLICATION_FORMAT_LABELS.research },
  { value: 'newsletter', label: PUBLICATION_FORMAT_LABELS.newsletter },
];

export interface SimpleArenaData {
  publications: Publication[];
  customTypes: string[];
  orgMeta: { id: string; name: string; college_name?: string; logo?: string } | null;
}

export interface PublishWritingInput {
  existing?: Publication | null;
  orgId: string;
  title: string;
  authorName: string;
  typeValue: string; // built-in format or slugified custom type
  customTypeLabel?: string;
  deck?: string;
  language: PublicationLanguage;
  markdownContent: string;
  coverUrl?: string;
  externalUrl?: string;
  publishedAt?: string;
}

const LIKED_STORAGE_KEY = 'mnz_liked_pubs_v1';

export function getLikedPublicationIds(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(LIKED_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.filter((x) => typeof x === 'string')) : new Set();
  } catch {
    return new Set();
  }
}

export function setLikedPublicationId(pubId: string, liked: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    const current = getLikedPublicationIds();
    if (liked) current.add(pubId);
    else current.delete(pubId);
    window.localStorage.setItem(LIKED_STORAGE_KEY, JSON.stringify(Array.from(current)));
  } catch {
    // ignore storage errors
  }
}

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`;
}

function stripMarkdownPreview(md: string): string {
  return String(md || '')
    .replace(/!\[[^\]]*\]\([^)]+\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^>+\s?/gm, '')
    .replace(/:::[a-z]*/gi, '')
    .replace(/[*_`~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function compressCoverImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Selected file is not a valid image.'));
      img.onload = () => {
        const maxW = 1200;
        const maxH = 900;
        let { width, height } = img;
        if (width > maxW) {
          height = Math.round((height * maxW) / width);
          width = maxW;
        }
        if (height > maxH) {
          width = Math.round((width * maxH) / height);
          height = maxH;
        }
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, width);
        canvas.height = Math.max(1, height);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Image compression is not available in this browser.'));
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        let dataUrl = canvas.toDataURL('image/webp', 0.72);
        if (dataUrl.length > 90_000) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.65);
        }
        if (dataUrl.length > 90_000) {
          const smallCanvas = document.createElement('canvas');
          smallCanvas.width = Math.max(1, Math.round(canvas.width * 0.6));
          smallCanvas.height = Math.max(1, Math.round(canvas.height * 0.6));
          const sCtx = smallCanvas.getContext('2d');
          if (sCtx) {
            sCtx.fillStyle = '#FFFFFF';
            sCtx.fillRect(0, 0, smallCanvas.width, smallCanvas.height);
            sCtx.drawImage(canvas, 0, 0, smallCanvas.width, smallCanvas.height);
            dataUrl = smallCanvas.toDataURL('image/jpeg', 0.58);
            if (dataUrl.length > 90_000) {
              const tinyCanvas = document.createElement('canvas');
              tinyCanvas.width = Math.max(1, Math.round(smallCanvas.width * 0.7));
              tinyCanvas.height = Math.max(1, Math.round(smallCanvas.height * 0.7));
              const tCtx = tinyCanvas.getContext('2d');
              if (tCtx) {
                tCtx.fillStyle = '#FFFFFF';
                tCtx.fillRect(0, 0, tinyCanvas.width, tinyCanvas.height);
                tCtx.drawImage(smallCanvas, 0, 0, tinyCanvas.width, tinyCanvas.height);
                dataUrl = tinyCanvas.toDataURL('image/jpeg', 0.52);
              }
            }
          }
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

function normalizeCustomTypes(list: unknown): string[] {
  if (!Array.isArray(list)) return [];
  const seen = new Set<string>();
  const builtInLower = new Set(DEFAULT_WRITING_TYPES.map((t) => t.label.toLowerCase()));
  const out: string[] = [];
  for (const item of list) {
    const clean = String(item || '').trim().slice(0, 48);
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key) || builtInLower.has(key)) continue;
    seen.add(key);
    out.push(clean);
  }
  return out;
}

export const simplePublicationsService = {
  async fetchSimpleArena(orgId: string): Promise<SimpleArenaData> {
    if (!orgId) return { publications: [], customTypes: [], orgMeta: null };

    const pubsMap = new Map<string, Publication>();
    let customTypes: string[] = [];
    let orgMeta: SimpleArenaData['orgMeta'] = null;

    // 1. Primary source: Firestore (works identically on dev, preview, and Vercel)
    try {
      const pubQ = query(
        collection(db, 'publications'),
        where('orgId', '==', orgId),
        where('status', '==', 'published'),
        limit(60)
      );
      const [pubSnap, settingsSnap, publicOrgSnap] = await Promise.all([
        getDocs(pubQ),
        VALID_ID_RE.test(orgId)
          ? getDoc(doc(db, 'pub_settings', orgId)).catch(() => null)
          : Promise.resolve(null),
        VALID_ID_RE.test(orgId)
          ? getDoc(doc(db, 'accounts', orgId)).catch(() => null)
          : Promise.resolve(null),
      ]);

      for (const d of pubSnap.docs) {
        const data = d.data() as Publication;
        pubsMap.set(d.id, {
          ...data,
          id: d.id,
          viewsCount: Number(data.viewsCount) || 0,
          appreciationsCount: Number(data.appreciationsCount) || 0,
        });
      }

      if (settingsSnap && settingsSnap.exists()) {
        const sData = settingsSnap.data() as any;
        customTypes = normalizeCustomTypes(sData?.customTypes);
      }

      if (publicOrgSnap && publicOrgSnap.exists()) {
        const profile = (publicOrgSnap.data() as any)?.profile || {};
        orgMeta = {
          id: orgId,
          name: profile.name || 'Publications',
          college_name: profile.college_name || '',
          logo: profile.logo || '',
        };
      }
    } catch (err) {
      console.warn('Firestore arena read notice:', err);
    }

    // 2. Opportunistically include any legacy API-only published writings without blocking on failure
    try {
      const res = await fetch(`/api/public/reading-arena/${encodeURIComponent(orgId)}`);
      if (res.ok) {
        const apiData = await res.json();
        if (!orgMeta && apiData?.org) {
          orgMeta = {
            id: apiData.org.id || orgId,
            name: apiData.org.name || 'Publications',
            college_name: apiData.org.college_name || '',
            logo: apiData.org.logo || '',
          };
        }
        if (Array.isArray(apiData?.publications)) {
          for (const p of apiData.publications as Publication[]) {
            if (p && p.id && p.status === 'published' && !pubsMap.has(p.id)) {
              pubsMap.set(p.id, {
                ...p,
                viewsCount: Number(p.viewsCount) || 0,
                appreciationsCount: Number(p.appreciationsCount) || 0,
              });
            }
          }
        }
        if (Array.isArray(apiData?.settings?.customTypes)) {
          customTypes = normalizeCustomTypes([...customTypes, ...apiData.settings.customTypes]);
        }
      }
    } catch {
      // API is optional; Firestore is primary source of truth
    }

    const publications = Array.from(pubsMap.values()).sort((a, b) => {
      const ta = new Date(a.publishedAt || a.createdAt || 0).getTime();
      const tb = new Date(b.publishedAt || b.createdAt || 0).getTime();
      return tb - ta;
    });

    return { publications, customTypes, orgMeta };
  },

  async fetchArticleBody(pub: Publication): Promise<PublicationBody | null> {
    if (VALID_ID_RE.test(pub.id)) {
      try {
        const snap = await getDoc(doc(db, 'publication_bodies', pub.id));
        if (snap.exists()) {
          return snap.data() as PublicationBody;
        }
      } catch (err) {
        console.warn('Firestore body read notice:', err);
      }
    }

    try {
      const res = await fetch(`/api/publications/${encodeURIComponent(pub.id)}/body?mode=public`);
      if (res.ok) {
        const data = await res.json();
        return (data?.body || data || null) as PublicationBody | null;
      }
    } catch {
      // ignore fallback failure
    }
    return null;
  },

  async saveCustomType(orgId: string, typeName: string, existingTypes: string[]): Promise<string[]> {
    const clean = typeName.trim().slice(0, 48);
    if (!clean) return existingTypes;
    const nextTypes = normalizeCustomTypes([...existingTypes, clean]);

    const uid = auth.currentUser?.uid;
    if (uid && VALID_ID_RE.test(orgId)) {
      try {
        const ref = doc(db, 'pub_settings', orgId);
        await setDoc(
          ref,
          cleanFirestorePayload({
            orgId,
            accountId: uid,
            customTypes: nextTypes,
            updatedAt: new Date().toISOString(),
          }),
          { merge: true }
        );
      } catch (err) {
        handlePubFirestoreError(err, PubOperationType.WRITE, `pub_settings/${orgId}`);
      }
    }
    return nextTypes;
  },

  async publishWriting(input: PublishWritingInput, existingCustomTypes: string[]): Promise<{
    publication: Publication;
    body: PublicationBody;
    customTypes: string[];
  }> {
    const uid = auth.currentUser?.uid;
    if (!uid) {
      throw new Error('Please sign in again before publishing.');
    }

    const title = input.title.trim().slice(0, 240);
    const authorName = input.authorName.trim().slice(0, 120);
    const markdownContent = input.markdownContent.trim();

    if (!title) throw new Error('Please enter a title for the writing.');
    if (!authorName) throw new Error('Please enter the author name.');
    if (!markdownContent) throw new Error('Please paste or import the writing content.');
    if (markdownContent.length > 195_000) {
      throw new Error('This writing is too long (maximum ~195,000 characters).');
    }

    const customLabel = input.customTypeLabel?.trim().slice(0, 64) || '';
    const isBuiltIn = DEFAULT_WRITING_TYPES.some((t) => t.value === input.typeValue);
    const formatValue = (
      isBuiltIn ? input.typeValue : slugifyWritingType(customLabel || input.typeValue)
    ) as PublicationFormat;

    const now = new Date().toISOString();
    const isEdit = Boolean(input.existing?.id && input.existing.accountId);
    const pubId = isEdit && input.existing ? input.existing.id : makeDocId('pub');

    const slug =
      isEdit && input.existing?.slug
        ? input.existing.slug
        : `${slugifyPublicationTitle(title).slice(0, 80)}-${Math.random().toString(36).slice(2, 6)}`;

    const autoDeck = stripMarkdownPreview(markdownContent).slice(0, 220);
    const deck = (input.deck?.trim() || autoDeck || title).slice(0, 950);
    const textDirection = detectTextDirection(`${title} ${markdownContent.slice(0, 160)}`, input.language);
    const readTimeMin = calculateReadTimeMinutes(markdownContent);

    const coverUrl = input.coverUrl?.trim() || '';
    if (coverUrl.startsWith('data:') && coverUrl.length > 120_000) {
      throw new Error('Cover image is too large. Please pick a smaller image or use an image link.');
    }

    const pubDoc: Publication & { accountId: string } = {
      id: pubId,
      orgId: input.orgId,
      accountId: uid,
      slug,
      title,
      deck,
      format: formatValue,
      ...(customLabel && !isBuiltIn ? { customTypeLabel: customLabel } : {}),
      categoryId: 'general',
      categoryName: customLabel && !isBuiltIn
        ? customLabel
        : DEFAULT_WRITING_TYPES.find((t) => t.value === formatValue)?.label || 'Writing',
      language: input.language,
      textDirection,
      ...(coverUrl ? { coverUrl } : {}),
      ...(input.externalUrl?.trim() ? { externalUrl: input.externalUrl.trim().slice(0, 500) } : {}),
      readTimeMin,
      authorIds: [],
      authorDisplayNames: [authorName],
      status: 'published',
      featuredTier: input.existing?.featuredTier || 'standard',
      publishedAt:
        input.publishedAt && !Number.isNaN(new Date(input.publishedAt).getTime())
          ? input.publishedAt
          : input.existing?.publishedAt || now,
      viewsCount: Math.max(0, Math.round(Number(input.existing?.viewsCount) || 0)),
      appreciationsCount: Math.max(0, Math.round(Number(input.existing?.appreciationsCount) || 0)),
      keywords: Array.isArray(input.existing?.keywords) ? input.existing!.keywords.slice(0, 15) : [],
      createdAt: input.existing?.createdAt || now,
      updatedAt: now,
    };

    const bodyDoc: PublicationBody & { accountId: string } = {
      publicationId: pubId,
      orgId: input.orgId,
      accountId: uid,
      markdownContent,
      footnotes: [],
      pullQuotes: [],
      figureCaptions: [],
      updatedAt: now,
    };

    let nextCustomTypes = existingCustomTypes;
    if (customLabel && !isBuiltIn) {
      nextCustomTypes = await this.saveCustomType(input.orgId, customLabel, existingCustomTypes);
    }

    try {
      await setDoc(doc(db, 'publications', pubId), cleanFirestorePayload(pubDoc));
    } catch (err) {
      handlePubFirestoreError(err, PubOperationType.WRITE, `publications/${pubId}`);
    }

    try {
      await setDoc(doc(db, 'publication_bodies', pubId), cleanFirestorePayload(bodyDoc));
    } catch (err) {
      handlePubFirestoreError(err, PubOperationType.WRITE, `publication_bodies/${pubId}`);
    }

    return { publication: pubDoc, body: bodyDoc, customTypes: nextCustomTypes };
  },

  async deleteWriting(pub: Publication): Promise<void> {
    if (pub.accountId && VALID_ID_RE.test(pub.id)) {
      try {
        await deleteDoc(doc(db, 'publications', pub.id));
        await deleteDoc(doc(db, 'publication_bodies', pub.id)).catch(() => {});
        return;
      } catch (err) {
        handlePubFirestoreError(err, PubOperationType.DELETE, `publications/${pub.id}`);
      }
    }

    const res = await fetch(
      `/api/publications/${encodeURIComponent(pub.id)}?orgId=${encodeURIComponent(pub.orgId)}`,
      { method: 'DELETE' }
    );
    if (!res.ok) {
      throw new Error('Could not delete this writing.');
    }
  },

  async toggleLike(pub: Publication, likedNow: boolean): Promise<number> {
    const delta = likedNow ? 1 : -1;
    const optimistic = Math.max(0, (Number(pub.appreciationsCount) || 0) + delta);

    if (pub.accountId && VALID_ID_RE.test(pub.id)) {
      try {
        const ref = doc(db, 'publications', pub.id);
        await updateDoc(ref, { appreciationsCount: increment(delta) });
        setLikedPublicationId(pub.id, likedNow);
        const snap = await getDoc(ref).catch(() => null);
        if (snap && snap.exists()) {
          const serverCount = Number(snap.data()?.appreciationsCount);
          if (Number.isFinite(serverCount)) return Math.max(0, serverCount);
        }
        return optimistic;
      } catch (err) {
        handlePubFirestoreError(err, PubOperationType.UPDATE, `publications/${pub.id}`);
      }
    }

    // Legacy API-only fallback
    if (likedNow) {
      const res = await fetch('/api/pub-interactions/appreciate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ publicationId: pub.id }),
      });
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        setLikedPublicationId(pub.id, true);
        return typeof data?.appreciationsCount === 'number' ? data.appreciationsCount : optimistic;
      }
    }
    setLikedPublicationId(pub.id, likedNow);
    return optimistic;
  },

  async recordView(pub: Publication): Promise<void> {
    if (typeof window !== 'undefined') {
      try {
        const key = 'mnz_viewed_pubs_v1';
        const raw = window.sessionStorage.getItem(key);
        const list: string[] = raw ? JSON.parse(raw) : [];
        if (Array.isArray(list) && list.includes(pub.id)) {
          return;
        }
        const next = Array.isArray(list) ? [...list.slice(-99), pub.id] : [pub.id];
        window.sessionStorage.setItem(key, JSON.stringify(next));
      } catch {
        // continue if sessionStorage is unavailable
      }
    }
    if (pub.accountId && VALID_ID_RE.test(pub.id)) {
      try {
        await updateDoc(doc(db, 'publications', pub.id), { viewsCount: increment(1) });
      } catch {
        // non-fatal view counter
      }
      return;
    }
    fetch('/api/pub-interactions/view', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ publicationId: pub.id }),
    }).catch(() => {});
  },

  async fetchComments(pub: Publication): Promise<PublicationComment[]> {
    const out: PublicationComment[] = [];
    if (pub.accountId && VALID_ID_RE.test(pub.id)) {
      try {
        const q = query(
          collection(db, 'pub_comments'),
          where('publicationId', '==', pub.id),
          where('status', '==', 'approved'),
          limit(50)
        );
        const snap = await getDocs(q);
        for (const d of snap.docs) {
          out.push({ ...(d.data() as PublicationComment), id: d.id });
        }
        return out.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
      } catch (err) {
        console.warn('Firestore comments read notice:', err);
      }
    }

    try {
      const res = await fetch(
        `/api/pub-interactions/comments?publicationId=${encodeURIComponent(pub.id)}`
      );
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) return data as PublicationComment[];
      }
    } catch {
      // ignore
    }
    return out;
  },

  async addComment(
    pub: Publication,
    authorName: string,
    bodyText: string
  ): Promise<PublicationComment> {
    const cleanName = authorName.trim().slice(0, 80);
    const cleanBody = bodyText.trim().slice(0, 1000);
    if (!cleanName) throw new Error('Please enter your name.');
    if (!cleanBody) throw new Error('Please write a comment.');

    const now = new Date().toISOString();
    const commentId = makeDocId('pcmt');

    if (pub.accountId && VALID_ID_RE.test(pub.id)) {
      const commentDoc = {
        id: commentId,
        orgId: pub.orgId,
        publicationId: pub.id,
        accountId: pub.accountId,
        authorName: cleanName,
        body: cleanBody,
        status: 'approved' as const,
        createdAt: now,
      };
      try {
        await setDoc(doc(db, 'pub_comments', commentId), commentDoc);
        return commentDoc;
      } catch (err) {
        handlePubFirestoreError(err, PubOperationType.CREATE, `pub_comments/${commentId}`);
      }
    }

    const res = await fetch('/api/pub-interactions/comments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        publicationId: pub.id,
        orgId: pub.orgId,
        authorName: cleanName,
        body: cleanBody,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.error || 'Could not post comment.');
    return (data?.comment || {
      id: commentId,
      orgId: pub.orgId,
      publicationId: pub.id,
      authorName: cleanName,
      body: cleanBody,
      status: 'approved',
      createdAt: now,
    }) as PublicationComment;
  },

  async deleteComment(comment: PublicationComment): Promise<void> {
    if (comment.accountId && VALID_ID_RE.test(comment.id)) {
      try {
        await deleteDoc(doc(db, 'pub_comments', comment.id));
        return;
      } catch (err) {
        handlePubFirestoreError(err, PubOperationType.DELETE, `pub_comments/${comment.id}`);
      }
    }
    const res = await fetch(`/api/pub-comments/${encodeURIComponent(comment.id)}`, {
      method: 'DELETE',
    });
    if (!res.ok) throw new Error('Could not remove comment.');
  },
};
