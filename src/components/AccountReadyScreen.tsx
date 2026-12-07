import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";
import { CheckCircle2, LogOut, Mail, Phone, UserRound, LoaderCircle, ArrowUpRight } from "lucide-react";

type Profile = { display_name: string; username: string | null; created_at: string };
type Props = { user: User; onExplorePreview: () => void };

export default function AccountReadyScreen({ user, onExplorePreview }: Props) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    async function loadProfile() {
      if (!supabase) { setMessage("Supabase is not configured."); setLoading(false); return; }
      const metadataName = String(user.user_metadata?.full_name || user.user_metadata?.name || user.user_metadata?.display_name || "");
      const fallbackName = user.email?.split("@")[0] || user.phone || "Grootplus member";
      const displayName = metadataName.trim() || fallbackName;

      const { data, error } = await supabase
        .from("profiles")
        .select("display_name, username, created_at")
        .eq("id", user.id)
        .maybeSingle();

      if (error) {
        if (active) setMessage("Your login succeeded, but the profile could not be loaded: " + error.message);
        if (active) setLoading(false);
        return;
      }

      if (data) {
        if (active) setProfile(data as Profile);
        if (active) setLoading(false);
        return;
      }

      const { data: created, error: createError } = await supabase
        .from("profiles")
        .insert({ id: user.id, display_name: displayName })
        .select("display_name, username, created_at")
        .single();

      if (createError) {
        if (active) setMessage("Your account is authenticated, but profile setup needs attention: " + createError.message);
      } else if (active) {
        setProfile(created as Profile);
      }
      if (active) setLoading(false);
    }
    void loadProfile();
    return () => { active = false; };
  }, [user.id, user.email, user.phone, user.user_metadata]);

  async function logout() {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) setMessage("Could not sign out: " + error.message);
  }

  const displayName = profile?.display_name || String(user.user_metadata?.full_name || user.user_metadata?.name || user.email?.split("@")[0] || user.phone || "Grootplus member");
  const initials = displayName.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]?.toUpperCase()).join("") || "G";
  const provider = String(user.app_metadata?.provider || "email");
  const loginAddress = user.email || user.phone || "Verified account";

  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, background: "var(--page-bg, #f4f7fb)", color: "var(--text, #172033)" }}>
      <section style={{ width: "100%", maxWidth: 520, padding: 28, borderRadius: 24, background: "var(--card-bg, #fff)", boxShadow: "0 18px 60px rgba(20,35,65,.10)", border: "1px solid rgba(120,140,170,.18)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 26 }}>
          <div style={{ width: 44, height: 44, borderRadius: 14, display: "grid", placeItems: "center", background: "#e9f2ff", color: "#2463b5", fontWeight: 800, fontSize: 22 }}>{initials}</div>
          <div><strong style={{ fontSize: 20 }}>Grootplus</strong><div style={{ fontSize: 12, opacity: .65 }}>Your account</div></div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10, color: "#16834a", marginBottom: 10 }}><CheckCircle2 size={20}/><strong>Authentication successful</strong></div>
        <h1 style={{ fontSize: 28, lineHeight: 1.2, margin: "0 0 8px" }}>Welcome, {displayName}.</h1>
        <p style={{ opacity: .72, lineHeight: 1.55, marginTop: 0 }}>This is your real Grootplus sign-in, connected to Supabase. Your account is separate from the fictional preview profiles.</p>

        <div style={{ display: "grid", gap: 12, padding: 16, borderRadius: 16, background: "rgba(120,140,170,.08)", margin: "22px 0" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}><UserRound size={17}/><span>{loading ? "Loading your profile…" : profile?.display_name || displayName}</span></div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>{user.phone ? <Phone size={17}/> : <Mail size={17}/>}<span style={{ overflowWrap: "anywhere" }}>{loginAddress}</span></div>
          <div style={{ fontSize: 13, opacity: .68 }}>Sign-in method: {provider}</div>
          {profile?.username && <div style={{ fontSize: 13, opacity: .68 }}>Username: @{profile.username}</div>}
        </div>

        {loading && <p style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}><LoaderCircle size={15}/> Preparing your profile…</p>}
        {message && <p role="status" style={{ color: "#b45309", lineHeight: 1.5, fontSize: 13 }}>{message}</p>}
        {profile && <p style={{ color: "#16834a", fontSize: 13 }}>Your member profile is saved in the Grootplus database.</p>}

        <button onClick={onExplorePreview} style={{ width: "100%", border: 0, borderRadius: 12, padding: "13px 16px", background: "#245fc0", color: "#fff", fontWeight: 700, display: "flex", justifyContent: "center", alignItems: "center", gap: 8, cursor: "pointer", marginTop: 18 }}>Explore product preview <ArrowUpRight size={17}/></button>
        <button onClick={logout} style={{ width: "100%", border: "1px solid rgba(120,140,170,.3)", borderRadius: 12, padding: "12px 16px", background: "transparent", color: "inherit", fontWeight: 600, display: "flex", justifyContent: "center", alignItems: "center", gap: 8, cursor: "pointer", marginTop: 10 }}><LogOut size={16}/> Sign out</button>
      </section>
    </main>
  );
}
