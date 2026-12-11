import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, FileText, ImagePlus, MessageCircle, Mic, MoreHorizontal, Pencil, Reply, Search, Send, Square, Trash2, X } from "lucide-react";
import { supabase } from "../lib/supabase";
import {
  createConversation, deleteMessage, editMessage, getConversationMessages,
  addMessageReaction, getMessageReactions, getMyConversations, getMessageFileUrl, getMessageMediaUrl, getVoiceMessageUrl, markConversationRead, removeMessageReaction, sendDocumentMessage, sendMediaMessage, sendMessage, sendVoiceMessage, subscribeToConversation,
  type Conversation, type Message,
} from "../lib/messaging";

type Person = { id: string; username: string | null; display_name: string; avatar_url: string | null };
type MessagesPanelProps = { onlineUserIds: string[]; onOpenProfile: (personId: string) => void };

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "G";
}

function shortTime(value?: string | null) {
  if (!value) return "";
  const date = new Date(value);
  const now = new Date();
  if (date.toDateString() === now.toDateString()) {
    return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  return date.toLocaleDateString([], { day: "numeric", month: "short" });
}

function PersonAvatar({ person, online = false, small = false }: { person?: Person | null; online?: boolean; small?: boolean }) {
  const name = person?.display_name || person?.username || "Grootplus member";
  return <span className={"message-avatar" + (small ? " message-avatar-small" : "")}>
    {person?.avatar_url
      ? <img src={person.avatar_url} alt="" />
      : <span>{initials(name)}</span>}
    {online && <i className="message-online-dot" aria-label="Active now"/>}
  </span>;
}


function formatDuration(seconds: number) {
  const safe = Math.max(0, Math.floor(seconds));
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, "0")}`;
}

function VoiceMessageBubble({ message }: { message: Message }) {
  const [url, setUrl] = useState("");
  const [speed, setSpeed] = useState(1);
  const [audioError, setAudioError] = useState("");
  const audioRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    let active = true;
    if (!message.media_path) return;
    void getVoiceMessageUrl(message.media_path).then((signedUrl) => {
      if (active) setUrl(signedUrl);
    }).catch((err) => {
      if (active) setAudioError(err instanceof Error ? err.message : "Audio could not be loaded.");
    });
    return () => { active = false; };
  }, [message.media_path]);

  function changeSpeed() {
    const next = speed === 1 ? 1.5 : speed === 1.5 ? 2 : speed === 2 ? 0.75 : 1;
    setSpeed(next);
    if (audioRef.current) audioRef.current.playbackRate = next;
  }

  return <div className="voice-message-player">
    {url ? <audio ref={audioRef} controls preload="metadata" src={url} /> : <span>{audioError || "Loading voice message…"}</span>}
    <button type="button" className="voice-speed-button" onClick={changeSpeed} aria-label={`Playback speed ${speed} times`}>{speed}×</button>
    <small>{formatDuration(message.duration_seconds ?? 0)}</small>
  </div>;
}

function MessageMediaBubble({ message, onOpen }: { message: Message; onOpen: (url: string) => void }) {
  const [url, setUrl] = useState("");
  const [mediaError, setMediaError] = useState("");

  useEffect(() => {
    let active = true;
    if (!message.media_path) return;
    void getMessageMediaUrl(message.media_path).then((signedUrl) => {
      if (active) setUrl(signedUrl);
    }).catch((err) => {
      if (active) setMediaError(err instanceof Error ? err.message : "Media could not be loaded.");
    });
    return () => { active = false; };
  }, [message.media_path]);

  if (mediaError) return <span className="message-media-error">{mediaError}</span>;
  if (!url) return <span className="message-media-loading">Loading {message.message_type === "image" ? "photo" : "video"}…</span>;
  if (message.message_type === "image") {
    return <button type="button" className="message-media-image-button" onClick={() => onOpen(url)} aria-label="Open photo">
      <img className="message-media-image" src={url} alt="Shared photo" loading="lazy"/>
    </button>;
  }
  return <div className="message-media-video-wrap">
    <video className="message-media-video" src={url} controls playsInline preload="metadata"/>
    <button type="button" className="message-media-open-button" onClick={() => onOpen(url)}>Open video</button>
  </div>;
}

function formatFileSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(bytes >= 100 * 1024 * 1024 ? 0 : 1)} MB`;
}

