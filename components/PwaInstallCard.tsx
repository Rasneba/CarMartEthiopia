"use client";

import { useEffect, useState } from "react";
import { Check, Download, Share, Smartphone } from "lucide-react";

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
    <section className="pwa-install-card" id="install"><span className="pwa-install-icon">{installed ? <Check size={25} /> : <Smartphone size={25} />}</span><div><p className="eyebrow">PROGRESSIVE WEB APP</p><h2>{installed ? "CarMart Ethiopia is installed" : "Install CarMart Ethiopia"}</h2><p>{installed ? "Open the marketplace from your home screen in standalone mode." : "Add the marketplace to your home screen for fast, app-like access—no Play Store required."}</p>{instructions && !installed && <div className="pwa-instructions"><p><strong>{ios ? "On iPhone or iPad" : "On Android"}</strong></p><p>{ios ? "Tap Share in Safari, then choose Add to Home Screen." : "Open your browser menu (⋮), then choose Install app or Add to Home screen."}</p><p>Public pages and static assets may work offline. Account, dealer, admin, and draft data are never publicly cached.</p></div>}</div>{!installed && <button type="button" className="button button-primary" onClick={install}>{prompt ? <Download size={18} /> : <Share size={18} />}{prompt ? "Install app" : "How to install"}</button>}</section>
  );
}
