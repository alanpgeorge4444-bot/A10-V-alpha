import { supabase } from '@/lib/supabase';
import { safeServiceCall } from '@/utils/errorHandling';
import type { ApiResponse } from '@/utils/errorHandling';

export interface UploadResult {
  url: string;        // Database-ready public URL for Supabase storage
  previewUrl: string; // Temporary local object preview URL (blob:...)
}

const isDev = (typeof (globalThis as any).process !== 'undefined' && (globalThis as any).process.env?.NODE_ENV === 'development') || 
              (typeof import.meta !== 'undefined' && import.meta.env?.DEV);

if (isDev) {
  console.log('[DEV-DIAGNOSTIC] Storage service mounted');
}

export const storageService = {
  /**
   * Validates file format and size limits.
   * Images: png, jpg, jpeg, webp (Max ~3MB)
   * Audio: mp3, wav (Max ~5MB)
   */
  validateAssetFile: (file: File, type: 'image' | 'audio'): { isValid: boolean; error?: string } => {
    const fileSizeMB = file.size / (1024 * 1024);
    const fileNameLower = file.name.toLowerCase();

    if (type === 'image') {
      const allowedImageExtensions = ['.png', '.jpg', '.jpeg', '.webp'];
      const allowedImageMimeTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];

      const hasValidExt = allowedImageExtensions.some(ext => fileNameLower.endsWith(ext));
      const hasValidMime = allowedImageMimeTypes.includes(file.type);

      if (!hasValidExt && !hasValidMime) {
        if (isDev) {
          console.log('[DEV-DIAGNOSTIC] Asset validation failed: Invalid image format', { name: file.name, type: file.type });
        }
        return {
          isValid: false,
          error: 'Invalid image format. Only PNG, JPG, JPEG, and WEBP formats are supported.',
        };
      }

      if (fileSizeMB > 3) {
        if (isDev) {
          console.log('[DEV-DIAGNOSTIC] Asset validation failed: Image file size limit exceeded', { sizeMB: fileSizeMB });
        }
        return {
          isValid: false,
          error: 'Image file size exceeds the 3MB limit. Please upload a smaller image.',
        };
      }
    } else if (type === 'audio') {
      const allowedAudioExtensions = ['.mp3', '.wav'];
      const allowedAudioMimeTypes = ['audio/mpeg', 'audio/wav', 'audio/x-wav', 'audio/mp3', 'audio/wave'];

      const hasValidExt = allowedAudioExtensions.some(ext => fileNameLower.endsWith(ext));
      const hasValidMime = allowedAudioMimeTypes.includes(file.type);

      if (!hasValidExt && !hasValidMime) {
        if (isDev) {
          console.log('[DEV-DIAGNOSTIC] Asset validation failed: Invalid audio format', { name: file.name, type: file.type });
        }
        return {
          isValid: false,
          error: 'Invalid audio format. Only MP3 and WAV formats are supported.',
        };
      }

      if (fileSizeMB > 5) {
        if (isDev) {
          console.log('[DEV-DIAGNOSTIC] Asset validation failed: Audio file size limit exceeded', { sizeMB: fileSizeMB });
        }
        return {
          isValid: false,
          error: 'Audio file size exceeds the 5MB limit. Please upload a smaller audio file.',
        };
      }
    }

    return { isValid: true };
  },

  /**
   * Uploads a card image to Supabase Storage bucket 'card-assets'.
   * Resolves with the public URL and a safe local preview blob URL.
   */
  uploadCardImage: (file: File, slug: string): Promise<ApiResponse<UploadResult>> => {
    return safeServiceCall(async () => {
      if (isDev) {
        console.log('[DEV-DIAGNOSTIC] Image upload initialized', { name: file.name, slug });
      }

      const validation = storageService.validateAssetFile(file, 'image');
      if (!validation.isValid) {
        throw new Error(validation.error || 'Image validation failed');
      }

      const fileExt = file.name.split('.').pop() || 'webp';
      const filePath = `${slug.trim().toLowerCase()}.${fileExt}`;

      const { error } = await supabase.storage
        .from('card-assets')
        .upload(filePath, file, {
          upsert: true,
          cacheControl: '3600',
        });

      if (error) throw error;

      const { data: { publicUrl } } = supabase.storage
        .from('card-assets')
        .getPublicUrl(filePath);

      const previewUrl = URL.createObjectURL(file);

      if (isDev) {
        console.log('[DEV-DIAGNOSTIC] Asset uploaded successfully', { publicUrl, previewUrl });
      }

      return {
        url: publicUrl,
        previewUrl,
      };
    });
  },

  /**
   * Uploads a card audio to Supabase Storage bucket 'sound-assets'.
   * Resolves with the public URL and a safe local preview blob URL.
   */
  uploadCardAudio: (file: File, slug: string): Promise<ApiResponse<UploadResult>> => {
    return safeServiceCall(async () => {
      if (isDev) {
        console.log('[DEV-DIAGNOSTIC] Audio upload initialized', { name: file.name, slug });
      }

      const validation = storageService.validateAssetFile(file, 'audio');
      if (!validation.isValid) {
        throw new Error(validation.error || 'Audio validation failed');
      }

      const fileExt = file.name.split('.').pop() || 'mp3';
      const filePath = `${slug.trim().toLowerCase()}.${fileExt}`;

      const { error } = await supabase.storage
        .from('sound-assets')
        .upload(filePath, file, {
          upsert: true,
          cacheControl: '3600',
        });

      if (error) throw error;

      const { data: { publicUrl } } = supabase.storage
        .from('sound-assets')
        .getPublicUrl(filePath);

      const previewUrl = URL.createObjectURL(file);

      if (isDev) {
        console.log('[DEV-DIAGNOSTIC] Asset uploaded successfully', { publicUrl, previewUrl });
      }

      return {
        url: publicUrl,
        previewUrl,
      };
    });
  },

  /**
   * Translates a bucket and path name to its public CDN address.
   */
  getPublicAssetUrl: (bucket: string, path: string): string => {
    const { data: { publicUrl } } = supabase.storage
      .from(bucket)
      .getPublicUrl(path);
    return publicUrl;
  },

  /**
   * Revokes a temporary object URL to prevent memory leaks.
   */
  revokePreviewUrl: (url: string): void => {
    if (url && url.startsWith('blob:')) {
      try {
        URL.revokeObjectURL(url);
        if (isDev) {
          console.log('[DEV-DIAGNOSTIC] Revoked local object URL preview', { url });
        }
      } catch (e) {
        console.warn('Failed to revoke object URL:', e);
      }
    }
  },
};

export default storageService;
