import { NextRequest, NextResponse } from "next/server";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { getUserFromRequest } from "../../../../lib/auth";
import { MAX_UPLOAD_FILE_SIZE_BYTES, UPLOAD_SIZE_LIMIT_MESSAGE } from "@/shared/upload-limits";

const s3Client = new S3Client({
  region: "auto",
  endpoint: process.env.R2_ENDPOINT,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID!,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
  },
});

export async function POST(request: NextRequest) {
  try {
    const user = await getUserFromRequest(request);
    if (!user || user.role !== "parent") {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || typeof file === "string") {
      return NextResponse.json({ success: false, error: "No file provided" }, { status: 400 });
    }

    if (file.size > MAX_UPLOAD_FILE_SIZE_BYTES) {
      return NextResponse.json({ success: false, error: UPLOAD_SIZE_LIMIT_MESSAGE }, { status: 413 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const fileName = `parent-${user.id}/${Date.now()}-${file.name}`;

    await s3Client.send(
      new PutObjectCommand({
        Bucket: process.env.R2_BUCKET_NAME,
        Key: fileName,
        Body: buffer,
        ContentType: file.type,
      })
    );

    const fileUrl = `${process.env.R2_PUBLIC_URL}/${fileName}`;

    return NextResponse.json({
      success: true,
      url: fileUrl,
      fileName: file.name,
      size: file.size,
    });
  } catch (error: any) {
    console.error("Parent upload error:", error);
    const isTooLarge = /request\s+entity\s+too\s+large|payload\s+too\s+large|entity\s+too\s+large/i.test(
      error instanceof Error ? error.message : ""
    );
    return NextResponse.json({
      success: false,
      error: isTooLarge ? UPLOAD_SIZE_LIMIT_MESSAGE : "We couldn't upload the receipt. Please try again.",
    }, { status: isTooLarge ? 413 : 500 });
  }
}
