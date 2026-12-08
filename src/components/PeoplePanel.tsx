import { useEffect, useState } from "react";
import { Search, Users, UserRound, UserPlus, UserCheck, LoaderCircle } from "lucide-react";
import { supabase } from "../lib/supabase";

type Profile = {
  id: string;
  username: string | null;
  display_name: string;
  bio: string;
  avatar_url: string | null;
  is_private: boolean;
};

export default function PeoplePanel() {
  const [userId, setUserId] = useState("");
  const [term, setTerm] = useState("");
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [following, setFollowing] = useState<string[]>([]);
  const [pendingRequests, setPendingRequests] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        if (!supabase) throw new Error("Account services are not configured.");
        const { data: auth, error: authError } = await supabase.auth.getUser();
        if (authError) throw authError;
        if (!auth.user) throw new Error("Sign in to discover and follow Grootplus members.");
        if (!active) return;
        setUserId(auth.user.id);
        const { data, error: followError } = await supabase
          .from("follows").select("following_id").eq("follower_id", auth.user.id);
        if (followError) throw followError;
        if (active) setFollowing((data ?? []).map((row) => row.following_id));
        const { data: requests, error: requestError } = await supabase
          .from("follow_requests").select("target_id").eq("requester_id", auth.user.id).eq("status", "pending");
        if (requestError) throw requestError;
        if (active) setPendingRequests((requests ?? []).map((row) => row.target_id));
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Could not load members.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    const client = supabase;
    if (!client || !userId) return;
    const query = term.trim();
    if (!query) { setProfiles([]); return; }
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError("");
      const safe = query.replace(/[,%()]/g, " ").trim();
      const { data, error: queryError } = await client
        .from("profiles")
        .select("id,username,display_name,bio,avatar_url,is_private")
        .neq("id", userId)
        .or(`username.ilike.%${safe}%,display_name.ilike.%${safe}%`)
        .limit(20);
      if (!active) return;
      if (queryError) setError(queryError.message);
      else setProfiles((data ?? []) as Profile[]);
      setLoading(false);
    }, 250);
    return () => { active = false; window.clearTimeout(timer); };
  }, [term, userId]);

  async function toggleFollow(profile: Profile) {
    if (!supabase || !userId || busyId) return;
    setBusyId(profile.id);
    setError("");
    setNotice("");
    const alreadyFollowing = following.includes(profile.id);
    try {
      if (alreadyFollowing) {
        const { error: removeError } = await supabase.from("follows")
          .delete().eq("follower_id", userId).eq("following_id", profile.id);
        if (removeError) throw removeError;
        setFollowing((current) => current.filter((id) => id !== profile.id));
        setNotice("You unfollowed this member.");
      } else {
        if (profile.is_private) {
          const { error: requestError } = await supabase.from("follow_requests")
            .insert({ requester_id: userId, target_id: profile.id, status: "pending" });
          if (requestError) throw requestError;
          setPendingRequests((current) => [...current, profile.id]);
          setNotice("Follow request sent. You’ll be notified when it is reviewed.");
          return;
        }
        const { error: addError } = await supabase.from("follows")
          .insert({ follower_id: userId, following_id: profile.id });
        if (addError) throw addError;
        setFollowing((current) => [...current, profile.id]);
        setNotice("You are now following this member.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "The follow action could not be completed.");
    } finally {
      setBusyId("");
    }
  }

  async function cancelRequest(profile: Profile) {
    if (!supabase || !userId || busyId) return;
    setBusyId(profile.id); setError(""); setNotice("");
    try {
      const { error: cancelError } = await supabase.from("follow_requests")
        .update({ status: "cancelled", updated_at: new Date().toISOString() })
        .eq("requester_id", userId).eq("target_id", profile.id).eq("status", "pending");
      if (cancelError) throw cancelError;
      setPendingRequests((current) => current.filter((id) => id !== profile.id));
      setNotice("Follow request cancelled.");
    } catch (err) { setError(err instanceof Error ? err.message : "Could not cancel the request."); }
    finally { setBusyId(""); }
  }

  async function cancelRequest(profile: Profile) {
    if (!supabase || !userId || busyId) return;
    setBusyId(profile.id);
    setError("");
    setNotice("");
    try {
      const { error: cancelError } = await supabase.from("follow_requests")
        .update({ status: "cancelled", updated_at: new Date().toISOString() })
        .eq("requester_id", userId).eq("target_id", profile.id).eq("status", "pending");
      if (cancelError) throw cancelError;
      setPendingRequests((current) => current.filter((id) => id !== profile.id));
      setNotice("Follow request cancelled.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not cancel the request.");
    } finally {
      setBusyId("");
    }
  }

  return <section className="settings-card" style={{ padding: 18 }}>
    <div className="card-title-row">
      <div><h2>Discover people</h2><p>Find real Grootplus members by name or username.</p></div>
      <Users size={22}/>
    </div>
    {error && <div className="preview-disclaimer" role="alert"><strong>Members notice</strong><p>{error}</p></div>}
    {notice && <p role="status" style={{ color: "var(--muted, #64748b)" }}>{notice}</p>}
    {!userId && !loading ? null : <label style={{ display: "flex", gap: 9, alignItems: "center", border: "1px solid var(--border, #dce2eb)", borderRadius: 12, padding: "10px 12px" }}>
      <Search size={17}/><input value={term} onChange={(event) => setTerm(event.target.value)} placeholder="Search names or usernames" aria-label="Search members" style={{ minWidth: 0, width: "100%", border: 0, outline: 0, background: "transparent" }}/>
    </label>}
    {loading && <p style={{ display: "flex", alignItems: "center", gap: 8 }}><LoaderCircle size={16}/> Loading members…</p>}
    {!loading && userId && !term.trim() && <div style={{ textAlign: "center", padding: 28, opacity: .7 }}><UserRound size={28}/><p>Search for a name or username to discover members.</p></div>}
    {!loading && term.trim() && profiles.length === 0 && !error && <p>No matching public profiles found.</p>}
    <div className="people-list">
      {profiles.map((profile) => {
        const isFollowing = following.includes(profile.id);
        const isRequested = pendingRequests.includes(profile.id);
        const isRequested = pendingRequests.includes(profile.id);
        const initials = (profile.display_name || profile.username || "G").trim().slice(0, 1).toUpperCase();
        return <div className="person-row" key={profile.id}>
          {profile.avatar_url ? <img src={profile.avatar_url} alt="" className="avatar" style={{ objectFit: "cover" }}/> : <div className="avatar blue">{initials}</div>}
          <div style={{ minWidth: 0, flex: 1 }}>
            <strong>{profile.display_name || "Grootplus member"}</strong>
            <span>@{profile.username || "member"}{profile.is_private ? " · Private" : ""}</span>
            {profile.bio && <small style={{ display: "block", opacity: .7 }}>{profile.bio}</small>}
          </div>
          <button className="outline-button compact" disabled={busyId === profile.id} onClick={() => void (isRequested ? cancelRequest(profile) : toggleFollow(profile))}>
            {busyId === profile.id ? <LoaderCircle size={14}/> : isFollowing ? <><UserCheck size={14}/> Following</> : isRequested ? "Requested · Cancel" : <><UserPlus size={14}/> Follow</>}
          </button>
        </div>;
      })}
    </div>
  </section>;
}
