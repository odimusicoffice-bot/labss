import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

export interface Release {
  id: string;
  title: string;
  artist: string;
  file_url: string;
  file_name: string | null;
  created_at: string;
}

export interface Partner {
  id: string;
  name: string;
  location: string;
  logo_url: string | null;
  tiktok_url: string | null;
  website_url: string | null;
  telegram_url: string | null;
  sort_order: number;
  created_at: string;
}

export interface AuditionSettings {
  title: string;
  location: string;
  file_url: string | null;
  file_name: string | null;
}

export function useHomepageContent() {
  const [releases, setReleases] = useState<Release[]>([]);
  const [partners, setPartners] = useState<Partner[]>([]);
  const [audition, setAudition] = useState<AuditionSettings>({
    title: '',
    location: '',
    file_url: null,
    file_name: null,
  });
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const [releasesRes, partnersRes, auditionRes] = await Promise.all([
      supabase.from('releases').select('*').order('created_at', { ascending: false }),
      supabase.from('partners').select('*').order('sort_order', { ascending: true }),
      supabase.from('audition_settings').select('title, location').eq('id', 1).maybeSingle(),
    ]);

    if (releasesRes.data) setReleases(releasesRes.data as Release[]);
    if (partnersRes.data) setPartners(partnersRes.data as Partner[]);
    if (auditionRes.data) {
      const row = auditionRes.data as { title: string | null; location: string | null };
      setAudition((prev) => ({ ...prev, title: row.title ?? '', location: row.location ?? '' }));
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return { releases, partners, audition, loading, reload: load, setReleases, setPartners, setAudition };
}

const MAX_AUDIO_BYTES = 50 * 1024 * 1024;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export async function uploadAudio(bucket: 'releases' | 'auditions', file: File): Promise<string> {
  if (!/\.(mp3|wav)$/i.test(file.name)) {
    throw new Error('Only MP3 or WAV files are allowed.');
  }
  if (file.size > MAX_AUDIO_BYTES) {
    throw new Error('Audio must be smaller than 50 MB.');
  }
  const ext = file.name.split('.').pop()?.toLowerCase() ?? 'mp3';
  const path = `${Date.now()}-${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from(bucket).upload(path, file, {
    contentType: file.type || 'audio/mpeg',
    upsert: false,
  });
  if (error) throw new Error(error.message);
  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}

export async function uploadImage(bucket: 'partners', file: File): Promise<string> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Only JPG, PNG or WebP images are allowed.');
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error('Images must be smaller than 5 MB.');
  }
  const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
  const path = `${Date.now()}-${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from(bucket).upload(path, file, {
    contentType: file.type,
    upsert: false,
  });
  if (error) throw new Error(error.message);
  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}

export async function uploadAuditionFile(file: File): Promise<string> {
  const isAudio = /\.(mp3|wav)$/i.test(file.name);
  const isVideo = /\.(mp4|mov|webm)$/i.test(file.name);
  if (!isAudio && !isVideo) {
    throw new Error('Only MP3, WAV, MP4, MOV or WebM files are allowed.');
  }
  if (file.size > MAX_AUDIO_BYTES) {
    throw new Error('Files must be smaller than 50 MB.');
  }
  const ext = file.name.split('.').pop()?.toLowerCase() ?? 'mp3';
  const path = `${Date.now()}-${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from('auditions').upload(path, file, {
    contentType: file.type || 'application/octet-stream',
    upsert: false,
  });
  if (error) throw new Error(error.message);
  return supabase.storage.from('auditions').getPublicUrl(path).data.publicUrl;
}
