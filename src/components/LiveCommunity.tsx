import { useCallback, useEffect, useMemo, useState, type CSSProperties } from "react";
import { Heart, MessageCircle, Send, UserRound, Users, RefreshCw, Save, Edit3 } from "lucide-react";
import { supabase } from "../lib/supabase";

type Mode = "home" | "people" | "profile";
type Profile = {
  id: string;
  username: string | null;
  display_name: string;
  bio: string;
  avatar_url: string | null;
  is_private: boolean;
};
type SocialPost = {
  id: string;
  author_id: string;
  body: string;
  created_at: string;
  author: Profile;
  likes_count: number;
  comments_count: number;
  liked_by_me: boolean;
};
type SocialComment = {
  id: string;
  post_id: string;
  author_id: string;
  body: string;
  created_at: string;
};

const panelStyle: CSSProperties = {
  background: "var(--card-bg, #fff)", border: "1px solid rgba(120,140,170,.2)",
  borderRadius: 18, padding: 18, marginBottom: 16,
};
const mutedStyle: React.CSSProperties = { color: "var(--muted, #718096)", fontSize: 13 };

export default function LiveCommunity({ mode }: { mode: Mode }) {
  const [userId, setUserId] = useState("");
  const [myProfile, setMyProfile] = useState<Profile | null>(null);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [posts, setPosts] = useState<SocialPost[]>([]);
  const [following, setFollowing] = useState<string[]>([]);
  const [likedIds, setLikedIds] = useState<string[]>([]);
  const [commentsByPost, setCommentsByPost] = useState<Record<string, SocialComment[]>>({});
  const [openComments, setOpenComments] = useState<string | null>(null);
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [postDraft, setPostDraft] = useState("");
  const [selectedProfileId, setSelectedProfileId] = useState("");
  const [viewingProfile, setViewingProfile] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const [bioDraft, setBioDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const selectedProfile = useMemo(
    () => selectedProfileId === userId ? myProfile : profiles.find((item) => item.id === selectedProfileId) ?? null,
    [selectedProfileId, userId, myProfile, profiles],
  );

  const loadCommunity = useCallback(async () => {
    if (!supabase) throw new Error("Supabase is not configured for this deployment.");
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError) throw authError;
    if (!authData.user) throw new Error("Please sign in to access the live community.");
    const user = authData.user;
    setUserId(user.id);

    let { data: ownProfile, error: ownProfileError } = await supabase
      .from("profiles").select("id,username,display_name,bio,avatar_url,is_private")
      .eq("id", user.id).maybeSingle();
    if (ownProfileError) throw ownProfileError;
    if (!ownProfile) {
      const fallbackName = String(user.user_metadata?.full_name || user.user_metadata?.name || user.email?.split("@")[0] || "Grootplus member");
      const { data: created, error: createError } = await supabase
        .from("profiles")
        .insert({ id: user.id, display_name: fallbackName })
        .select("id,username,display_name,bio,avatar_url,is_private").single();
      if (createError) throw createError;
      ownProfile = created;
    }
    const own = ownProfile as Profile;
    setMyProfile(own);
    setNameDraft(own.display_name || "");
    setBioDraft(own.bio || "");

    const [profileResult, postResult, followResult] = await Promise.all([
      supabase.from("profiles").select("id,username,display_name,bio,avatar_url,is_private")
        .neq("id", user.id).eq("is_private", false).order("created_at", { ascending: false }).limit(100),
      supabase.from("posts").select("id,author_id,body,created_at")
        .eq("visibility", "public").order("created_at", { ascending: false }).limit(50),
      supabase.from("follows").select("following_id").eq("follower_id", user.id),
    ]);
    if (profileResult.error) throw profileResult.error;
    if (postResult.error) throw postResult.error;
    if (followResult.error) throw followResult.error;
    const people = (profileResult.data ?? []) as Profile[];
    setProfiles(people);
    const followIds = (followResult.data ?? []).map((row: { following_id: string }) => row.following_id);
    setFollowing(followIds);

    const postRows = postResult.data ?? [];
    const postIds = postRows.map((row: { id: string }) => row.id);
    const authorIds = [...new Set(postRows.map((row: { author_id: string }) => row.author_id))];
    if (authorIds.length) {
      const missingAuthorIds = authorIds.filter((id: string) => id !== user.id && !people.some((person) => person.id === id));
      if (missingAuthorIds.length) {
        const { data: extraProfiles, error: extraError } = await supabase.from("profiles")
          .select("id,username,display_name,bio,avatar_url,is_private").in("id", missingAuthorIds);
        if (extraError) throw extraError;
        people.push(...((extraProfiles ?? []) as Profile[]));
        setProfiles([...people]);
      }
    }

    if (!postIds.length) {
      setPosts([]);
      setLikedIds([]);
      return;
    }
    const [likesResult, commentsResult] = await Promise.all([
      supabase.from("post_likes").select("post_id,user_id").in("post_id", postIds),
      supabase.from("comments").select("id,post_id,author_id,body,created_at").in("post_id", postIds).order("created_at", { ascending: true }),
    ]);
    if (likesResult.error) throw likesResult.error;
    if (commentsResult.error) throw commentsResult.error;
    const likes = likesResult.data ?? [];
    const comments = (commentsResult.data ?? []) as SocialComment[];
    setLikedIds(likes.filter((row: { user_id: string }) => row.user_id === user.id).map((row: { post_id: string }) => row.post_id));
    const authorMap = new Map<string, Profile>();
    authorMap.set(own.id, own);
    for (const person of people) authorMap.set(person.id, person);
    const mapped = postRows.map((row: { id: string; author_id: string; body: string; created_at: string }) => ({
      ...row,
      author: authorMap.get(row.author_id) ?? { id: row.author_id, username: null, display_name: "Grootplus member", bio: "", avatar_url: null, is_private: false },
      likes_count: likes.filter((like: { post_id: string }) => like.post_id === row.id).length,
      comments_count: comments.filter((comment) => comment.post_id === row.id).length,
      liked_by_me: likes.some((like: { post_id: string; user_id: string }) => like.post_id === row.id && like.user_id === user.id),
    })) as SocialPost[];
    setPosts(mapped);
    const commentIds = [...new Set(comments.map((comment) => comment.author_id))].filter((id) => !authorMap.has(id));
    if (commentIds.length) {
      const { data: commentProfiles } = await supabase.from("profiles")
        .select("id,username,display_name,bio,avatar_url,is_private").in("id", commentIds);
      if (commentProfiles) people.push(...(commentProfiles as Profile[]));
    }
    const allProfiles = new Map(people.map((person) => [person.id, person]));
    allProfiles.set(own.id, own);
    setCommentsByPost(comments.reduce<Record<string, SocialComment[]>>((acc, comment) => {
      (acc[comment.post_id] ??= []).push(comment);
      return acc;
    }, {}));
    setProfiles([...allProfiles.values()].filter((person) => person.id !== own.id));
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    loadCommunity().catch((err: unknown) => {
      if (active) setError(err instanceof Error ? err.message : "Could not load the live community.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [loadCommunity]);

  async function publishPost() {
    const body = postDraft.trim();
    if (!body || !supabase || busy) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const { error: insertError } = await supabase.from("posts").insert({ author_id: userId, body, visibility: "public" });
      if (insertError) throw insertError;
      setPostDraft("");
      setNotice("Your post is now published to the live Grootplus feed.");
      await loadCommunity();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Your post could not be published.");
    } finally { setBusy(false); }
  }

  async function toggleFollow(targetId: string) {
    if (!supabase || targetId === userId || busy) return;
    setBusy(true); setError("");
    try {
      if (following.includes(targetId)) {
        const { error: deleteError } = await supabase.from("follows").delete()
          .eq("follower_id", userId).eq("following_id", targetId);
        if (deleteError) throw deleteError;
        setFollowing((current) => current.filter((id) => id !== targetId));
      } else {
        const { error: insertError } = await supabase.from("follows").insert({ follower_id: userId, following_id: targetId });
        if (insertError) throw insertError;
        setFollowing((current) => [...current, targetId]);
      }
    } catch (err) { setError(err instanceof Error ? err.message : "Follow action failed."); }
    finally { setBusy(false); }
  }

  async function toggleLike(post: SocialPost) {
    if (!supabase || busy) return;
    setBusy(true); setError("");
    try {
      if (likedIds.includes(post.id)) {
        const { error: deleteError } = await supabase.from("post_likes").delete()
          .eq("post_id", post.id).eq("user_id", userId);
        if (deleteError) throw deleteError;
        setLikedIds((current) => current.filter((id) => id !== post.id));
        setPosts((current) => current.map((item) => item.id === post.id ? { ...item, likes_count: Math.max(0, item.likes_count - 1) } : item));
      } else {
        const { error: insertError } = await supabase.from("post_likes").insert({ post_id: post.id, user_id: userId });
        if (insertError) throw insertError;
        setLikedIds((current) => [...current, post.id]);
        setPosts((current) => current.map((item) => item.id === post.id ? { ...item, likes_count: item.likes_count + 1 } : item));
      }
    } catch (err) { setError(err instanceof Error ? err.message : "Like action failed."); }
    finally { setBusy(false); }
  }

  async function addComment(postId: string) {
    const body = (commentDrafts[postId] || "").trim();
    if (!body || !supabase || busy) return;
    setBusy(true); setError("");
    try {
      const { error: insertError } = await supabase.from("comments").insert({ post_id: postId, author_id: userId, body });
      if (insertError) throw insertError;
      setCommentDrafts((current) => ({ ...current, [postId]: "" }));
      await loadCommunity();
    } catch (err) { setError(err instanceof Error ? err.message : "Comment could not be added."); }
    finally { setBusy(false); }
  }

  async function saveProfile() {
    if (!supabase || !myProfile || busy) return;
    setBusy(true); setError("");
    try {
      const { data, error: updateError } = await supabase.from("profiles")
        .update({ display_name: nameDraft.trim(), bio: bioDraft.trim(), updated_at: new Date().toISOString() })
        .eq("id", userId)
        .select("id,username,display_name,bio,avatar_url,is_private").single();
      if (updateError) throw updateError;
      setMyProfile(data as Profile);
      setEditingProfile(false);
      setNotice("Your profile has been updated.");
    } catch (err) { setError(err instanceof Error ? err.message : "Profile could not be updated."); }
    finally { setBusy(false); }
  }

  function profileButton(person: Profile) {
    return <button className="outline-button compact" onClick={() => { setSelectedProfileId(person.id); setViewingProfile(true); }}>View profile</button>;
  }

  if (loading) return <div style={panelStyle}>Loading your live Grootplus community…</div>;
  if (error && !myProfile) return <div style={panelStyle}><strong>Live community unavailable</strong><p>{error}</p><button className="outline-button" onClick={() => { setError(""); setLoading(true); loadCommunity().catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load.")).finally(() => setLoading(false)); }}><RefreshCw size={15}/> Try again</button></div>;

  const showingProfile = mode === "profile" || viewingProfile;
  const visiblePosts = showingProfile ? posts.filter((post) => post.author_id === (selectedProfileId || userId)) : posts;
  const profileToShow = showingProfile ? (selectedProfileId ? selectedProfile : myProfile) : myProfile;

  return <div className="live-community">
    {error && <div role="alert" style={{ ...panelStyle, color: "#b45309" }}>{error}</div>}
    {notice && <div role="status" style={{ ...panelStyle, color: "#16834a" }}>{notice}</div>}

    {mode === "home" && !viewingProfile && <>
      <section style={panelStyle}>
        <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
          <div className="avatar blue">{(myProfile?.display_name || "G").split(/\\s+/).map((part) => part[0]).slice(0,2).join("").toUpperCase()}</div>
          <textarea value={postDraft} onChange={(event) => setPostDraft(event.target.value)} rows={3} maxLength={5000} placeholder="Share something with the Grootplus community…" style={{ flex: 1, minWidth: 0, border: "1px solid rgba(120,140,170,.3)", borderRadius: 12, padding: 12, resize: "vertical", background: "transparent", color: "inherit" }}/>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 12, gap: 10, flexWrap: "wrap" }}>
          <span style={mutedStyle}>Public text post · Visible to signed-in members</span>
          <button className="primary-button" onClick={publishPost} disabled={!postDraft.trim() || busy}><Send size={15}/> Publish post</button>
        </div>
      </section>
      {posts.length === 0 && <div style={panelStyle}><strong>Your live feed is ready.</strong><p style={mutedStyle}>No real posts have been published yet. Be the first to share an update.</p></div>}
      {posts.map((post) => <article key={post.id} style={panelStyle}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div className="avatar blue">{(post.author.display_name || "G").split(/\\s+/).map((part) => part[0]).slice(0,2).join("").toUpperCase()}</div>
          <div style={{ flex: 1, minWidth: 0 }}><strong>{post.author.display_name || "Grootplus member"}</strong><div style={mutedStyle}>{post.author.username ? "@" + post.author.username : "Grootplus member"} · {new Date(post.created_at).toLocaleString()}</div></div>
        </div>
        <p style={{ whiteSpace: "pre-wrap", lineHeight: 1.6, margin: "16px 0" }}>{post.body}</p>
        <div style={{ display: "flex", gap: 18, flexWrap: "wrap", borderTop: "1px solid rgba(120,140,170,.16)", paddingTop: 12 }}>
          <button className="post-action" onClick={() => toggleLike(post)}><Heart size={16} fill={likedIds.includes(post.id) ? "currentColor" : "none"}/>{post.likes_count} <span>{likedIds.includes(post.id) ? "Liked" : "Like"}</span></button>
          <button className="post-action" onClick={() => setOpenComments(openComments === post.id ? null : post.id)}><MessageCircle size={16}/>{post.comments_count} <span>Comments</span></button>
          <button className="post-action" onClick={() => { setSelectedProfileId(post.author_id); setViewingProfile(true); }}><UserRound size={16}/><span>View profile</span></button>
        </div>
        {openComments === post.id && <div style={{ marginTop: 14, borderTop: "1px solid rgba(120,140,170,.16)", paddingTop: 12 }}>
          {(commentsByPost[post.id] || []).map((comment) => <div key={comment.id} style={{ padding: "8px 0" }}><strong>{comment.author_id === userId ? myProfile?.display_name : profiles.find((person) => person.id === comment.author_id)?.display_name || "Grootplus member"}</strong><p style={{ margin: "4px 0", whiteSpace: "pre-wrap" }}>{comment.body}</p><small style={mutedStyle}>{new Date(comment.created_at).toLocaleString()}</small></div>)}
          <div style={{ display: "flex", gap: 8, marginTop: 10 }}><input value={commentDrafts[post.id] || ""} onChange={(event) => setCommentDrafts((current) => ({ ...current, [post.id]: event.target.value }))} placeholder="Write a comment…" maxLength={2000} style={{ flex: 1, minWidth: 0, border: "1px solid rgba(120,140,170,.3)", borderRadius: 10, padding: 10, background: "transparent", color: "inherit" }}/><button className="primary-button" disabled={!(commentDrafts[post.id] || "").trim() || busy} onClick={() => addComment(post.id)}><Send size={15}/></button></div>
        </div>}
      </article>)}
    </>}

    {mode === "people" && !viewingProfile && <>
      <section style={panelStyle}><div style={{ display: "flex", gap: 10, alignItems: "center" }}><Users/><div><strong>Discover real members</strong><p style={mutedStyle}>These profiles come from Grootplus, not the fictional demo accounts.</p></div></div></section>
      {profiles.length === 0 && <div style={panelStyle}>No other public member profiles yet. Invite people to join Grootplus.</div>}
      {profiles.map((person) => <div key={person.id} style={{ ...panelStyle, display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
        <div className="avatar blue">{(person.display_name || "G").split(/\\s+/).map((part) => part[0]).slice(0,2).join("").toUpperCase()}</div>
        <div style={{ flex: 1, minWidth: 120 }}><strong>{person.display_name || "Grootplus member"}</strong><div style={mutedStyle}>{person.username ? "@" + person.username : "Member"}{person.bio ? " · " + person.bio : ""}</div></div>
        {profileButton(person)}
        <button className="outline-button compact" disabled={busy} onClick={() => toggleFollow(person.id)}>{following.includes(person.id) ? "Following" : "Follow"}</button>
      </div>)}
    </>}

    {showingProfile && profileToShow && <>
      <section style={panelStyle}>
        <div style={{ display: "flex", alignItems: "flex-start", gap: 14, flexWrap: "wrap" }}>
          <div className="avatar blue" style={{ width: 64, height: 64, fontSize: 20 }}>{(profileToShow.display_name || "G").split(/\\s+/).map((part) => part[0]).slice(0,2).join("").toUpperCase()}</div>
          <div style={{ flex: 1, minWidth: 180 }}><h2 style={{ margin: "0 0 4px" }}>{profileToShow.display_name || "Grootplus member"}</h2><div style={mutedStyle}>{profileToShow.username ? "@" + profileToShow.username : "Grootplus member"}</div><p>{profileToShow.bio || "No bio added yet."}</p></div>
          {profileToShow.id === userId ? <button className="outline-button compact" onClick={() => setEditingProfile(!editingProfile)}><Edit3 size={14}/> Edit profile</button> : <button className="outline-button compact" disabled={busy} onClick={() => toggleFollow(profileToShow.id)}>{following.includes(profileToShow.id) ? "Following" : "Follow"}</button>}
        </div>
        {editingProfile && profileToShow.id === userId && <div style={{ display: "grid", gap: 10, marginTop: 16 }}><label>Display name<input value={nameDraft} onChange={(event) => setNameDraft(event.target.value)} maxLength={80}/></label><label>Bio<textarea value={bioDraft} onChange={(event) => setBioDraft(event.target.value)} rows={3} maxLength={300}/></label><button className="primary-button" onClick={saveProfile} disabled={busy || !nameDraft.trim()}><Save size={15}/> Save profile</button></div>}
      </section>
      <h3>Posts</h3>
      {visiblePosts.length === 0 && <div style={panelStyle}>No posts from this member yet.</div>}
      {visiblePosts.map((post) => <article key={post.id} style={panelStyle}><p style={{ whiteSpace: "pre-wrap", lineHeight: 1.6 }}>{post.body}</p><div style={mutedStyle}>{new Date(post.created_at).toLocaleString()} · {post.likes_count} likes · {post.comments_count} comments</div></article>)}
      {selectedProfileId && selectedProfileId !== userId && <button className="outline-button" onClick={() => { setSelectedProfileId(""); setViewingProfile(false); }}>Back to my profile</button>}
    </>}
  </div>;
}
