import { errorJson, json, ownerKey, requireViewer } from "@/lib/auth";
import { deleteRow, httpError, updateRow } from "@/lib/store";
import type { CellValue } from "@/lib/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string; rowId: string }> };

export async function PATCH(request: Request, ctx: Ctx) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const { id, rowId } = await ctx.params;
  let body: { cells?: Record<string, CellValue> } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return errorJson("JSON inválido", 400);
  }
  if (!body.cells || typeof body.cells !== "object") {
    return errorJson("Faltan celdas", 400);
  }
  try {
    const table = await updateRow(ownerKey(viewer), id, rowId, body.cells);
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
  const { id, rowId } = await ctx.params;
  const table = await deleteRow(ownerKey(viewer), id, rowId);
  if (!table) return errorJson("No encontrada", 404);
  return json({ table });
}
