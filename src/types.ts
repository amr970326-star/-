export type Lang = 'ar' | 'en';

export type NavSection =
  | 'simulator'
  | 'discovery'
  | 'card-studio'
  | 'admin'
  | 'project';

export interface TrackRecord {
  track_id: string;
  title: string;
  artist: string;
  duration: number;
  source: string;
  source_url: string;
  audio_url: string;
  album?: string;
  license?: string;
  category?: string;
  is_preview?: boolean;
}

export interface PreviewUser {
  user_id: number;
  username: string;
  full_name: string;
  role: 'super_admin' | 'admin' | 'user';
  language: Lang;
  is_banned: boolean;
  joined_at: string;
}

export interface AuditLog {
  id: number;
  level: 'INFO' | 'WARNING' | 'ERROR';
  module: string;
  message: string;
  created_at: string;
}

export interface PreviewPlaylist {
  id: number;
  name: string;
  description: string;
  tracks: TrackRecord[];
  created_at: string;
}

export interface BotSettings {
  bot_display_name: string;
  bot_tagline: string;
  bot_description: string;
  bot_username_target: string;
  welcome_message_ar: string;
  welcome_message_en: string;
  source_itunes_enabled: boolean;
  source_deezer_enabled: boolean;
  source_jamendo_enabled: boolean;
  source_library_enabled: boolean;
  default_language: Lang;
}

export interface BotState {
  settings: BotSettings;
  stats: {
    groups_connected: number;
    searches_count: number;
    plays_count: number;
  };
  users: PreviewUser[];
  favorites: TrackRecord[];
  playlists: PreviewPlaylist[];
  library: TrackRecord[];
  logs: AuditLog[];
}

export interface ParsedUrlResult {
  valid: boolean;
  platform: string;
  url: string;
  item_type: string;
  item_id: string;
  supports_direct_stream: boolean;
  reason: string;
}

export interface VoiceStatusResult {
  ffmpegInstalled: boolean;
  ffmpegVersion: string;
  pytgcallsRequired: boolean;
  credentialsRequired: string[];
  noteAr: string;
  noteEn: string;
}

export const AVIX_OFFICIAL_CARD_IMG = '/src/assets/images/avix_official_card_1798477417995.jpg';
export const AVIX_STUDIO_HERO_IMG = '/src/assets/images/avix_studio_hero_1798477417765.jpg';
export const AVIX_WAVE_SCULPTURE_IMG = '/src/assets/images/avix_wave_sculpture_1798477416991.jpg';

export function formatTime(seconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
