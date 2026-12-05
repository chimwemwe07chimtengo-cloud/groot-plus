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
  const [screen, setScreen] = useState<"welcome" | "auth" | "app">("welcome");

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setSessionReady(true);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (!nextSession) setScreen((current) => current === "welcome" ? "welcome" : "auth");
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  const continueFromWelcome = () => {
    if (isSupabaseConfigured && !sessionReady) return;
    setScreen(session ? "app" : "auth");
  };

  // Returning signed-in users see the brand animation, then enter the homepage automatically.
  if (screen === "welcome") {
    return <WelcomeScreen onContinue={continueFromWelcome} returningUser={sessionReady && !!session} showGetStarted={sessionReady && !session} />;
  }
  if (screen === "app" || session) return <App />;
  return <AuthScreen onPreview={() => setScreen("app")} />;
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode><Root /></React.StrictMode>,
);
