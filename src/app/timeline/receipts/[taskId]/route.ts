import { NextResponse, type NextRequest } from "next/server";
import { DOCUMENTS_BUCKET, isUuid } from "@/lib/documents/storage-path";
import { createClient } from "@/lib/supabase/server";

/**
 * Opens a task's receipt through a link that works for one minute. Row level
 * security hides other people's tasks, so they get a 404.
 */
export async function GET(
  _request: NextRequest,
  { params }: RouteContext<"/timeline/receipts/[taskId]">,
) {
  const { taskId } = await params;
  if (!isUuid(taskId)) return new NextResponse("Not found", { status: 404 });

  const supabase = await createClient();
  const { data: task } = await supabase
    .from("tasks")
    .select("receipt_path")
    .eq("id", taskId)
    .maybeSingle();
  if (!task?.receipt_path) return new NextResponse("Not found", { status: 404 });

  const { data: signed } = await supabase.storage
    .from(DOCUMENTS_BUCKET)
    .createSignedUrl(task.receipt_path, 60);
  if (!signed) return new NextResponse("Not found", { status: 404 });

  const response = NextResponse.redirect(signed.signedUrl);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
