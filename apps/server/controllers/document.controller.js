import catchAsync from "../utils/catchAsync";
import crypto from "node:crypto";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import config from "../config/config.js";
import r2Client from "../config/r2.js";
import { Document } from "../models/document.model";
import { aiEngineClient } from "../services/aiEngine.client";

export const getWorkspaceDocuments = catchAsync(async (req, res) => {
  const docs = await Document.find({
    workspaceId: req.workspaceId,
  })
    .select("-storagePath -fileHash")
    .sort({ createdAt: -1 });

  res.status(200).json({
    success: true,
    results: docs.length,
    data: {
      docs,
    },
  });
});

const calculateFileHash = (fileBuffer) => {
  return crypto.createHash("sha256").update(fileBuffer).digest("hex");
};

const processIngestion = async (document) => {
  try {
    const fileUrl = await getSignedUrl(
      r2Client,
      new GetObjectCommand({
        Bucket: config.r2.bucketName,
        Key: document.storagePath,
      }),
      { expiresIn: 300 },
    );

    const result = await aiEngineClient.ingestDocument({
      documentId: document._id,
      workspaceId: document.workspaceId,
      fileUrl,
      fileName: document.fileName,
    });

    await Document.findByIdAndUpdate(document._id, {
      status: "indexed",
      chunkCount: result.chunksIndexed || 0,
    });

    console.log(result);
    console.log(`Document ${document._id} successfully indexed!`);
  } catch (error) {
    console.error(`Ingestion failed for doc ${document._id}:`, error.message);

    await Document.findByIdAndUpdate(document._id, {
      status: "failed",
      errorReason: error.message,
    });
  }
};

export const uploadDocument = catchAsync(async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "No PDF file uploaded" });
  }
  const { workspaceId } = req;
  const uploadedBy = req.user._id;

  const fileHash = calculateFileHash(req.file.buffer);

  const existingDoc = await Document.findOne({
    workspaceId,
    fileHash,
    status: { $in: ["processing", "indexed"] },
  });

  if (existingDoc) {
    return res.status(409).json({
      success: false,
      error: {
        code: "DUPLICATE_DOCUMENT",
        message: `This exact document already exists as '${existingDoc.fileName}'.`,
        existingDocumentId: existingDoc._id,
      },
    });
  }

  const r2Key = `workspaces/${workspaceId}/${crypto.randomUUID()}.pdf`;

  await r2Client.send(
    new PutObjectCommand({
      Bucket: config.r2.bucketName,
      Key: r2Key,
      Body: req.file.buffer,
      ContentType: req.file.mimetype,
    }),
  );

  let document;
  try {
    document = await Document.create({
      workspaceId,
      uploadedBy,
      fileName: req.file.originalname,
      fileHash,
      fileSize: req.file.size,
      mimeType: req.file.mimetype,
      storagePath: r2Key,
      status: "processing",
    });
  } catch (error) {
    await r2Client
      .send(
        new DeleteObjectCommand({
          Bucket: config.r2.bucketName,
          Key: r2Key,
        }),
      )
      .catch(() => {});
    throw error;
  }

  await processIngestion(document);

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
