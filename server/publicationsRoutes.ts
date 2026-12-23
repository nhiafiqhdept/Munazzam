import express, { Request, Response } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import multer from 'multer';

interface RegisterPublicationsDeps {
  readDB: () => any;
  writeDB: (db: any) => void;
  uploadsDir: string;
}

// Simple in-memory rate limiter for public endpoints
const rateLimitBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const bucket = rateLimitBuckets.get(key);
  if (!bucket || now > bucket.resetAt) {
    rateLimitBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (bucket.count >= maxRequests) return false;
  bucket.count += 1;
  return true;
}

function hashToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
}

function slugify(title: string): string {
  const base = String(title || 'publication')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 64);
  return base || `pub-${Date.now()}`;
}

function escapeXml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function recomputePubStats(db: any, orgId: string) {
  const pubs = (db.publications || []).filter((p: any) => p.orgId === orgId);
  const published = pubs.filter((p: any) => p.status === 'published');
  const outreach = (db.pub_outreach || []).filter(
    (c: any) => c.orgId === orgId && c.status === 'published'
  );
  const existing = (db.pub_stats || []).find((s: any) => s.orgId === orgId);

  const stats = {
    orgId,
    publishedTotal: published.length,
    outreachTotal: outreach.length,
    beneficiariesTotal: outreach.reduce((sum: number, c: any) => sum + (Number(c.beneficiariesCount) || 0), 0),
    totalReads: published.reduce((sum: number, p: any) => sum + (Number(p.viewsCount) || 0), 0),
    totalAppreciations: published.reduce((sum: number, p: any) => sum + (Number(p.appreciationsCount) || 0), 0),
    monthlyReadsMap: existing?.monthlyReadsMap || {},
    updatedAt: new Date().toISOString(),
  };

  if (!Array.isArray(db.pub_stats)) db.pub_stats = [];
  const idx = db.pub_stats.findIndex((s: any) => s.orgId === orgId);
  if (idx >= 0) db.pub_stats[idx] = stats;
  else db.pub_stats.push(stats);
  return stats;
}

function appendAudit(db: any, orgId: string, entityType: string, entityId: string, action: string, details: string, actorName = 'Admin') {
  if (!Array.isArray(db.pub_audit_logs)) db.pub_audit_logs = [];
  db.pub_audit_logs.unshift({
    id: makeId('paud'),
    orgId,
    entityType,
    entityId,
    action,
    details,
    actorName,
    timestamp: new Date().toISOString(),
  });
  if (db.pub_audit_logs.length > 500) {
    db.pub_audit_logs = db.pub_audit_logs.slice(0, 500);
  }
}

