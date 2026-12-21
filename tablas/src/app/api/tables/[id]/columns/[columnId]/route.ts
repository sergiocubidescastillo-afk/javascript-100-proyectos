import { errorJson, json, ownerKey, requireViewer } from "@/lib/auth";
import { deleteColumn, httpError, updateColumn } from "@/lib/store";
import type { SelectOption } from "@/lib/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string; columnId: string }> };

export async function PATCH(request: Request, ctx: Ctx) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const { id, columnId } = await ctx.params;
  let body: { name?: string; type?: string; options?: SelectOption[] } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return errorJson("JSON inválido", 400);
  }
  try {
    const table = await updateColumn(ownerKey(viewer), id, columnId, body);
    if (!table) return errorJson("No encontrada", 404);
    return json({ table });
  } catch (error) {
    const { message, status } = httpError(error);
    return errorJson(message, status);
  }
}

export async function DELETE(request: Request, ctx: Ctx) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const { id, columnId } = await ctx.params;
  try {
    const table = await deleteColumn(ownerKey(viewer), id, columnId);
    if (!table) return errorJson("No encontrada", 404);
    return json({ table });
  } catch (error) {
    const { message, status } = httpError(error);
    return errorJson(message, status);
  }
}
