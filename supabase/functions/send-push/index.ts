// @ts-nocheck
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import * as webpush from 'jsr:@negrel/webpush@0.5.0';

let appServerPromise: Promise<webpush.ApplicationServer> | null = null;

function base64UrlToBytes(base64Url: string): Uint8Array {
  const padding = '='.repeat((4 - (base64Url.length % 4)) % 4);
  const base64 = (base64Url + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) {
    bytes[i] = raw.charCodeAt(i);
  }
  return bytes;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function getAppServer() {
  if (!appServerPromise) {
    appServerPromise = (async () => {
      const pubBytes = base64UrlToBytes(Deno.env.get('VAPID_PUBLIC_KEY')!.trim());
      const privB64 = Deno.env.get('VAPID_PRIVATE_KEY')!.trim();

      // Uncompressed P-256 public key is 65 bytes: 0x04 || x (32 bytes) || y (32 bytes)
      const x = bytesToBase64Url(pubBytes.slice(1, 33));
      const y = bytesToBase64Url(pubBytes.slice(33, 65));

      const publicKeyJwk = {
        kty: 'EC',
        crv: 'P-256',
        x,
        y,
        ext: true,
      };
      const privateKeyJwk = {
        kty: 'EC',
        crv: 'P-256',
        x,
        y,
        d: privB64,
        ext: true,
      };

      const vapidKeys = await webpush.importVapidKeys({
        publicKey: publicKeyJwk,
        privateKey: privateKeyJwk,
      });

      return webpush.ApplicationServer.new({
        contactInformation: 'mailto:inboat@utmdevs.com',
        vapidKeys,
      });
    })();
  }
  return appServerPromise;
}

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

    const appServer = await getAppServer();

    const results = await Promise.all(
      (subs || []).map(async (sub: { endpoint: string; p256dh: string; auth: string }) => {
        try {
          const subscriber = appServer.subscribe({
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          });
          await subscriber.pushTextMessage(
            JSON.stringify({ title, body, url: '/' }),
            {}
          );
          return { ok: true, endpoint: sub.endpoint.slice(0, 40) };
        } catch (e: any) {
          console.error('Push failed:', e?.message || String(e));
          return { ok: false, error: e?.message || String(e) };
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