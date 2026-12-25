"use client";

import { useEffect, useState } from "react";

type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

export function PwaInstallCard() {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [instructions, setInstructions] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [ios, setIos] = useState(false);

  useEffect(() => {
    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent));
    setInstalled(window.matchMedia("(display-mode: standalone)").matches);
    const beforeInstall = (event: Event) => { event.preventDefault(); setPrompt(event as InstallPrompt); };
    const onInstalled = () => { setInstalled(true); setPrompt(null); };
    window.addEventListener("beforeinstallprompt", beforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => { window.removeEventListener("beforeinstallprompt", beforeInstall); window.removeEventListener("appinstalled", onInstalled); };
  }, []);

  async function install() {
    if (!prompt) { setInstructions((current) => !current); return; }
    await prompt.prompt();
    const choice = await prompt.userChoice;
    if (choice.outcome === "accepted") setInstalled(true);
    setPrompt(null);
  }

  return (
    <section className="pwa-install-card" id="install">
      <div>
        <h2>{installed ? "CarMart is installed" : "Install the app"}</h2>
        <p>{installed ? "Open it from your home screen." : "Add CarMart to your home screen. It is small and needs no app store."}</p>
        {instructions && !installed && <p className="pwa-instructions" role="status">{ios ? "In Safari, tap Share, then Add to Home Screen." : "Open your browser menu, then choose Install app or Add to Home screen."}</p>}
      </div>
      {!installed && <button type="button" className="button button-outline" onClick={install} aria-expanded={prompt ? undefined : instructions}>{prompt ? "Install" : "How to install"}</button>}
    </section>
  );
}
