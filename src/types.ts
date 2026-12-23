export type UserRole = 'admin' | 'public';

export interface AuthUser {
  id: string;
  username: string;
  name?: string;
  email?: string;
  role?: UserRole;
  created_at?: string;
}

export interface Organization {
  id: string;
  name: string;
  college_name: string;
  logo: string;
  tagline?: string;
  established_year?: string;
  description?: string;
  email?: string;
  website?: string;
  created_at: string;
  updated_at: string;
  isInitialized?: boolean;
  about?: string;
  academic_year?: string;
  searchableName?: string;
}

export interface Organizer {
  id: string;
  organization_id: string;
  name: string;
  photo: string;
  position: string;
  raw_position?: string;
  custom_position?: string;
  display_order: number;
  email?: string;
  phone?: string;
  bio?: string;
  academic_year?: string;
  created_at: string;
  updated_at: string;
}

export type MediaType = 'photo' | 'video' | 'document' | 'link';

export interface ProgramMedia {
  id: string;
  program_id: string;
  type: MediaType;
  url: string;
  caption?: string;
  file_name?: string;
  created_at: string;
}

export interface ProgramCategory {
  id: string;
  organization_id: string;
  name: string;
  created_at: string;
  updated_at: string;
}

export interface ProgramSubCategory {
  id: string;
  organization_id: string;
  category_id: string;
  name: string;
  created_at: string;
  updated_at: string;
}


export type PermissionStatus =
  | 'not_requested'
  | 'draft'
  | 'pending'
  | 'recommended'
  | 'changes_required'
  | 'approved'
  | 'rejected';

export type ApprovingAuthorityRole =
  | 'Principal'
  | 'Faculty Coordinator'
  | 'HOD'
  | 'Dean'
  | 'Other Competent Authority';

export interface PermissionHistoryItem {
  id: string;
  timestamp: string;
  status: PermissionStatus;
  action: string;
  actorName: string;
  actorRole: string;
  notes?: string;
}

export interface ProgramPermission {
  id: string;
  programId: string;
  organizationId: string;
  programName: string;
  conductedBy: string;
  category?: string;
  subCategory?: string;
  date: string;
  time?: string;
  timeFrom?: string;
  timeTill?: string;
  venue: string;
  audience: string;
  resourcePerson?: string;
  expectedAttendance?: number;
  programInCharge?: string;
  description?: string;
  permissionNotes?: string;
  approvingAuthority: string;
  status: PermissionStatus;
  
  submittedBy?: {
    name: string;
    designation: string;
    date: string;
  };

  recommendedBy?: {
    name: string;
    designation: string;
    date: string;
    notes?: string;
  };

  approvedBy?: string;
  approvedAt?: string;
  approvalNotes?: string;
  approvalMethod?: 'in_app' | 'public_link';
  approverDesignation?: string;
  
  rejectedBy?: string;
  rejectedAt?: string;
  rejectionReason?: string;
  
  changesRequestedBy?: string;
  changesRequestedAt?: string;
  changesRequiredNotes?: string;

  // Secure Token for Public Principal Review
  approvalToken?: string;
  tokenCreatedAt?: string;
  tokenExpiresAt?: string;
  tokenRevoked?: boolean;

  history: PermissionHistoryItem[];
  createdAt: string;
  updatedAt: string;
}

export interface Program {
  id: string;
  organization_id: string;
  name: string;
  category_id?: string;
  category?: string;
  subCategory?: string;
  date: string; // YYYY-MM-DD
  time?: string;
  place: string;
  audience: string; // e.g. "Students", "Teachers", "Public", "Department Students"
  description: string;
  poster: string;
  media: ProgramMedia[];
  status?: 'completed' | 'upcoming' | 'ongoing';
  attendance_count?: number;
  created_at: string;
  updated_at: string;
  subWingId?: string;
  subWingName?: string;
  subWingStatus?: 'pending' | 'approved' | 'rejected';
  submittedByEmail?: string;
  submittedAt?: string;
  resourcePerson?: string;
  presenter_name?: string;
  presenter_designation?: string;
  permissionStatus?: PermissionStatus;
  permissionId?: string;
}

export interface SubWing {
  id: string;
  portalId: string; // matches main organization accountId
  accountId?: string;
  name: string;
  president: string; // President / Responsible Person
  contactDetails: string;
  email: string;
  passwordHash: string;
  description: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
  updatedAt?: string;
}

