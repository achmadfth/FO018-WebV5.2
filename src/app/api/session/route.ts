import { apiError, json, requireUser } from '@/lib/security';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request): Promise<Response> {
  try {
    const { user, csrfToken } = await requireUser(request);
    return json({ user, csrfToken });
  } catch (error) { return apiError(error); }
}

export async function POST(request: Request): Promise<Response> {
  try {
    const { user, csrfToken } = await requireUser(request, true);
    return json({ user, csrfToken });
  } catch (error) { return apiError(error); }
}