function MessageFileBubble({ message, onPreview }: { message: Message; onPreview: (file: { url: string; name: string; mime: string }) => void }) {
  const [url, setUrl] = useState("");
  const [fileError, setFileError] = useState("");
  const name = message.file_name || message.body || "Shared document";

  useEffect(() => {
    let active = true;
    if (!message.media_path) return;
    void getMessageFileUrl(message.media_path, name).then((signedUrl) => {
      if (active) setUrl(signedUrl);
    }).catch((err) => {
      if (active) setFileError(err instanceof Error ? err.message : "Document could not be loaded.");
    });
    return () => { active = false; };
  }, [message.media_path, name]);

  return <div className="message-file-card">
    <span className="message-file-icon"><FileText size={22}/></span>
    <span className="message-file-details"><strong title={name}>{name}</strong><small>{message.media_mime_type?.split("/").pop()?.toUpperCase() || "FILE"} · {formatFileSize(message.media_size_bytes ?? 0)}</small></span>
    {url ? <span className="message-file-actions">{message.media_mime_type === "application/pdf" && <button type="button" className="message-file-preview" onClick={() => onPreview({ url, name, mime: message.media_mime_type || "application/octet-stream" })}>Preview</button>}<a className="message-file-download" href={url} target="_blank" rel="noreferrer" download={name} aria-label={`Download ${name}`}>Download</a></span> : <small className="message-file-status">{fileError || "Preparing…"}</small>}
  </div>;
}

