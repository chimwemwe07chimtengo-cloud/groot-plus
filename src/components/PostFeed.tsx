import { useCallback, useEffect, useState } from "react";
import { Heart, Image as ImageIcon, Send, Video, X, MessageCircle, Reply, Pencil, Check } from "lucide-react";
import { supabase } from "../lib/supabase";

type Profile = { id: string; username: string | null; display_name: string; avatar_url: string | null };
type FeedComment = {
  id: string; post_id: string; author_id: string; body: string; created_at: string;
  updated_at?: string; parent_comment_id: string | null; author: Profile | null;
  comment_likes: { user_id: string }[];
};
type FeedPost = {
  id: string; author_id: string; body: string; media_url: string | null;
  media_type: "image" | "video" | null; visibility: string; created_at: string;
  updated_at?: string; author: Profile | null; post_likes: { user_id: string }[];
  comments: FeedComment[];
};

function relativeTime(value: string) {
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 1000));
  if (seconds < 60) return seconds + "s";
  if (seconds < 3600) return Math.floor(seconds / 60) + "m";
  if (seconds < 86400) return Math.floor(seconds / 3600) + "h";
  return Math.floor(seconds / 86400) + "d";
}
const withinEditWindow = (value: string) => Date.now() - new Date(value).getTime() <= 15 * 60 * 1000;

