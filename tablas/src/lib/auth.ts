import {
  requireIdentity,
  type VerifiedIdentity,
} from "../../cursor/identity";

const NO_STORE = { "cache-control": "private, no-store" };

export async function requireViewer(
  request: Request,
): Promise<VerifiedIdentity | Response> {
  const identity = await requireIdentity(request);
  if (identity instanceof Response) {
    const body = await identity.text();
    return new Response(body, {
      status: identity.status,
      headers: { "content-type": "application/json", ...NO_STORE },
    });
  }
  return identity;
}

export function ownerKey(identity: VerifiedIdentity): string {
  return `${identity.stage}:${identity.sub}`;
}

export function json(data: unknown, status = 200): Response {
  return Response.json(data, { status, headers: NO_STORE });
}

export function errorJson(message: string, status: number): Response {
  return json({ error: message }, status);
}
