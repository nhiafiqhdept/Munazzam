# Munazzam — Publications & Outreach Module Plan

A comprehensive product, editorial, UX, and technical architecture blueprint for adding **Publications & Outreach** as the sixth core pillar of Munazzam—enabling students, sub-wings, and class organizations to publish writings, research, digital magazines, and community outreach reports to a curated public reading hub tightly synchronized with Programs, Student Points, Treasury, Organizers, and Notifications.

---

### User Review & Critical Decisions

> [!IMPORTANT]
> **Plan-Only Deliverable**: Per your request, this document provides the complete architectural and product plan only—no application code has been modified or generated. Please review the key open decisions below before greenlighting implementation.

- **Confirmed Scope**: Full-stack planning only, preserving all existing Munazzam capabilities (Auth, Multi-Org, Dashboard, Organizers, Programs, Categories, College Permissions, Sub-Wings, Treasury, Student Points, Notifications, Backup, PWA).
- **Decision Gate 1 — Publishing Workflow** *(Recommended default: Open student submissions with editorial review)*: Should students submit freely via a public/sub-org portal for Chief Editor approval, or should submissions be restricted exclusively to registered Class Sub-Orgs and Sub-Wings?
- **Decision Gate 2 — Mobile 6-Tab Navigation** *(Recommended default: 4 primary tabs + "More" drawer)*: Munazzam's mobile bottom bar currently holds 5 items (Dashboard, Organizers, Programs, Treasury, Points). Adding **Publications** makes 6 modules; see Section 3 for the recommended ergonomic layout preserving ≥44px touch targets.
- **Decision Gate 3 — Automatic Student Points Awarding** *(Recommended default: Optional one-click award during editorial approval)*: Should approving a publication automatically credit `sp_transactions` in the linked Student Points Portal, or let editors confirm/override the point value per piece?
- **Decision Gate 4 — Reader Interaction Posture** *(Recommended default: Moderated comments OFF by default; Views + Appreciations + Bookmarks ON)*: Public academic portals benefit from frictionless engagement without moderation spam risks. Pre-moderated discussion can be enabled per organization in Settings.

---

### 1. Overview & Core Concept

- **What It Does**: Transforms Munazzam from an internal operations and recordkeeping suite into an institutional **digital publishing house and outreach chronicle**. It combines three cohesive experiences:
  1. **Public Reading Hub & Magazine Showcase**: A fast, login-free, print-inspired reading platform where the public, alumni, faculty, and students read essays, poetry, academic research, themed digital magazines, press clippings, and field outreach stories.
  2. **Student & Sub-Wing Contributor Portal**: A distraction-free writing studio and submission portal (accessible via `?publications_portal=...` or existing Sub-Org / Sub-Wing logins) with live preview, draft auto-save, multi-author credits, media/PDF uploads, Call for Submissions (CFP) selection, and real-time editorial status tracking.
  3. **Editorial Newsroom & Outreach Command Center**: An admin workspace inside Munazzam for the Editorial Board to review manuscripts, run plagiarism/editorial checklists, issue login-free **Faculty Review Links** (mirroring College Permission tokens), curate quarterly Issues/Volumes, track community outreach impact metrics, award Student Points, and export print-ready anthologies and certificates.
- **Target Audience / Personas**:
  - **Student Writers & Researchers**: Submit articles, stories, poems, multilingual pieces, and research papers; build verified public author portfolios and earn certificates + Student Points.
  - **Sub-Wing / Class Org Coordinators**: Submit outreach campaign reports, photo essays, and newsletter contributions linked to official programs.
  - **Editorial Board & Admins** *(President, General Secretary, Chief Editor, Section Editors)*: Manage editorial queues, schedule releases, assemble themed issues, oversee comments, and safeguard institutional standards.
  - **Faculty Advisors / Peer Reviewers**: Inspect academic drafts and fact-check outreach reports via secure, one-time token links without creating an account.
  - **Public Readers, Parents & Alumni**: Discover, search, read (online or offline), bookmark, cite, and share institutional publications via direct links, WhatsApp/social cards, or QR codes.
