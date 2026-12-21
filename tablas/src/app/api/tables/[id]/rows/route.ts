import { errorJson, json, ownerKey, requireViewer } from "@/lib/auth";
import { addRow, httpError } from "@/lib/store";
import type { CellValue } from "@/lib/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(request: Request, ctx: Ctx) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const { id } = await ctx.params;
  let body: { cells?: Record<string, CellValue> } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    body = {};
  }
  try {
    const table = await addRow(ownerKey(viewer), id, body.cells ?? {});
    if (!table) return errorJson("Tabla no encontrada", 404);
    return json({ table }, 201);
  } catch (error) {
    const { message, status } = httpError(error);
    return errorJson(message, status);
  }
}