export type ActiveTab =
  | 'dashboard'
  | 'organizers'
  | 'programs'
  | 'program-permissions'
  | 'settings'
  | 'notifications'
  | 'program_details'
  | 'program-details'
  | 'treasury'
  | 'treasury-dashboard'
  | 'treasury-accounts'
  | 'treasury-income'
  | 'treasury-expenses'
  | 'treasury-loans'
  | 'treasury-transfers'
  | 'treasury-events'
  | 'treasury-ledger'
  | 'treasury-cashbook'
  | 'treasury-reports'
  | 'student-points'
  | 'program-categories'
  | 'publications';

export type NotificationType =
  | 'program_created'
  | 'program_updated'
  | 'program_status_changed'
  | 'program_approved'
  | 'program_rejected'
  | 'permission_submitted'
  | 'permission_approved'
  | 'permission_rejected'
  | 'permission_changes_requested'
  | 'subwing_login'
  | 'subwing_proposal_submitted'
  | 'subwing_proposal_approved'
  | 'subwing_proposal_rejected'
  | 'suborg_login'
  | 'achievement_submitted'
  | 'achievement_approved'
  | 'achievement_rejected'
  | 'achievement_changes_requested'
  | 'points_awarded'
  | 'organizer_added'
  | 'organizer_updated'
  | 'treasury_transaction'
  | 'system_update'
  | 'publication_submitted'
  | 'publication_published'
  | 'publication_changes_requested'
  | 'publication_rejected'
  | 'publication_endorsed'
  | 'outreach_logged';

export type NotificationCategory =
  | 'programs'
  | 'permissions'
  | 'subwings'
  | 'suborgs'
  | 'achievements'
  | 'organizers'
  | 'treasury'
  | 'publications'
  | 'system';

export type NotificationPriority = 'low' | 'normal' | 'high' | 'urgent';

export interface AppNotification {
  id: string;
  recipientUserId?: string;
  organizationId: string;
  subOrganizationId?: string;
  subWingId?: string;
  type: NotificationType;
  category: NotificationCategory;
  title: string;
  message: string;
  createdAt: string;
  isRead: boolean;
  readAt?: string;
  entityType?: 'program' | 'permission' | 'subwing' | 'suborg' | 'achievement' | 'organizer' | 'treasury' | 'publication' | 'outreach' | 'system';
  entityId?: string;
  route?: string;
  priority?: NotificationPriority;
  metadata?: Record<string, any>;
  idempotencyKey?: string;
}

export interface NotificationDevice {
  id: string;
  userId: string;
  organizationId: string;
  subOrganizationId?: string;
  subWingId?: string;
  fcmToken?: string;
  platform: 'web' | 'android' | 'ios' | 'desktop';
  browser: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  lastSeenAt: string;
}

export interface NotificationPreferences {
  userId: string;
  organizationId: string;
  enablePush: boolean;
  enableInApp: boolean;
  categories: {
    programs: boolean;
    permissions: boolean;
    subwings: boolean;
    suborgs: boolean;
    achievements: boolean;
    organizers: boolean;
    treasury: boolean;
    publications?: boolean;
    system: boolean;
  };
  updatedAt: string;
}

export type FinancialAccountType = 'cash' | 'bank' | 'upi' | 'emergency' | 'other';

