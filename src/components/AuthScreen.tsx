import { useState, type FormEvent } from "react";
import { supabase } from "../lib/supabase";
import { Leaf, Mail, Phone, ArrowRight, LoaderCircle, Eye, EyeOff, CheckCircle2 } from "lucide-react";

type Props = { onPreview: () => void };

function SocialMark({ kind }: { kind: "google" | "facebook" | "x" | "instagram" }) {
  if (kind === "google") return <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M21.6 12.2c0-.7-.06-1.4-.18-2.05H12v3.88h5.38a4.6 4.6 0 0 1-2 3.02v2.52h3.24c1.9-1.75 2.98-4.33 2.98-7.37Z"/><path fill="#34A853" d="M12 22c2.7 0 4.97-.9 6.62-2.43l-3.24-2.52c-.9.6-2.05.96-3.38.96-2.6 0-4.8-1.76-5.59-4.13H3.06v2.6A10 10 0 0 0 12 22Z"/><path fill="#FBBC05" d="M6.41 13.88a6 6 0 0 1 0-3.76v-2.6H3.06a10 10 0 0 0 0 8.96l3.35-2.6Z"/><path fill="#EA4335" d="M12 5.99c1.47 0 2.78.5 3.82 1.5l2.87-2.87A9.6 9.6 0 0 0 12 2a10 10 0 0 0-8.94 5.52l3.35 2.6C7.2 7.75 9.4 5.99 12 5.99Z"/></svg>;
  if (kind === "facebook") return <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#1877F2" d="M24 12a12 12 0 1 0-13.88 11.85v-8.38H7.08V12h3.04V9.35c0-3 1.79-4.66 4.52-4.66 1.31 0 2.68.24 2.68.24v2.95h-1.51c-1.49 0-1.95.92-1.95 1.87V12h3.32l-.53 3.47h-2.79v8.38A12 12 0 0 0 24 12Z"/></svg>;
  if (kind === "x") return <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M18.9 2H22l-6.78 7.75L23.2 22h-6.25l-4.9-7.45L5.53 22H2.4l7.25-8.29L1.8 2h6.4l4.43 6.78L18.9 2Zm-1.1 18h1.73L7.27 3.9H5.42L17.8 20Z"/></svg>;
  return <svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="ig" x1="0" y1="1" x2="1" y2="0"><stop stopColor="#FFB13D"/><stop offset=".48" stopColor="#E1306C"/><stop offset="1" stopColor="#833AB4"/></linearGradient></defs><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="url(#ig)" strokeWidth="2.4"/><circle cx="12" cy="12" r="4.1" fill="none" stroke="url(#ig)" strokeWidth="2.2"/><circle cx="17.6" cy="6.7" r="1.25" fill="#E1306C"/></svg>;
}

