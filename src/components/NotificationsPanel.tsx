import { useCallback, useEffect, useState } from "react";
import { Bell, CheckCheck, Heart, MessageCircle, UserRound, Mail } from "lucide-react";
import { supabase } from "../lib/supabase";

type NotificationRow = {
  id: string; type: "follow" | "post_like" | "comment" | "comment_like" | "message";
  message: string; created_at: string; read_at: string | null;
  actor: { display_name: string; username: string | null; avatar_url: string | null } | null;
};

function timeAgo(value: string) {
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 1000));
  if (seconds < 60) return seconds + "s";
  if (seconds < 3600) return Math.floor(seconds / 60) + "m";
  if (seconds < 86400) return Math.floor(seconds / 3600) + "h";
  return Math.floor(seconds / 86400) + "d";
}

export default function NotificationsPanel({ onUnreadChange }: { onUnreadChange?: (count: number) => void }) {
  const [userId, setUserId] = useState("");
  const [items, setItems] = useState<NotificationRow[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!supabase) throw new Error("Supabase is not configured.");
    const { data, error: queryError } = await supabase.from("notifications")
      .select("id,type,message,created_at,read_at,actor:profiles!notifications_actor_id_fkey(display_name,username,avatar_url)")
      .order("created_at", { ascending: false }).limit(60);
    if (queryError) throw queryError;
    const rows = (data ?? []) as unknown as NotificationRow[];
    setItems(rows);
    onUnreadChange?.(rows.filter(item => !item.read_at).length);
  }, [onUnreadChange]);

  useEffect(() => {
    let active = true;
    async function start() {
      try {
        if (!supabase) throw new Error("Supabase is not configured.");
        const { data, error: authError } = await supabase.auth.getUser();
        if (authError) throw authError;
        if (!data.user) throw new Error("Sign in to see notifications.");
        if (!active) return;
        setUserId(data.user.id);
        await load();
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Could not load notifications.");
      } finally { if (active) setLoading(false); }
    }
    void start();
    return () => { active = false; };
  }, [load]);

  useEffect(() => {
    if (!supabase || !userId) return;
    const channel = supabase.channel("grootplus-notifications-" + userId)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: "recipient_id=eq." + userId }, () => { void load(); })
      .subscribe(status => { if (status === "SUBSCRIBED") void load(); });
    return () => { void supabase?.removeChannel(channel); };
  }, [userId, load]);

  async function markRead(id: string) {
    if (!supabase) return;
    const now = new Date().toISOString();
    setItems(current => current.map(item => item.id === id ? { ...item, read_at: now } : item));
    const { error: updateError } = await supabase.from("notifications").update({ read_at: now }).eq("id", id);
    if (updateError) { setError(updateError.message); await load(); }
  }

  async function markAllRead() {
    if (!supabase || !userId) return;
    const now = new Date().toISOString();
    setItems(current => current.map(item => ({ ...item, read_at: item.read_at || now })));
    const { error: updateError } = await supabase.from("notifications").update({ read_at: now }).eq("recipient_id", userId).is("read_at", null);
    if (updateError) { setError(updateError.message); await load(); }
  }

  const Icon = ({ type }: { type: NotificationRow["type"] }) => {
    if (type === "follow") return <UserRound size={18}/>;
    if (type === "post_like" || type === "comment_like") return <Heart size={18}/>;
    if (type === "comment") return <MessageCircle size={18}/>;
    return <Mail size={18}/>;
  };

  return <section className="settings-card notifications-panel">
    <div className="card-title-row"><div><h2>Notifications</h2><p>Live activity from your Grootplus community.</p></div><button className="outline-button compact" onClick={() => void markAllRead()}><CheckCheck size={14}/> Mark all read</button></div>
    {error && <div className="preview-disclaimer" role="alert"><p>{error}</p></div>}
    {loading ? <p>Loading notifications…</p> : !userId ? <p>Sign in to see notifications.</p> : items.length === 0 ? <div className="empty-notifications"><Bell size={28}/><strong>You're all caught up</strong><span>New follows, likes, comments and messages will appear here.</span></div> :
      <div className="notification-list">{items.map(item => <button key={item.id} className={"notification-row" + (!item.read_at ? " unread" : "")} onClick={() => !item.read_at && void markRead(item.id)}>
        <span className="notification-icon"><Icon type={item.type}/></span><span className="notification-copy"><strong>{item.actor?.display_name || item.actor?.username || "A Grootplus member"}</strong> {item.message}<small>{timeAgo(item.created_at)}</small></span>{!item.read_at && <i className="unread-dot"/>}
      </button>)}</div>}
  </section>;
}