- **Key Value**: Gives student intellectual output permanent institutional memory—bridging the gap between *running a program* (Programs), *funding it* (Treasury), *recognizing effort* (Student Points), and *sharing its story and scholarship with the world* (Publications & Outreach).

---

### 2. User Experience & Visual Design

#### Visual Identity & Theme Harmony

Munazzam pairs an **institutional authority shell** (crisp neutral canvases, emerald primary `#047857`, deep navy hero accents) with a **warm archival reading room** inside the article reader and magazine hub—borrowing timeless cues from museum catalogs and literary broadsheets.

- **Aesthetic Direction**: Refined institutional editorial—generous paper whitespace, delicate `1px` hairline dividers, deliberate three-tier front-page hierarchy, and zero visual clutter.
- **Color Palette & Semantic Tokens** *(aligned with Munazzam's existing Tailwind v4 setup)*:
  - **App Shell & Cards**: Neutral canvas `--bg-canvas` (`#F8FAFC`), elevated white surface `#FFFFFF`, subtle structural hairline `#E2E8F0`.
  - **Editorial Reader Modes** *(reader-switchable inside article view)*: Crisp Paper (`#FFFFFF` / `#0F172A`), Archival Cream (`#FBF9F5` / `#1C1917`), Night Ink (`#111827` / `#E5E7EB` with slightly heavier optical weight).
  - **Institutional Accents** *(strict 60-30-10 discipline)*: Primary Emerald `#047857` (primary CTAs, active tabs, published confirmation), Deep Navy `#0F2744` (institutional masthead, issue banners, print certificates), Warm Bronze `#78350F` (outreach & archival accession accents sparingly).
  - **No Hue-Only State Signaling**: Every workflow status (`Draft`, `Under Review`, `Changes Required`, `Published`, `Rejected`) pairs color with an explicit text label.
- **Typography & Hierarchy**:
  - **Display / Publication Mastheads & Article Titles**: High-contrast editorial serif (`Fraunces` or `Playfair Display`) with `text-wrap: balance` to eliminate orphan headline words.
  - **Long-Form Reading Body**: Legible book serif (`Source Serif 4` or `Lora`) constrained strictly to **65–75 characters per line** (`max-w-2xl` / ~680px), generous `1.75–1.85` line-height, and subtle drop caps on opening paragraphs for essays/features.
  - **UI Shell, Controls & Metadata**: Clean geometric sans (`Plus Jakarta Sans` or `DM Sans`), **tabular numerals** (`tabular-nums`) for issue numbers, read counts, outreach beneficiary KPIs, and dates.
  - **Multilingual & RTL Script Excellence**: Auto-detect direction (`dir="rtl"`) per article and per block for **Arabic** and **Urdu**, paired with appropriate Google Font fallbacks (`Noto Naskh Arabic` / `Noto Nastaliq Urdu` / `Noto Sans Malayalam`) so every campus language renders with publication-grade dignity.
- **Component & Metadata Discipline**:
  - **Zero-Pill Static Metadata**: Category, author, date, language, read time, and accession ID render as quiet inline text separated by middle dots (`Essay · Arabic · 6 min read · MNZ-2026-042`)—never cluttered pill badge sandwiches.
  - **Interactive Filter Bars**: Clean single-line segmented controls and searchable category/language dropdowns (`whitespace-nowrap shrink-0`).
  - **Single-Elevation Depth**: Hairline dividers and whitespace separate sections instead of nested bordered cards or thick colored left borders (`border-l-4`).
  - **Desktop & Mobile Spatial Rhythm**: Full 1440px desktop editorial layout (3-tier front page; 70% body / 30% margin notes in reader view) reflowing gracefully to a single-column thumb-friendly mobile experience respecting the ≤15% sticky header/footer budget.

#### Key User Flows

1. **Discover & Read (Public / Student Reader)**
   - Enter via top nav **Publications** tab, public org switcher (`?public_org=<CODE>`), or a shared article/issue link.
   - Land on the **Editorial Front Page** structured in three visual salience tiers:
     1. *Lead Cover Story / Current Issue* (dominant widescreen 16:9 visual + masthead headline + deck + primary "Read Feature" action).
     2. *Featured Stories & Outreach Spotlights* (2–3 balanced editorial cards with crisp 16:9 or 4:3 covers, zero pill clutter).
     3. *Latest Archive & Browse Index* (compact scannable rows filterable by Format, Category, Language, Academic Year, Sub-Wing, or Outreach Campaign).
   - Open an article to enter the **Distraction-Free Reader**: top reading-progress hairline, cover image with measured scrim/caption (`Fig. 1`), optional Table of Contents rail (headings), margin notes/footnotes on desktop, built-in **PDF flip/scroll embed** for research journals, **Audio Read-Aloud** (Web Speech API play/pause/speed), font size & paper theme toggle, **Copy Citation** (APA/MLA/Chicago/BibTeX), **Save Offline**, **Highlight-to-Quote-Card** sharer, and adjacent "More from this Author / Related Program" rail.

2. **Write & Submit (Student Contributor Flow)**
   - Launch from inside Publications ("Submit Writing") or standalone contributor link (`?pub_portal=<TOKEN>` / Sub-Org login).
   - Select submission type (*Article / Essay, Poetry / Creative, Research Paper PDF, Newsletter Item, Outreach Field Report, Press Clipping, Audio/Video Feature*) or respond directly to an open **Call for Submissions (CFP)** prompt.
   - Compose in the **Dual-Pane Writer Studio**: Markdown / clean rich-text editor with live typography preview, word/character counter, auto-calculated read time, RTL toggle, figure/caption inserts, citation/footnote builder, co-author selector, cover image upload with Munazzam's existing `ImageCropModal` (`16:9` / `4:3`) + `imageOptimizer`, and linked Program selector (optional).
   - Complete the **Pre-Submission Declaration** (original work confirmation, image copyright acknowledgement, optional anonymity for blind peer review) and submit.
   - Save drafts locally without wasting Firestore writes; submit once validated. Receive a tracking code (e.g., `SUB-2026-089`) and live push notifications on editorial feedback.

3. **Review, Endorse & Publish (Editorial Board Flow)**
   - **Newsroom Queue** displays tabs: *Overview, Submissions Queue, All Publications, Issues & Volumes, Outreach & Impact, Calls for Submissions (CFP), Editorial Categories, Authors & Board, Comments Moderation*.
   - Open any manuscript in **Split Editorial Review**: rendered preview on the left, review rail on the right containing:
     - Structured **Editorial Checklist** (originality, citations, clarity, media permissions, sensitivity review).
     - **Private Editor Notes** + **Author Revision Feedback** (creates a timestamped history log mirroring `program_permissions`).
     - **Optional Faculty / Peer Review Link** (`prt_<token>` with QR code) so a professor or HOD can review, annotate, and endorse without logging in.
     - **Award Student Points Toggle** (pre-filled default from publication category, editable before clicking Approve).
     - **One-Click Actions**: *Request Changes*, *Schedule Publish Date*, *Publish Now*, *Feature on Front Page / Dashboard Carousel*, *Reject with Reason*.
   - Publishing assigns a permanent **Accession Number** (`MNZ-2026-PUB-042`), generates a shareable URL + QR code, issues the **Digital Certificate of Publication**, triggers Web Push / in-app notifications, and optionally syncs points to `sp_transactions`.

4. **Assemble a Digital Issue / Anthology (Curator Flow)**
   - Create a named **Issue / Volume** (e.g., *Annual Literary Journal 2026 — Vol. V, Issue 1*) with cover poster, release date, Editor's Note, and ISSN/internal serial.
   - Drag/reorder approved publications into named sections (*Editorial, Essays, Research, Poetry, Outreach Chronicle*).
   - Publish as a browseable micro-site **and** export a print-ready **PDF Magazine / Compendium** (cover page, Table of Contents with page numbers, articles, photo essays, institutional crest, colophon, and signature block via Munazzam's existing `jsPDF` pipeline).

5. **Log & Showcase Outreach Campaigns (Outreach Flow)**
   - Dedicated **Outreach & Impact** tab for community drives, awareness campaigns, relief work, school visits, public lectures, and external media mentions.
   - Captures structured impact metrics (date/range, location, **beneficiaries reached**, **volunteers involved**, partner institutions, funding source note, press clippings/external URLs, before/after photo essay, linked Official Program).
   - Displays a restrained **Annual Impact Summary** (total drives, lives reached, partner orgs, press features—tabular numerals) plus printable **Outreach Impact Report PDF**.

---

### 3. Key Product Decisions & Trade-Offs

- **Decision 1 — Navigation Architecture for Six Core Modules**
  - *Chosen Approach*: Keep **all 6 items** in the Desktop sticky top navigation (`Dashboard`, `Organizers`, `Programs`, `Treasury`, `Points`, `Publications`) with concise single-word labels (`Publications` shortens cleanly; tooltip/page header reads *Publications & Outreach*). On **Mobile** (≤768px), keep the fixed bottom bar at **5 thumb-friendly targets**: `Dashboard`, `Programs`, `Publications`, `Treasury`, and `More` (opens a crisp bottom sheet containing `Organizers`, `Points`, `Categories`, `Settings`, and `Install App`).
  - *Why*: Squeezing 6 tabs into a 390px phone screen shrinks tap targets below 44px and causes label truncation/wrapping. Moving lower-frequency management tabs into a single clean `More` sheet keeps mobile rock-solid and respects the ≤15% sticky height cap. *(Alternative: horizontal scrollable bottom bar—rejected because hidden tabs reduce discoverability.)*

- **Decision 2 — Normalized Split-Document Storage (`publications` vs. `publication_bodies`)**
  - *Chosen Approach*: Store compact listing metadata (title, deck, slug, author names, cover URL, category, format, language, status, date, read time, aggregate view/appreciation counts) in `publications`, while storing heavy long-form Markdown/JSON content, footnotes, and revision history in a sibling collection `publication_bodies`. Store all PDFs, cover art, audio clips, and gallery photos via `/api/upload` (file storage)—**never base64 inside Firestore**.
  - *Why*: Protects Firestore's 1 MB document ceiling and drastically cuts **Enterprise free-tier read units** (loading a 20-article feed reads ~12 KB of summary docs instead of megabytes of full-text prose).

- **Decision 3 — Safe Structured Content (Sanitized Markdown / Block JSON over Raw HTML)**
  - *Chosen Approach*: Author manuscripts in clean **Markdown** (with extensions for pull quotes, figure captions, Arabic/Urdu RTL blocks, and footnote markers) rendered through a strict allowlist sanitizer (no arbitrary `<script>`, inline event handlers, or unsafe `javascript:` URLs).
  - *Why*: Eliminates stored XSS vulnerabilities in a public-facing student-upload portal, makes revision diffs easy to compare, exports cleanly to PDF/print, and keeps payloads compact and searchable.

- **Decision 4 — Unified External Token Pattern (Zero Friction for Campus Roles)**
  - *Chosen Approach*: Reuse Munazzam's battle-tested opaque token pattern (`cpt_...` for College Permissions, `sp_portal_tokens` for Student Points) to create two lightweight public links:
    1. **Contributor Portal Link (`pub_portal_...`)**: Lets any student submit without holding Munazzam admin credentials (optionally gated by institutional email domain or passkey PIN).
    2. **Faculty / Peer Review Link (`prt_...`)**: Lets a faculty advisor read an unpublished draft and submit *Endorse / Recommend Revisions / Reject* decisions without signing up.
  - *Why*: Matches existing Munazzam mental models and avoids forcing professors or guest students through complex onboarding.

- **Decision 5 — Cross-Module Synergies (Zero Siloed Data)**
  - *Chosen Approach*: Wire lightweight foreign-key links (`programId`, `subWingId`, `subOrgId`, `organizerId`, `issueId`) across Munazzam:
    - **Programs**: Program Detail View displays a *"Published Stories & Outreach Coverage"* strip; writing an outreach report can pre-fill venue, date, attendance, and photos from a linked Program.
    - **Student Points**: Optional default point rules per publication format (`Research Paper: 30`, `Outreach Report: 20`, `Essay/Article: 15`, `Poetry/Creative: 10`, `Featured Cover Bonus: +10`) posted safely to `sp_transactions` + `sp_audit_logs` upon editorial approval.
    - **Treasury**: Read-only cost link shows actual print/distribution/campaign spend from Treasury events tied to the same `issueId` or `programId`.
    - **Dashboard**: Upcoming Programs Carousel stays focused on events, while a compact **"Latest from Publications"** strip surfaces the single current Issue or newest featured article right above the Executive Committee preview.
    - **Categories & Settings**: Publication Categories, Languages, and Call-for-Submissions live inside the exact same **clean hub + three-dot row menu (`⋮`)** pattern as `ProgramCategorySettings`, and `NotificationSettings` adds a single `publications` toggle.
    - **Public Org View (`?public_org=...`)**: Visitors can read published writings, issues, author profiles, and outreach reports seamlessly in read-only mode.

- **Decision 6 — High-Impact Value-Add Features Worth Building**
  - **Quote-to-Share Graphic Generator**: Highlight any sentence in an article → instant client-side canvas export (`4:5` portrait or `1:1` square) featuring the quote, author name, article title, accession ID, and institutional crest—drives organic WhatsApp/Instagram campus sharing.
  - **Verified Digital Certificate of Publication**: One-click printable/downloadable A4 PDF certificate per published author containing title, issue/volume, date, accession number, authority signatures, and a scannable verification QR code linking back to the live public article.
  - **Academic Citation Copy Bar**: Auto-formats APA 7th, MLA 9th, Chicago, and BibTeX citations in one click.
  - **Offline Reading Shelf (PWA)**: Uses browser Cache API / IndexedDB so readers can tap *Save Offline* and read downloaded articles & covers on commutes or weak campus Wi-Fi.
  - **Press & Media Clippings Archive**: Track external newspaper/portal mentions with source name, link, clipped screenshot, date, and PDF archive.
  - **Editorial Deadlines & Call for Submissions (CFP)**: Admins post themed topic calls with deadline, word-count range, and accepted languages; contributor portal pre-selects the CFP automatically.
  - **Anonymous / Blind Peer-Review Mode**: Optional toggle hides student author identity from external faculty reviewers during evaluation for fair academic scoring.
  - **Public RSS / Atom Feed & Server-Rendered OG Previews**: Express serves dynamic OpenGraph tags on `/public/publication/:slug` so WhatsApp, Telegram, and LinkedIn show crisp cover image, title, and author excerpt instead of generic app metadata.

- **Decision 7 — Anti-Spam, Privacy & Quota Hardening**
  - *Chosen Approach*: Rate-limit anonymous submissions, appreciations, and comments on Express routes; never expose student personal emails/phone numbers on public author cards (public PII isolation—only public pen name, class/department, cohort, bio, and optional social link); enforce strict upload MIME/size limits (e.g., cover ≤ 3 MB via `sharp` WebP resize, PDF ≤ 20 MB, audio ≤ 25 MB); paginate every Firestore query with `limit(12)` + cursor `startAfter`.
  - *Why*: Protects students' privacy, keeps the platform resilient against abuse, and stays well inside free-tier Firestore/bandwidth limits.

---

### 4. Technical Architecture & Data Strategy *(Technical Reference)*

#### System Architecture & Cross-Module Map

```
┌──────────────────────────────────────────────────────────────────────────────┐
│                         MUNAZZAM PLATFORM SHELL                              │
│  Desktop Top Nav (6 Links) · Mobile Bottom Nav (4 + More) · ?public_org=...  │
└───────────────────┬──────────────────────────────────┬───────────────────────┘
                    │                                  │
        ┌───────────▼───────────┐          ┌───────────▼───────────┐
        │  ADMIN / EDITORIAL    │          │    PUBLIC & STUDENT   │
        │  NEWSROOM WORKSPACE   │          │    PORTAL SURFACES    │
        ├───────────────────────┤          ├───────────────────────┤
        │ • Submissions Queue   │          │ • Magazine Front Page │
        │ • Split Review Modal  │          │ • Archival Reader     │
        │ • Issues & Volumes    │          │   (RTL, Paper Modes,  │
        │ • Outreach & Impact   │          │   TTS, PDF, Quotes)   │
        │ • CFP & Categories    │          │ • Author Portfolios   │
        │ • Comments Moderation │          │ • Contributor Studio  │
        │ • Certificates & PDF  │          │   (?pub_portal=...)   │
        │ • Analytics & Exports │          │ • Faculty Review Link │
        └───────────┬───────────┘          │   (/public/review/..) │
                    │                      └───────────┬───────────┘
                    └─────────────────┬────────────────┘
                                      ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│                    EXPRESS REST & MEDIA LAYER (server.ts)                    │
│  • /api/publications/*       • /api/public/publications/* (OG tags + RSS)    │
│  • /api/publication-issues/* • /api/public/pub-review/:token                 │
│  • /api/outreach/*           • /api/upload (multer + sharp WebP + PDF check) │
│  • /api/pub-interactions/*   (rate-limited views, appreciations, comments)   │
│  • /api/notifications/send-push (Web Push VAPID hooks on submit/publish)     │
└───────────────────┬──────────────────────────────────┬───────────────────────┘
                    │                                  │
        ┌───────────▼───────────┐          ┌───────────▼───────────┐
        │  FIREBASE FIRESTORE   │          │  MUNAZZAM SYNC HOOKS  │
        │  (Split Read-Light)   │          ├───────────────────────┤
        ├───────────────────────┤          │ → Programs (coverage) │
        │ • publications        │          │ → Student Points      │
        │ • publication_bodies  │          │   (sp_transactions)   │
        │ • pub_revisions (sub) │          │ → Treasury (print $)  │
        │ • pub_issues          │          │ → Organizers (board)  │
        │ • pub_categories      │          │ → Sub-Wings / SubOrgs │
        │ • pub_cfps            │          │ → Notifications/Push  │
        │ • pub_authors         │          │ → Backup JSON Export  │
        │ • pub_review_tokens   │          │ → Offline Reading     │
        │ • pub_outreach        │          │   Cache (PWA SW)      │
        │ • pub_comments        │          └───────────────────────┘
        │ • pub_stats           │
        │ • pub_audit_logs      │
        └───────────────────────┘
```

#### Editorial & Publication State Machine

```
  [Draft] ──submit──▶ [Submitted] ──assign──▶ [Under Review]
     ▲                    │                      │       │
     │                    │         request link │       ├──changes──▶ [Changes Required] ──resubmit──┐
     │                    │                      ▼       │                                            │
     │                    │            [Faculty Endorsed]│◀───────────────────────────────────────────┘
     │                    │                      │       │
     │                    └──reject──▶ [Rejected]◀───────┴──reject──▶ [Rejected]
     │                                           │
     │                                        approve (+ optional Student Points)
     │                                           ▼
     │                        [Scheduled] ──release date──▶ [Published] ──retire──▶ [Archived]
     │                                                           │
     └────────────────────unpublish/revise───────────────────────┘
```

#### Normalized Firestore Data Model (High-Level)

| Collection | Purpose & Key Fields | Scaling / Quota Rule |
| :--- | :--- | :--- |
| **`publications`** | Lightweight index card for feeds/search: `orgId`, `accessionId`, `slug`, `title`, `deck`, `format` (`article`, `essay`, `poetry`, `research`, `newsletter`, `outreach`, `press_clipping`, `audio_video`), `categoryId`, `language`, `textDirection` (`ltr`/`rtl`), `coverUrl`, `pdfUrl`, `mediaUrl`, `readTimeMin`, `authorIds[]`, `authorDisplayNames[]`, `isAnonymousReview`, `status`, `featuredTier` (`lead`/`featured`/`standard`), `issueId`, `programId`, `cfpId`, `subWingId`, `subOrgId`, `publishedAt`, `scheduledFor`, `viewsCount`, `appreciationsCount`, `pointsAwarded`, `keywords[]` | Strictly bounded queries (`limit(12)` + cursor `startAfter`); zero full prose bodies inside! |
| **`publication_bodies`** | Full manuscript keyed by `publicationId`: `markdownContent`, `footnotes[]`, `pullQuotes[]`, `figureCaptions[]`, `citationsMeta` (APA/MLA/BibTeX source fields), `editorNotes` *(admin-only read rule)*, `checklistState`, `declarationAcceptedAt`, `updatedAt` | Loaded **only** when opening the Reader or Editorial Review modal (one single doc read). |
| **`publications/{id}/revisions`** | Subcollection tracking editorial feedback rounds, reviewer comments, requested changes, and status timestamps | Prevents unbounded array growth on parent doc. |
| **`pub_issues`** | Digital Magazine Volumes & Issues: `orgId`, `title`, `volume`, `issueNumber`, `serialCode`, `coverUrl`, `editorsNote`, `releaseDate`, `sections[]` (ordered `{ heading, publicationIds[] }`), `pdfAnthologyUrl`, `status` | Compact catalog of curated compilations. |
| **`pub_authors`** | Public-safe contributor profiles: `orgId`, `displayName`, `avatarUrl`, `role`, `departmentOrClass`, `batch`, `bio`, `subOrgId`, `organizerId`, `publishedCount`, `totalViews`, `featured` | **PII Isolated**: email/phone/roll-number stored only in private `pub_author_private` doc accessible to admins & owner. |
| **`pub_categories`** | Editorial sections & formats (mirrors `program_categories`): `orgId`, `name`, `slug`, `description`, `defaultPoints`, `allowedFormats[]`, `displayOrder`, `active` | Cached locally per org; small doc count. |
| **`pub_cfps`** | Open Calls for Submissions: `orgId`, `title`, `theme`, `guidelines`, `wordCountRange`, `acceptedLanguages[]`, `deadline`, `status` (`open`/`closed`), `submissionCount` | Powers homepage CFP banner & contributor pre-selection. |
| **`pub_outreach`** | Outreach campaign impact log: `orgId`, `title`, `campaignType`, `dateStart`, `dateEnd`, `location`, `beneficiariesCount`, `volunteersCount`, `partners[]`, `linkedProgramId`, `linkedPublicationId`, `pressLinks[]`, `galleryUrls[]`, `reportPdfUrl`, `verifiedBy` | Drives Annual Impact Summary with `getAggregateFromServer` / pre-rolled stats. |
| **`pub_review_tokens`** | Opaque login-free tokens (`prt_...` for faculty review, `pub_portal_...` for submission access): `orgId`, `tokenHash`, `scope`, `targetPublicationId`, `expiresAt`, `revoked`, `usedCount` | Never expose raw tokens publicly; validate server-side & hash at rest. |
| **`pub_comments`** | Moderated reader comments (optional toggle): `orgId`, `publicationId`, `authorName`, `body`, `status` (`pending`/`approved`/`hidden`), `createdAt` | Paginated; disabled by default until admin enables moderation. |
| **`pub_stats`** | Pre-aggregated org counters (`publishedTotal`, `outreachTotal`, `beneficiariesTotal`, `totalReads`, `monthlyReadsMap`) | Updated with atomic `increment(...)` via server routes; dashboard reads **1 single doc**! |
| **`pub_audit_logs`** | Immutable editorial trail: approvals, point grants, deletions, comment actions, token issuances | Append-only; admin read-only. |

#### Security Rules & Validation Pillars

- **Eight-Pillar Firestore Hardening**:
  - Public `get`/`list` on `publications`, `pub_issues`, `pub_authors`, `pub_outreach`, and `pub_stats` **strictly filtered** by `resource.data.status == 'published'` (or `'open'` for CFPs). Drafts, rejected items, and private `editorNotes` are never world-readable.
  - Strict **PII isolation**: Contact emails, phone numbers, and student identifiers live in `pub_author_private`, never on `pub_authors` or `publications`.
  - **Immutable public-safe writes**: Anonymous views/appreciations/submissions/faculty endorsements go exclusively through validated, rate-limited Express API endpoints (never unconstrained public client Firestore writes).
  - **Length & schema synchronicity**: Blueprint `maxLength` and enum constraints mirrored identically in frontend validation hooks, Express schemas, and `firestore.rules`.
  - **Upload hardening**: Strict MIME allowlists (`image/jpeg`, `image/png`, `image/webp`, `application/pdf`, `audio/mpeg`, `audio/mp4`), size caps, filename sanitization, and `sharp` re-encoding stripping EXIF GPS data from student photos.
  - **Backup JSON parity**: Extend `OrgSettingsView` full JSON backup/restore to include all `pub_*` collections (with admin PIN verification) and include `publications` in `NotificationSettings`.

#### Interactive Component & Handler Mapping

- **Magazine Front Page**: Filter controls (`Format`, `Category`, `Language`, `Academic Year`, `Sort: Latest / Most Read`), live debounced search, Lead story CTA, archive row navigation, CFP quick-submit trigger.
- **Archival Reader**: Progress bar listener (compositor `scaleX`), Theme switcher (`Paper`/`Cream`/`Dark`), Font size stepper (`A-`/`A+`), TTS Play/Pause/Rate controller, Footnote jump/highlight, Bookmark/Offline cache toggle, Rate-limited Appreciation button, Citation format switcher + clipboard copy with toast, Quote-selection popover → Canvas Graphic generator modal, Related Program / Author link navigation.
- **Writer Studio**: Live Markdown/RTL preview toggle, debounced **local draft auto-save** (zero Firestore keystroke writes), Image crop + upload progress bar, PDF attachment validator, Program/CFP/Co-Author searchable comboboxes, Pre-submission checklist validator with inline error summaries, Submission receipt modal with tracking code.
- **Editorial Newsroom**: Status/format queue filters, Split Review drawer, Checklist toggles, Request Changes / Reject reason validator, Publish confirmation with optional Student Points auto-grant & schedule picker, Faculty Review token generator + QR code view + revoke action, Issue section drag-and-drop/arrow reorder + PDF Anthology export, Digital Certificate generator.
- **Outreach Impact Manager**: Campaign CRUD modal, photo gallery uploader, external press clipping entry list, Program pre-fill importer, Annual KPI rollup display, Printable Outreach Impact Report PDF export.

#### Phased Implementation Roadmap & Acceptance Plan

1. **Phase 1 — Core Schema, Navigation & Public Reading Hub**
   - Add `Publications` to top nav & refactor mobile bottom nav (`4 + More` sheet).
   - Stand up `publications`, `publication_bodies`, `pub_categories`, `pub_authors`, `pub_stats` + Express CRUD + security rules.
   - Ship the 3-tier Magazine Front Page, Archival Reader (Paper/Cream/Dark, RTL auto-detection, PDF viewer, citations, read-time, offline save), and Public Org integration (`?public_org=...`).
2. **Phase 2 — Contributor Portal, Editorial Newsroom & Faculty Review Links**
   - Ship the Writer Studio (`?pub_portal=...` + in-app submit) with Markdown preview, local draft recovery, image cropper, and declaration gate.
   - Ship the Editorial Review queue, revision history subcollection, checklist, schedule/publish flow, `prt_...` login-free Faculty Review Link with QR code, and Web Push / in-app notifications.
3. **Phase 3 — Digital Issues, Outreach Tracker, Certificates & Sharing**
   - Ship Curated Issues/Volumes + printable Anthology PDF (`jsPDF`).
   - Ship Outreach & Impact Tracker with beneficiary KPIs, press clippings, and Program linkage.
   - Ship Author Portfolio pages, Digital Certificates of Publication (with verification QR), Quote-to-Share Graphic generator, OpenGraph server previews, and RSS feed.
4. **Phase 4 — Deep Munazzam Sync, Optional Moderation & Verification**
   - Wire Student Points auto-award (`sp_transactions` + `sp_audit_logs`), Treasury print/campaign cost readouts, Dashboard featured strip, full JSON Backup/Restore inclusion, CFP management, and optional pre-moderated reader comments.
   - **Verification Checks Before Launch**:
     - *Unit tests*: Accession ID formatter, RTL language detector, read-time calculator, APA/MLA/BibTeX citation builder, Markdown XSS sanitizer, and editorial state-machine transition guards.
     - *End-to-end journeys*: (1) Public visitor filters, searches, opens an RTL/LTR article, copies APA citation, saves offline, and reloads; (2) Student submits draft via contributor link → editor requests changes → student resubmits → faculty endorses via token link → editor publishes with Points awarded; (3) Curator creates Issue, orders pieces, exports PDF Anthology & Author Certificate; (4) Mobile 390px audit confirms zero horizontal overflow, clean `More` sheet, and ≥44px targets.
