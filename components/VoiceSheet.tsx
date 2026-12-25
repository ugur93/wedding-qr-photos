"use client";
import { useEffect, useRef, useState } from "react";
import { createPost, uploadBlob } from "@/lib/clientUpload";
import { useBackToClose } from "@/lib/useBackToClose";
import { useT } from "./I18n";
import { HeartIcon, MicIcon, StopIcon } from "./Icons";

const NAME_KEY = "wq_name"; // shared with the upload sheet
const MAX_SECONDS = 120;
// The first one plays everywhere; the others are for browsers that can't record it.
const FORMATS = ["audio/mp4;codecs=mp4a.40.2", "audio/webm;codecs=opus", "audio/mp4", "audio/webm", "audio/ogg"];

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

type Step = "ready" | "asking" | "recording" | "recorded" | "sending" | "sent";

/** Records a voice message for the couple. Other guests can't hear it. */
export default function VoiceSheet({ onClose }: { onClose: () => void }) {
  const t = useT();
  const [name, setName] = useState("");
  const [step, setStep] = useState<Step>("ready");
  const [seconds, setSeconds] = useState(0);
  const [clip, setClip] = useState<{ blob: Blob; url: string } | null>(null);
  const [error, setError] = useState("");
  const recorder = useRef<MediaRecorder | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const gone = useRef(false);

  useEffect(() => {
    gone.current = false;
    setName(localStorage.getItem(NAME_KEY) ?? "");
    return () => {
      gone.current = true;
      recorder.current?.stream.getTracks().forEach((x) => x.stop()); // switches the microphone off
    };
  }, []);
  useEffect(() => () => { if (clip) URL.revokeObjectURL(clip.url); }, [clip]);

  useEffect(() => {
    if (step !== "recording") return;
    const began = Date.now();
    const timer = setInterval(() => {
      const s = Math.floor((Date.now() - began) / 1000);
      setSeconds(Math.min(s, MAX_SECONDS));
      if (s >= MAX_SECONDS) stop();
    }, 250);
    return () => clearInterval(timer);
  }, [step]);

  const busy = step === "sending";
  const close = useBackToClose(
    () => (busy ? confirm(t.closeWhileUploading) : !(step === "recording" || step === "recorded") || confirm(t.discardVoice)),
    onClose
  );

  async function record() {
    setError("");
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") return setError(t.voiceUnsupported);
    setStep("asking");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (gone.current) return stream.getTracks().forEach((x) => x.stop());
      const mimeType = FORMATS.find((f) => MediaRecorder.isTypeSupported(f));
      const rec = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 96_000 });
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
      rec.onstop = () => {
        stream.getTracks().forEach((x) => x.stop());
        if (gone.current) return;
        const blob = new Blob(chunks, { type: (rec.mimeType || "audio/webm").split(";")[0] });
        if (!blob.size) { setStep("ready"); return setError(t.voiceFailed); }
        setClip({ blob, url: URL.createObjectURL(blob) });
        setStep("recorded");
      };
      recorder.current = rec;
      rec.start(1000);
      setSeconds(0);
      setClip(null);
      setStep("recording");
    } catch (e) {
      setStep("ready");
      setError((e as Error).name === "NotAllowedError" ? t.micBlocked : t.voiceFailed);
    }
  }
  function stop() {
    if (recorder.current?.state === "recording") recorder.current.stop();
  }

  async function send() {
    if (!clip) return;
    const guestName = name.trim();
    if (!guestName) {
      setError(t.nameFirst);
      nameRef.current?.focus();
      return;
    }
    localStorage.setItem(NAME_KEY, guestName);
    setError("");
    setStep("sending");
    try {
      const mediaKey = await uploadBlob(clip.blob, clip.blob.type, "media");
      await createPost({ guestName, message: "", mediaKey, thumbKey: null, width: null, height: null });
      setStep("sent");
    } catch {
      setStep("recorded");
      setError(t.uploadFailed);
    }
  }

  return (
    <div className="backdrop" onClick={(e) => e.target === e.currentTarget && close()}>
      <div className="sheet" role="dialog" aria-label={t.voiceCta}>
        <div className="sheet-head">
          <h2>{step === "sent" ? t.thankYou : t.voiceCta}</h2>
          <button className="close-x" onClick={close} aria-label={t.close}>×</button>
        </div>
        {step === "sent" ? (
          <div className="success">
            <HeartIcon className="success-icon" />
            <p>{t.voiceSent}</p>
            <div className="hero-actions">
              <button className="btn btn-rose" onClick={close}>{t.close}</button>
              <button className="btn btn-light" onClick={() => { setClip(null); setStep("ready"); }}>{t.recordAnother}</button>
            </div>
          </div>
        ) : (
          <>
            <p className="voice-intro">{t.voiceIntro}</p>
            <label className="field">
              <span>{t.yourName}</span>
              <input ref={nameRef} className="input" placeholder={t.namePlaceholder} maxLength={60} autoComplete="name"
                value={name} disabled={busy} onChange={(e) => setName(e.target.value)} />
            </label>
            {clip && (step === "recorded" || busy) ? (
              <div className="voice-done">
                <audio controls src={clip.url} />
                <button className="btn btn-rose btn-block" onClick={send} disabled={busy}>{busy ? t.sharingKeepOpen : t.voiceSend}</button>
                {!busy && <button className="btn btn-light btn-block" onClick={record}>{t.recordAgain}</button>}
              </div>
            ) : (
              <div className="voice-rec">
                <button className={`voice-btn ${step === "recording" ? "on" : ""}`} disabled={step === "asking"}
                  onClick={step === "recording" ? stop : record} aria-label={step === "recording" ? t.stopRecording : t.startRecording}>
                  {step === "recording" ? <StopIcon /> : <MicIcon />}
                </button>
                <p>{step === "recording" ? <><b>{clock(seconds)}</b> · {t.tapToStop}</> : step === "asking" ? t.allowMic : t.tapToRecord}</p>
              </div>
            )}
            {error && <p className="error" role="alert">{error}</p>}
            <p className="note">{t.voiceNote}</p>
          </>
        )}
      </div>
    </div>
  );
}
