export type Role = "READER" | "PUBLISHER" | "ADMIN";
export type OrganisationStatus = "PENDING" | "VERIFIED" | "SUSPENDED";

export type User = {
  id: string;
  email: string;
  name: string;
  role: Role;
  emailVerified: boolean;
  organisation: { id: string; name: string; slug: string; status: OrganisationStatus } | null;
};

export type ReleaseStatus = "DRAFT" | "PENDING" | "PUBLISHED" | "REJECTED" | "WITHDRAWN";

export type TaxonomyItem = { id: string; name: string; slug: string };
export type Taxonomy = {
  industries: (TaxonomyItem & { count?: number })[];
  regions: TaxonomyItem[];
};

/** Rich text document from the editor (Tiptap JSON). */
export type RichTextDoc = { type: "doc"; content?: Record<string, unknown>[] };

export type Organisation = {
  id: string;
  name: string;
  slug: string;
  website: string | null;
  description: string | null;
  logoUrl: string | null;
  boilerplate: string | null;
  contactName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  status: OrganisationStatus;
};

/** A release as its publisher sees it (GET /api/releases/:id). */
export type Release = {
  id: string;
  /** Public slug: null until first publication. */
  slug: string | null;
  /** Short unique code; `ref` is "{title-slug}-{code}" for dashboard and admin addresses. */
  code: string;
  ref: string;
  organisation: { slug: string };
  status: ReleaseStatus;
  editable: boolean;
  rejectionReason: string | null;
  title: string;
  summary: string;
  bodyJson: RichTextDoc;
  bodyHtml: string;
  wordCount: number;
  byline: string | null;
  city: string | null;
  boilerplate: string | null;
  contactName: string;
  contactEmail: string;
  contactPhone: string | null;
  coverImageUrl: string | null;
  coverImagePublicId: string | null;
  coverImageAlt: string | null;
  industryId: string;
  regionId: string;
  industry: TaxonomyItem;
  region: TaxonomyItem;
  submittedAt: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

/** One row of the dashboard list (GET /api/releases). */
export type ReleaseListItem = Pick<
  Release,
  | "id"
  | "title"
  | "status"
  | "wordCount"
  | "createdAt"
  | "updatedAt"
  | "submittedAt"
  | "publishedAt"
> & {
  code: string;
  ref: string;
  slug: string | null;
  industry: { name: string };
  region: { name: string };
  rejectionReason: string | null;
};

export type UploadedImage = { url: string; publicId: string; width: number; height: number };

export type ReviewDecision = "APPROVED" | "REJECTED" | "UNPUBLISHED";

/** A release on the admin review page (GET /api/admin/releases/:id). */
export type AdminRelease = Omit<Release, "editable" | "rejectionReason"> & {
  featured: boolean;
  featuredAt: string | null;
  isDemo: boolean;
  organisation: {
    id: string;
    name: string;
    slug: string;
    website: string | null;
    description: string | null;
    logoUrl: string | null;
    status: OrganisationStatus;
    createdAt: string;
    owner: { name: string; email: string; emailVerifiedAt: string | null };
  };
  reviews: {
    id: string;
    decision: ReviewDecision;
    reason: string | null;
    createdAt: string;
    reviewer: { name: string };
  }[];
};

/** One row of an admin release list (GET /api/admin/releases). */
export type AdminReleaseListItem = {
  id: string;
  code: string;
  ref: string;
  slug: string | null;
  title: string;
  status: ReleaseStatus;
  featured: boolean;
  isDemo: boolean;
  submittedAt: string | null;
  publishedAt: string | null;
  updatedAt: string;
  industry: { name: string };
  region: { name: string };
  organisation: { id: string; name: string; slug: string; status: OrganisationStatus };
};

/** One row of the admin organisations list (GET /api/admin/organisations). */
export type AdminOrganisation = {
  id: string;
  name: string;
  slug: string;
  website: string | null;
  status: OrganisationStatus;
  createdAt: string;
  owner: { name: string; email: string; emailVerified: boolean };
  releaseCount: number;
};

/** A release card on public lists (FR-11). */
export type ReleaseCardData = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  coverImageUrl: string | null;
  coverImageAlt: string | null;
  publishedAt: string;
  isDemo: boolean;
  city: string | null;
  industry: { name: string; slug: string };
  region: { name: string; slug: string };
  organisation: { name: string; slug: string };
};

export type Paged<T> = {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

/** GET /api/public/releases/:slug */
export type PublicRelease = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  bodyHtml: string;
  byline: string | null;
  city: string | null;
  boilerplate: string | null;
  contactName: string;
  contactEmail: string;
  contactPhone: string | null;
  coverImageUrl: string | null;
  coverImageAlt: string | null;
  publishedAt: string;
  updatedAt: string;
  isDemo: boolean;
  industry: { name: string; slug: string };
  region: { name: string; slug: string };
  organisation: { name: string; slug: string; logoUrl: string | null; website: string | null };
};

/** GET /admin/overview (FR-39). */
export type AdminOverview = {
  users: {
    readers: number;
    publishers: number;
    readersUnverified: number;
    publishersUnverified: number;
    newReaders30d: number;
    newPublishers30d: number;
  };
  organisations: Record<OrganisationStatus, number> & { total: number };
  releases: Record<ReleaseStatus, number> & {
    total: number;
    published30d: number;
    featured: number;
    oldestPendingAt: string | null;
  };
  publishers: {
    id: string;
    name: string;
    slug: string;
    status: OrganisationStatus;
    ownerName: string;
    isDemo: boolean;
    live: number;
    pending: number;
    drafts: number;
    total: number;
    lastPublishedAt: string | null;
    joinedAt: string;
  }[];
  publishersShown: number;
};
