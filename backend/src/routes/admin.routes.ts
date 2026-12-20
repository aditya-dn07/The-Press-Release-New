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
import {
  adminOrganisationQuery,
  adminReleaseQuery,
  featureSchema,
  reasonSchema,
} from "../validators/admin.js";

// Admin routes (PRD 4.5, TRD 12). Every route needs role ADMIN.
export const adminRouter = Router();
adminRouter.use(requireRole("ADMIN"));

type IdRequest = Request<{ id: string }>;

adminRouter.get("/releases", async (req, res) => {
  const { status } = adminReleaseQuery.parse(req.query);
  res.json(await listReleasesForAdmin(status));
});

adminRouter.get("/releases/:id", async (req: IdRequest, res) => {
  res.json({ release: await findReleaseForAdmin(req.params.id) });
});

adminRouter.post("/releases/:id/approve", async (req: IdRequest, res) => {
  await approveRelease(req.params.id, req.user!.id);
  res.json({ release: await findReleaseForAdmin(req.params.id) });
});

adminRouter.post(
  "/releases/:id/reject",
  validateBody(reasonSchema),
  async (req: IdRequest, res) => {
    await rejectRelease(req.params.id, req.user!.id, req.body.reason);
    res.json({ release: await findReleaseForAdmin(req.params.id) });
  },
);

adminRouter.post(
  "/releases/:id/unpublish",
  validateBody(reasonSchema),
  async (req: IdRequest, res) => {
    await unpublishRelease(req.params.id, req.user!.id, req.body.reason);
    res.json({ release: await findReleaseForAdmin(req.params.id) });
  },
);

adminRouter.post(
  "/releases/:id/feature",
  validateBody(featureSchema),
  async (req: IdRequest, res) => {
    await setFeatured(req.params.id, req.body.featured);
    res.json({ release: await findReleaseForAdmin(req.params.id) });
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