export function registerPublicationsRoutes(app: express.Express, deps: RegisterPublicationsDeps) {
  const { readDB, writeDB, uploadsDir } = deps;

  // Hardened upload handler for publications (MIME allowlist + size caps + safe filenames)
  const ALLOWED_MIMES = new Set([
    'image/jpeg',
    'image/png',
    'image/webp',
    'application/pdf',
    'audio/mpeg',
    'audio/mp4',
    'audio/x-m4a',
    'video/mp4',
  ]);

  const pubUpload = multer({
    storage: multer.diskStorage({
      destination: (_req, _file, cb) => cb(null, uploadsDir),
      filename: (_req, file, cb) => {
        const ext = path.extname(file.originalname || '').toLowerCase().replace(/[^a-z0-9.]/g, '');
        const safeExt = ext && ext.length <= 6 ? ext : '.bin';
        cb(null, `pub-${Date.now()}-${crypto.randomBytes(5).toString('hex')}${safeExt}`);
      },
    }),
    limits: { fileSize: 25 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
      if (ALLOWED_MIMES.has(file.mimetype)) cb(null, true);
      else cb(new Error('Unsupported file type. Allowed: JPG, PNG, WebP, PDF, MP3, MP4.'));
    },
  });

  const ensurePubArrays = (db: any) => {
    const keys = [
      'publications',
      'publication_bodies',
      'pub_revisions',
      'pub_issues',
      'pub_categories',
      'pub_cfps',
      'pub_authors',
      'pub_author_private',
      'pub_review_tokens',
      'pub_outreach',
      'pub_comments',
      'pub_stats',
      'pub_audit_logs',
      'pub_settings',
    ];
    for (const k of keys) {
      if (!Array.isArray(db[k])) db[k] = [];
    }
    return db;
  };

  // ==================== MEDIA UPLOAD (PUBLICATIONS) ====================
  app.post('/api/publications/upload', pubUpload.single('file') as any, async (req: Request, res: Response) => {
    try {
      if (!req.file) return res.status(400).json({ error: 'No file uploaded.' });

      let finalFilename = req.file.filename;
      // Optional sharp optimization & EXIF stripping for images
      if (req.file.mimetype.startsWith('image/')) {
        try {
          const sharpMod = await import('sharp');
          const sharp = sharpMod.default || (sharpMod as any);
          const inputPath = req.file.path;
          const outName = `pub-${Date.now()}-${crypto.randomBytes(5).toString('hex')}.webp`;
          const outPath = path.join(uploadsDir, outName);
          await sharp(inputPath)
            .rotate() // auto-orient then strip metadata
            .resize({ width: 1600, withoutEnlargement: true })
            .webp({ quality: 82 })
            .toFile(outPath);
          try {
            fs.unlinkSync(inputPath);
          } catch {}
          finalFilename = outName;
        } catch {
          // Graceful fallback to original uploaded image if sharp is unavailable
        }
      }

      return res.json({ url: `/uploads/${finalFilename}`, mimeType: req.file.mimetype, size: req.file.size });
    } catch (err: any) {
      return res.status(400).json({ error: err?.message || 'Upload failed.' });
    }
  });

  // ==================== FULL SNAPSHOT / BOOTSTRAP FOR ORG ====================
  app.get('/api/publications/workspace', (req: Request, res: Response) => {
    try {
      const orgId = String(req.query.orgId || '');
      if (!orgId) return res.status(400).json({ error: 'orgId is required' });
      const db = ensurePubArrays(readDB());
      const includePrivate = req.query.mode !== 'public';

      const pubs = db.publications
        .filter((p: any) => p.orgId === orgId && (includePrivate || p.status === 'published'))
        .sort((a: any, b: any) => new Date(b.publishedAt || b.createdAt).getTime() - new Date(a.publishedAt || a.createdAt).getTime());

      const issues = db.pub_issues
        .filter((i: any) => i.orgId === orgId && (includePrivate || i.status === 'published'))
        .sort((a: any, b: any) => new Date(b.releaseDate || b.createdAt).getTime() - new Date(a.releaseDate || a.createdAt).getTime());

      const categories = db.pub_categories
        .filter((c: any) => c.orgId === orgId)
        .sort((a: any, b: any) => (a.displayOrder || 0) - (b.displayOrder || 0));

      const cfps = db.pub_cfps
        .filter((c: any) => c.orgId === orgId && (includePrivate || c.status === 'open'))
        .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

      const authors = db.pub_authors.filter((a: any) => a.orgId === orgId);

      const outreach = db.pub_outreach
        .filter((o: any) => o.orgId === orgId && (includePrivate || o.status === 'published'))
        .sort((a: any, b: any) => new Date(b.dateStart || b.createdAt).getTime() - new Date(a.dateStart || a.createdAt).getTime());

      const stats = recomputePubStats(db, orgId);
      const settings = db.pub_settings.find((s: any) => s.orgId === orgId) || {
        orgId,
        openSubmissionsEnabled: true,
        commentsEnabled: false,
        autoAwardPointsDefault: true,
        updatedAt: new Date().toISOString(),
      };

      const response: any = {
        publications: pubs,
        issues,
        categories,
        cfps,
        authors,
        outreach,
        stats,
        settings,
      };

      if (includePrivate) {
        response.comments = db.pub_comments
          .filter((c: any) => c.orgId === orgId)
          .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        response.tokens = db.pub_review_tokens
          .filter((t: any) => t.orgId === orgId)
          .map(({ tokenHash, ...safe }: any) => safe)
          .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        response.auditLogs = db.pub_audit_logs
          .filter((l: any) => l.orgId === orgId)
          .slice(0, 100);
        response.authorPrivate = db.pub_author_private.filter((ap: any) => ap.orgId === orgId);
      }

      return res.json(response);
    } catch (err: any) {
      console.error('[PUBLICATIONS WORKSPACE ERROR]', err);
      return res.status(500).json({ error: err?.message || 'Failed to load publications workspace.' });
    }
  });

  // ==================== PUBLICATIONS CRUD ====================
  app.get('/api/publications', (req: Request, res: Response) => {
    const orgId = String(req.query.orgId || '');
    const db = ensurePubArrays(readDB());
    const items = orgId ? db.publications.filter((p: any) => p.orgId === orgId) : db.publications;
    res.json(items.sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
  });

  app.get('/api/publications/:id/body', (req: Request, res: Response) => {
    const db = ensurePubArrays(readDB());
    const body = db.publication_bodies.find((b: any) => b.publicationId === req.params.id);
    if (!body) {
      return res.json({
        publicationId: req.params.id,
        markdownContent: '',
        footnotes: [],
        pullQuotes: [],
        figureCaptions: [],
      });
    }
    const pub = db.publications.find((p: any) => p.id === req.params.id);
    const isPublic = req.query.mode === 'public';
    if (isPublic) {
      if (!pub || pub.status !== 'published') return res.status(404).json({ error: 'Not found' });
      const { editorNotes, checklistState, ...publicBody } = body;
      return res.json(publicBody);
    }
    return res.json(body);
  });

  app.get('/api/publications/:id/revisions', (req: Request, res: Response) => {
    const db = ensurePubArrays(readDB());
    const revs = db.pub_revisions
      .filter((r: any) => r.publicationId === req.params.id)
      .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    res.json(revs);
  });

  app.post('/api/publications', (req: Request, res: Response) => {
    const db = ensurePubArrays(readDB());
    const { publication, body, actorName = 'Admin', actorRole = 'Editorial Board' } = req.body || {};
    if (!publication?.orgId || !publication?.title) {
      return res.status(400).json({ error: 'orgId and title are required.' });
    }

    const now = new Date().toISOString();
    const id = publication.id || makeId('pub');
    const year = new Date().getFullYear();
    const orgPubsCount = db.publications.filter((p: any) => p.orgId === publication.orgId && p.accessionId).length;
    const isPublishing = publication.status === 'published';

    const newPub = {
      ...publication,
      id,
      slug: publication.slug || `${slugify(publication.title)}-${id.slice(-4)}`,
      accessionId: publication.accessionId || (isPublishing ? `MNZ-${year}-PUB-${String(orgPubsCount + 1).padStart(3, '0')}` : undefined),
      trackingCode: publication.trackingCode || `SUB-${year}-${String(Math.floor(100 + Math.random() * 900))}`,
      viewsCount: Number(publication.viewsCount) || 0,
      appreciationsCount: Number(publication.appreciationsCount) || 0,
      keywords: Array.isArray(publication.keywords) ? publication.keywords.slice(0, 15) : [],
      publishedAt: isPublishing ? (publication.publishedAt || now) : publication.publishedAt,
      createdAt: publication.createdAt || now,
      updatedAt: now,
    };

    const existingIdx = db.publications.findIndex((p: any) => p.id === id);
    if (existingIdx >= 0) db.publications[existingIdx] = newPub;
    else db.publications.unshift(newPub);

    if (body) {
      const bodyRec = {
        ...body,
        publicationId: id,
        orgId: newPub.orgId,
        markdownContent: String(body.markdownContent || '').slice(0, 200000),
        footnotes: Array.isArray(body.footnotes) ? body.footnotes : [],
        pullQuotes: Array.isArray(body.pullQuotes) ? body.pullQuotes : [],
        figureCaptions: Array.isArray(body.figureCaptions) ? body.figureCaptions : [],
        updatedAt: now,
      };
      const bIdx = db.publication_bodies.findIndex((b: any) => b.publicationId === id);
      if (bIdx >= 0) db.publication_bodies[bIdx] = bodyRec;
      else db.publication_bodies.push(bodyRec);
    }

    db.pub_revisions.unshift({
      id: makeId('prev'),
      publicationId: id,
      orgId: newPub.orgId,
      status: newPub.status,
      action: existingIdx >= 0 ? 'Updated publication' : isPublishing ? 'Created & published' : 'Created draft/submission',
      actorName,
      actorRole,
      createdAt: now,
    });

    if (newPub.cfpId && existingIdx < 0) {
      const cfp = db.pub_cfps.find((c: any) => c.id === newPub.cfpId);
      if (cfp) cfp.submissionCount = (cfp.submissionCount || 0) + 1;
    }

    if (newPub.featuredTier === 'lead') {
      db.publications.forEach((p: any) => {
        if (p.orgId === newPub.orgId && p.id !== id && p.featuredTier === 'lead') {
          p.featuredTier = 'featured';
        }
      });
    }

    recomputePubStats(db, newPub.orgId);
    appendAudit(db, newPub.orgId, 'publication', id, isPublishing ? 'Published' : 'Saved', `"${newPub.title}" (${newPub.status})`, actorName);
    writeDB(db);
    return res.status(201).json({ publication: newPub, body });
  });

  app.put('/api/publications/:id', (req: Request, res: Response) => {
    const db = ensurePubArrays(readDB());
    const idx = db.publications.findIndex((p: any) => p.id === req.params.id);
    if (idx < 0) return res.status(404).json({ error: 'Publication not found' });

    const prev = db.publications[idx];
    const { publication, body, actionNote, feedback, actorName = 'Admin', actorRole = 'Editorial Board' } = req.body || {};
    const now = new Date().toISOString();
    const nextStatus = publication?.status || prev.status;
    const isNewlyPublished = nextStatus === 'published' && !prev.accessionId;
    const year = new Date().getFullYear();
    const orgPubsCount = db.publications.filter((p: any) => p.orgId === prev.orgId && p.accessionId).length;

    const updated = {
      ...prev,
      ...publication,
      id: prev.id,
      orgId: prev.orgId,
      accessionId:
        publication?.accessionId ||
        prev.accessionId ||
        (isNewlyPublished ? `MNZ-${year}-PUB-${String(orgPubsCount + 1).padStart(3, '0')}` : undefined),
      publishedAt: nextStatus === 'published' ? (publication?.publishedAt || prev.publishedAt || now) : prev.publishedAt,
      updatedAt: now,
    };

    if (updated.featuredTier === 'lead') {
      db.publications.forEach((p: any) => {
        if (p.orgId === updated.orgId && p.id !== updated.id && p.featuredTier === 'lead') {
          p.featuredTier = 'featured';
        }
      });
    }

    db.publications[idx] = updated;

    if (body) {
      const bIdx = db.publication_bodies.findIndex((b: any) => b.publicationId === prev.id);
      const prevBody = bIdx >= 0 ? db.publication_bodies[bIdx] : { publicationId: prev.id, orgId: prev.orgId };
      const mergedBody = {
        ...prevBody,
        ...body,
        publicationId: prev.id,
        orgId: prev.orgId,
        markdownContent:
          body.markdownContent !== undefined
            ? String(body.markdownContent).slice(0, 200000)
            : prevBody.markdownContent || '',
        updatedAt: now,
      };
      if (bIdx >= 0) db.publication_bodies[bIdx] = mergedBody;
      else db.publication_bodies.push(mergedBody);
    }

    if (actionNote || feedback || nextStatus !== prev.status) {
      db.pub_revisions.unshift({
        id: makeId('prev'),
        publicationId: prev.id,
        orgId: prev.orgId,
        status: nextStatus,
        action: actionNote || `Status changed to ${nextStatus}`,
        actorName,
        actorRole,
        feedback,
        createdAt: now,
      });
      appendAudit(db, prev.orgId, 'publication', prev.id, actionNote || 'Updated', `"${updated.title}" → ${nextStatus}${feedback ? ` — ${feedback}` : ''}`, actorName);
    }

    // Update author publishedCount
    if (nextStatus === 'published' && prev.status !== 'published' && Array.isArray(updated.authorIds)) {
      updated.authorIds.forEach((aid: string) => {
        const author = db.pub_authors.find((a: any) => a.id === aid);
        if (author) author.publishedCount = (author.publishedCount || 0) + 1;
      });
    }

    recomputePubStats(db, updated.orgId);
    writeDB(db);
    return res.json({ publication: updated });
  });

  app.delete('/api/publications/:id', (req: Request, res: Response) => {
    const db = ensurePubArrays(readDB());
    const pub = db.publications.find((p: any) => p.id === req.params.id);
    if (!pub) return res.status(404).json({ error: 'Not found' });
    db.publications = db.publications.filter((p: any) => p.id !== req.params.id);
    db.publication_bodies = db.publication_bodies.filter((b: any) => b.publicationId !== req.params.id);
    db.pub_revisions = db.pub_revisions.filter((r: any) => r.publicationId !== req.params.id);
    db.pub_comments = db.pub_comments.filter((c: any) => c.publicationId !== req.params.id);
    recomputePubStats(db, pub.orgId);
    appendAudit(db, pub.orgId, 'publication', pub.id, 'Deleted', `"${pub.title}"`);
    writeDB(db);
    return res.json({ success: true });
  });

  // ==================== PUBLIC READING API, RSS & OPENGRAPH ====================
  app.get('/api/public/publications/rss.xml', (req: Request, res: Response) => {
    const orgId = String(req.query.orgId || '');
    const db = ensurePubArrays(readDB());
    const org = db.organizations.find((o: any) => o.id === orgId);
    const items = db.publications
      .filter((p: any) => (!orgId || p.orgId === orgId) && p.status === 'published')
      .sort((a: any, b: any) => new Date(b.publishedAt || b.createdAt).getTime() - new Date(a.publishedAt || a.createdAt).getTime())
      .slice(0, 30);

    const origin = `${req.protocol}://${req.get('host')}`;
    const rss = `<?xml version="1.0" encoding="UTF-8" ?>
<rss version="2.0">
  <channel>
    <title>${escapeXml(org?.name || 'Munazzam')} — Publications &amp; Outreach</title>
    <link>${escapeXml(origin)}</link>
    <description>${escapeXml(org?.tagline || 'Institutional digital magazine, research archive, and outreach reports.')}</description>
    ${items
      .map(
        (p: any) => `
    <item>
      <title>${escapeXml(p.title)}</title>
      <link>${escapeXml(`${origin}/public/publication/${p.slug}`)}</link>
      <guid>${escapeXml(p.accessionId || p.id)}</guid>
      <pubDate>${new Date(p.publishedAt || p.createdAt).toUTCString()}</pubDate>
      <description>${escapeXml(p.deck || '')}</description>
    </item>`
      )
      .join('')}
  </channel>
</rss>`;
    res.setHeader('Content-Type', 'application/rss+xml; charset=utf-8');
    res.send(rss);
  });

  app.get('/api/public/publications/:slugOrId', (req: Request, res: Response) => {
    const db = ensurePubArrays(readDB());
    const key = req.params.slugOrId;
    const pub = db.publications.find((p: any) => (p.slug === key || p.id === key) && p.status === 'published');
    if (!pub) return res.status(404).json({ error: 'Publication not found.' });
    const body = db.publication_bodies.find((b: any) => b.publicationId === pub.id) || {
      publicationId: pub.id,
      markdownContent: '',
      footnotes: [],
      pullQuotes: [],
      figureCaptions: [],
    };
    const { editorNotes, checklistState, ...publicBody } = body;
    const authors = db.pub_authors.filter((a: any) => pub.authorIds?.includes(a.id));
    return res.json({ publication: pub, body: publicBody, authors });
  });

  // Independent Public Reading Arena bootstrap (no passkey, no access to other sections)
  app.get('/api/public/reading-arena/:orgId', (req: Request, res: Response) => {
    const orgId = String(req.params.orgId || '').trim();
    if (!orgId) return res.status(400).json({ error: 'orgId is required.' });
    const db = ensurePubArrays(readDB());

    const foundOrg = Array.isArray(db.organizations)
      ? db.organizations.find((o: any) => o.id === orgId)
      : null;

    const pubs = db.publications
      .filter((p: any) => p.orgId === orgId && p.status === 'published')
      .sort(
        (a: any, b: any) =>
          new Date(b.publishedAt || b.createdAt).getTime() -
          new Date(a.publishedAt || a.createdAt).getTime()
      );

    const issues = db.pub_issues
      .filter((i: any) => i.orgId === orgId && i.status === 'published')
      .sort(
        (a: any, b: any) =>
          new Date(b.releaseDate || b.createdAt).getTime() -
          new Date(a.releaseDate || a.createdAt).getTime()
      );

    const categories = db.pub_categories
      .filter((c: any) => c.orgId === orgId && c.active !== false)
      .sort((a: any, b: any) => (a.displayOrder || 0) - (b.displayOrder || 0));

    const cfps = db.pub_cfps
      .filter((c: any) => c.orgId === orgId && c.status === 'open')
      .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const authors = db.pub_authors
      .filter((a: any) => a.orgId === orgId)
      .map(({ email, phone, ...safe }: any) => safe);

    const outreach = db.pub_outreach
      .filter((o: any) => o.orgId === orgId && o.status === 'published')
      .sort(
        (a: any, b: any) =>
          new Date(b.dateStart || b.createdAt).getTime() -
          new Date(a.dateStart || a.createdAt).getTime()
      );

    const rawSettings = db.pub_settings.find((s: any) => s.orgId === orgId);
    const hasAnyData =
      Boolean(foundOrg) ||
      pubs.length > 0 ||
      issues.length > 0 ||
      outreach.length > 0 ||
      categories.length > 0 ||
      Boolean(rawSettings);

    if (!hasAnyData) {
      return res.status(404).json({ error: 'Reading Arena not found for this organization.' });
    }

    const org = {
      id: orgId,
      name: foundOrg?.name || rawSettings?.orgName || 'Publications Reading Arena',
      college_name: foundOrg?.college_name || rawSettings?.collegeName || '',
      academic_year: foundOrg?.academic_year || '',
      logo: foundOrg?.logo || undefined,
    };

    const settings = {
      orgId,
      openSubmissionsEnabled: rawSettings?.openSubmissionsEnabled ?? true,
      commentsEnabled: rawSettings?.commentsEnabled ?? false,
      autoAwardPointsDefault: false,
      ...(rawSettings?.heroEyebrow ? { heroEyebrow: rawSettings.heroEyebrow } : {}),
      ...(rawSettings?.heroTitle ? { heroTitle: rawSettings.heroTitle } : {}),
      ...(rawSettings?.heroSubtitle ? { heroSubtitle: rawSettings.heroSubtitle } : {}),
      ...(Array.isArray(rawSettings?.enabledFormats) ? { enabledFormats: rawSettings.enabledFormats } : {}),
      ...(rawSettings?.sectionConfig ? { sectionConfig: rawSettings.sectionConfig } : {}),
      ...(Array.isArray(rawSettings?.customSections) ? { customSections: rawSettings.customSections } : {}),
      updatedAt: rawSettings?.updatedAt || new Date().toISOString(),
    };

    return res.json({
      org,
      publications: pubs,
      issues,
      categories,
      cfps,
      authors,
      outreach,
      stats: recomputePubStats(db, orgId),
      settings,
    });
  });

  // Dynamic OpenGraph HTML preview wrapper for WhatsApp / Telegram / LinkedIn sharing
  app.get('/public/publication/:slug', (req: Request, res: Response) => {
    const db = ensurePubArrays(readDB());
    const pub = db.publications.find((p: any) => (p.slug === req.params.slug || p.id === req.params.slug) && p.status === 'published');
    const title = pub ? `${pub.title} — Munazzam Publications` : 'Munazzam Publications';
    const desc = pub?.deck || 'Read articles, stories, writings, diaries, research papers, and outreach reports.';
    const cover = pub?.coverUrl || '/pwa-512x512.png';
    const redirectTarget = pub
      ? `/?reading_arena=${encodeURIComponent(pub.orgId)}&pub=${encodeURIComponent(pub.slug || pub.id)}`
      : `/`;

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(desc)}" />
  <meta property="og:title" content="${escapeHtml(title)}" />
  <meta property="og:description" content="${escapeHtml(desc)}" />
  <meta property="og:image" content="${escapeHtml(cover)}" />
  <meta property="og:type" content="article" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta http-equiv="refresh" content="0;url=${escapeHtml(redirectTarget)}" />
</head>
<body style="font-family:Georgia,serif;padding:2rem;text-align:center;color:#0f172a;">
  <p>Opening <strong>${escapeHtml(pub?.title || 'Munazzam Publications')}</strong>…</p>
  <p><a href="${escapeHtml(redirectTarget)}">Continue to Reader</a></p>
</body>
</html>`);
  });

  // ==================== OPEN CONTRIBUTOR SUBMISSION PORTAL ====================
  app.post('/api/public/publications/submit', (req: Request, res: Response) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(`pub_submit_${ip}`, 15, 10 * 60 * 1000)) {
      return res.status(429).json({ error: 'Too many submissions. Please wait a few minutes and try again.' });
    }
    const db = ensurePubArrays(readDB());
    const {
      orgId,
      portalToken,
      title,
      deck,
      format = 'article',
      studentAge,
      studentAgeGroup,
      categoryId = 'general',
      categoryName,
      language = 'English',
      textDirection = 'ltr',
      markdownContent = '',
      coverUrl,
      coverCaption,
      pdfUrl,
      mediaUrl,
      externalUrl,
      sourceName,
      authorName,
      authorEmail,
      authorDepartment,
      isAnonymousReview = false,
      cfpId,
      programId,
      subWingId,
      subOrgId,
      keywords = [],
      footnotes = [],
      citationsMeta,
      declarationAccepted,
    } = req.body || {};

    if (!orgId || !title || !String(title).trim()) {
      return res.status(400).json({ error: 'Organization and title are required.' });
    }
    if (!declarationAccepted) {
      return res.status(400).json({ error: 'Please accept the originality and media permissions declaration.' });
    }

    // Validate portal settings or token
    const settings = db.pub_settings.find((s: any) => s.orgId === orgId);
    if (settings && settings.openSubmissionsEnabled === false && !portalToken) {
      return res.status(403).json({ error: 'Open submissions are currently paused. Please use an invite link.' });
    }
    if (portalToken) {
      const tokenHash = hashToken(String(portalToken));
      const tRec = db.pub_review_tokens.find((t: any) => t.tokenHash === tokenHash && t.scope === 'contributor_portal' && !t.revoked);
      if (!tRec || (tRec.expiresAt && new Date(tRec.expiresAt).getTime() < Date.now())) {
        return res.status(403).json({ error: 'Contributor portal link is invalid or expired.' });
      }
      tRec.usedCount = (tRec.usedCount || 0) + 1;
    }

    const now = new Date().toISOString();
    const id = makeId('pub');
    const year = new Date().getFullYear();
    const trackingCode = `SUB-${year}-${String(Math.floor(100 + Math.random() * 900))}`;
    const wordCount = String(markdownContent).split(/\s+/).filter(Boolean).length;

    // Create public-safe author + isolated private PII record
    const displayName = String(authorName || 'Student Contributor').trim().slice(0, 120);
    let author = db.pub_authors.find(
      (a: any) => a.orgId === orgId && a.displayName.toLowerCase() === displayName.toLowerCase()
    );
    if (!author) {
      author = {
        id: makeId('pauth'),
        orgId,
        displayName,
        role: 'Student Contributor',
        departmentOrClass: String(authorDepartment || '').slice(0, 120),
        publishedCount: 0,
        totalViews: 0,
        createdAt: now,
        updatedAt: now,
      };
      db.pub_authors.push(author);
    }
    if (authorEmail) {
      const privIdx = db.pub_author_private.findIndex((ap: any) => ap.authorId === author.id);
      const priv = { authorId: author.id, orgId, email: String(authorEmail).slice(0, 200), updatedAt: now };
      if (privIdx >= 0) db.pub_author_private[privIdx] = priv;
      else db.pub_author_private.push(priv);
    }

    const newPub = {
      id,
      orgId,
      trackingCode,
      slug: `${slugify(title)}-${id.slice(-4)}`,
      title: String(title).trim().slice(0, 240),
      deck: String(deck || '').trim().slice(0, 600),
      format,
      ...(typeof Number(studentAge) === 'number' && Number(studentAge) >= 10 && Number(studentAge) <= 20
        ? {
            studentAge: Math.round(Number(studentAge)),
            studentAgeGroup:
              studentAgeGroup ||
              (Number(studentAge) <= 12
                ? '10-12'
                : Number(studentAge) <= 15
                ? '13-15'
                : Number(studentAge) <= 18
                ? '16-18'
                : '19-20'),
          }
        : studentAgeGroup && ['10-12', '13-15', '16-18', '19-20'].includes(String(studentAgeGroup))
        ? { studentAgeGroup: String(studentAgeGroup) }
        : {}),
      categoryId,
      categoryName,
      language,
      textDirection,
      coverUrl,
      coverCaption,
      pdfUrl,
      mediaUrl,
      externalUrl,
      sourceName,
      readTimeMin: Math.max(1, Math.round(wordCount / 200)),
      authorIds: [author.id],
      authorDisplayNames: [displayName],
      isAnonymousReview: Boolean(isAnonymousReview),
      status: 'submitted',
      featuredTier: 'standard',
      cfpId,
      programId,
      subWingId,
      subOrgId,
      viewsCount: 0,
      appreciationsCount: 0,
      keywords: Array.isArray(keywords) ? keywords.slice(0, 15) : [],
      createdAt: now,
      updatedAt: now,
    };

    const newBody = {
      publicationId: id,
      orgId,
      markdownContent: String(markdownContent).slice(0, 200000),
      footnotes: Array.isArray(footnotes) ? footnotes : [],
      pullQuotes: [],
      figureCaptions: [],
      citationsMeta,
      declarationAcceptedAt: now,
      updatedAt: now,
    };

    db.publications.unshift(newPub);
    db.publication_bodies.push(newBody);
    db.pub_revisions.unshift({
      id: makeId('prev'),
      publicationId: id,
      orgId,
      status: 'submitted',
      action: 'Submitted via Contributor Studio',
      actorName: displayName,
      actorRole: 'Contributor',
      createdAt: now,
    });

    if (cfpId) {
      const cfp = db.pub_cfps.find((c: any) => c.id === cfpId);
      if (cfp) cfp.submissionCount = (cfp.submissionCount || 0) + 1;
    }

    appendAudit(db, orgId, 'publication', id, 'Submitted', `"${newPub.title}" (${trackingCode})`, displayName);
    writeDB(db);
    return res.status(201).json({ success: true, trackingCode, id, status: 'submitted' });
  });

  // ==================== FACULTY REVIEW & CONTRIBUTOR PORTAL TOKENS ====================
  app.post('/api/pub-tokens', (req: Request, res: Response) => {
    const db = ensurePubArrays(readDB());
    const { orgId, scope = 'faculty_review', label, targetPublicationId, reviewerName, expiresInDays = 14 } = req.body || {};
    if (!orgId) return res.status(400).json({ error: 'orgId is required.' });

    const prefix = scope === 'contributor_portal' ? 'pub_portal_' : 'prt_';
    const rawToken = `${prefix}${crypto.randomBytes(12).toString('hex')}`;
    const tokenHash = hashToken(rawToken);
    const now = new Date().toISOString();
    const expiresAt = new Date(Date.now() + Number(expiresInDays) * 24 * 60 * 60 * 1000).toISOString();

    const rec = {
      id: makeId('ptok'),
      orgId,
      tokenHash,
      tokenPreview: `${rawToken.slice(0, 12)}…${rawToken.slice(-4)}`,
      rawToken,
      scope,
      label: label || (scope === 'contributor_portal' ? 'Student Contributor Portal Link' : 'Faculty Review Link'),
      targetPublicationId,
      reviewerName,
      expiresAt,
      revoked: false,
      usedCount: 0,
      createdAt: now,
    };

    db.pub_review_tokens.unshift(rec);
    appendAudit(db, orgId, 'token', rec.id, 'Token Created', `${rec.label} (${rec.scope})`);
    writeDB(db);
    const { tokenHash: _hidden, ...safe } = rec;
    return res.status(201).json({ token: safe, rawToken });
  });

  app.put('/api/pub-tokens/:id/revoke', (req: Request, res: Response) => {
    const db = ensurePubArrays(readDB());
    const rec = db.pub_review_tokens.find((t: any) => t.id === req.params.id);
    if (!rec) return res.status(404).json({ error: 'Token not found.' });
    rec.revoked = true;
    appendAudit(db, rec.orgId, 'token', rec.id, 'Token Revoked', rec.label || rec.scope);
    writeDB(db);
    return res.json({ success: true });
  });

  app.get('/api/public/pub-portal/:token', (req: Request, res: Response) => {
    const db = ensurePubArrays(readDB());
    const raw = String(req.params.token || '');
    const tRec = db.pub_review_tokens.find((t: any) => t.tokenHash === hashToken(raw) && t.scope === 'contributor_portal');
    if (!tRec || tRec.revoked || new Date(tRec.expiresAt).getTime() < Date.now()) {
      return res.status(404).json({ error: 'Invalid or expired contributor link.' });
    }
    const org = db.organizations.find((o: any) => o.id === tRec.orgId) || { id: tRec.orgId, name: 'Organization' };
    const categories = db.pub_categories.filter((c: any) => c.orgId === tRec.orgId && c.active !== false);
    const cfps = db.pub_cfps.filter((c: any) => c.orgId === tRec.orgId && c.status === 'open');
    const programs = db.programs.filter((p: any) => p.organization_id === tRec.orgId).map((p: any) => ({ id: p.id, name: p.name, date: p.date }));
    return res.json({ org, categories, cfps, programs, label: tRec.label });
  });

  app.get('/api/public/pub-review/:token', (req: Request, res: Response) => {
    const db = ensurePubArrays(readDB());
    const raw = String(req.params.token || '');
    const tRec = db.pub_review_tokens.find((t: any) => t.tokenHash === hashToken(raw) && t.scope === 'faculty_review');
    if (!tRec || tRec.revoked || new Date(tRec.expiresAt).getTime() < Date.now()) {
      return res.status(404).json({ error: 'Review link is invalid, expired, or revoked.' });
    }
    const pub = db.publications.find((p: any) => p.id === tRec.targetPublicationId);
    if (!pub) return res.status(404).json({ error: 'Target manuscript not found.' });
    const body = db.publication_bodies.find((b: any) => b.publicationId === pub.id);
    const org = db.organizations.find((o: any) => o.id === pub.orgId);

    // Blind peer review: redact student identity when enabled
    const safePub = pub.isAnonymousReview
      ? { ...pub, authorDisplayNames: ['Anonymous Author (Blind Review)'], authorIds: [] }
      : pub;
    const safeBody = body ? { ...body, editorNotes: undefined } : { markdownContent: '', footnotes: [], pullQuotes: [], figureCaptions: [] };

    return res.json({
      publication: safePub,
      body: safeBody,
      org: org ? { name: org.name, college_name: org.college_name, logo: org.logo } : { name: 'Munazzam' },
      reviewerName: tRec.reviewerName || 'Faculty Reviewer',
      expiresAt: tRec.expiresAt,
      lastAction: tRec.lastAction,
    });
  });

  app.post('/api/public/pub-review/:token/action', (req: Request, res: Response) => {
    const db = ensurePubArrays(readDB());
    const raw = String(req.params.token || '');
    const tRec = db.pub_review_tokens.find((t: any) => t.tokenHash === hashToken(raw) && t.scope === 'faculty_review');
    if (!tRec || tRec.revoked || new Date(tRec.expiresAt).getTime() < Date.now()) {
      return res.status(404).json({ error: 'Review link is invalid, expired, or revoked.' });
    }
    const pub = db.publications.find((p: any) => p.id === tRec.targetPublicationId);
    if (!pub) return res.status(404).json({ error: 'Manuscript not found.' });

    const { decision, reviewerName, notes } = req.body || {};
    const statusMap: Record<string, string> = {
      endorse: 'faculty_endorsed',
      revisions: 'changes_required',
      reject: 'rejected',
    };
    const nextStatus = statusMap[String(decision)];
    if (!nextStatus) return res.status(400).json({ error: 'Invalid decision.' });

    const now = new Date().toISOString();
    const actor = String(reviewerName || tRec.reviewerName || 'Faculty Reviewer').slice(0, 120);
    pub.status = nextStatus;
    pub.updatedAt = now;

    tRec.usedCount = (tRec.usedCount || 0) + 1;
    tRec.lastAction = decision;
    tRec.lastActionAt = now;

    db.pub_revisions.unshift({
      id: makeId('prev'),
      publicationId: pub.id,
      orgId: pub.orgId,
      status: nextStatus,
      action: decision === 'endorse' ? 'Faculty Endorsed (External Link)' : decision === 'revisions' ? 'Revisions Recommended (Faculty)' : 'Rejected by Faculty Reviewer',
      actorName: actor,
      actorRole: 'Faculty Reviewer',
      feedback: String(notes || '').slice(0, 5000),
      createdAt: now,
    });

    appendAudit(db, pub.orgId, 'publication', pub.id, `Faculty Review: ${decision}`, `"${pub.title}" — ${notes || 'No notes'}`, actor);
    writeDB(db);
    return res.json({ success: true, status: nextStatus });
  });

  // ==================== RATE-LIMITED READER INTERACTIONS ====================
  app.post('/api/pub-interactions/view', (req: Request, res: Response) => {
    const ip = req.ip || 'unknown';
    const { publicationId } = req.body || {};
    if (!publicationId || !checkRateLimit(`view_${ip}_${publicationId}`, 5, 60 * 1000)) {
      return res.json({ ok: true });
    }
    const db = ensurePubArrays(readDB());
    const pub = db.publications.find((p: any) => p.id === publicationId);
    if (pub) {
      pub.viewsCount = (pub.viewsCount || 0) + 1;
      const stats = recomputePubStats(db, pub.orgId);
      const ym = new Date().toISOString().slice(0, 7);
      stats.monthlyReadsMap[ym] = (stats.monthlyReadsMap[ym] || 0) + 1;
      writeDB(db);
      return res.json({ viewsCount: pub.viewsCount });
    }
    return res.status(404).json({ error: 'Not found' });
  });

  app.post('/api/pub-interactions/appreciate', (req: Request, res: Response) => {
    const ip = req.ip || 'unknown';
    const { publicationId, delta = 1 } = req.body || {};
    if (!publicationId || !checkRateLimit(`like_${ip}_${publicationId}`, 10, 60 * 1000)) {
      return res.status(429).json({ error: 'Please slow down.' });
    }
    const db = ensurePubArrays(readDB());
    const pub = db.publications.find((p: any) => p.id === publicationId);
    if (pub) {
      pub.appreciationsCount = Math.max(0, (pub.appreciationsCount || 0) + (delta < 0 ? -1 : 1));
      recomputePubStats(db, pub.orgId);
      writeDB(db);
      return res.json({ appreciationsCount: pub.appreciationsCount });
    }
    return res.status(404).json({ error: 'Not found' });
  });

  app.get('/api/pub-interactions/comments', (req: Request, res: Response) => {
    const publicationId = String(req.query.publicationId || '');
    const db = ensurePubArrays(readDB());
    const items = db.pub_comments
      .filter((c: any) => c.publicationId === publicationId && c.status === 'approved')
      .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    res.json(items);
  });

  app.post('/api/pub-interactions/comments', (req: Request, res: Response) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(`comment_${ip}`, 5, 5 * 60 * 1000)) {
      return res.status(429).json({ error: 'Too many comments submitted recently.' });
    }
    const db = ensurePubArrays(readDB());
    const { orgId, publicationId, authorName, body } = req.body || {};
    if (!orgId || !publicationId || !body || !String(body).trim()) {
      return res.status(400).json({ error: 'Comment text is required.' });
    }
    const settings = db.pub_settings.find((s: any) => s.orgId === orgId);
    if (!settings?.commentsEnabled) {
      return res.status(403).json({ error: 'Comments are disabled for this organization.' });
    }
    const rec = {
      id: makeId('pcmt'),
      orgId,
      publicationId,
      authorName: String(authorName || 'Reader').trim().slice(0, 80),
      body: String(body).trim().slice(0, 1000),
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    db.pub_comments.unshift(rec);
    writeDB(db);
    return res.status(201).json({ success: true, comment: rec });
  });

  // ==================== GENERIC CRUD HELPERS FOR PUB_* ENTITIES ====================
  const registerPubCollection = (routePath: string, dbKey: string, prefix: string) => {
    app.get(routePath, (req: Request, res: Response) => {
      const orgId = String(req.query.orgId || '');
      const db = ensurePubArrays(readDB());
      const items = orgId ? db[dbKey].filter((i: any) => i.orgId === orgId) : db[dbKey];
      res.json(items);
    });

    app.post(routePath, (req: Request, res: Response) => {
      const db = ensurePubArrays(readDB());
      const payload = req.body || {};
      if (!payload.orgId) return res.status(400).json({ error: 'orgId is required' });
      const now = new Date().toISOString();
      const rec = {
        ...payload,
        id: payload.id || makeId(prefix),
        createdAt: payload.createdAt || now,
        updatedAt: now,
      };
      db[dbKey].unshift(rec);
      if (dbKey === 'pub_outreach') recomputePubStats(db, rec.orgId);
      appendAudit(db, rec.orgId, prefix, rec.id, 'Created', rec.title || rec.name || rec.displayName || rec.id);
      writeDB(db);
      res.status(201).json(rec);
    });

    app.put(`${routePath}/:id`, (req: Request, res: Response) => {
      const db = ensurePubArrays(readDB());
      const idx = db[dbKey].findIndex((i: any) => i.id === req.params.id);
      if (idx < 0) return res.status(404).json({ error: 'Not found' });
      const now = new Date().toISOString();
      db[dbKey][idx] = { ...db[dbKey][idx], ...req.body, id: req.params.id, updatedAt: now };
      if (dbKey === 'pub_outreach') recomputePubStats(db, db[dbKey][idx].orgId);
      writeDB(db);
      res.json(db[dbKey][idx]);
    });

    app.delete(`${routePath}/:id`, (req: Request, res: Response) => {
      const db = ensurePubArrays(readDB());
      const item = db[dbKey].find((i: any) => i.id === req.params.id);
      if (!item) return res.status(404).json({ error: 'Not found' });
      db[dbKey] = db[dbKey].filter((i: any) => i.id !== req.params.id);
      if (dbKey === 'pub_outreach') recomputePubStats(db, item.orgId);
      writeDB(db);
      res.json({ success: true });
    });
  };

  registerPubCollection('/api/publication-issues', 'pub_issues', 'piss');
  registerPubCollection('/api/pub-categories', 'pub_categories', 'pcat');
  registerPubCollection('/api/pub-cfps', 'pub_cfps', 'pcfp');
  registerPubCollection('/api/pub-authors', 'pub_authors', 'pauth');
  registerPubCollection('/api/outreach', 'pub_outreach', 'pout');
  registerPubCollection('/api/pub-comments', 'pub_comments', 'pcmt');

  // Settings upsert
  app.put('/api/pub-settings/:orgId', (req: Request, res: Response) => {
    try {
      const db = ensurePubArrays(readDB());
      const orgId = String(req.params.orgId || '').trim();
      if (!orgId) return res.status(400).json({ error: 'orgId is required' });
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const idx = db.pub_settings.findIndex((s: any) => s.orgId === orgId);
      const updated = {
        orgId,
        openSubmissionsEnabled: true,
        commentsEnabled: false,
        autoAwardPointsDefault: true,
        ...(idx >= 0 ? db.pub_settings[idx] : {}),
        ...body,
        updatedAt: new Date().toISOString(),
      };
      if (idx >= 0) db.pub_settings[idx] = updated;
      else db.pub_settings.push(updated);
      writeDB(db);
      return res.json(updated);
    } catch (err: any) {
      console.error('[PUB SETTINGS SAVE ERROR]', err);
      return res.status(500).json({ error: err?.message || 'Failed to save publication settings.' });
    }
  });

  app.get('/api/pub-stats', (req: Request, res: Response) => {
    const orgId = String(req.query.orgId || '');
    if (!orgId) return res.status(400).json({ error: 'orgId is required' });
    const db = ensurePubArrays(readDB());
    res.json(recomputePubStats(db, orgId));
  });
}
