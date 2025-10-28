import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { createReadStream } from "fs";
import dotenv from "dotenv";
dotenv.config();

const s3Client = new S3Client({
  region: process.env.A_REGION || "us-east-1",
  credentials: {
    accessKeyId: process.env.A_ACCESS_KEY_ID || "",
    secretAccessKey: process.env.A_SECRET_ACCESS_KEY || "",
  },
});

const bucketName = process.env.S3_BUCKET_NAME || "noter-audio-files";

export const s3Services = {
  uploadAudioToS3: async (
    filePath: string,
    fileName: string,
    metadata: Record<string, string> = {}
  ) => {
    const fileStream = createReadStream(filePath);
    const s3Key = `noter/${fileName}`;

    const cleanMetadata: Record<string, string> = {
      uploadedAt: new Date().toISOString(),
      ...metadata,
    };

    const command = new PutObjectCommand({
      Bucket: bucketName,
      Key: s3Key,
      Body: fileStream,
      ContentType: "audio/mpeg",
      Metadata: cleanMetadata,
    });

    try {
      await s3Client.send(command);
    } catch (error) {
      console.error("S3 upload error:", error);
      throw new Error(
        `S3 upload failed: ${
          error instanceof Error ? error.message : "Unknown"
        }`
      );
    }

    const audioUrl = `https://${bucketName}.s3.${
      process.env.A_REGION || "us-east-1"
    }.amazonaws.com/${s3Key}`;

    return { s3Key, audioUrl };
  },
};
