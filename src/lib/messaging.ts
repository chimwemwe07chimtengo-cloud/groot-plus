import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase } from "./supabase";

export type ConversationMember = {
  conversation_id: string;
  user_id: string;
  joined_at: string;
  last_read_at: string | null;
  profile?: {
    id: string;
    username: string | null;
    display_name: string;
    avatar_url: string | null;
  } | null;
};

export type Message = {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string;
  created_at: string;
  edited_at: string | null;
  deleted_at: string | null;
  message_type?: "text" | "voice" | "image" | "video";
  media_path?: string | null;
  media_mime_type?: string | null;
  media_size_bytes?: number | null;
  duration_seconds?: number | null;
  reply_to_message_id?: string | null;
};

export type MessageReaction = {
  message_id: string;
  user_id: string;
  emoji: string;
  created_at: string;
};

export type Conversation = {
  id: string;
  title: string | null;
  is_group: boolean;
  created_at: string;
  updated_at: string;
  conversation_members: ConversationMember[];
  latest_message?: Message | null;
};

function client() {
  if (!supabase) throw new Error("Messaging is unavailable because Supabase is not configured.");
  return supabase;
}

export async function getMyConversations(): Promise<Conversation[]> {
  const db = client();
  const { data: conversations, error } = await db
    .from("conversations")
    .select("id,title,is_group,created_at,updated_at,conversation_members(user_id,conversation_id,joined_at,last_read_at,profile:profiles(id,username,display_name,avatar_url))")
    .order("updated_at", { ascending: false });

  if (error) throw error;
  const rows = (conversations ?? []) as unknown as Conversation[];
  if (rows.length === 0) return rows;

  const ids = rows.map((conversation) => conversation.id);
  const { data: messages, error: messagesError } = await db
    .from("messages")
    .select("id,conversation_id,sender_id,body,created_at,edited_at,deleted_at,message_type,media_path,media_mime_type,media_size_bytes,duration_seconds")
    .in("conversation_id", ids)
    .order("created_at", { ascending: false });

  if (messagesError) throw messagesError;
  const latestByConversation = new Map<string, Message>();
  for (const message of (messages ?? []) as Message[]) {
    if (!latestByConversation.has(message.conversation_id)) {
      latestByConversation.set(message.conversation_id, message);
    }
  }

  return rows.map((conversation) => ({
    ...conversation,
    latest_message: latestByConversation.get(conversation.id) ?? null,
  }));
}

export async function getConversationMessages(conversationId: string): Promise<Message[]> {
  const db = client();
  const withReplies = await db
    .from("messages")
    .select("id,conversation_id,sender_id,body,created_at,edited_at,deleted_at,message_type,media_path,duration_seconds,reply_to_message_id")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true });

  // Keep existing conversations readable while the additive reply migration is pending.
  if (withReplies.error && (withReplies.error.code === "42703" || withReplies.error.code === "PGRST204")) {
    const fallback = await db
      .from("messages")
      .select("id,conversation_id,sender_id,body,created_at,edited_at,deleted_at,message_type,media_path,media_mime_type,media_size_bytes,duration_seconds")
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: true });
    if (fallback.error) throw fallback.error;
    return (fallback.data ?? []) as Message[];
  }

  if (withReplies.error) throw withReplies.error;
  return (withReplies.data ?? []) as Message[];
}

export async function createConversation(participantIds: string[], title?: string): Promise<string> {
  const { data, error } = await client().rpc("create_conversation", {
    participant_ids: participantIds,
    conversation_title: title ?? null,
  });
  if (error) throw error;
  return data as string;
}

export async function sendMessage(conversationId: string, body: string, replyToMessageId?: string | null): Promise<Message> {
  const { data: userData, error: userError } = await client().auth.getUser();
  if (userError) throw userError;
  if (!userData.user) throw new Error("Sign in before sending a message.");

  const insert = {
    conversation_id: conversationId,
    sender_id: userData.user.id,
    body: body.trim(),
    ...(replyToMessageId ? { reply_to_message_id: replyToMessageId } : {}),
  };
  const { data, error } = await client()
    .from("messages")
    .insert(insert)
    .select("id,conversation_id,sender_id,body,created_at,edited_at,deleted_at")
    .single();
  if (error) {
    if (replyToMessageId && (error.code === "42703" || error.code === "PGRST204")) {
      throw new Error("Reply support is not enabled yet. Apply the latest Grootplus chat migration in Supabase first.");
    }
    throw error;
  }
  return data as Message;
}

export async function sendVoiceMessage(conversationId: string, audio: Blob, durationSeconds: number): Promise<Message> {
  const db = client();
  const { data: userData, error: userError } = await db.auth.getUser();
  if (userError) throw userError;
  if (!userData.user) throw new Error("Sign in before sending a voice message.");
  if (durationSeconds < 1 || durationSeconds > 600) throw new Error("Voice messages must be 1 to 600 seconds long.");

  const extension = audio.type.includes("mp4") ? "m4a" : audio.type.includes("ogg") ? "ogg" : audio.type.includes("wav") ? "wav" : "webm";
  const path = `${conversationId}/${userData.user.id}/${crypto.randomUUID()}.${extension}`;
  const { error: uploadError } = await db.storage.from("message-voice-notes").upload(path, audio, {
    contentType: audio.type || "audio/webm",
    cacheControl: "3600",
    upsert: false,
  });
  if (uploadError) throw uploadError;

  const { data, error } = await db.from("messages").insert({
    conversation_id: conversationId,
    sender_id: userData.user.id,
    body: "Voice message",
    message_type: "voice",
    media_path: path,
    duration_seconds: durationSeconds,
  }).select("id,conversation_id,sender_id,body,created_at,edited_at,deleted_at,message_type,media_path,media_mime_type,media_size_bytes,duration_seconds").single();

  if (error) {
    await db.storage.from("message-voice-notes").remove([path]);
    throw error;
  }
  return data as Message;
}

