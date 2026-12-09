import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

createRoot(document.getElementById("root")!).render(<App />);

// Omogućuje instalaciju PeerUp-a na mobitel (početni zaslon)
if ("serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  });
}

// Pamti ponudu preglednika za instalaciju, da je gumb "Instaliraj" može pokrenuti
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  (window as any).__peerupInstall = e;
  window.dispatchEvent(new Event("peerup-install-ready"));
});
