"use client";

import { useState } from "react";

export function ActivityMediaPlayer({ source, type, title }: { source: string; type: "audio" | "video"; title: string }) {
  const [failed, setFailed] = useState(false);
  const attributes = { src: source, controls: true, preload: "metadata", "aria-label": title, onError: () => setFailed(true) };
  return (
    <div className="activity-player">
      {type === "video" ? <video {...attributes} playsInline className="activity-video" /> : <audio {...attributes} />}
      {failed && <p role="alert">Playback could not start. Reload this activity to try again.</p>}
    </div>
  );
}
