import { useCallback, useEffect, useState } from "react";
import { Search, UserRound, UserPlus, UserCheck } from "lucide-react";
import { supabase } from "../lib/supabase";

type Person = { id: string; username: string | null; display_name: string; bio: string; avatar_url: string | null };

export default function PeoplePanel() {
  const [userId, setUserId] = useState("");
  const [people, setPeople] = useState<Person[]>([]);
  const [following, setFollowing] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (uid: string) => {
    if (!supabase) throw new Error("Supabase is not configured.");
    const [profilesResult, followsResult] = await Promise.all([
      supabase.from("profiles").select("id,username,display_name,bio,avatar_url").neq("id", uid).order("display_name").limit(100),
      supabase.from("follows").select("following_id").eq("follower_id", uid),
    ]);
    if (profilesResult.error) throw profilesResult.error;
    if (followsResult.error) throw followsResult.error;
    setPeople((profilesResult.data ?? []) as Person[]);
    setFollowing((followsResult.data ?? []).map(row => row.following_id));
  }, []);

  useEffect(() => {
    let active = true;
    async function start() {
      try {
        if (!supabase) throw new Error("Supabase is not configured.");
        const { data, error: authError } = await supabase.auth.getUser();
        if (authError) throw authError;
        if (!data.user) throw new Error("Sign in to discover and follow members.");
        if (!active) return;
        setUserId(data.user.id);
        await load(data.user.id);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Could not load members.");
      } finally { if (active) setLoading(false); }
    }
    void start();
    return () => { active = false; };
  }, [load]);

  useEffect(() => {
    if (!supabase || !userId) return;
    const channel = supabase.channel("grootplus-follows-" + userId)
      .on("postgres_changes", { event: "*", schema: "public", table: "follows", filter: "follower_id=eq." + userId }, () => {
        void load(userId).catch(err => setError(err instanceof Error ? err.message : "Could not refresh follows."));
      })
      .subscribe();
    return () => { void supabase?.removeChannel(channel); };
  }, [userId, load]);

  async function toggleFollow(personId: string) {
    if (!supabase || !userId || busyId) return;
    setBusyId(personId); setError("");
    const isFollowing = following.includes(personId);
    const result = isFollowing
      ? await supabase.from("follows").delete().eq("follower_id", userId).eq("following_id", personId)
      : await supabase.from("follows").insert({ follower_id: userId, following_id: personId });
    if (result.error) setError(result.error.message);
    else setFollowing(current => isFollowing ? current.filter(id => id !== personId) : [...current, personId]);
    setBusyId("");
  }

  const visible = people.filter(person => {
    const term = query.trim().toLowerCase();
    return !term || (person.display_name || "").toLowerCase().includes(term) || (person.username || "").toLowerCase().includes(term);
  });

  return <section className="settings-card">
    <div className="card-title-row"><div><h2>Discover people</h2><p>Find real Grootplus members and follow their updates.</p></div><UserRound size={22}/></div>
    <label style={{display:"flex",gap:8,alignItems:"center",border:"1px solid var(--border, #dce2eb)",borderRadius:12,padding:"10px 12px",marginBottom:14}}>
      <Search size={16}/><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search members by name or username" style={{minWidth:0,width:"100%",border:0,outline:0,background:"transparent"}}/>
    </label>
    {error && <div className="preview-disclaimer" role="alert"><p>{error}</p></div>}
    {loading ? <p>Loading members…</p> : !userId ? <p>Sign in to discover members.</p> : visible.length === 0 ? <p>No members found.</p> :
      <div className="people-list">{visible.map(person => <div className="person-row" key={person.id}>
        {person.avatar_url ? <img src={person.avatar_url} alt="" className="avatar"/> : <div className="avatar blue">{(person.display_name || person.username || "G").slice(0,1).toUpperCase()}</div>}
        <div style={{minWidth:0,flex:1}}><strong>{person.display_name || person.username || "Grootplus member"}</strong><span>{person.username ? "@"+person.username : "Grootplus member"}{person.bio ? " · "+person.bio : ""}</span></div>
        <button className="outline-button compact" disabled={busyId===person.id} onClick={() => void toggleFollow(person.id)}>
          {following.includes(person.id) ? <><UserCheck size={14}/> Following</> : <><UserPlus size={14}/> Follow</>}
        </button>
      </div>)}</div>}
  </section>;
}
