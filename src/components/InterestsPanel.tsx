import { useEffect, useState } from "react";
import { Compass, LoaderCircle, Search, Sparkles } from "lucide-react";
import { supabase } from "../lib/supabase";

type Topic = { id: string; label: string; category: string };

export default function InterestsPanel() {
  const [topics, setTopics] = useState<Topic[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [initial, setInitial] = useState<string[]>([]);
  const [term, setTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const client = supabase;
        if (!client) throw new Error("Account services are not configured.");
        const { data: auth, error: authError } = await client.auth.getUser();
        if (authError) throw authError;
        if (!auth.user) throw new Error("Sign in to save your interests.");
        const [{ data: topicRows, error: topicError }, { data: interestRows, error: interestError }] = await Promise.all([
          client.from("interest_topics").select("id,label,category").eq("is_active", true).order("sort_order"),
          client.from("profile_interests").select("interest_id").eq("profile_id", auth.user.id)
        ]);
        if (topicError) throw topicError;
        if (interestError) throw interestError;
        if (!active) return;
        const topicsData = (topicRows ?? []) as Topic[];
        const selectedData = (interestRows ?? []).map(row => row.interest_id);
        setTopics(topicsData);
        setSelected(selectedData);
        setInitial(selectedData);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Could not load interests.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, []);

  const visibleTopics = topics.filter(topic =>
    (topic.label + " " + topic.category).toLowerCase().includes(term.toLowerCase())
  );
  const groups = [...new Set(visibleTopics.map(topic => topic.category))];

  function toggle(id: string) {
    setSelected(current => current.includes(id) ? current.filter(item => item !== id) : [...current, id]);
    setNotice("");
  }

  async function save() {
    const client = supabase;
    if (!client || saving) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const { data: auth, error: authError } = await client.auth.getUser();
      if (authError) throw authError;
      if (!auth.user) throw new Error("Sign in to save your interests.");
      const removed = initial.filter(id => !selected.includes(id));
      const added = selected.filter(id => !initial.includes(id));
      if (removed.length) {
        const { error: removeError } = await client.from("profile_interests")
          .delete().eq("profile_id", auth.user.id).in("interest_id", removed);
        if (removeError) throw removeError;
      }
      if (added.length) {
        const { error: addError } = await client.from("profile_interests")
          .insert(added.map(interest_id => ({ profile_id: auth.user!.id, interest_id })));
        if (addError) throw addError;
      }
      setInitial(selected);
      setNotice("Your interests have been saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save interests.");
    } finally {
      setSaving(false);
    }
  }

  return <section className="settings-card" style={{ padding: 20 }}>
    <div className="card-title-row">
      <div><h2>Your interests</h2><p>Choose topics that help Grootplus surface relevant people, creators, communities, discussions and Reels.</p></div>
      <Compass size={22}/>
    </div>
    <div className="preview-disclaimer"><strong><Sparkles size={14}/> Personalise your discovery</strong><p>Following stays your choice. Interests help with suggestions; they do not automatically follow anyone or change your Home feed into For You and Following tabs.</p></div>
    {error && <p role="alert" style={{ color: "#b42318" }}>{error}</p>}
    {notice && <p role="status">{notice}</p>}
    <label style={{ display:"flex",alignItems:"center",gap:9,border:"1px solid var(--border, #dce2eb)",borderRadius:12,padding:"10px 12px",margin:"16px 0" }}>
      <Search size={17}/><input value={term} onChange={event=>setTerm(event.target.value)} placeholder="Find interests" aria-label="Find interests" style={{ border:0,outline:0,background:"transparent",width:"100%" }}/>
    </label>
    {loading ? <p><LoaderCircle size={16}/> Loading interests…</p> : groups.map(group => <div key={group} style={{ marginBottom:18 }}>
      <h3 style={{ fontSize:15,marginBottom:10 }}>{group}</h3>
      <div style={{ display:"flex",flexWrap:"wrap",gap:8 }}>
        {visibleTopics.filter(topic=>topic.category===group).map(topic => <button type="button" key={topic.id} aria-pressed={selected.includes(topic.id)} onClick={()=>toggle(topic.id)} className={selected.includes(topic.id)?"primary-button":"outline-button"} style={{ borderRadius:999,padding:"8px 13px",fontSize:13 }}>
          {selected.includes(topic.id)?"✓ ":""}{topic.label}
        </button>)}
      </div>
    </div>)}
    {!loading && visibleTopics.length===0 && <p>No matching interests.</p>}
    <div className="revenue-rule"><span>Selected interests</span><b>{selected.length}</b></div>
    <button className="primary-button" disabled={loading || saving || selected.length===initial.length && selected.every(id=>initial.includes(id))} onClick={()=>void save()}>
      {saving?<><LoaderCircle size={15}/> Saving…</>:"Save interests"}
    </button>
    <p className="muted-note">You can change these choices later in Settings. You can also skip choosing interests and return whenever you want.</p>
  </section>;
}
