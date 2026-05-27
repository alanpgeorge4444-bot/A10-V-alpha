import { logger } from './logger';

class AudioManager {
  private player: HTMLAudioElement | null = null;
  private preloadedPlayer: HTMLAudioElement | null = null;
  private preloadedPath: string | null = null;
  private currentPath: string | null = null;
  private lastPlayTime = 0;
  private readonly COOLDOWN_MS = 250; // Debounce tap spam
  private isUnlocked = false;

  private getPlayer(): HTMLAudioElement {
    if (!this.player) {
      this.player = new Audio();
    }
    return this.player;
  }

  /**
   * Unlocks the audio context/element synchronously inside a user gesture handler.
   * Plays a silent beep so future delayed/asynchronous playback is allowed.
   */
  unlock(): void {
    if (this.isUnlocked) return;
    try {
      const p = this.getPlayer();
      // Silent 1-pixel/sample wave data URL to trigger a valid playback state
      p.src = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
      p.play()
        .then(() => {
          this.isUnlocked = true;
          logger.info('UX', 'Audio player successfully unlocked via user gesture');
        })
        .catch((err) => {
          logger.warn('UX', 'Audio player unlock deferred/failed:', err);
        });
    } catch (e) {
      logger.warn('UX', 'Audio unlock exception:', e);
    }
  }

  /**
   * Preloads and unlocks a specific audio path synchronously during a user gesture
   * (e.g. right when the API returns the card drawn, within the click gesture window).
   * This guarantees delayed playback will not be blocked by autoplay rules.
   */
  preloadAndUnlock(path: string): void {
    if (!path) return;
    try {
      // Reset any active players
      this.stopAndClear();

      const p = new Audio(path);
      p.volume = 0;
      p.play()
        .then(() => {
          p.pause();
          p.currentTime = 0;
          p.volume = 0.45;
          this.preloadedPlayer = p;
          this.preloadedPath = path;
          this.isUnlocked = true;
          logger.info('UX', `Successfully preloaded and unlocked audio: ${path}`);
        })
        .catch((err) => {
          logger.warn('UX', `Audio preload/unlock failed for path ${path}:`, err);
        });
    } catch (e) {
      logger.warn('UX', 'Audio preload/unlock exception:', e);
    }
  }

  /**
   * Plays a sound file with concurrency protection.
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
      // If we have preloaded and unlocked this exact path, play it directly
      if (this.preloadedPlayer && this.preloadedPath === path) {
        logger.info('UX', `Playing preloaded audio player for path: ${path}`);
        const p = this.preloadedPlayer;
        p.volume = volume;
        await p.play();
        this.player = p;
        this.currentPath = path;
        this.preloadedPlayer = null;
        this.preloadedPath = null;
        return;
      }

      const p = this.getPlayer();

      // 1. Stop and reset previous audio
      p.pause();

      // 2. Set new path & volume
      p.src = path;
      p.volume = volume;
      this.currentPath = path;

      // 3. Play audio
      await p.play();
      this.isUnlocked = true;
    } catch (err: unknown) {
      logger.warn('UX', `Audio playback failed for path ${path}:`, err);
      this.isUnlocked = false;
    }
  }

  /**
   * Stop active playback and fully reset internal state.
   * Use this on modal/overlay close to prevent orphan audio.
   */
  stop(): void {
    if (this.player) {
      this.player.pause();
      this.player.currentTime = 0;
    }
    if (this.preloadedPlayer) {
      this.preloadedPlayer.pause();
      this.preloadedPlayer = null;
    }
    this.preloadedPath = null;
  }

  /**
   * Stop active playback, reset position, AND clear current references.
   * isPlaying() will return false immediately after calling this.
   * Use this as the definitive cleanup on any modal/overlay close path.
   */
  stopAndClear(): void {
    if (this.player) {
      this.player.pause();
      this.player.currentTime = 0;
    }
    if (this.preloadedPlayer) {
      this.preloadedPlayer.pause();
      this.preloadedPlayer = null;
    }
    this.preloadedPath = null;
    this.currentPath = null;
  }

  /**
   * Check if sound is active
   */
  isPlaying(path: string): boolean {
    return (
      this.currentPath === path &&
      this.player !== null &&
      !this.player.paused
    );
  }
}

export const audioManager = new AudioManager();
export default audioManager;