export default function MessagesPanel({ onlineUserIds, onOpenProfile }: MessagesPanelProps) {
  const [userId, setUserId] = useState("");
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [selectedAttachment, setSelectedAttachment] = useState<File | null>(null);
  const [search, setSearch] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [people, setPeople] = useState<Person[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [actionId, setActionId] = useState("");
  const [editingId, setEditingId] = useState("");
  const [editDraft, setEditDraft] = useState("");
  const [replyTarget, setReplyTarget] = useState<Message | null>(null);
  const [recording, setRecording] = useState(false);
  const [mediaViewer, setMediaViewer] = useState<{ url: string; type: "image" | "video" } | null>(null);
  const [documentViewer, setDocumentViewer] = useState<{ url: string; name: string; mime: string } | null>(null);
  const mediaInputRef = useRef<HTMLInputElement>(null);
  const documentInputRef = useRef<HTMLInputElement>(null);
  const [reactions, setReactions] = useState<import("../lib/messaging").MessageReaction[]>([]);
  const [revealedReadId, setRevealedReadId] = useState("");
  const [receiptFlash, setReceiptFlash] = useState<{ id: string; text: string } | null>(null);
  const [lastSeenPulse, setLastSeenPulse] = useState(true);
  const receiptShownForConversationRef = useRef("");
  const recordingLimitRef = useRef<number | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordingStartedRef = useRef(0);
  const streamRef = useRef<MediaStream | null>(null);

  const selected = conversations.find((item) => item.id === selectedId) ?? null;
  const otherMembers = useMemo(
    () => selected?.conversation_members.filter((member) => member.user_id !== userId) ?? [],
    [selected, userId],
  );
  const otherPerson = otherMembers[0]?.profile ?? null;
  const otherIsOnline = otherMembers.some((member) => onlineUserIds.includes(member.user_id));
  const seenValues = otherMembers.map((member) => member.last_read_at).filter((value): value is string => Boolean(value)).sort();
  const otherLastSeen = seenValues[seenValues.length - 1] ?? null;
  const lastSeenLabel = otherLastSeen ? new Date(otherLastSeen).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) : "Not available";

  const refreshConversations = useCallback(async () => {
    const rows = await getMyConversations();
    setConversations(rows);
    setSelectedId((current) => current && rows.some((row) => row.id === current) ? current : "");
  }, []);

  const refreshMessages = useCallback(async (conversationId: string) => {
    const rows = await getConversationMessages(conversationId);
    setMessages(rows);
    setReactions(await getMessageReactions(rows.map((row) => row.id)));
    await markConversationRead(conversationId);
  }, []);

  useEffect(() => {
    let active = true;
    async function start() {
      try {
        if (!supabase) throw new Error("Messaging services are not configured.");
        const { data, error: authError } = await supabase.auth.getUser();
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
    if (!selectedId) { setMessages([]); return; }
    setLastSeenPulse(true);
    const pulse = window.setTimeout(() => setLastSeenPulse(false), 500);
    return () => window.clearTimeout(pulse);
  }, [selectedId]);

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
    if (!selectedId) {
      receiptShownForConversationRef.current = "";
      setReceiptFlash(null);
      return;
    }
    if (messages.length === 0 || receiptShownForConversationRef.current === selectedId) return;

    // Receipt animation is once per conversation opening, not on every message refresh.
    receiptShownForConversationRef.current = selectedId;
    const newestMine = [...messages].reverse().find((message) => message.sender_id === userId && !message.deleted_at);
    if (!newestMine) return;
    const isSeen = otherMembers.length > 0 && otherMembers.every((member) => member.last_read_at && new Date(member.last_read_at).getTime() >= new Date(newestMine.created_at).getTime());
    setReceiptFlash({ id: newestMine.id, text: "Sent" });
    window.setTimeout(() => {
      if (isSeen) {
        setReceiptFlash({ id: newestMine.id, text: "Seen" });
        window.setTimeout(() => setReceiptFlash((current) => current?.id === newestMine.id ? null : current), 500);
      } else {
        setReceiptFlash((current) => current?.id === newestMine.id ? null : current);
      }
    }, 500);
  }, [selectedId, messages, userId, otherMembers]);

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
    if ((!draft.trim() && !selectedAttachment) || !selectedId || busy) return;
    setBusy(true); setError("");
    try {
      if (selectedAttachment) {
        const file = selectedAttachment;
        if (file.type.startsWith("image/") || file.type.startsWith("video/")) await sendMediaMessage(selectedId, file);
        else await sendDocumentMessage(selectedId, file);
        setSelectedAttachment(null);
      }
      if (draft.trim()) await sendMessage(selectedId, draft.trim(), replyTarget?.id ?? null);
      setDraft("");
      setReplyTarget(null);
      await refreshMessages(selectedId);
      await refreshConversations();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Message could not be sent.");
    } finally { setBusy(false); }
  }

  async function handleAttachmentSelection(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !selectedId || busy) return;
    setSelectedAttachment(file);
    setError("");
  }

  async function saveEdit(message: Message) {
    setBusy(true); setError("");
    try {
      await editMessage(message.id, editDraft.trim());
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

  useEffect(() => () => {
    if (recordingLimitRef.current !== null) window.clearTimeout(recordingLimitRef.current);
  }, []);

  async function startVoiceRecording() {
    if (!selectedId || busy || recording) return;
    setError("");
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
        throw new Error("Voice recording is not supported by this browser. Try the latest Chrome browser.");
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const preferredType = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"].find((type) => MediaRecorder.isTypeSupported(type));
      const recorder = preferredType ? new MediaRecorder(stream, { mimeType: preferredType }) : new MediaRecorder(stream);
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (event) => { if (event.data.size > 0) chunks.push(event.data); };
      recorder.onstop = async () => {
        const duration = Math.max(1, Math.min(600, Math.round((Date.now() - recordingStartedRef.current) / 1000)));
        const audio = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        recorderRef.current = null;
        setRecording(false);
        if (recordingLimitRef.current !== null) window.clearTimeout(recordingLimitRef.current);
        recordingLimitRef.current = null;
        if (audio.size === 0) return;
        setBusy(true);
        try {
          await sendVoiceMessage(selectedId, audio, duration);
          await refreshMessages(selectedId);
          await refreshConversations();
        } catch (err) {
          setError(err instanceof Error ? err.message : "Voice message could not be sent.");
        } finally {
          setBusy(false);
        }
      };
      recorder.onerror = () => setError("Recording encountered a problem. Please try again.");
      recorderRef.current = recorder;
      recordingStartedRef.current = Date.now();
      setRecording(true);
      recorder.start();
      recordingLimitRef.current = window.setTimeout(() => {
        if (recorderRef.current?.state === "recording") recorderRef.current.stop();
      }, 600_000);
    } catch (err) {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      setError(err instanceof Error ? err.message : "Microphone access was not available.");
    }
  }

  function stopVoiceRecording() {
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
  }

  async function toggleReaction(messageId: string, emoji: string) {
    try {
      const existing = reactions.some((item) => item.message_id === messageId && item.user_id === userId && item.emoji === emoji);
      if (existing) await removeMessageReaction(messageId, emoji);
      else await addMessageReaction(messageId, emoji);
      setReactions(await getMessageReactions(messages.map((item) => item.id)));
    } catch (err) { setError(err instanceof Error ? err.message : "Reaction could not be saved."); }
  }

  function revealReadStatus(message: Message) {
    if (message.sender_id !== userId) return;
    setRevealedReadId(message.id);
    window.setTimeout(() => setRevealedReadId((current) => current === message.id ? "" : current), 2500);
  }

  useEffect(() => () => {
    if (recorderRef.current?.state === "recording") {
      recorderRef.current.onstop = null;
      recorderRef.current.stop();
    }
    streamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);

  const displayName = (person?: Person | null) =>
    person?.display_name || person?.username || "Grootplus member";
  return <section className="messages-card">
    {error && <div className="messages-error" role="alert">{error}</div>}
    {loading ? <div className="messages-loading">Loading your conversations…</div> : !userId ? (
      <div className="messages-empty"><MessageCircle size={30}/><strong>Sign in to see your messages</strong><span>Your conversations will appear here.</span></div>
    ) : <div className={"messages-layout" + (selected ? " has-selected-conversation" : "")}>
      <aside className="messages-list">
        <div className="messages-list-heading"><strong>Chats</strong><span>{conversations.length}</span></div>
        <label className="messages-search">
          <Search size={16}/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search people" aria-label="Search people"/>
        </label>
        {people.length > 0 && <div className="messages-search-results">
          <small>PEOPLE</small>
          {people.map((person) => <button key={person.id} onClick={() => void startConversation(person)} disabled={busy}>
            <PersonAvatar person={person} online={onlineUserIds.includes(person.id)}/>
            <span><strong>{displayName(person)}</strong><small>@{person.username || "member"} · Start chat</small></span>
          </button>)}
        </div>}
        <div className="messages-conversation-list">
          {conversations.map((conversation) => {
            const other = conversation.conversation_members.find((member) => member.user_id !== userId);
            const person = other?.profile ?? null;
            const isOnline = Boolean(other && onlineUserIds.includes(other.user_id));
            const label = conversation.title || displayName(person);
            const latest = conversation.latest_message;
            return <button key={conversation.id} className={"conversation-item" + (selectedId === conversation.id ? " active" : "")} onClick={() => { setSelectedId(conversation.id); setActionId(""); setSettingsOpen(false); }}>
              <PersonAvatar person={person} online={isOnline}/>
              <span className="conversation-copy">
                <span className="conversation-topline"><strong>{label}</strong><time>{shortTime(latest?.created_at || conversation.updated_at)}</time></span>
                <span className="conversation-preview">{latest?.deleted_at ? "This message was deleted" : latest?.body || "Start a conversation"}</span>
              </span>
            </button>;
          })}
          {conversations.length === 0 && people.length === 0 && <div className="messages-list-empty"><MessageCircle size={23}/><strong>No conversations yet</strong><span>Search for a member to start a chat.</span></div>}
        </div>
      </aside>
      <section className="messages-thread-panel">
        {selected ? <>
          <header className="messages-thread-header">
            <button className="messages-back" onClick={() => setSelectedId("")} aria-label="Back to chats"><ArrowLeft size={18}/></button>
            <PersonAvatar person={otherPerson} online={otherIsOnline}/>
            <button type="button" className="messages-thread-profile" onClick={() => otherPerson?.id && onOpenProfile(otherPerson.id)} disabled={!otherPerson?.id}>
              <strong>{selected.title || displayName(otherPerson)}</strong>
              <span>{selected.is_group ? "Group conversation" : otherIsOnline ? "Active now" : lastSeenPulse ? "Offline" : `Last seen ${lastSeenLabel}`}</span>
            </button>
            <button className="messages-more" aria-label="Conversation settings" aria-expanded={settingsOpen} onClick={() => setSettingsOpen((open) => !open)}><MoreHorizontal size={20}/></button>
          </header>
          {settingsOpen && <section className="conversation-settings-panel" aria-label="Conversation settings">
            <div className="conversation-settings-heading"><div><strong>Conversation settings</strong><span>{selected.is_group ? "Group conversation" : "Private conversation"}</span></div><button type="button" onClick={() => setSettingsOpen(false)} aria-label="Close conversation settings"><X size={17}/></button></div>
            <div className="conversation-settings-person"><PersonAvatar person={otherPerson} online={otherIsOnline}/><div><strong>{displayName(otherPerson)}</strong><span>{otherPerson?.username ? `@${otherPerson.username}` : "Grootplus member"}</span></div><small>{otherIsOnline ? "Active now" : "Offline"}</small></div>
            <button type="button" className="conversation-settings-profile" disabled={!otherPerson?.id} onClick={() => { if (otherPerson?.id) onOpenProfile(otherPerson.id); setSettingsOpen(false); }}>View profile</button>
            <div className="conversation-settings-note"><span>Privacy</span><p>Messages in this conversation are visible to its participants.</p></div>
            {selected.is_group && <div className="conversation-settings-note"><span>Participants</span><p>{selected.conversation_members.length} members</p></div>}
          </section>}
          <div className="messages-thread-body">
            {messages.map((message) => {
              const mine = message.sender_id === userId;
              const quotedMessage = message.reply_to_message_id ? messages.find((item) => item.id === message.reply_to_message_id) : null;
              const canEdit = mine && !message.deleted_at && Date.now() - new Date(message.created_at).getTime() <= 15 * 60 * 1000;
              return <div key={message.id} id={`message-${message.id}`} className={"message-row" + (mine ? " mine" : "")}>
                <div className="message-bubble-wrap">
                  <div className="message-press-area" onClick={() => revealReadStatus(message)} onContextMenu={(event) => { event.preventDefault(); setActionId(actionId === message.id ? "" : message.id); }}>
                    {quotedMessage && <button type="button" className="message-reply-quote" onClick={(event) => { event.stopPropagation(); document.getElementById(`message-${quotedMessage.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }); }}><strong>{quotedMessage.sender_id === userId ? "You" : displayName(otherPerson)}</strong><span>{quotedMessage.deleted_at ? "This message was deleted" : quotedMessage.message_type === "voice" ? "Voice message" : quotedMessage.message_type === "image" ? "Photo" : quotedMessage.message_type === "video" ? "Video" : quotedMessage.body}</span></button>}
                    {message.deleted_at
                      ? <div className={"message-bubble " + (mine ? "mine" : "theirs") + " deleted"}><em>This message was deleted</em></div>
                      : message.message_type === "voice"
                        ? <div className={"message-bubble voice-message-bubble " + (mine ? "mine" : "theirs")}><VoiceMessageBubble message={message}/></div>
                        : message.message_type === "image" || message.message_type === "video"
                          ? <div className={"message-bubble message-media-bubble " + (mine ? "mine" : "theirs")}><MessageMediaBubble message={message} onOpen={(url) => setMediaViewer({ url, type: message.message_type as "image" | "video" })}/></div>
                          : message.message_type === "file"
                          ? <div className={"message-bubble message-file-bubble " + (mine ? "mine" : "theirs")}><MessageFileBubble message={message} onPreview={setDocumentViewer}/></div>
                          : <div className={"message-bubble " + (mine ? "mine" : "theirs")}>{message.body}</div> }
                    {reactions.filter((item) => item.message_id === message.id).length > 0 && <div className="message-reaction-chips">
                      {Array.from(new Set(reactions.filter((item) => item.message_id === message.id).map((item) => item.emoji))).map((emoji) => {
                        const group = reactions.filter((item) => item.message_id === message.id && item.emoji === emoji);
                        return <button key={emoji} type="button" onClick={(event) => { event.stopPropagation(); void toggleReaction(message.id, emoji); }} className={group.some((item) => item.user_id === userId) ? "mine" : ""}>{emoji} {group.length > 1 ? group.length : ""}</button>;
                      })}
                    </div>}
                  </div>
                  <div className="message-meta"><time>{shortTime(message.created_at)}</time>{message.edited_at && <span>Edited</span>}{mine && revealedReadId === message.id && otherMembers.length > 0 && otherMembers.every((member) => member.last_read_at && new Date(member.last_read_at).getTime() >= new Date(message.created_at).getTime()) && <span className="message-receipt-seen">Seen</span>}{mine && receiptFlash?.id === message.id && <span className="message-receipt-flash">{receiptFlash.text}</span>}</div>
                  {actionId === message.id && !message.deleted_at && <div className="message-actions message-action-menu">
                    <div className="message-quick-reactions">{["❤️", "😂", "😮", "😢", "👍", "🔥"].map((emoji) => <button key={emoji} type="button" onClick={() => { void toggleReaction(message.id, emoji); setActionId(""); }}>{emoji}</button>)}</div>
                    <button onClick={() => { setReplyTarget(message); setActionId(""); }}><Reply size={13}/> Reply</button>
                    {mine && canEdit && <button onClick={() => { setEditingId(message.id); setEditDraft(message.body); setActionId(""); }}><Pencil size={13}/> Edit</button>}
                    {mine && <button onClick={() => void removeMessage(message)} disabled={busy}><Trash2 size={13}/> Delete</button>}
                    <button onClick={() => setActionId("")}>Close</button>
                  </div>}
                  {editingId === message.id && <div className="message-edit-row"><input value={editDraft} onChange={(event) => setEditDraft(event.target.value)} maxLength={10000} aria-label="Edit message"/><button onClick={() => void saveEdit(message)} disabled={busy || !editDraft.trim()}>Save</button><button className="cancel" onClick={() => setEditingId("")}>Cancel</button></div>}
                </div>
              </div>;
            })}
            {messages.length === 0 && <div className="messages-thread-empty"><MessageCircle size={28}/><strong>This is the beginning of your conversation</strong><span>Send a message to get things started.</span></div>}
          </div>
          {replyTarget && <div className="message-reply-composer-preview"><div><strong>Replying to {replyTarget.sender_id === userId ? "yourself" : displayName(otherPerson)}</strong><span>{replyTarget.deleted_at ? "This message was deleted" : replyTarget.message_type === "voice" ? "Voice message" : replyTarget.message_type === "image" ? "Photo" : replyTarget.message_type === "video" ? "Video" : replyTarget.body}</span></div><button type="button" onClick={() => setReplyTarget(null)} aria-label="Cancel reply"><X size={16}/></button></div>}
          {selectedAttachment && <div className="message-attachment-preview">
            <span className="message-attachment-preview-icon"><FileText size={17}/></span>
            <span className="message-attachment-preview-copy"><strong>{selectedAttachment.name}</strong><small>{formatFileSize(selectedAttachment.size)} · Ready to send</small></span>
            <button type="button" onClick={() => setSelectedAttachment(null)} aria-label="Remove attachment" disabled={busy}><X size={17}/></button>
          </div>}
          <form className="messages-composer" onSubmit={submitMessage}>
            <input ref={mediaInputRef} className="message-media-input" type="file" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime" onChange={handleAttachmentSelection} aria-label="Choose a photo or video"/>
            <input ref={documentInputRef} className="message-media-input" type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.ppt,.pptx,.txt,.rtf" onChange={handleAttachmentSelection} aria-label="Choose a document"/>
            {!recording && <>
              <button type="button" className="message-attach-button" onClick={() => mediaInputRef.current?.click()} disabled={busy} aria-label="Attach photo or video"><ImagePlus size={18}/></button>
              <button type="button" className="message-attach-button message-file-attach-button" onClick={() => documentInputRef.current?.click()} disabled={busy} aria-label="Attach file"><FileText size={17}/></button>
            </>}
            {recording ? <div className="voice-recording-status"><span className="voice-recording-dot"/> Recording…</div> : <input value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={10000} placeholder="Write a message…" aria-label="Write a message" disabled={busy}/>}
            {recording
              ? <button type="button" className="voice-stop-button" onClick={stopVoiceRecording} aria-label="Stop and send voice message"><Square size={16}/></button>
              : <button type="button" className="voice-record-button" onClick={() => void startVoiceRecording()} disabled={busy} aria-label="Record voice message"><Mic size={17}/></button>}
            {!recording && <button type="submit" disabled={busy || (!draft.trim() && !selectedAttachment)} aria-label={selectedAttachment ? "Send attachment" : "Send message"}><Send size={17}/></button>}
          </form>
          {documentViewer && <div className="message-document-viewer" role="dialog" aria-modal="true" aria-label={`Preview ${documentViewer.name}`} onClick={() => setDocumentViewer(null)}><header><strong title={documentViewer.name}>{documentViewer.name}</strong><a href={documentViewer.url} target="_blank" rel="noreferrer" download={documentViewer.name} onClick={(event) => event.stopPropagation()}>Download</a><button type="button" onClick={() => setDocumentViewer(null)} aria-label="Close document preview"><X size={21}/></button></header><iframe src={documentViewer.url} title={documentViewer.name} /></div>}
          {mediaViewer && <div className="message-media-lightbox" role="dialog" aria-modal="true" aria-label="Shared media viewer" onClick={() => setMediaViewer(null)}>
            <button type="button" className="message-media-close" onClick={() => setMediaViewer(null)} aria-label="Close media viewer"><X size={22}/></button>
            <div className="message-media-lightbox-content" onClick={(event) => event.stopPropagation()}>
              {mediaViewer.type === "image" ? <img src={mediaViewer.url} alt="Shared photo"/> : <video src={mediaViewer.url} controls autoPlay playsInline/>}
            </div>
          </div>}
        </> : <div className="messages-thread-placeholder"><MessageCircle size={34}/><strong>Your conversations, all in one place</strong><span>Choose a chat or search for someone to message.</span></div>}
      </section>
    </div>}
  </section>;
}
