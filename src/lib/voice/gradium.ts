export type VoiceEngine = "gradium-offline" | "gradium-live" | "browser";

interface SpeakEnglishOptions {
  text: string;
  phraseId?: string;
  isOffline?: boolean;
  onStart?: (engine: VoiceEngine) => void;
  onEnd?: () => void;
  onError?: (message: string) => void;
}

interface SpeakHindiOptions {
  text: string;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (message: string) => void;
}

let activeAudio: HTMLAudioElement | null = null;
const memoryBlobUrlCache = new Map<string, string>();

export function stopAllSpeech(): void {
  if (activeAudio) {
    try {
      activeAudio.pause();
      activeAudio.currentTime = 0;
    } catch {
      // ignore
    }
    activeAudio = null;
  }

  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}

function playAudioUrl(
  url: string,
  onEnd?: () => void
): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof Audio === "undefined") {
      resolve(false);
      return;
    }
    const audio = new Audio(url);
    activeAudio = audio;

    let settled = false;
    const finish = (ok: boolean) => {
      if (!settled) {
        settled = true;
        resolve(ok);
      }
    };

    audio.onended = () => {
      if (activeAudio === audio) {
        activeAudio = null;
      }
      onEnd?.();
    };

    audio.onerror = () => {
      if (activeAudio === audio) {
        activeAudio = null;
      }
      finish(false);
    };

    audio
      .play()
      .then(() => finish(true))
      .catch(() => {
        if (activeAudio === audio) {
          activeAudio = null;
        }
        finish(false);
      });
  });
}

function speakWithBrowser(
  text: string,
  lang: "en-IN" | "hi-IN",
  onEnd?: () => void,
  onError?: (message: string) => void
): boolean {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    onError?.("Speech playback is not supported in this browser.");
    onEnd?.();
    return false;
  }

  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang;
    utter.rate = 0.94;
    utter.onend = () => onEnd?.();
    utter.onerror = () => onEnd?.();
    window.speechSynthesis.speak(utter);
    return true;
  } catch {
    onError?.("Browser speech playback failed.");
    onEnd?.();
    return false;
  }
}

/**
 * Plays English speech using:
 * 1. Precached offline Gradium WAV (`/audio/en/<phraseId>.wav`) when available
 * 2. Live Gradium TTS via server-side proxy (`POST /api/gradium/tts`) when online
 * 3. Browser `speechSynthesis` (`en-IN`) as zero-dependency fallback
 */
export async function speakEnglish({
  text,
  phraseId,
  isOffline = false,
  onStart,
  onEnd,
  onError,
}: SpeakEnglishOptions): Promise<VoiceEngine | null> {
  const trimmed = text.trim();
  if (!trimmed) {
    onEnd?.();
    return null;
  }

  stopAllSpeech();

  // Tier 1: Precached offline Gradium WAV for verified phrase-bank items
  if (phraseId) {
    const staticUrl = `/audio/en/${phraseId}.wav`;
    const played = await playAudioUrl(staticUrl, onEnd);
    if (played) {
      onStart?.("gradium-offline");
      return "gradium-offline";
    }
  }

  // Tier 2: Session-cached or live Gradium TTS via server-side proxy
  const cacheKey = trimmed.toLowerCase();
  const cachedUrl = memoryBlobUrlCache.get(cacheKey);
  if (cachedUrl) {
    const played = await playAudioUrl(cachedUrl, onEnd);
    if (played) {
      onStart?.("gradium-live");
      return "gradium-live";
    }
  }

  if (!isOffline) {
    try {
      const response = await fetch("/api/gradium/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: trimmed }),
      });

      if (response.ok) {
        const contentType = response.headers.get("Content-Type") || "";
        if (contentType.includes("audio/")) {
          const blob = await response.blob();
          const objectUrl = URL.createObjectURL(blob);
          memoryBlobUrlCache.set(cacheKey, objectUrl);
          const played = await playAudioUrl(objectUrl, onEnd);
          if (played) {
            onStart?.("gradium-live");
            return "gradium-live";
          }
        }
      }
    } catch {
      // Fall through cleanly to browser speechSynthesis
    }
  }

  // Tier 3: Offline / fallback browser speechSynthesis (en-IN)
  const ok = speakWithBrowser(trimmed, "en-IN", onEnd, onError);
  if (ok) {
    onStart?.("browser");
    return "browser";
  }
  return null;
}

/**
 * Experimental Gradium TTS preview for Nicobarese text (e.g. Car dictionary words
 * or AI study drafts) so users can hear how Gradium renders the orthography.
 * Note: Gradium does not officially support Nicobarese — always badge as experimental.
 */
export async function speakNicobareseExperimental({
  text,
  isOffline = false,
  onStart,
  onEnd,
  onError,
}: Omit<SpeakEnglishOptions, "phraseId">): Promise<VoiceEngine | null> {
  return speakEnglish({
    text,
    isOffline,
    onStart,
    onEnd,
    onError,
  });
}

/**
 * Plays Hindi speech via browser `speechSynthesis` (`hi-IN`).
 * Gradium does not support Hindi or Nicobarese.
 */
export function speakHindi({
  text,
  onStart,
  onEnd,
  onError,
}: SpeakHindiOptions): void {
  const trimmed = text.trim();
  if (!trimmed) {
    onEnd?.();
    return;
  }
  stopAllSpeech();
  const ok = speakWithBrowser(trimmed, "hi-IN", onEnd, onError);
  if (ok) {
    onStart?.();
  }
}
