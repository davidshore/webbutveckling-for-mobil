"use client";

import { analyzeSite } from "@/lib/analyseSite";
import { DeviceType, SiteSpeedResult } from "@/types/sitespeed";
import { useState } from "react";

export default function SiteSpeedChecker() {
  const [url, setUrl] = useState<string>("");
  const [device, setDevice] = useState<DeviceType>();

  const [result, setResult] = useState<SiteSpeedResult>();

  function sendRequest() {
    if (!url) {
      alert("Url är tom!");
      return;
    }

    if (!device) {
      alert("Device är tomt");
      return;
    }

    const result = analyzeSite({ url, device });
    setResult(result);
  }

  return (
    <div>
      <h2>Testa site speed</h2>

      <input
        type="text"
        name="url"
        value={url}
        onChange={(e) => setUrl(e.target.value)}
      />

      <select
        name="device"
        value={device}
        onChange={(e) => setDevice(e.target.value as DeviceType)}
      >
        <option value="mobile">Mobile</option>
        <option value="desktop">Desktop</option>
      </select>

      <button onClick={() => sendRequest()}>Skicka</button>

      {result && (
        <>
          <h2>Resultat</h2>

          <div>
            <p>URL: {result.url}</p>
            <p>Enhet: {result.device}</p>
            <p>Laddningstid: {result.loadTimeMs} ms</p>
            <p>Poäng: {result.score}</p>
            <p>Status: {result.status}</p>
          </div>

          <b>Meddelande</b>
          {result?.status === "good" && (
            <p>Bra webbplats! Laddningstiden är under 1500 ms.</p>
          )}
          {result?.status === "warning" && (
            <p>Varning! Laddningstiden är under 3000 ms.</p>
          )}
          {result?.status === "poor" && (
            <p>Dålig webbplats! Laddningstiden är över 3000 ms.</p>
          )}
        </>
      )}
    </div>
  );
}
