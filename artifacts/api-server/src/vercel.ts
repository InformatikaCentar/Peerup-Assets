// Ulazna točka za Vercel: cijeli backend radi kao jedna serverless funkcija na adresi /api
import type { IncomingMessage, ServerResponse } from "node:http";
import app from "./app";

export default function handler(req: IncomingMessage, res: ServerResponse) {
  // Vercel preusmjerava /api/... na ovu funkciju i stvarnu putanju šalje u parametru __path
  const url = new URL(req.url ?? "/", "http://localhost");
  const putanja = url.searchParams.get("__path");
  if (putanja !== null) {
    url.searchParams.delete("__path");
    const ostatak = url.searchParams.toString();
    req.url = `/api${putanja}${ostatak ? `?${ostatak}` : ""}`;
  }
  return (app as unknown as (req: IncomingMessage, res: ServerResponse) => void)(req, res);
}
