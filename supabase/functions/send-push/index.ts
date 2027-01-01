// @ts-nocheck
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import webpush from 'https://esm.sh/web-push@3.6.7?target=deno';

webpush.setVapidDetails(
  'mailto:inboat@utmdevs.com',
  Deno.env.get('VAPID_PUBLIC_KEY')!,
  Deno.env.get('VAPID_PRIVATE_KEY')!
);

Deno.serve(async (req) => {
  try {
    const payload = await req.json();
    const { table, record } = payload;

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    let title = 'InBoat Crew Alert';
    let body = 'New update from your crew.';
    let boatId: string | null = null;
    let actorId: string | null = null;

    if (table === 'opportunities') {
      boatId = record.boat_id;
      actorId = record.posted_by;
      title = `New Role: ${record.company_name}`;
      body = `${record.role_title} was just dropped by your crew!`;
    } else if (table === 'applications' && record.is_status_public) {
      actorId = record.user_id;
      const { data: opp } = await supabase
        .from('opportunities')
        .select('boat_id, company_name, role_title')
        .eq('id', record.opportunity_id)
        .maybeSingle();
      boatId = opp?.boat_id ?? null;
      title = `Crew Pulse • ${opp?.company_name || 'InBoat'}`;
      body = `A crew member updated status to "${record.status}" for ${opp?.role_title}`;
    } else if (table === 'intel_comments') {
      actorId = record.user_id;
      const { data: opp } = await supabase
        .from('opportunities')
        .select('boat_id, company_name, role_title')
        .eq('id', record.opportunity_id)
        .maybeSingle();
      boatId = opp?.boat_id ?? null;
      title = `New Intel • ${opp?.company_name || 'InBoat'}`;
      body = `${opp?.role_title}: "${String(record.content).slice(0, 80)}"`;
    } else {
      console.log('Ignored event:', table);
      return new Response('Ignored', { status: 200 });
    }

    // Find target users in the same Boat (excluding the user who triggered it)
    let targetUserIds: string[] = [];
    if (boatId) {
      const { data: members } = await supabase
        .from('boat_members')
        .select('user_id')
        .eq('boat_id', boatId);
      targetUserIds = (members || [])
        .map((m: { user_id: string }) => m.user_id)
        .filter((id: string) => id !== actorId);
    }

    if (targetUserIds.length === 0) {
      console.log('No recipients found:', { table, boatId, actorId });
      return new Response('No recipients', { status: 200 });
    }

    const { data: subs } = await supabase
      .from('push_subscriptions')
      .select('*')
      .in('user_id', targetUserIds);

    const results = await Promise.all(
      (subs || []).map(async (sub: { endpoint: string; p256dh: string; auth: string }) => {
        try {
          await webpush.sendNotification(
            { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
            JSON.stringify({ title, body, url: '/' })
          );
          return { ok: true, endpoint: sub.endpoint.slice(0, 40) };
        } catch (e: any) {
          console.error('Push failed:', e?.statusCode, e?.body || e?.message);
          return { ok: false, status: e?.statusCode, error: e?.body || String(e) };
        }
      })
    );

    console.log('Send results:', JSON.stringify(results));
    return new Response(
      JSON.stringify({ sent: results.filter((r) => r.ok).length, results }),
      { headers: { 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    console.error('Handler error:', err);
    return new Response(String(err), { status: 500 });
  }
});