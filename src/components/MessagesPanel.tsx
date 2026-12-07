import { useCallback, useEffect, useMemo, useState } from "react";
import { Search, Send, MessageCircle, Pencil, Trash2, Users, Smile } from "lucide-react";
import { supabase } from "../lib/supabase";
import {
  createConversation, deleteMessage, editMessage, getConversationMessages,
  getMessageReactions, getMyConversations, markConversationRead, sendMessage,
  subscribeToConversation, addMessageReaction, removeMessageReaction,
  type Conversation, type Message, type MessageReaction,
} from "../lib/messaging";

type Person = { id: string; username: string | null; display_name: string; avatar_url: string | null };
const QUICK_REACTIONS = ["👍", "❤️", "😂", "👏"];

export default function MessagesPanel() {
  const [userId, setUserId] = useState("");
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [reactions, setReactions] = useState<MessageReaction[]>([]);
  const [draft, setDraft] = useState("");
  const [search, setSearch] = useState("");
  const [people, setPeople] = useState<Person[]>([]);
  const [selectedPeopleIds, setSelectedPeopleIds] = useState<string[]>([]);
  const [groupTitle, setGroupTitle] = useState("");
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
    const messageReactions = await getMessageReactions(rows.map((message) => message.id));
    setReactions(messageReactions);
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
    if (!selectedId) { setMessages([]); setReactions([]); return; }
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
      setSelectedPeopleIds([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start conversation.");
    } finally { setBusy(false); }
  }

  async function startGroupConversation() {
    if (selectedPeopleIds.length < 2 || busy) return;
    setBusy(true); setError("");
    try {
      const id = await createConversation(selectedPeopleIds, groupTitle.trim() || "Grootplus group");
      await refreshConversations();
      setSelectedId(id);
      setSearch("");
      setPeople([]);
      setSelectedPeopleIds([]);
      setGroupTitle("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the group conversation.");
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

  async function toggleReaction(messageId: string, emoji: string) {
    if (busy) return;
    setBusy(true); setError("");
    try {
      const existing = reactions.some((item) => item.message_id === messageId && item.user_id === userId && item.emoji === emoji);
      if (existing) await removeMessageReaction(messageId, emoji);
      else await addMessageReaction(messageId, emoji);
      setReactions(await getMessageReactions(messages.map((message) => message.id)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Reaction could not be saved.");
    } finally { setBusy(false); }
  }

  const displayName = (person: { profile?: Person | null }) =>
    person.profile?.display_name || person.profile?.username || "Grootplus member";

  return <section className="settings-card messages-panel" style={{ padding: 18 }}>
    <div className="card-title-row"><div><h2>Messages</h2><p>Private and group conversations with Grootplus members.</p></div><MessageCircle size={22}/></div>
    {error && <div className="preview-disclaimer" role="alert"><strong>Messages notice</strong><p>{error}</p></div>}
    {loading ? <p>Loading your conversations…</p> : !userId ? <p>Sign in to access your conversations.</p> : <div className="messages-layout">
      <div className="messages-sidebar">
        <label className="messages-search"><Search size={16}/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find a person" aria-label="Find a person"/></label>
        {people.map((person) => <div className="messages-person-result" key={person.id}>
          <label><input type="checkbox" checked={selectedPeopleIds.includes(person.id)} onChange={(event) => setSelectedPeopleIds((current) => event.target.checked ? [...current, person.id] : current.filter((id) => id !== person.id))}/><span><strong>{person.display_name || person.username || "Member"}</strong><small>@{person.username || "member"}</small></span></label>
          <button className="outline-button compact" onClick={() => void startConversation(person)} disabled={busy}>Message</button>
        </div>)}
        {selectedPeopleIds.length > 0 && <div className="messages-group-create">
          <strong><Users size={15}/> New group ({selectedPeopleIds.length} selected)</strong>
          <input value={groupTitle} onChange={(event) => setGroupTitle(event.target.value)} placeholder="Group name (optional)" maxLength={80}/>
          <button className="primary-button" disabled={busy || selectedPeopleIds.length < 2} onClick={() => void startGroupConversation()}>Create group</button>
          {selectedPeopleIds.length < 2 && <small>Select at least two people to create a group.</small>}
        </div>}
        <div className="messages-conversation-list">
          {conversations.map((conversation) => {
            const other = conversation.conversation_members.find((member) => member.user_id !== userId);
            const label = conversation.title || (conversation.is_group ? "Group conversation" : other ? displayName(other) : "Conversation");
            return <button key={conversation.id} onClick={() => { setSelectedId(conversation.id); setActionId(""); }} className={selectedId === conversation.id ? "messages-conversation selected" : "messages-conversation"}>
              <strong>{label}</strong><small>{conversation.latest_message?.deleted_at ? "This message was deleted" : conversation.latest_message?.body || "No messages yet"}</small>
            </button>;
          })}
          {conversations.length === 0 && people.length === 0 && <p className="messages-empty">No conversations yet. Search for a member above to start one.</p>}
        </div>
      </div>
      <div className="messages-thread">
        {selected ? <>
          <div className="messages-thread-head"><strong>{selected.title || (selected.is_group ? "Group conversation" : otherMembers[0] ? displayName(otherMembers[0]) : "Conversation")}</strong><small>{selected.is_group ? `Group · ${otherMembers.length + 1} members` : "Private conversation"}</small></div>
          <div className="messages-thread-body">
            {messages.map((message) => {
              const messageReactions = reactions.filter((item) => item.message_id === message.id);
              return <div key={message.id} className={message.sender_id === userId ? "message-item own-message" : "message-item"}>
                <button className={message.sender_id === userId ? "message-bubble own" : "message-bubble"} onClick={() => setActionId(actionId === message.id ? "" : message.id)} disabled={!!message.deleted_at}>
                  {message.deleted_at ? <em>This message was deleted</em> : message.body}
                </button>
                <small className="message-time">{new Date(message.created_at).toLocaleString()}{message.edited_at ? " · edited" : ""}</small>
                {messageReactions.length > 0 && <div className="message-reaction-list">{QUICK_REACTIONS.map((emoji) => {
                  const count = messageReactions.filter((item) => item.emoji === emoji).length;
                  const mine = messageReactions.some((item) => item.emoji === emoji && item.user_id === userId);
                  return count > 0 ? <button key={emoji} className={mine ? "message-reaction mine" : "message-reaction"} onClick={() => void toggleReaction(message.id, emoji)}>{emoji} {count}</button> : null;
                })}</div>}
                {actionId === message.id && !message.deleted_at && <div className="message-context-actions">
                  {QUICK_REACTIONS.map((emoji) => <button key={emoji} className="message-quick-reaction" onClick={() => void toggleReaction(message.id, emoji)} aria-label={`React ${emoji}`}>{emoji}</button>)}
                  {message.sender_id === userId && <>
                    {Date.now() - new Date(message.created_at).getTime() <= 15 * 60 * 1000 && <button className="outline-button compact" onClick={() => { setEditingId(message.id); setEditDraft(message.body); setActionId(""); }}><Pencil size={13}/> Edit</button>}
                    <button className="outline-button compact" onClick={() => void removeMessage(message)} disabled={busy}><Trash2 size={13}/> Delete</button>
                  </>}
                </div>}
                {editingId === message.id && <div className="messages-edit-row"><input value={editDraft} onChange={(event) => setEditDraft(event.target.value)} maxLength={10000}/><button className="primary-button" onClick={() => void saveEdit(message)} disabled={busy || !editDraft.trim()}>Save</button><button className="outline-button compact" onClick={() => setEditingId("")}>Cancel</button></div>}
              </div>;
            })}
            {messages.length === 0 && <p className="messages-empty">This is the beginning of your conversation.</p>}
          </div>
          <form onSubmit={submitMessage} className="messages-compose">
            <input value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={10000} placeholder="Write a message…" aria-label="Write a message"/>
            <button className="primary-button" disabled={busy || !draft.trim()} aria-label="Send message"><Send size={15}/></button>
          </form>
        </> : <div className="messages-no-selection"><MessageCircle size={30}/><p>Select a conversation or find a member to message.</p></div>}
      </div>
    </div>}
  </section>;
}