export default function AuthScreen({ onPreview }: Props) {
  const [mode, setMode] = useState<"login" | "signup">("signup");
  const [method, setMethod] = useState<"email" | "phone">("email");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [phoneVerificationPending, setPhoneVerificationPending] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!supabase) { setNotice("Account services are not connected yet. Add the Supabase project settings to activate sign-in."); return; }
    setBusy(true); setNotice("");
    try {
      if (method === "phone") {
        if (!/^\+[1-9]\d{7,14}$/.test(phone.trim())) {
          throw new Error("Enter your mobile number in international format, for example +265991234567.");
        }
        const { error } = await supabase.auth.signInWithOtp({
          phone: phone.trim(),
          options: {
            shouldCreateUser: mode === "signup",
            data: { full_name: name.trim(), display_name: name.trim() },
          },
        });
        if (error) throw error;
        setPhoneVerificationPending(true);
        setNotice("Verification code requested. Enter the code sent to your phone.");
      } else if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { full_name: name.trim(), display_name: name.trim() },
            emailRedirectTo: window.location.origin,
          },
        });
        if (error) throw error;
        setNotice("Your registration was submitted. Check your email for the confirmation link before signing in.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      }
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Unable to complete registration.");
    } finally {
      setBusy(false);
    }
  }

  async function verifyPhone(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!supabase) return;
    if (!/^\d{6,8}$/.test(otp.trim())) { setNotice("Enter the verification code from your SMS."); return; }
    setBusy(true); setNotice("");
    try {
      const { error } = await supabase.auth.verifyOtp({ phone: phone.trim(), token: otp.trim(), type: "sms" });
      if (error) throw error;
      setNotice("Phone verified. Your Grootplus account is ready.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not verify that code.");
    } finally {
      setBusy(false);
    }
  }

  async function resendPhoneCode() {
    if (!supabase) return;
    setBusy(true); setNotice("");
    try {
      const { error } = await supabase.auth.signInWithOtp({
        phone: phone.trim(),
        options: { shouldCreateUser: mode === "signup", data: { full_name: name.trim(), display_name: name.trim() } },
      });
      if (error) throw error;
      setNotice("A new verification code has been requested.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not resend the code.");
    } finally {
      setBusy(false);
    }
  }

  async function social(provider: "google" | "facebook" | "twitter") {
    if (!supabase) { setNotice("Social sign-in becomes available after Supabase is connected."); return; }
    setBusy(true);
    const { error } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo: window.location.origin } });
    if (error) { setNotice(error.message); setBusy(false); }
  }

  function changeMethod(next: "email" | "phone") {
    setMethod(next);
    setPhoneVerificationPending(false);
    setOtp("");
    setNotice("");
  }

  return <main className="auth-shell">
    <section className="auth-card">
      <div className="auth-brand"><div className="auth-symbol"><b>G</b><span>＋</span><Leaf size={14}/></div><strong>Groot<span>plus</span></strong></div>
      <div className="auth-welcome"><h1>{mode === "signup" ? "Your world starts here." : "Welcome back."}</h1><p>Connect with people, share ideas and discover what’s next.</p></div>
      <div className="auth-mode"><button className={mode === "signup" ? "active" : ""} onClick={() => { setMode("signup"); setPhoneVerificationPending(false); setNotice(""); }}>Create account</button><button className={mode === "login" ? "active" : ""} onClick={() => { setMode("login"); setPhoneVerificationPending(false); setNotice(""); }}>Log in</button></div>
      <form onSubmit={method === "phone" && phoneVerificationPending ? verifyPhone : submit} className="auth-form">
        {mode === "signup" && !phoneVerificationPending && <label>Full name<input required value={name} onChange={e=>setName(e.target.value)} placeholder="Your name" autoComplete="name"/></label>}
        <div className="auth-method"><button type="button" className={method === "email" ? "active" : ""} onClick={()=>changeMethod("email")}><Mail size={15}/> Email</button><button type="button" className={method === "phone" ? "active" : ""} onClick={()=>changeMethod("phone")}><Phone size={15}/> Mobile number</button></div>
        {method === "email" ? <><label>Email address<input required type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email"/></label><label>Password<div className="password-field"><input required minLength={8} type={showPassword ? "text" : "password"} value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters" autoComplete={mode === "signup" ? "new-password" : "current-password"}/><button type="button" className="password-visibility" onClick={()=>setShowPassword(value=>!value)} aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword}>{showPassword ? <EyeOff size={19}/> : <Eye size={19}/>}</button></div></label></> : phoneVerificationPending ? <><label>Mobile number<input type="tel" value={phone} readOnly/></label><label>SMS verification code<input required inputMode="numeric" autoComplete="one-time-code" value={otp} onChange={e=>setOtp(e.target.value.replace(/\D/g,"").slice(0,8))} placeholder="Enter code"/></label><button type="button" className="auth-preview" onClick={()=>{setPhoneVerificationPending(false);setOtp("");setNotice("");}}>Change phone number</button></> : <label>Mobile number<input required type="tel" value={phone} onChange={e=>setPhone(e.target.value)} placeholder="+265..." autoComplete="tel"/></label>}
        <button className="auth-submit" disabled={busy}>{busy ? <LoaderCircle className="spin" size={17}/> : phoneVerificationPending ? <CheckCircle2 size={17}/> : null}{phoneVerificationPending ? "Verify phone number" : method === "phone" && mode === "login" ? "Send verification code" : mode === "signup" ? "Create account" : "Log in"} <ArrowRight size={16}/></button>
        {method === "phone" && phoneVerificationPending && <button type="button" className="auth-preview" disabled={busy} onClick={resendPhoneCode}>Resend verification code</button>}
      </form>
      <div className="auth-divider"><span/>or continue with<span/></div>
      <div className="auth-socials"><button aria-label="Continue with Google" disabled={busy} onClick={()=>social("google")}><SocialMark kind="google"/></button><button aria-label="Continue with Facebook" disabled={busy} onClick={()=>social("facebook")}><SocialMark kind="facebook"/></button><button aria-label="Continue with X" disabled={busy} onClick={()=>social("twitter")}><SocialMark kind="x"/></button><button aria-label="Instagram sign-in coming soon" disabled title="Instagram sign-in coming soon"><SocialMark kind="instagram"/></button></div>
      {notice && <p className="auth-notice" role="status">{notice}</p>}
      <p className="auth-terms">By continuing, you agree to use Grootplus respectfully and follow its community rules.</p>
      <button className="auth-preview" onClick={onPreview}>Explore preview instead</button>
    </section>
  </main>;
}
