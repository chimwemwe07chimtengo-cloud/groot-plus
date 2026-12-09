import { useEffect, useState } from "react";

type Props = { onContinue: () => void; returningUser: boolean; showGetStarted: boolean };

export default function WelcomeScreen({ onContinue, returningUser, showGetStarted }: Props) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const animationTimer = window.setTimeout(() => setReady(true), 1900);
    return () => window.clearTimeout(animationTimer);
  }, []);

  useEffect(() => {
    if (!returningUser || !ready) return;
    const continueTimer = window.setTimeout(onContinue, 1000);
    return () => window.clearTimeout(continueTimer);
  }, [returningUser, ready, onContinue]);

  return <main className="welcome-screen">
    <div className={"welcome-center" + (ready ? " welcome-ready" : "")}>
      <div className="welcome-logo" aria-label="Grootplus logo">
        <svg className="welcome-symbol" viewBox="0 0 240 220" role="img" aria-hidden="true">
          <path className="welcome-g-shape" d="M119 12C59 12 11 60 11 120s48 108 108 108c53 0 95-33 108-80h-67c-9 16-23 25-41 25-30 0-53-23-53-53s23-53 53-53c15 0 28 6 38 17l45-45C181 22 152 12 119 12Z"/>
          <path className="welcome-g-bar" d="M105 120h100v48h-59"/>
          <path className="welcome-plus-outer" d="M181 34h28a13 13 0 0 1 13 13v28h-28v28h-28V75h-28V47a13 13 0 0 1 13-13h30Z"/>
          <path className="welcome-plus-inner" d="M181 48h14v27h27v14h-27v27h-14V89h-27V75h27Z"/>
        </svg>
        <div className="welcome-wordmark">Groot<span>plus</span></div>
      </div>
      {showGetStarted && <button className="welcome-continue" onClick={onContinue}>Get Started</button>}
    </div>
  </main>;
}
