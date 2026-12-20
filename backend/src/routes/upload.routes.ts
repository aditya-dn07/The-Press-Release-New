import { Router } from "express";
import multer from "multer";
import { limits } from "../config/limits.js";
import { requireRole } from "../middleware/auth.js";
import { AppError } from "../middleware/error.js";
import { rateLimits } from "../middleware/rateLimit.js";
import { checkImage, imageStore, organisationFolder } from "../services/image.service.js";

// Files are held in memory (max 5 MB), checked, then sent to Cloudinary (TRD 9).
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: limits.image.maxBytes, files: 1, fields: 5 },
});

export const uploadRouter = Router();

uploadRouter.post(
  "/image",
  requireRole("PUBLISHER"),
  rateLimits.upload,
  upload.single("file"),
  async (req, res) => {
    const organisation = req.user?.organisation;
    if (!organisation) throw new AppError(403, "FORBIDDEN", "Your account has no organisation");
    if (!req.file)
      throw new AppError(400, "VALIDATION_ERROR", "No image was sent", {
        file: "Choose an image to upload",
      });
    const type = checkImage(req.file);
    const image = await imageStore.upload(
      req.file.buffer,
      type,
      organisationFolder(organisation.id),
    );
    res.status(201).json(image);
  },
);
