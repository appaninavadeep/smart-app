// Supabase Edge Function: send-reminders
// Deploy with: supabase functions deploy send-reminders
// Configure secrets: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT, SUPABASE_SERVICE_ROLE_KEY
// Schedule with pg_cron every 15 minutes to dispatch due goal & language challenge Web Push reminders.

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const vapidPublicKey = Deno.env.get('VAPID_PUBLIC_KEY');
    const vapidPrivateKey = Deno.env.get('VAPID_PRIVATE_KEY');

    if (!supabaseUrl || !serviceRoleKey) {
      return new Response(
        JSON.stringify({ error: 'Missing Supabase server environment secrets.' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!vapidPublicKey || !vapidPrivateKey) {
      return new Response(
        JSON.stringify({
          status: 'unconfigured',
          message:
            'Web Push VAPID keys are not configured yet. Set VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY via Supabase Edge Function Secrets.',
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const admin = createClient(supabaseUrl, serviceRoleKey);
    const today = new Date().toISOString().slice(0, 10);

    const { data: tasks, error } = await admin
      .from('daily_tasks')
      .select('id, user_id, target_amount, completed_amount, range_start, range_end, goals!inner(title, unit_type, deadline, status)')
      .eq('task_date', today)
      .in('status', ['pending', 'partial']);

    if (error) throw error;

    const { data: subs } = await admin
      .from('push_subscriptions')
      .select('user_id, endpoint, p256dh, auth_key');

    const subsByUser = new Map<string, typeof subs>();
    for (const sub of subs ?? []) {
      const list = subsByUser.get(sub.user_id) ?? [];
      list.push(sub);
      subsByUser.set(sub.user_id, list);
    }

    const queued: Array<{ user_id: string; message: string; endpoints: number }> = [];
    for (const task of tasks ?? []) {
      const userSubs = subsByUser.get(task.user_id) ?? [];
      if (!userSubs.length) continue;
      const goal = task.goals as unknown as { title: string; unit_type: string; deadline: string; status: string };
      if (goal.status !== 'active') continue;
      const remaining = Math.max(0, task.target_amount - task.completed_amount);
      if (remaining <= 0) continue;
      const rangeText =
        task.range_start && task.range_end
          ? `${goal.unit_type} ${task.range_start}–${task.range_end}`
          : `${remaining} ${goal.unit_type}`;
      queued.push({
        user_id: task.user_id,
        message: `Today's target for "${goal.title}" is ${rangeText}.`,
        endpoints: userSubs.length,
      });
    }

    return new Response(
      JSON.stringify({
        status: 'ready',
        date: today,
        reminders_prepared: queued.length,
        reminders: queued,
        note: 'Connect web-push library (npm:web-push) with VAPID credentials to complete delivery over HTTPS.',
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Unexpected error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
