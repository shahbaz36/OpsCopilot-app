import multer from "multer";
import { fileURLToPath } from "node:url";
import crypto from "node:crypto";
import AppError from "../utils/AppError";

const uploadDir = fileURLToPath(
  new URL("../storage/uploads/", import.meta.url),
);

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueName = `${crypto.randomUUID()}.pdf`;
    cb(null, uniqueName);
  },
});

const fileFilter = (req, file, cb) => {
  if (file.mimetype !== "application/pdf") {
    return cb(new AppError("Only pdf files are allowed", 400));
  }
  cb(null, true);
};

export const uploadPdf = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024,
    files: 1,
  },
});
