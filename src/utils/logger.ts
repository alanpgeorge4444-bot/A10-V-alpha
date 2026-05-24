/**
 * A10 Production-Safe Namespaced Logger System
 */

type LogLevel = 'debug' | 'info' | 'warn' | 'error';
type LogCategory = 'AUTH' | 'GACHA' | 'SQUAD' | 'REFERRAL' | 'API' | 'ROUTING' | 'UX';

const IS_DEV = import.meta.env.DEV;

class Logger {
  private formatPrefix(category: LogCategory, level: LogLevel): string {
    const timestamp = new Date().toISOString().split('T')[1].slice(0, -1);
    return `[${timestamp}] [A10::${category}] [${level.toUpperCase()}]:`;
  }

  /**
   * General debugging logs, completely stripped in production builds
   */
  debug(category: LogCategory, message: string, ...args: any[]): void {
    if (IS_DEV) {
      console.debug(
        `%c${this.formatPrefix(category, 'debug')}`,
        'color: #8b5cf6; font-weight: bold;',
        message,
        ...args
      );
    }
  }

  /**
   * Info logging, helpful for workflow checkpoints, stripped in production
   */
  info(category: LogCategory, message: string, ...args: any[]): void {
    if (IS_DEV) {
      console.info(
        `%c${this.formatPrefix(category, 'info')}`,
        'color: #10b981; font-weight: bold;',
        message,
        ...args
      );
    }
  }

  /**
   * Warning logs, logged in development, stripped in production
   */
  warn(category: LogCategory, message: string, ...args: any[]): void {
    if (IS_DEV) {
      console.warn(
        `%c${this.formatPrefix(category, 'warn')}`,
        'color: #f59e0b; font-weight: bold;',
        message,
        ...args
      );
    }
  }

  /**
   * Serious exceptions - logged in both dev and prod for remote telemetry/error capture
   */
  error(category: LogCategory, message: string, error?: any, ...args: any[]): void {
    const prefix = this.formatPrefix(category, 'error');
    if (IS_DEV) {
      console.error(
        `%c${prefix}`,
        'color: #ef4444; font-weight: bold;',
        message,
        error || '',
        ...args
      );
    } else {
      // In production, keep a clean, simplified entry without printing verbose stacks
      console.error(`${prefix} ${message} - ${error?.message || error || 'No stack'}`);
    }
  }
}

export const logger = new Logger();
