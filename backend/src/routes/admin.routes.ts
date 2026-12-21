import { Router, type Request } from "express";
import { requireRole } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import {
  approveRelease,
  changeOrganisationStatus,
  findReleaseForAdmin,
  listOrganisations,
  listReleasesForAdmin,
  rejectRelease,
  setFeatured,
  unpublishRelease,
} from "../services/admin.service.js";
import { adminOverview } from "../services/admin-overview.service.js";
import { resolveReleaseId } from "../services/release.service.js";
import {
  adminOrganisationQuery,
  adminReleaseQuery,
  featureSchema,
  reasonSchema,
} from "../validators/admin.js";

// Admin routes (PRD 4.5, TRD 12). Every route needs role ADMIN. A release :id is its id or its
// "{title-slug}-{code}" reference (resolveReleaseId).
export const adminRouter = Router();
adminRouter.use(requireRole("ADMIN"));

type IdRequest = Request<{ id: string }>;

// Counts for the admin overview page (FR-39).
adminRouter.get("/overview", async (_req, res) => {
  res.json(await adminOverview());
});

adminRouter.get("/releases", async (req, res) => {
  const { status } = adminReleaseQuery.parse(req.query);
  res.json(await listReleasesForAdmin(status));
});

adminRouter.get("/releases/:id", async (req: IdRequest, res) => {
  const id = await resolveReleaseId(req.params.id);
  res.json({ release: await findReleaseForAdmin(id) });
});

adminRouter.post("/releases/:id/approve", async (req: IdRequest, res) => {
  const id = await resolveReleaseId(req.params.id);
  await approveRelease(id, req.user!.id);
  res.json({ release: await findReleaseForAdmin(id) });
});

adminRouter.post(
  "/releases/:id/reject",
  validateBody(reasonSchema),
  async (req: IdRequest, res) => {
    const id = await resolveReleaseId(req.params.id);
    await rejectRelease(id, req.user!.id, req.body.reason);
    res.json({ release: await findReleaseForAdmin(id) });
  },
);

adminRouter.post(
  "/releases/:id/unpublish",
  validateBody(reasonSchema),
  async (req: IdRequest, res) => {
    const id = await resolveReleaseId(req.params.id);
    await unpublishRelease(id, req.user!.id, req.body.reason);
    res.json({ release: await findReleaseForAdmin(id) });
  },
);

adminRouter.post(
  "/releases/:id/feature",
  validateBody(featureSchema),
  async (req: IdRequest, res) => {
    const id = await resolveReleaseId(req.params.id);
    await setFeatured(id, req.body.featured);
    res.json({ release: await findReleaseForAdmin(id) });
  },
);

adminRouter.get("/organisations", async (req, res) => {
  const { status } = adminOrganisationQuery.parse(req.query);
  res.json(await listOrganisations(status));
});

for (const action of ["verify", "suspend", "reactivate"] as const) {
  adminRouter.post(`/organisations/:id/${action}`, async (req: IdRequest, res) => {
    res.json({ organisation: await changeOrganisationStatus(req.params.id, action) });
  });
}
