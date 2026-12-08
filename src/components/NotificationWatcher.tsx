import { useEffect } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";

export default function NotificationWatcher({ onUnreadChange }: { onUnreadChange: (count: number) => void }) {
  useEffect(() => {
    if (!supabase) return;
    let channel: RealtimeChannel | null = null;
    let active = true;
    async function watch(userId: string | null) {
      if (channel) { await supabase?.removeChannel(channel); channel = null; }
      if (!userId || !active) { onUnreadChange(0); return; }
      const refresh = async () => {
        const { count, error } = await supabase!.from("notifications").select("id", { count: "exact", head: true }).eq("recipient_id", userId).is("read_at", null);
        if (!error && active) onUnreadChange(count ?? 0);
      };
      await refresh();
      channel = supabase!.channel("notification-badge-" + userId)
        .on("postgres_changes", { event: "*", schema: "public", table: "notifications", filter: "recipient_id=eq." + userId }, () => { void refresh(); })
        .subscribe(status => { if (status === "SUBSCRIBED") void refresh(); });
    }
    void supabase.auth.getUser().then(({ data }) => watch(data.user?.id ?? null));
    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => { void watch(session?.user.id ?? null); });
    return () => {
      active = false;
      authListener.subscription.unsubscribe();
      if (channel) void supabase?.removeChannel(channel);
    };
  }, [onUnreadChange]);
  return null;
}
