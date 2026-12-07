import React, { useEffect, useState } from "react";
import ReactDOM from "react-dom/client";
import type { Session } from "@supabase/supabase-js";
import App from "./App";
import AccountReadyScreen from "./components/AccountReadyScreen";
import AuthScreen from "./components/AuthScreen";
import WelcomeScreen from "./components/WelcomeScreen";
import { isSupabaseConfigured, supabase } from "./lib/supabase";
import "./styles.css";

function Root() {
  const [sessionReady, setSessionReady] = useState(!isSupabaseConfigured);
  const [session, setSession] = useState<Session | null>(null);
  const [screen, setScreen] = useState<"welcome" | "auth" | "account" | "app">("welcome");

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setSessionReady(true);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (nextSession) setScreen("account");
      else setScreen((current) => current === "welcome" ? "welcome" : "auth");
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  const continueFromWelcome = () => {
    if (isSupabaseConfigured && !sessionReady) return;
    setScreen(session ? "account" : "auth");
  };

  if (screen === "welcome") {
    return <WelcomeScreen onContinue={continueFromWelcome} returningUser={sessionReady && !!session} showGetStarted={sessionReady && !session} />;
  }
  if (screen === "account" && session) {
    return <AccountReadyScreen user={session.user} onExplorePreview={() => setScreen("app")} />;
  }
  if (screen === "app") return <App />;
  return <AuthScreen onPreview={() => setScreen("app")} />;
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode><Root /></React.StrictMode>,
);
