import { useCallback, useEffect, useMemo, useState } from "react";
import { Search, Send, MessageCircle, Pencil, Trash2 } from "lucide-react";
import { supabase } from "../lib/supabase";
import {
  createConversation, deleteMessage, editMessage, getConversationMessages,
  getMyConversations, markConversationRead, sendMessage, subscribeToConversation,
  type Conversation, type Message,
} from "../lib/messaging";

type Person = { id: string; username: string | null; display_name: string; avatar_url: string | null };
export default function MessagesPanel({ initialConversationId, initialMessageId }: { initialConversationId?: string | null; initialMessageId?: string | null }) {
  const [userId, setUserId] = useState("");
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [search, setSearch] = useState("");
  const [people, setPeople] = useState<Person[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [actionId, setActionId] = useState("");
  const [editingId, setEditingId] = useState("");
  const [editDraft, setEditDraft] = useState("");

  const selected = conversations.find((item) => item.id === selectedId) ?? null;
  const otherMembers = useMemo(
    () => selected?.conversation_members.filter((member) => member.user_id !== userId) ?? [],
    [selected, userId],
  );

  const refreshConversations = useCallback(async () => {
    const rows = await getMyConversations();
    setConversations(rows);
    setSelectedId((current) => current && rows.some((row) => row.id === current) ? current : "");
  }, []);

  const refreshMessages = useCallback(async (conversationId: string) => {
    const rows = await getConversationMessages(conversationId);
    setMessages(rows);
    await markConversationRead(conversationId);
  }, []);

  useEffect(() => {
    let active = true;
    async function start() {
      try {
        const client = supabase;
        if (!client) throw new Error("Messaging services are not configured.");
        const { data, error: authError } = await client.auth.getUser();
        if (authError) throw authError;
        if (!data.user) throw new Error("Please sign in to use real messages.");
        if (!active) return;
        setUserId(data.user.id);
        await refreshConversations();
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Could not load messages.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void start();
    return () => { active = false; };
  }, [refreshConversations]);

  useEffect(() => {
    if (initialConversationId && conversations.some((conversation) => conversation.id === initialConversationId)) {
      setSelectedId(initialConversationId);
    }
  }, [initialConversationId, conversations]);

  useEffect(() => {
    if (!selectedId) { setMessages([]); return; }
    let active = true;
    void refreshMessages(selectedId).catch((err) => {
      if (active) setError(err instanceof Error ? err.message : "Could not load this conversation.");
    });
    const unsubscribe = subscribeToConversation(selectedId, () => {
      void refreshMessages(selectedId).catch((err) => setError(err instanceof Error ? err.message : "Message refresh failed."));
      void refreshConversations().catch(() => undefined);
    });
    return () => { active = false; unsubscribe(); };
  }, [selectedId, refreshMessages, refreshConversations]);

  useEffect(() => {
    if (!initialMessageId || !messages.some((message) => message.id === initialMessageId)) return;
    document.getElementById("notification-message-" + initialMessageId)?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [initialMessageId, messages]);

  useEffect(() => {
    let active = true;
    const client = supabase;
    const term = search.trim();
    if (!term || !client || !userId) { setPeople([]); return; }
    const timer = window.setTimeout(async () => {
      const { data, error: queryError } = await client
        .from("profiles")
        .select("id,username,display_name,avatar_url")
        .neq("id", userId)
        .or(`username.ilike.%${term}%,display_name.ilike.%${term}%`)
        .limit(8);
      if (!active) return;
      if (queryError) setError(queryError.message);
      else setPeople((data ?? []) as Person[]);
    }, 250);
    return () => { active = false; window.clearTimeout(timer); };
  }, [search, userId]);

  async function startConversation(person: Person) {
    setBusy(true); setError("");
    try {
      const id = await createConversation([person.id]);
      await refreshConversations();
      setSelectedId(id);
      setSearch("");
      setPeople([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start conversation.");
    } finally { setBusy(false); }
  }

  async function submitMessage(event: React.FormEvent) {
    event.preventDefault();
    if (!draft.trim() || !selectedId || busy) return;
    setBusy(true); setError("");
    try {
      await sendMessage(selectedId, draft.trim());
      setDraft("");
      await refreshMessages(selectedId);
      await refreshConversations();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Message could not be sent.");
    } finally { setBusy(false); }
  }

  async function saveEdit(message: Message) {
    setBusy(true); setError("");
    try {
      await editMessage(message.id, editDraft);
      setEditingId(""); setEditDraft("");
      await refreshMessages(selectedId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Message could not be edited.");
    } finally { setBusy(false); }
  }

  async function removeMessage(message: Message) {
    setBusy(true); setError("");
    try {
      await deleteMessage(message.id);
      setActionId("");
      await refreshMessages(selectedId);
      await refreshConversations();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Message could not be deleted.");
    } finally { setBusy(false); }
  }

  const displayName = (person: { profile?: Person | null; user_id?: string }) =>
    person.profile?.display_name || person.profile?.username || "Grootplus member";

  return <section className="settings-card" style={{ padding: 18 }}>
    <div className="card-title-row"><div><h2>Messages</h2><p>Your private conversations, synced through your Grootplus account.</p></div><MessageCircle size={22}/></div>
    {error && <div className="preview-disclaimer" role="alert"><strong>Messages notice</strong><p>{error}</p></div>}
    {loading ? <p>Loading your conversations…</p> : !userId ? <p>Sign in to access your conversations.</p> : <div className="messages-layout">
      <div className="messages-list">
        <label style={{ display: "flex", gap: 8, alignItems: "center", border: "1px solid var(--border, #dce2eb)", borderRadius: 12, padding: "9px 11px" }}>
          <Search size={16}/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find a person" aria-label="Find a person" style={{ minWidth: 0, width: "100%", border: 0, outline: 0, background: "transparent" }}/>
        </label>
        {people.map((person) => <button key={person.id} onClick={() => void startConversation(person)} disabled={busy} style={{ display: "block", width: "100%", textAlign: "left", padding: 12, border: 0, borderBottom: "1px solid var(--border, #e5e9f0)", background: "transparent", cursor: "pointer" }}>
          <strong>{person.display_name || person.username || "Grootplus member"}</strong><small style={{ display: "block", opacity: .7 }}>@{person.username || "member"} · Start conversation</small>
        </button>)}
        <div style={{ marginTop: 12 }}>
          {conversations.map((conversation) => {
            const other = conversation.conversation_members.find((member) => member.user_id !== userId);
            const label = conversation.title || (other ? displayName(other) : "Conversation");
            return <button key={conversation.id} onClick={() => { setSelectedId(conversation.id); setActionId(""); }} style={{ display: "block", width: "100%", textAlign: "left", padding: 12, border: 0, borderRadius: 10, background: selectedId === conversation.id ? "var(--surface-strong, #edf2fa)" : "transparent", cursor: "pointer" }}>
              <strong>{label}</strong><small style={{ display: "block", opacity: .7, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{conversation.latest_message?.deleted_at ? "This message was deleted" : conversation.latest_message?.body || "No messages yet"}</small>
            </button>;
          })}
          {conversations.length === 0 && people.length === 0 && <p style={{ opacity: .7, padding: 10 }}>No conversations yet. Search for a member above to start one.</p>}
        </div>
      </div>
      <div className="messages-thread-panel" style={{ minWidth: 0, display: "flex", flexDirection: "column", border: "1px solid var(--border, #e5e9f0)", borderRadius: 14, overflow: "hidden" }}>
        {selected ? <>
          <div style={{ padding: 12, borderBottom: "1px solid var(--border, #e5e9f0)" }}><strong>{selected.title || (otherMembers[0] ? displayName(otherMembers[0]) : "Conversation")}</strong><small style={{ display: "block", opacity: .65 }}>{selected.is_group ? "Group conversation" : "Private conversation"}</small></div>
          <div style={{ flex: 1, minHeight: 260, maxHeight: 430, overflowY: "auto", padding: 12, display: "flex", flexDirection: "column", gap: 10 }}>
            {messages.map((message) => <div id={"notification-message-" + message.id} key={message.id} style={{ alignSelf: message.sender_id === userId ? "flex-end" : "flex-start", maxWidth: "88%" }}>
              <button onClick={() => setActionId(actionId === message.id ? "" : message.id)} disabled={!!message.deleted_at} style={{ border: 0, borderRadius: 14, padding: "10px 12px", textAlign: "left", background: message.sender_id === userId ? "var(--primary, #2864e8)" : "var(--surface-strong, #edf2fa)", color: message.sender_id === userId ? "white" : "inherit", outline: initialMessageId === message.id ? "2px solid var(--primary, #2864e8)" : "none", boxShadow: initialMessageId === message.id ? "0 0 0 5px rgba(40,100,232,.13)" : "none", borderRadius: 16, transition: "box-shadow .2s ease" }}>
                {message.deleted_at ? <em>This message was deleted</em> : message.body}
              </button>
              <small style={{ display: "block", opacity: .65, marginTop: 3 }}>{new Date(message.created_at).toLocaleString()}{message.edited_at ? " · edited" : ""}</small>
              {actionId === message.id && message.sender_id === userId && !message.deleted_at && <div style={{ display: "flex", gap: 6, marginTop: 5 }}>
                {Date.now() - new Date(message.created_at).getTime() <= 15 * 60 * 1000 && <button className="outline-button compact" onClick={() => { setEditingId(message.id); setEditDraft(message.body); setActionId(""); }}><Pencil size={13}/> Edit</button>}
                <button className="outline-button compact" onClick={() => void removeMessage(message)} disabled={busy}><Trash2 size={13}/> Delete</button>
              </div>}
              {editingId === message.id && <div style={{ display: "flex", gap: 6, marginTop: 6 }}><input value={editDraft} onChange={(event) => setEditDraft(event.target.value)} maxLength={10000}/><button className="primary-button" onClick={() => void saveEdit(message)} disabled={busy || !editDraft.trim()}>Save</button><button className="outline-button compact" onClick={() => setEditingId("")}>Cancel</button></div>}
            </div>)}
            {messages.length === 0 && <p style={{ opacity: .7 }}>This is the beginning of your conversation.</p>}
          </div>
          <form onSubmit={submitMessage} style={{ display: "flex", gap: 8, padding: 10, borderTop: "1px solid var(--border, #e5e9f0)" }}>
            <input value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={10000} placeholder="Write a message…" aria-label="Write a message" style={{ minWidth: 0, flex: 1 }}/>
            <button className="primary-button" disabled={busy || !draft.trim()} aria-label="Send message"><Send size={15}/></button>
          </form>
        </> : <div style={{ margin: "auto", textAlign: "center", padding: 24, opacity: .7 }}><MessageCircle size={30}/><p>Select a conversation or find a member to message.</p></div>}
      </div>
    </div>}
  </section>;
}