export async function sendMediaMessage(conversationId: string, file: File): Promise<Message> {
  const db = client();
  const { data: userData, error: userError } = await db.auth.getUser();
  if (userError) throw userError;
  if (!userData.user) throw new Error("Sign in before sharing media.");

  const isImage = file.type.startsWith("image/");
  const isVideo = file.type.startsWith("video/");
  if (!isImage && !isVideo) throw new Error("Choose an image or video file.");
  const maxBytes = isImage ? 10 * 1024 * 1024 : 50 * 1024 * 1024;
  if (file.size > maxBytes) throw new Error(isImage ? "Images must be 10 MB or smaller." : "Videos must be 50 MB or smaller.");

  const allowedImageTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];
  const allowedVideoTypes = ["video/mp4", "video/webm", "video/quicktime"];
  if (!(isImage ? allowedImageTypes : allowedVideoTypes).includes(file.type)) {
    throw new Error("This image or video format is not supported. Use JPG, PNG, WebP, GIF, MP4, WebM or MOV.");
  }

  const extension = file.name.includes(".") ? file.name.split(".").pop()!.toLowerCase() : (isImage ? "jpg" : "mp4");
  const path = `${conversationId}/${userData.user.id}/${crypto.randomUUID()}.${extension}`;
  const { error: uploadError } = await db.storage.from("message-media").upload(path, file, {
    contentType: file.type,
    cacheControl: "3600",
    upsert: false,
  });
  if (uploadError) throw uploadError;

  const messageType = isImage ? "image" : "video";
  const { data, error } = await db.from("messages").insert({
    conversation_id: conversationId,
    sender_id: userData.user.id,
    body: isImage ? "Photo" : "Video",
    message_type: messageType,
    media_path: path,
    media_mime_type: file.type,
    media_size_bytes: file.size,
  }).select("id,conversation_id,sender_id,body,created_at,edited_at,deleted_at,message_type,media_path,media_mime_type,media_size_bytes").single();

  if (error) {
    await db.storage.from("message-media").remove([path]);
    throw error;
  }
  return data as Message;
}

export async function getMessageMediaUrl(path: string): Promise<string> {
  const { data, error } = await client().storage.from("message-media").createSignedUrl(path, 60 * 60);
  if (error) throw error;
  return data.signedUrl;
}

export async function getVoiceMessageUrl(path: string): Promise<string> {
  const { data, error } = await client().storage.from("message-voice-notes").createSignedUrl(path, 60 * 60);
  if (error) throw error;
  return data.signedUrl;
}

export async function editMessage(messageId: string, body: string): Promise<void> {
  const { error } = await client().rpc("edit_message", {
    message_id: messageId,
    new_body: body,
  });
  if (error) throw error;
}

export async function deleteMessage(messageId: string): Promise<void> {
  const { error } = await client().rpc("delete_message", { message_id: messageId });
  if (error) throw error;
}

export async function markConversationRead(conversationId: string): Promise<void> {
  const { error } = await client().rpc("mark_conversation_read", {
    target_conversation_id: conversationId,
  });
  if (error) throw error;
}

export async function getMessageReactions(messageIds: string[]): Promise<MessageReaction[]> {
  if (messageIds.length === 0) return [];
  const { data, error } = await client()
    .from("message_reactions")
    .select("message_id,user_id,emoji,created_at")
    .in("message_id", messageIds);
  if (error) throw error;
  return (data ?? []) as MessageReaction[];
}

export async function addMessageReaction(messageId: string, emoji: string): Promise<void> {
  const { data: userData, error: userError } = await client().auth.getUser();
  if (userError) throw userError;
  if (!userData.user) throw new Error("Sign in before reacting to a message.");

  const { error } = await client()
    .from("message_reactions")
    .upsert(
      { message_id: messageId, user_id: userData.user.id, emoji },
      { onConflict: "message_id,user_id,emoji", ignoreDuplicates: true },
    );
  if (error) throw error;
}

export async function removeMessageReaction(messageId: string, emoji: string): Promise<void> {
  const { data: userData, error: userError } = await client().auth.getUser();
  if (userError) throw userError;
  if (!userData.user) throw new Error("Sign in before changing a reaction.");

  const { error } = await client()
    .from("message_reactions")
    .delete()
    .eq("message_id", messageId)
    .eq("user_id", userData.user.id)
    .eq("emoji", emoji);
  if (error) throw error;
}

export function subscribeToConversation(
  conversationId: string,
  onMessagesChanged: () => void,
  onMembersChanged?: () => void,
): () => void {
  const db = client();
  const channel: RealtimeChannel = db
    .channel(`conversation:${conversationId}`)
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "messages", filter: `conversation_id=eq.${conversationId}` },
      onMessagesChanged,
    )
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "conversation_members", filter: `conversation_id=eq.${conversationId}` },
      onMembersChanged ?? onMessagesChanged,
    )
    .subscribe();

  return () => {
    void db.removeChannel(channel);
  };
}
