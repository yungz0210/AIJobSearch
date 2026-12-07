import { NextRequest, NextResponse } from "next/server";
import { parseJobUrl, parseResumeFile } from "@/lib/parser";

export async function POST(req: NextRequest) {
  try {
    const contentType = req.headers.get("content-type") || "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("file");
      if (!file || !(file instanceof File)) {
        return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
      }
      if (file.size > 10 * 1024 * 1024) {
        return NextResponse.json({ error: "File exceeds 10MB limit" }, { status: 400 });
      }
      const arrayBuf = await file.arrayBuffer();
      const text = await parseResumeFile(file.name, Buffer.from(arrayBuf));
      if (!text) {
        return NextResponse.json({ error: "No readable text found in file" }, { status: 400 });
      }
      return NextResponse.json({ text, fileName: file.name, charCount: text.length });
    }

    const body = (await req.json()) as { url?: string };
    if (!body.url?.trim()) {
      return NextResponse.json({ error: "Provide a file upload or a job URL" }, { status: 400 });
    }
    const text = await parseJobUrl(body.url.trim());
    return NextResponse.json({ text, url: body.url.trim(), charCount: text.length });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Parsing failed" },
      { status: 400 }
    );
  }
}