export default function PostFeed({ setNotice }: { setNotice: (message: string) => void }) {
  const [userId, setUserId] = useState("");
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [draft, setDraft] = useState("");
  const [media, setMedia] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [replyingTo, setReplyingTo] = useState<FeedComment | null>(null);
  const [editing, setEditing] = useState<FeedComment | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [fullTimes, setFullTimes] = useState<Record<string, boolean>>({});

  const load = useCallback(async () => {
    if (!supabase) throw new Error("Supabase is not configured.");
    const { data, error: queryError } = await supabase
      .from("posts")
      .select("id,author_id,body,media_url,media_type,visibility,created_at,updated_at,author:profiles!posts_author_id_fkey(id,username,display_name,avatar_url),post_likes(user_id),comments(id,post_id,author_id,body,created_at,updated_at,parent_comment_id,author:profiles!comments_author_id_fkey(id,username,display_name,avatar_url),comment_likes(user_id))")
      .eq("visibility", "public")
      .order("created_at", { ascending: false })
      .limit(40);
    if (queryError) throw queryError;
    setPosts((data ?? []) as unknown as FeedPost[]);
  }, []);

  useEffect(() => {
    let active = true;
    async function start() {
      try {
        if (!supabase) throw new Error("Supabase is not configured.");
        const { data, error: authError } = await supabase.auth.getUser();
        if (authError) throw authError;
        if (!data.user) throw new Error("Sign in to view and publish community posts.");
        if (!active) return;
        setUserId(data.user.id);
        await load();
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Could not load the feed.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void start();
    return () => { active = false; };
  }, [load]);

  useEffect(() => {
    if (!supabase || !userId) return;
    const channel = supabase.channel("grootplus-live-feed")
      .on("postgres_changes", { event: "*", schema: "public", table: "posts" }, () => { void load(); })
      .on("postgres_changes", { event: "*", schema: "public", table: "post_likes" }, () => { void load(); })
      .on("postgres_changes", { event: "*", schema: "public", table: "comments" }, () => { void load(); })
      .on("postgres_changes", { event: "*", schema: "public", table: "comment_likes" }, () => { void load(); })
      .subscribe();
    return () => { void supabase?.removeChannel(channel); };
  }, [userId, load]);

  async function publish(event: React.FormEvent) {
    event.preventDefault();
    if (!supabase || !userId || (!draft.trim() && !media) || busy) return;
    setBusy(true); setError("");
    try {
      let mediaUrl: string | null = null;
      let mediaType: "image" | "video" | null = null;
      if (media) {
        if (media.size > 50 * 1024 * 1024) throw new Error("Choose media smaller than 50 MB.");
        if (!media.type.startsWith("image/") && !media.type.startsWith("video/")) throw new Error("Choose a photo or video.");
        const extension = media.name.split(".").pop()?.toLowerCase() || "bin";
        const path = userId + "/" + crypto.randomUUID() + "." + extension;
        const { error: uploadError } = await supabase.storage.from("grootplus-posts").upload(path, media, { contentType: media.type, upsert: false });
        if (uploadError) throw uploadError;
        mediaUrl = supabase.storage.from("grootplus-posts").getPublicUrl(path).data.publicUrl;
        mediaType = media.type.startsWith("video/") ? "video" : "image";
      }
      const { error: insertError } = await supabase.from("posts").insert({
        author_id: userId, body: draft.trim(), media_url: mediaUrl, media_type: mediaType, visibility: "public",
      });
      if (insertError) throw insertError;
      setDraft(""); setMedia(null); await load();
      setNotice("Your post is now saved to Grootplus and available to other members.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Your post could not be published.");
    } finally { setBusy(false); }
  }

  async function toggleLike(post: FeedPost) {
    if (!supabase || !userId) return;
    const liked = post.post_likes.some(item => item.user_id === userId);
    const result = liked
      ? await supabase.from("post_likes").delete().eq("post_id", post.id).eq("user_id", userId)
      : await supabase.from("post_likes").insert({ post_id: post.id, user_id: userId });
    if (result.error) setError(result.error.message);
    else await load();
  }

  async function submitComment(post: FeedPost) {
    const body = (commentDrafts[post.id] || "").trim();
    if (!supabase || !userId || !body) return;
    const { error: insertError } = await supabase.from("comments").insert({
      post_id: post.id, author_id: userId, body, parent_comment_id: replyingTo?.post_id === post.id ? replyingTo.id : null,
    });
    if (insertError) { setError(insertError.message); return; }
    setCommentDrafts(current => ({ ...current, [post.id]: "" }));
    setReplyingTo(null);
    await load();
  }

  async function toggleCommentLike(comment: FeedComment) {
    if (!supabase || !userId) return;
    const liked = comment.comment_likes?.some(item => item.user_id === userId);
    const result = liked
      ? await supabase.from("comment_likes").delete().eq("comment_id", comment.id).eq("user_id", userId)
      : await supabase.from("comment_likes").insert({ comment_id: comment.id, user_id: userId });
    if (result.error) setError(result.error.message);
    else await load();
  }

  async function saveCommentEdit() {
    if (!supabase || !editing || !editDraft.trim()) return;
    const { error: editError } = await supabase.rpc("edit_comment", {
      target_comment_id: editing.id, new_body: editDraft.trim(),
    });
    if (editError) setError(editError.message);
    else { setEditing(null); setEditDraft(""); await load(); }
  }

  return <section className="live-post-feed">
    <form className="composer-card" onSubmit={publish}>
      <div className="composer-top"><div className="avatar blue">You</div><textarea value={draft} onChange={event => setDraft(event.target.value)} placeholder="What would you like to share with your community?" rows={2} maxLength={5000}/></div>
      {media && <div className="post-media-preview"><span>{media.name}</span><button type="button" onClick={() => setMedia(null)} aria-label="Remove media"><X size={15}/></button></div>}
      <div className="composer-bottom"><div className="composer-tools">
        <label className="composer-attach"><ImageIcon size={17}/><span>Photo</span><input type="file" accept="image/*" onChange={event => setMedia(event.target.files?.[0] ?? null)}/></label>
        <label className="composer-attach"><Video size={17}/><span>Video</span><input type="file" accept="video/mp4,video/webm,video/quicktime" onChange={event => setMedia(event.target.files?.[0] ?? null)}/></label>
        <span><span className="live-status-dot"/> Shared with community</span>
      </div><button className="primary-button" disabled={busy || (!draft.trim() && !media)}><Send size={15}/>{busy ? "Publishing…" : "Publish"}</button></div>
    </form>
    {error && <div className="preview-disclaimer" role="alert"><strong>Feed notice</strong><p>{error}</p></div>}
    {loading ? <div className="settings-card">Loading your community feed…</div> : !userId ? <div className="settings-card">Sign in to use the live feed.</div> : posts.length === 0 ? <div className="settings-card"><h3>Your community starts here</h3><p>There are no public posts yet. Share the first update.</p></div> :
      <div className="home-stream">{posts.map(post => {
        const author = post.author;
        const liked = post.post_likes.some(item => item.user_id === userId);
        const name = author?.display_name || author?.username || "Grootplus member";
        const roots = (post.comments || []).filter(comment => !comment.parent_comment_id);
        const repliesFor = (id: string) => (post.comments || []).filter(comment => comment.parent_comment_id === id);
        return <article className="post-card" key={post.id}>
          <div className="post-header"><div className="avatar blue">{name.slice(0,2).toUpperCase()}</div><div className="post-author"><strong>{name}</strong><small>{author?.username ? "@" + author.username : "Grootplus member"}</small></div><span className="post-time" title={new Date(post.created_at).toLocaleString()}>{relativeTime(post.created_at)}</span></div>
          {post.body && <p className="post-body">{post.body}</p>}
          {post.media_url && <div className="post-media-content">{post.media_type === "video" ? <video src={post.media_url} controls playsInline/> : <img src={post.media_url} alt="Post attachment"/>}</div>}
          <div className="post-actions">
            <button className={liked ? "post-action is-liked" : "post-action"} onClick={() => void toggleLike(post)}><Heart size={17} fill={liked ? "currentColor" : "none"}/>{post.post_likes.length}<span>Like</span></button>
            <button className="post-action" onClick={() => setExpanded(current => ({ ...current, [post.id]: !current[post.id] }))}><MessageCircle size={17}/><span>{post.comments.length} Comments</span></button>
          </div>
          {expanded[post.id] && <div className="comment-section">
            {roots.map(comment => {
              const commentAuthor = comment.author?.display_name || comment.author?.username || "Grootplus member";
              const commentLiked = comment.comment_likes?.some(item => item.user_id === userId);
              const replies = repliesFor(comment.id);
              return <div className="comment-thread" key={comment.id}>
                <div className="comment-row">
                  <div className="avatar blue comment-avatar">{commentAuthor.slice(0,1).toUpperCase()}</div>
                  <div className="comment-main">
                    <div className="comment-bubble"><strong>{commentAuthor}</strong>{editing?.id === comment.id
                      ? <div className="comment-edit-box"><textarea value={editDraft} onChange={event => setEditDraft(event.target.value)} maxLength={2000}/><button onClick={() => void saveCommentEdit()}><Check size={14}/> Save</button><button onClick={() => setEditing(null)}>Cancel</button></div>
                      : <p>{comment.body}</p>}</div>
                    <div className="comment-meta">
                      <button className="comment-time" onClick={() => setFullTimes(current => ({ ...current, [comment.id]: !current[comment.id] }))}>{fullTimes[comment.id] ? new Date(comment.created_at).toLocaleString() : relativeTime(comment.created_at)}</button>
                      <button onClick={() => { setReplyingTo(comment); setCommentDrafts(current => ({ ...current, [post.id]: "" })); }}>Reply</button>
                      {comment.author_id === userId && withinEditWindow(comment.created_at) && <button onClick={() => { setEditing(comment); setEditDraft(comment.body); }}><Pencil size={12}/> Edit</button>}
                    </div>
                  </div>
                  <button className={commentLiked ? "comment-heart liked" : "comment-heart"} aria-label="Like comment" onClick={() => void toggleCommentLike(comment)}><Heart size={16} fill={commentLiked ? "currentColor" : "none"}/><small>{comment.comment_likes?.length || 0}</small></button>
                </div>
                {replies.map(reply => {
                  const replyAuthor = reply.author?.display_name || reply.author?.username || "Grootplus member";
                  const replyLiked = reply.comment_likes?.some(item => item.user_id === userId);
                  return <div className="comment-row reply-row" key={reply.id}>
                    <div className="avatar blue comment-avatar">{replyAuthor.slice(0,1).toUpperCase()}</div>
                    <div className="comment-main"><div className="comment-bubble"><strong>{replyAuthor}</strong><p>{reply.body}</p></div><div className="comment-meta">
                      <button className="comment-time" onClick={() => setFullTimes(current => ({ ...current, [reply.id]: !current[reply.id] }))}>{fullTimes[reply.id] ? new Date(reply.created_at).toLocaleString() : relativeTime(reply.created_at)}</button>
                      {reply.author_id === userId && withinEditWindow(reply.created_at) && <button onClick={() => { setEditing(reply); setEditDraft(reply.body); }}><Pencil size={12}/> Edit</button>}
                    </div></div>
                    <button className={replyLiked ? "comment-heart liked" : "comment-heart"} aria-label="Like reply" onClick={() => void toggleCommentLike(reply)}><Heart size={16} fill={replyLiked ? "currentColor" : "none"}/><small>{reply.comment_likes?.length || 0}</small></button>
                  </div>;
                })}
                <button className="reply-link" onClick={() => setReplyingTo(comment)}><Reply size={13}/> Reply</button>
              </div>;
            })}
            {replyingTo?.post_id === post.id && <div className="replying-label">Replying to {replyingTo.author?.display_name || "comment"} <button onClick={() => setReplyingTo(null)}>Cancel</button></div>}
            <form className="comment-composer" onSubmit={event => { event.preventDefault(); void submitComment(post); }}>
              <input value={commentDrafts[post.id] || ""} onChange={event => setCommentDrafts(current => ({ ...current, [post.id]: event.target.value }))} placeholder={replyingTo?.post_id === post.id ? "Write a reply…" : "Write a comment…"} maxLength={2000}/>
              <button disabled={!(commentDrafts[post.id] || "").trim()} aria-label="Send comment"><Send size={16}/></button>
            </form>
          </div>}
        </article>;
      })}</div>}
  </section>;
}
