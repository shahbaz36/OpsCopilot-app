import catchAsync from "../utils/catchAsync";
import fs from "node:fs/promises";
import crypto from "node:crypto";
import { Document } from "../models/document.model";

export const getWorkspaceDocuments = (req, res) => {
  res.status(200).json({
    success: true,
    message: "Documents retrieved successfully",
    data: {
      documents: [],
    },
  });
};

const calculateFileHash = async (filePath) => {
  const fileBuffer = await fs.readFile(filePath);
  return crypto.createHash("sha256").update(fileBuffer).digest("hex");
};

export const uploadDocument = catchAsync(async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "No PDF file uploaded" });
  }
  const { workspaceId } = req;
  const uploadedBy = req.user._id;
  const filePath = req.file.path;

  const fileHash = await calculateFileHash(filePath);

  const existingDoc = await Document.findOne({
    workspaceId,
    fileHash,
    status: { $in: ["processing", "indexed"] },
  });

  if (existingDoc) {
    // Delete from local storage
    await fs.unlink(filePath);
    return res.status(409).json({
      success: false,
      error: {
        code: "DUPLICATE_DOCUMENT",
        message: `This exact document already exists as '${existingDoc.fileName}'.`,
        existingDocumentId: existingDoc._id,
      },
    });
  }

  const document = await Document.create({
    workspaceId,
    uploadedBy,
    fileName: req.file.originalname,
    fileHash,
    fileSize: req.file.size,
    mimeType: req.file.mimetype,
    storagePath: filePath,
    status: "processing",
  });

  res.status(202).json({
    success: true,
    data: {
      documentId: document._id,
      fileName: document.fileName,
      status: document.status,
    },
  });

  // call ingest pipeline
  console.log("ingesting doc");
});
