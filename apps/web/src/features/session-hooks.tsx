import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import { api } from "../lib";
export function useSession(
  sessionId: string | undefined,
  role: "host" | "display",
) {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<Error | null>(null);
  const [connected, setConnected] = useState(false);
  const [projection, setProjection] = useState(false);
  const socketRef = useRef<ReturnType<typeof io> | null>(null);
  const [mediaReadiness, setMediaReadiness] = useState<{
    mediaId: string;
    status: string;
  } | null>(null);
  useEffect(() => {
    if (!sessionId || sessionId === "standby") return;
    let alive = true;
    api(`/${role === "host" ? "sessions" : "display"}/${sessionId}`)
      .then((d) => {
        if (alive) setData(d);
      })
      .catch((e) => {
        if (alive) setError(e);
      });
    const socket = io({ transports: ["websocket", "polling"] });
    socketRef.current = socket;
    socket.on("connect", () => {
      setConnected(true);
      socket.emit("subscribe", { sessionId, role });
    });
    socket.on("disconnect", () => {
      setConnected(false);
    });
    socket.on("state", (d) => {
      setData((old: any) => (!old || d.version >= old.version ? d : old));
      setError(null);
    });
    socket.on("projection", (d) => setProjection(d.connected));
    socket.on("media-readiness", setMediaReadiness);
    socket.on("session-error", (e) => setError(Error(e)));
    return () => {
      alive = false;
      socket.disconnect();
    };
  }, [sessionId, role]);
  return {
    data,
    setData,
    error,
    connected,
    projection,
    mediaReadiness,
    reportMediaReady: (mediaId: string, status: "ready" | "error") =>
      socketRef.current?.emit("media-ready", { mediaId, status }),
  };
}

export function Timer({
  timer,
  serverNow,
  large = false,
}: {
  timer: { remaining: number; deadline: number | null };
  serverNow?: number;
  large?: boolean;
}) {
  const [now, setNow] = useState(Date.now());
  const offset = useRef(0);
  useEffect(() => {
    if (serverNow) offset.current = serverNow - Date.now();
  }, [serverNow]);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(t);
  }, []);
  const ms =
    timer.deadline === null
      ? timer.remaining
      : Math.max(0, timer.deadline - (now + offset.current));
  const sec = Math.ceil(ms / 1000);
  return (
    <div
      className={`timer ${large ? "large" : ""} ${sec <= 10 && sec > 0 ? "warning" : ""}`}
      role="timer"
      aria-label="Time remaining"
    >
      {Math.floor(sec / 60)
        .toString()
        .padStart(2, "0")}
      <span>:</span>
      {(sec % 60).toString().padStart(2, "0")}
    </div>
  );
}
