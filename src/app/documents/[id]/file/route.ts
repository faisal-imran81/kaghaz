import { NextResponse, type NextRequest } from "next/server";
import { DOCUMENTS_BUCKET, isUuid } from "@/lib/documents/storage-path";
import { createClient } from "@/lib/supabase/server";

/**
 * Opens a document's file. The bucket is private, so this hands out a link
 * that works for one minute, and only to the document's owner: row level
 * security hides everyone else's documents, so they get a 404.
 */
export async function GET(
  _request: NextRequest,
  { params }: RouteContext<"/documents/[id]/file">,
) {
  const { id } = await params;
  if (!isUuid(id)) return new NextResponse("Not found", { status: 404 });

  const supabase = await createClient();
  const { data: document } = await supabase
    .from("documents")
    .select("storage_path")
    .eq("id", id)
    .maybeSingle();
  if (!document?.storage_path) return new NextResponse("Not found", { status: 404 });

  const { data: signed } = await supabase.storage
    .from(DOCUMENTS_BUCKET)
    .createSignedUrl(document.storage_path, 60);
  if (!signed) return new NextResponse("Not found", { status: 404 });

  const response = NextResponse.redirect(signed.signedUrl);
  // The link is personal and short-lived; never let a cache keep it.
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
