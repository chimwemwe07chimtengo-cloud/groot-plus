import { useEffect, useState } from "react";
import { Leaf, ArrowRight } from "lucide-react";

type Props = { onContinue: () => void };

export default function WelcomeScreen({ onContinue }: Props) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setReady(true), 2500);
    return () => window.clearTimeout(timer);
  }, []);
  return <main className="welcome-screen">
    <div className="welcome-center">
      <div className="welcome-brand-mark" aria-label="Grootplus logo">
        <b className="welcome-g">G</b>
        <span className="welcome-plus">＋</span>
        <Leaf className="welcome-leaf" size={25}/>
      </div>
      <div className={"welcome-wordmark" + (ready ? " visible" : "")}>Groot<span>plus</span></div>
      <p className={"welcome-slogan" + (ready ? " visible" : "")}>Your world, open.</p>
      <button className={"welcome-continue" + (ready ? " visible" : "")} onClick={onContinue}>Get started <ArrowRight size={17}/></button>
    </div>
    <span className="welcome-copyright">© 2026 Grootplus</span>
  </main>;
}