export interface FinancialAccount {
  id: string;
  organization_id: string;
  name: string;
  type: FinancialAccountType;
  custom_type?: string;
  opening_balance: number;
  description?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export type Account = FinancialAccount;

export interface Income {
  id: string;
  organization_id: string;
  account_id: string;
  category: string;
  raw_category?: string;
  custom_category?: string;
  program_id?: string;
  date: string;
  amount: number;
  source: string;
  description?: string;
  receipt?: string;
  reference_number?: string;
  created_by?: string;
  created_at: string;
  updated_at: string;
}

export interface Expense {
  id: string;
  organization_id: string;
  account_id: string;
  category: string;
  raw_category?: string;
  custom_category?: string;
  program_id?: string;
  date: string;
  amount: number;
  paid_to: string;
  description?: string;
  receipt?: string;
  reference_number?: string;
  created_by?: string;
  created_at: string;
  updated_at: string;
}

export interface AccountTransfer {
  id: string;
  organization_id: string;
  from_account_id: string;
  to_account_id: string;
  amount: number;
  date: string;
  category?: string;
  raw_category?: string;
  custom_category?: string;
  description?: string;
  reference_number?: string;
  created_by?: string;
  created_at: string;
}

export type LoanType = 'BORROWED' | 'LENT';

export type LoanStatus = 'OUTSTANDING' | 'PARTIALLY_PAID' | 'FULLY_PAID' | 'PARTIALLY_RECOVERED' | 'FULLY_RECOVERED';

export interface Loan {
  id: string;
  organization_id: string;
  type: LoanType;
  person_or_organization: string;
  original_amount: number;
  outstanding_amount: number;
  date: string;
  due_date?: string;
  purpose: string;
  raw_purpose?: string;
  custom_purpose?: string;
  account_id: string;
  description?: string;
  proof?: string;
  status: LoanStatus;
  created_by?: string;
  created_at: string;
  updated_at: string;
}

export interface LoanRepayment {
  id: string;
  loan_id: string;
  organization_id: string;
  account_id: string;
  date: string;
  amount: number;
  type: 'REPAY' | 'RECOVER';
  description?: string;
  notes?: string;
  proof?: string;
  created_by?: string;
  created_at: string;
}

export interface AuditLog {
  id: string;
  organization_id: string;
  entity_type: string;
  entity_id: string;
  action: string;
  details: string;
  performed_by: string;
  timestamp: string;
}

export interface AppState {
  organizations: Organization[];
  currentOrgId: string;
  organizers: Organizer[];
  programs: Program[];
  isAdmin: boolean;
  adminPin: string;
  isPublicView?: boolean;
}

// =====================================================================
// Publications & Outreach Module Types
// =====================================================================

export type PublicationFormat =
  | 'article'
  | 'essay'
  | 'story'
  | 'writing'
  | 'diary'
  | 'poetry'
  | 'research'
  | 'newsletter'
  | 'outreach'
  | 'press_clipping'
  | 'audio_video';

export type StudentAgeGroup = '10-12' | '13-15' | '16-18' | '19-20';

export type PublicationStatus =
  | 'draft'
  | 'submitted'
  | 'under_review'
  | 'changes_required'
  | 'faculty_endorsed'
  | 'scheduled'
  | 'published'
  | 'rejected'
  | 'archived';

export type PublicationLanguage = 'English' | 'Arabic' | 'Urdu' | 'Malayalam' | 'Bilingual' | 'Other';

export type FeaturedTier = 'lead' | 'featured' | 'standard';

export interface Publication {
  id: string;
  orgId: string;
  accountId?: string;
  accessionId?: string;
  trackingCode?: string;
  slug: string;
  title: string;
  deck: string;
  format: PublicationFormat;
  customTypeLabel?: string;
  studentAge?: number;
  studentAgeGroup?: StudentAgeGroup;
  categoryId: string;
  categoryName?: string;
  language: PublicationLanguage;
  textDirection: 'ltr' | 'rtl';
  coverUrl?: string;
  coverCaption?: string;
  pdfUrl?: string;
  mediaUrl?: string;
  externalUrl?: string;
  sourceName?: string;
  readTimeMin: number;
  authorIds: string[];
  authorDisplayNames: string[];
  isAnonymousReview?: boolean;
  status: PublicationStatus;
  featuredTier: FeaturedTier;
  issueId?: string;
  programId?: string;
  cfpId?: string;
  subWingId?: string;
  subOrgId?: string;
  academicYear?: string;
  publishedAt?: string;
  scheduledFor?: string;
  viewsCount: number;
  appreciationsCount: number;
  pointsAwarded?: number;
  pointsTransactionId?: string;
  keywords: string[];
  createdAt: string;
  updatedAt: string;
}

export interface PublicationFootnote {
  id: string;
  marker: string;
  text: string;
}

export interface PublicationFigure {
  id: string;
  url: string;
  caption: string;
  label?: string;
}

export interface PublicationCitationsMeta {
  authors?: string;
  journalOrBook?: string;
  volume?: string;
  issue?: string;
  pages?: string;
  publisher?: string;
  doi?: string;
  year?: string;
}

export interface PublicationChecklistState {
  originality: boolean;
  citations: boolean;
  clarity: boolean;
  mediaPermissions: boolean;
  sensitivityReview: boolean;
}

export interface PublicationBody {
  publicationId: string;
  orgId: string;
  markdownContent: string;
  footnotes: PublicationFootnote[];
  pullQuotes: string[];
  figureCaptions: PublicationFigure[];
  citationsMeta?: PublicationCitationsMeta;
  editorNotes?: string;
  checklistState?: PublicationChecklistState;
  declarationAcceptedAt?: string;
  updatedAt: string;
}

export interface PublicationRevision {
  id: string;
  publicationId: string;
  orgId: string;
  status: PublicationStatus;
  action: string;
  actorName: string;
  actorRole: string;
  feedback?: string;
  createdAt: string;
}

export interface PublicationIssueSection {
  heading: string;
  publicationIds: string[];
}

export interface PublicationIssue {
  id: string;
  orgId: string;
  title: string;
  volume: string;
  issueNumber: string;
  serialCode?: string;
  coverUrl?: string;
  editorsNote: string;
  releaseDate: string;
  sections: PublicationIssueSection[];
  pdfAnthologyUrl?: string;
  linkedProgramId?: string;
  status: 'draft' | 'published' | 'archived';
  createdAt: string;
  updatedAt: string;
}

export interface PublicationAuthor {
  id: string;
  orgId: string;
  displayName: string;
  avatarUrl?: string;
  role: string;
  departmentOrClass?: string;
  batch?: string;
  bio?: string;
  socialLink?: string;
  subOrgId?: string;
  organizerId?: string;
  publishedCount: number;
  totalViews: number;
  featured?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PublicationAuthorPrivate {
  authorId: string;
  orgId: string;
  email?: string;
  phone?: string;
  rollNumber?: string;
  updatedAt: string;
}

export interface PublicationCategory {
  id: string;
  orgId: string;
  name: string;
  slug: string;
  description?: string;
  defaultPoints: number;
  allowedFormats: PublicationFormat[];
  displayOrder: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PublicationCFP {
  id: string;
  orgId: string;
  title: string;
  theme: string;
  guidelines: string;
  wordCountRange: string;
  acceptedLanguages: PublicationLanguage[];
  deadline: string;
  status: 'open' | 'closed';
  submissionCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface OutreachPressLink {
  id: string;
  outlet: string;
  title: string;
  url: string;
  date: string;
  clipImageUrl?: string;
}

export interface OutreachCampaign {
  id: string;
  orgId: string;
  title: string;
  campaignType: string;
  dateStart: string;
  dateEnd?: string;
  location: string;
  beneficiariesCount: number;
  volunteersCount: number;
  partners: string[];
  fundingNote?: string;
  summary: string;
  linkedProgramId?: string;
  linkedPublicationId?: string;
  pressLinks: OutreachPressLink[];
  galleryUrls: string[];
  reportPdfUrl?: string;
  verifiedBy?: string;
  status: 'draft' | 'published';
  createdAt: string;
  updatedAt: string;
}

export interface PublicationReviewToken {
  id: string;
  orgId: string;
  tokenHash: string;
  tokenPreview: string;
  rawToken?: string;
  scope: 'faculty_review' | 'contributor_portal';
  label?: string;
  targetPublicationId?: string;
  reviewerName?: string;
  expiresAt: string;
  revoked: boolean;
  usedCount: number;
  lastAction?: string;
  lastActionAt?: string;
  createdAt: string;
}

export interface PublicationComment {
  id: string;
  orgId: string;
  accountId?: string;
  publicationId: string;
  authorName: string;
  body: string;
  status: 'pending' | 'approved' | 'hidden';
  createdAt: string;
}

export interface PublicationStats {
  orgId: string;
  publishedTotal: number;
  outreachTotal: number;
  beneficiariesTotal: number;
  totalReads: number;
  totalAppreciations: number;
  monthlyReadsMap: Record<string, number>;
  updatedAt: string;
}

export interface PublicationAuditLog {
  id: string;
  orgId: string;
  entityType: 'publication' | 'issue' | 'outreach' | 'comment' | 'token' | 'cfp' | 'category';
  entityId: string;
  action: string;
  details: string;
  actorName: string;
  timestamp: string;
}

export interface CustomPublicationSection {
  id: string;
  eyebrow?: string;
  title: string;
  body: string;
  imageUrl?: string;
  linkLabel?: string;
  linkUrl?: string;
  placement: 'top' | 'middle' | 'bottom';
  tone: 'cream' | 'white' | 'emerald' | 'navy';
  visible: boolean;
}

export interface PublicationBuiltInSectionsConfig {
  showCfpRibbon?: boolean;
  showCoverStory?: boolean;
  showFeatured?: boolean;
  showArchiveShelf?: boolean;
  showIssuesShelf?: boolean;
  showOutreachShelf?: boolean;
  showOfflineShelf?: boolean;
  showEditorialBoard?: boolean;
  featuredTitle?: string;
  featuredSubtitle?: string;
  archiveTabLabel?: string;
  issuesTabLabel?: string;
  outreachTabLabel?: string;
  offlineTabLabel?: string;
  editorialBoardTitle?: string;
}

export interface PublicationSettings {
  orgId: string;
  openSubmissionsEnabled: boolean;
  commentsEnabled: boolean;
  autoAwardPointsDefault: boolean;
  portalPasskey?: string;
  allowedEmailDomain?: string;
  chiefEditorName?: string;
  publicationMasthead?: string;
  heroEyebrow?: string;
  heroTitle?: string;
  heroSubtitle?: string;
  orgName?: string;
  collegeName?: string;
  enabledFormats?: PublicationFormat[];
  customTypes?: string[];
  sectionConfig?: PublicationBuiltInSectionsConfig;
  customSections?: CustomPublicationSection[];
  updatedAt: string;
}


