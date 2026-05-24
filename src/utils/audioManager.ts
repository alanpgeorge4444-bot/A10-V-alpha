import { logger } from './logger';

class AudioManager {
  private cache: Map<string, HTMLAudioElement> = new Map();
  private currentAudio: HTMLAudioElement | null = null;
  private currentPath: string | null = null;
  private lastPlayTime = 0;
  private readonly COOLDOWN_MS = 250; // Debounce tap spam

  /**
   * Plays a sound file with concurrency protection and caching.
   * Stops any currently playing audio and rewinds it.
   */
  async play(path: string, volume: number = 0.45): Promise<void> {
    if (!path) {
      logger.warn('UX', 'Attempted to play audio with empty path');
      return;
    }

    const now = Date.now();
    if (now - this.lastPlayTime < this.COOLDOWN_MS) {
      // Debounce trigger
      return;
    }
    this.lastPlayTime = now;

    try {
      // 1. Stop and reset previous audio
      if (this.currentAudio) {
        this.currentAudio.pause();
        this.currentAudio.currentTime = 0;
      }

      // 2. Fetch or initialize audio object
      let audio = this.cache.get(path);
      if (!audio) {
        audio = new Audio(path);
        this.cache.set(path, audio);
      }

      audio.volume = volume;
      this.currentAudio = audio;
      this.currentPath = path;

      // 3. Play audio
      await audio.play();
    } catch (err: any) {
      logger.warn('UX', `Audio playback failed for path ${path}:`, err);
    }
  }

  /**
   * Stop active playback and fully reset internal state.
   * Use this on modal/overlay close to prevent orphan audio.
   */
  stop(): void {
    if (this.currentAudio) {
      this.currentAudio.pause();
      this.currentAudio.currentTime = 0;
    }
  }

  /**
   * Stop active playback, reset position, AND clear current references.
   * isPlaying() will return false immediately after calling this.
   * Use this as the definitive cleanup on any modal/overlay close path.
   */
  stopAndClear(): void {
    if (this.currentAudio) {
      this.currentAudio.pause();
      this.currentAudio.currentTime = 0;
    }
    this.currentAudio = null;
    this.currentPath = null;
  }

  /**
   * Check if sound is active
   */
  isPlaying(path: string): boolean {
    return (
      this.currentPath === path &&
      this.currentAudio !== null &&
      !this.currentAudio.paused
    );
  }
}

export const audioManager = new AudioManager();
export default audioManager;
