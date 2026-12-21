import { errorJson, json, ownerKey, requireViewer } from "@/lib/auth";
import { addColumn, httpError } from "@/lib/store";
import type { SelectOption } from "@/lib/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(request: Request, ctx: Ctx) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const { id } = await ctx.params;
  let body: { name?: string; type?: string; options?: SelectOption[] } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    body = {};
  }
  try {
    const table = await addColumn(ownerKey(viewer), id, body);
    if (!table) return errorJson("Tabla no encontrada", 404);
    return json({ table }, 201);
  } catch (error) {
    const { message, status } = httpError(error);
    return errorJson(message, status);
  }
}
