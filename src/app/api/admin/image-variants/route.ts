import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/adminAuth';
import { deleteVariants, ingestImageUrl, rewriteImageUrls, scanImageUrls } from '@/lib/images/server';

// Готовите размери на снимките (src/lib/images/server.ts). Вика се от Медийната библиотека:
//   ingest  { url }      — прави размерите на една снимка (след качване или от бутона за стари снимки)
//   scan                 — намира всички адреси на снимки в базата, които още нямат размери
//   rewrite { mapping }  — заменя старите адреси с новите във всички турове, статии, настройки…
//   delete  { url }      — трие размерите на снимка (при изтриване от библиотеката)
// Една снимка на заявка — смаляването отнема 1–3 s, а така никоя заявка не стига лимита на времето.
export const runtime = 'nodejs';

export async function POST(request: Request) {
  const authError = await requireAdmin();
  if (authError) return authError;

  let body: { action?: string; url?: string; mapping?: Record<string, string> };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Невалидна заявка' }, { status: 400 });
  }

  try {
    switch (body.action) {
      case 'ingest': {
        if (!body.url) return NextResponse.json({ error: 'Липсва url' }, { status: 400 });
        return NextResponse.json({ success: true, ...(await ingestImageUrl(body.url)) });
      }
      case 'scan':
        return NextResponse.json({ success: true, urls: await scanImageUrls() });
      case 'rewrite': {
        if (!body.mapping || typeof body.mapping !== 'object') {
          return NextResponse.json({ error: 'Липсва mapping' }, { status: 400 });
        }
        return NextResponse.json({ success: true, updatedDocs: await rewriteImageUrls(body.mapping) });
      }
      case 'delete': {
        if (body.url) await deleteVariants(body.url);
        return NextResponse.json({ success: true });
      }
      default:
        return NextResponse.json({ error: 'Непознато действие' }, { status: 400 });
    }
  } catch (error: unknown) {
    console.error('[image-variants]', body.action, body.url, error);
    const message = error instanceof Error ? error.message : 'Грешка при обработка на снимката';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
