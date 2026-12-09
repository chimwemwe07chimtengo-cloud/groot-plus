import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";

type Props = { onContinue: () => void; returningUser: boolean; showGetStarted: boolean };

export default function WelcomeScreen({ onContinue, returningUser, showGetStarted }: Props) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const animationTimer = window.setTimeout(() => setReady(true), 2500);
    return () => window.clearTimeout(animationTimer);
  }, []);

  useEffect(() => {
    if (!returningUser || !ready) return;
    const continueTimer = window.setTimeout(onContinue, 1000);
    return () => window.clearTimeout(continueTimer);
  }, [returningUser, ready, onContinue]);

  return <main className="welcome-screen">
    <div className="welcome-center">
      <img
        className={"welcome-logo-image" + (ready ? " visible" : "")}
        src={returningUser ? "/grootplus-welcome-logo-compact.svg" : "/grootplus-welcome-logo.svg"}
        alt="Grootplus — Your World, Open"
      />
      {showGetStarted && <button className={"welcome-continue" + (ready ? " visible" : "")} onClick={onContinue}>Get started <ArrowRight size={17}/></button>}
    </div>
    <span className="welcome-copyright">© 2026 Grootplus</span>
  </main>;
}
