import React, { useEffect, useState } from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import AuthScreen from "./components/AuthScreen";
import WelcomeScreen from "./components/WelcomeScreen";
import { isSupabaseConfigured, supabase } from "./lib/supabase";
import "./styles.css";

function Root() {
  const [sessionReady, setSessionReady] = useState(!isSupabaseConfigured);
  const [session, setSession] = useState<unknown>(null);
  const [screen, setScreen] = useState<"welcome" | "auth" | "preview">("welcome");

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setSessionReady(true);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => setSession(nextSession));
    return () => listener.subscription.unsubscribe();
  }, []);

  if (isSupabaseConfigured && !sessionReady) return <div className="auth-shell">Loading your account…</div>;
  if (isSupabaseConfigured && session) return <App />;
  if (screen === "welcome") return <WelcomeScreen onContinue={() => setScreen("auth")} />;
  if (screen === "auth") return <AuthScreen onPreview={() => setScreen("preview")} />;
  return <App />;
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode><Root /></React.StrictMode>,
);
