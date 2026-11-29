/**
 * Microphone level meter.
 *
 * The meter is a visual aid only: it never gates speech recognition. It
 * requests microphone access lazily (only when `startMeter` is called from an
 * explicit user action), releases every media track when it stops, and swallows
 * all browser errors into a friendly `micError` string.
 */

import { useCallback, useEffect, useRef, useState } from "react";

export interface AudioMeter {
  /** Smoothed microphone level in the `0..1` range. */
  level: number;
  startMeter: () => Promise<void>;
  stopMeter: () => void;
  micError: string | null;
}

type AudioContextConstructor = new () => AudioContext;

const MESSAGE_UNAVAILABLE =
  "Microphone access is not available in this browser. You can type instead.";
const MESSAGE_PERMISSION_DENIED =
  "Microphone permission is blocked. You can type instead or choose a category below.";
const MESSAGE_NO_DEVICE =
  "No working microphone was detected. You can type instead.";
const MESSAGE_GENERIC =
  "We couldn't start the microphone. You can type instead.";

/** Weight given to the previous reading when smoothing (0..1). */
const SMOOTHING_FACTOR = 0.7;
/** ~30fps: UI updates are throttled even though rAF fires faster. */
const FRAME_INTERVAL_MS = 33;
/** Converts quiet RMS values into a visible meter. */
const LEVEL_GAIN = 3.4;

function getAudioContextConstructor(): AudioContextConstructor | null {
  if (typeof window === "undefined") {
    return null;
  }
  const win = window as unknown as {
    AudioContext?: AudioContextConstructor;
    webkitAudioContext?: AudioContextConstructor;
  };
  return win.AudioContext ?? win.webkitAudioContext ?? null;
}

function messageForMicError(error: unknown): string {
  if (typeof DOMException !== "undefined" && error instanceof DOMException) {
    if (error.name === "NotAllowedError" || error.name === "SecurityError") {
      return MESSAGE_PERMISSION_DENIED;
    }
    if (error.name === "NotFoundError" || error.name === "DevicesNotFoundError") {
      return MESSAGE_NO_DEVICE;
    }
  }
  return MESSAGE_GENERIC;
}

function stopTracks(stream: MediaStream): void {
  for (const track of stream.getTracks()) {
    try {
      track.stop();
    } catch {
      // Ignore tracks that are already stopped.
    }
  }
}

export function useAudioMeter(): AudioMeter {
  const [level, setLevel] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const contextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const bufferRef = useRef<Uint8Array | null>(null);
  const frameRef = useRef<number | null>(null);
  const activeRef = useRef(false);
  const smoothedRef = useRef(0);
  const lastFrameRef = useRef(0);

  const releaseResources = useCallback(() => {
    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }
    if (sourceRef.current) {
      try {
        sourceRef.current.disconnect();
      } catch {
        // Already disconnected.
      }
      sourceRef.current = null;
    }
    if (analyserRef.current) {
      try {
        analyserRef.current.disconnect();
      } catch {
        // Already disconnected.
      }
      analyserRef.current = null;
    }
    if (streamRef.current) {
      stopTracks(streamRef.current);
      streamRef.current = null;
    }
    const context = contextRef.current;
    contextRef.current = null;
    if (context && context.state !== "closed") {
      void context.close().catch(() => undefined);
    }
    bufferRef.current = null;
    smoothedRef.current = 0;
    lastFrameRef.current = 0;
  }, []);

  const stopMeter = useCallback(() => {
    activeRef.current = false;
    releaseResources();
    setLevel(0);
  }, [releaseResources]);

  const startMeter = useCallback(async () => {
    // Prevent duplicate streams when called repeatedly.
    if (activeRef.current) {
      return;
    }
    activeRef.current = true;

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      activeRef.current = false;
      setMicError(MESSAGE_UNAVAILABLE);
      setLevel(0);
      return;
    }

    const AudioContextCtor = getAudioContextConstructor();
    if (!AudioContextCtor) {
      activeRef.current = false;
      setMicError(MESSAGE_UNAVAILABLE);
      setLevel(0);
      return;
    }

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (error) {
      activeRef.current = false;
      setMicError(messageForMicError(error));
      setLevel(0);
      return;
    }

    // `stopMeter` may have run while permission was pending.
    if (!activeRef.current) {
      stopTracks(stream);
      return;
    }
    streamRef.current = stream;

    let context: AudioContext;
    try {
      context = new AudioContextCtor();
      if (context.state === "suspended") {
        await context.resume();
      }
    } catch {
      activeRef.current = false;
      stopTracks(stream);
      streamRef.current = null;
      setMicError(MESSAGE_GENERIC);
      setLevel(0);
      return;
    }

    if (!activeRef.current) {
      stopTracks(stream);
      streamRef.current = null;
      void context.close().catch(() => undefined);
      return;
    }

    contextRef.current = context;
    const analyser = context.createAnalyser();
    analyser.fftSize = 1024;
    analyser.smoothingTimeConstant = 0.6;
    const source = context.createMediaStreamSource(stream);
    source.connect(analyser);
    analyserRef.current = analyser;
    sourceRef.current = source;
    bufferRef.current = new Uint8Array(analyser.fftSize);

    setMicError(null);
    smoothedRef.current = 0;
    lastFrameRef.current = 0;

    const loop = (now: number) => {
      if (!activeRef.current) {
        return;
      }
      frameRef.current = requestAnimationFrame(loop);

      if (now - lastFrameRef.current < FRAME_INTERVAL_MS) {
        return;
      }
      lastFrameRef.current = now;

      const currentAnalyser = analyserRef.current;
      const buffer = bufferRef.current;
      if (!currentAnalyser || !buffer) {
        return;
      }

      currentAnalyser.getByteTimeDomainData(buffer);
      let sumSquares = 0;
      for (let i = 0; i < buffer.length; i += 1) {
        const centered = (buffer[i] - 128) / 128;
        sumSquares += centered * centered;
      }
      const rms = Math.sqrt(sumSquares / buffer.length);
      const target = Math.min(1, rms * LEVEL_GAIN);
      const smoothed =
        smoothedRef.current * SMOOTHING_FACTOR +
        target * (1 - SMOOTHING_FACTOR);
      smoothedRef.current = smoothed;
      setLevel(smoothed < 0.01 ? 0 : Math.round(smoothed * 100) / 100);
    };

    frameRef.current = requestAnimationFrame(loop);
  }, []);

  useEffect(() => {
    return () => {
      activeRef.current = false;
      releaseResources();
    };
  }, [releaseResources]);

  return { level, startMeter, stopMeter, micError };
}
