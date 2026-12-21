import { errorJson, json, ownerKey, requireViewer } from "@/lib/auth";
import { createFromTemplate, httpError, listTables } from "@/lib/store";
import type { TemplateId } from "@/lib/templates";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  try {
    return json({ tables: await listTables(ownerKey(viewer)) });
  } catch (error) {
    const { message, status } = httpError(error);
    return errorJson(message, status);
  }
}

export async function POST(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  let body: { template?: string; name?: string } = {};
  try {
    body = (await request.json()) as { template?: string; name?: string };
  } catch {
    body = {};
  }
  try {
    const table = await createFromTemplate(
      ownerKey(viewer),
      (body.template || "blank") as TemplateId,
      body.name,
    );
    return json({ table }, 201);
  } catch (error) {
    const { message, status } = httpError(error);
    return errorJson(message, status);
  }
}
