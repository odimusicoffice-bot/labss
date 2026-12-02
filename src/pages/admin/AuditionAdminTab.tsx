import { useEffect, useRef, useState } from 'react';
import { Loader2, Upload, Trash2, Check, AlertCircle, Mic2Icon } from 'lucide-react';
import { Mic2 } from 'lucide-react';
import { useAutosave } from '@/lib/useAutosave';
import { supabase } from '@/lib/supabase';

interface AuditionForm {
  title: string;
  location: string;
}

interface AuditionFile {
  id: string;
  file_url: string;
  file_name: string | null;
  created_at: string;
}

export default function AuditionAdminTab() {
  const [form, setForm] = useState<AuditionForm>({ title: '', location: '' });
  const [loaded, setLoaded] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [files, setFiles] = useState<AuditionFile[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const load = async () => {
      const [settingsRes, filesRes] = await Promise.all([
        supabase.from('audition_settings').select('title, location').eq('id', 1).maybeSingle(),
        supabase.storage.from('auditions').list('', { limit: 100, sortBy: { column: 'created_at', order: 'desc' } }),
      ]);
      if (settingsRes.data) {
        setForm({
          title: settingsRes.data.title ?? '',
          location: settingsRes.data.location ?? '',
        });
      }
      if (filesRes.data) {
        setFiles(
          filesRes.data
            .filter((f) => f.name && !f.name.startsWith('.'))
            .map((f) => ({
              id: f.name,
              file_url: supabase.storage.from('auditions').getPublicUrl(f.name).data.publicUrl,
              file_name: f.name,
              created_at: f.created_at ?? '',
            }))
        );
      }
      setLoaded(true);
    };
    load();
  }, []);

  // Debounced autosave to audition_settings (1 row, id=1)
  const saveSettings = async (value: AuditionForm) => {
    if (!value.title.trim() && !value.location.trim()) return;
    const { error } = await supabase.from('audition_settings').upsert({
      id: 1,
      title: value.title.trim(),
      location: value.location.trim(),
      updated_at: new Date().toISOString(),
    });
    if (error) throw new Error(error.message);
  };

  const autosaveState = useAutosave(form, saveSettings);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setFileError(null);
    try {
      const isAudio = /\.(mp3|wav)$/i.test(file.name);
      const isVideo = /\.(mp4|mov|webm)$/i.test(file.name);
      if (!isAudio && !isVideo) throw new Error('Only MP3, WAV, MP4, MOV or WebM files are allowed.');
      if (file.size > 50 * 1024 * 1024) throw new Error('Files must be smaller than 50 MB.');

      const ext = file.name.split('.').pop()?.toLowerCase() ?? 'mp3';
      const path = `${Date.now()}-${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage.from('auditions').upload(path, file, {
        contentType: file.type || 'application/octet-stream',
        upsert: false,
      });
      if (error) throw new Error(error.message);

      setFiles((prev) => [
        {
          id: path,
          file_url: supabase.storage.from('auditions').getPublicUrl(path).data.publicUrl,
          file_name: path,
          created_at: new Date().toISOString(),
        },
        ...prev,
      ]);
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (cause) {
      setFileError(cause instanceof Error ? cause.message : 'Could not upload file.');
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteFile = async (path: string) => {
    if (!window.confirm('Delete this file?')) return;
    setFiles((prev) => prev.filter((f) => f.id !== path));
    await supabase.storage.from('auditions').remove([path]);
  };

  if (!loaded) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 size={24} className="animate-spin text-[#888888]" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-6 backdrop-blur-md sm:p-8">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="flex items-center gap-2 font-anton text-2xl uppercase text-white">
              <Mic2 size={20} className="text-[#F472B6]" strokeWidth={1.75} /> AUDITION Global
            </h2>
            <p className="mt-1 text-sm text-[#888888]">Edits save automatically 1.5 seconds after you stop typing.</p>
          </div>
          {autosaveState.status === 'saving' && (
            <span className="inline-flex items-center gap-1.5 text-xs text-[#F472B6]">
              <Loader2 size={12} className="animate-spin" /> Saving…
            </span>
          )}
          {autosaveState.status === 'saved' && (
            <span className="inline-flex items-center gap-1.5 text-xs text-[#4ADE80]">
              <Check size={12} strokeWidth={2.5} /> Saved
            </span>
          )}
          {autosaveState.status === 'error' && (
            <span className="inline-flex items-center gap-1.5 text-xs text-[#FB7185]">
              <AlertCircle size={12} strokeWidth={2} /> {autosaveState.error ?? 'Could not save.'}
            </span>
          )}
        </div>

        <div className="mt-6 grid gap-5">
          <label className="grid gap-2">
            <span className="text-xs font-medium uppercase tracking-wider text-[#888888]">Title</span>
            <input
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              className="rounded-2xl border border-white/10 bg-[#0A0A0A] px-4 py-3 text-sm text-white outline-none transition-colors focus:border-[#F472B6]"
              placeholder="e.g. AUDITION GLOBAL 2027"
            />
          </label>
          <label className="grid gap-2">
            <span className="text-xs font-medium uppercase tracking-wider text-[#888888]">Location</span>
            <input
              value={form.location}
              onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))}
              className="rounded-2xl border border-white/10 bg-[#0A0A0A] px-4 py-3 text-sm text-white outline-none transition-colors focus:border-[#F472B6]"
              placeholder="e.g. Seoul, Korea"
            />
          </label>
        </div>
      </div>

      <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-6 backdrop-blur-md sm:p-8">
        <h3 className="font-anton text-xl uppercase text-white">Files</h3>
        <p className="mt-1 text-sm text-[#888888]">Attach audio or video files for the global audition (MP3, WAV, MP4, MOV, WebM — max 50 MB).</p>

        {fileError && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#FB7185]/30 bg-[#FB7185]/10 px-4 py-3 text-sm text-[#FB7185]">
            <AlertCircle size={16} strokeWidth={2} /> {fileError}
          </div>
        )}

        <label className="mt-5 grid cursor-pointer gap-2">
          <span className="flex min-h-28 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-white/10 bg-[#0A0A0A] px-4 py-6 text-center transition-colors hover:border-[#F472B6]/60">
            <Upload size={20} className="text-[#555555]" strokeWidth={1.5} />
            <span className="text-sm text-white">{uploading ? 'Uploading…' : 'Choose a file from your device'}</span>
          </span>
          <input ref={fileInputRef} type="file" accept="audio/*,video/*" className="sr-only" onChange={handleUpload} disabled={uploading} />
        </label>

        {files.length > 0 && (
          <div className="mt-6 space-y-3">
            <p className="text-xs font-medium uppercase tracking-wider text-[#888888]">Attached files</p>
            {files.map((f) => (
              <div key={f.id} className="flex items-center gap-4 rounded-2xl border border-white/10 bg-[#0A0A0A]/60 px-4 py-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F472B6]/15 text-[#F472B6]">
                  <Mic2 size={16} strokeWidth={1.75} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-white">{f.file_name}</p>
                </div>
                <button
                  onClick={() => handleDeleteFile(f.id)}
                  className="shrink-0 rounded-lg border border-white/10 p-2 text-[#888888] transition-all hover:border-[#FB7185]/40 hover:text-[#FB7185]"
                >
                  <Trash2 size={14} strokeWidth={1.5} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
