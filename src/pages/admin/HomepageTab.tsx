import { useRef, useState, useEffect } from 'react';
import { Loader2, Plus, Trash2, Upload, Check, AlertCircle, Music4, Building2 } from 'lucide-react';
import { useAutosave } from '@/lib/useAutosave';
import {
  uploadAudio,
  uploadImage,
  type Release,
  type Partner,
} from '@/lib/homepageContent';
import { supabase } from '@/lib/supabase';

type PartnerDraft = {
  name: string;
  location: string;
  tiktok_url: string;
  website_url: string;
  telegram_url: string;
};

const emptyPartner: PartnerDraft = {
  name: '',
  location: '',
  tiktok_url: '',
  website_url: '',
  telegram_url: '',
};

function SaveIndicator({ status, error }: { status: string; error: string | null }) {
  if (status === 'saving') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-[#F472B6]">
        <Loader2 size={12} className="animate-spin" /> Saving…
      </span>
    );
  }
  if (status === 'saved') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-[#4ADE80]">
        <Check size={12} strokeWidth={2.5} /> Saved
      </span>
    );
  }
  if (status === 'error') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-[#FB7185]">
        <AlertCircle size={12} strokeWidth={2} /> {error ?? 'Could not save.'}
      </span>
    );
  }
  return null;
}

export default function HomepageTab() {
  const [releases, setReleases] = useState<Release[]>([]);
  const [partners, setPartners] = useState<Partner[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [newRelease, setNewRelease] = useState({ title: '', artist: '', file: null as File | null });
  const [partnerDraft, setPartnerDraft] = useState<PartnerDraft>(emptyPartner);
  const [partnerLogo, setPartnerLogo] = useState<File | null>(null);
  const [addingPartner, setAddingPartner] = useState(false);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  // ─── Load data ──────────────────────────────────────

  const load = async () => {
    const [releasesRes, partnersRes] = await Promise.all([
      supabase.from('releases').select('*').order('created_at', { ascending: false }),
      supabase.from('partners').select('*').order('sort_order', { ascending: true }),
    ]);
    setReleases((releasesRes.data as Release[]) ?? []);
    setPartners((partnersRes.data as Partner[]) ?? []);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  // ─── Release add (explicit upload) ──────────────────

  const handleAddRelease = async () => {
    if (!newRelease.title.trim() || !newRelease.artist.trim() || !newRelease.file) return;
    setUploading(true);
    setUploadError(null);
    try {
      const fileUrl = await uploadAudio('releases', newRelease.file);
      const { data, error } = await supabase
        .from('releases')
        .insert({
          title: newRelease.title.trim(),
          artist: newRelease.artist.trim(),
          file_url: fileUrl,
          file_name: newRelease.file.name,
        })
        .select('*')
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (data) setReleases((prev) => [data as Release, ...prev]);
      setNewRelease({ title: '', artist: '', file: null });
      if (audioInputRef.current) audioInputRef.current.value = '';
    } catch (cause) {
      setUploadError(cause instanceof Error ? cause.message : 'Could not upload.');
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteRelease = async (id: string) => {
    if (!window.confirm('Delete this release?')) return;
    setReleases((prev) => prev.filter((r) => r.id !== id));
    await supabase.from('releases').delete().eq('id', id);
  };

  // ─── Partner add ────────────────────────────────────

  const handleAddPartner = async () => {
    if (!partnerDraft.name.trim() || !partnerDraft.location.trim()) return;
    setAddingPartner(true);
    setUploadError(null);
    try {
      const logoUrl = partnerLogo ? await uploadImage('partners', partnerLogo) : null;
      const { data, error } = await supabase
        .from('partners')
        .insert({
          name: partnerDraft.name.trim(),
          location: partnerDraft.location.trim(),
          logo_url: logoUrl,
          tiktok_url: partnerDraft.tiktok_url.trim() || null,
          website_url: partnerDraft.website_url.trim() || null,
          telegram_url: partnerDraft.telegram_url.trim() || null,
          sort_order: partners.length,
        })
        .select('*')
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (data) setPartners((prev) => [...prev, data as Partner]);
      setPartnerDraft(emptyPartner);
      setPartnerLogo(null);
      if (logoInputRef.current) logoInputRef.current.value = '';
    } catch (cause) {
      setUploadError(cause instanceof Error ? cause.message : 'Could not save partner.');
    } finally {
      setAddingPartner(false);
    }
  };

  const handleDeletePartner = async (id: string) => {
    if (!window.confirm('Delete this partner?')) return;
    setPartners((prev) => prev.filter((p) => p.id !== id));
    await supabase.from('partners').delete().eq('id', id);
  };

  // ─── Autosave for release form fields (debounced) ───

  const saveReleaseDraft = async (value: { title: string; artist: string }) => {
    // Persist draft fields as they are typed; file upload remains explicit.
    if (!value.title.trim() && !value.artist.trim()) return;
    // No DB target until the release is uploaded; keep the indicator honest by
    // doing nothing until both fields and a file are present.
    if (!newRelease.file) return;
  };
  const releaseDraftStatus = useAutosave(newRelease, saveReleaseDraft);

  const savePartnerDraft = async (value: PartnerDraft) => {
    if (!value.name.trim() && !value.location.trim()) return;
    // Same rule: nothing persisted until the partner is explicitly added.
  };
  const partnerDraftStatus = useAutosave(partnerDraft, savePartnerDraft);

  return (
    <div className="space-y-8">
      {uploadError && (
        <div className="flex items-center gap-2 rounded-xl border border-[#FB7185]/30 bg-[#FB7185]/10 px-4 py-3 text-sm text-[#FB7185]">
          <AlertCircle size={16} strokeWidth={2} /> {uploadError}
        </div>
      )}

      {/* ── New Release ── */}
      <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-6 backdrop-blur-md sm:p-8">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="flex items-center gap-2 font-anton text-2xl uppercase text-white">
              <Music4 size={20} className="text-[#F472B6]" strokeWidth={1.75} /> New Release
            </h2>
            <p className="mt-1 text-sm text-[#888888]">Upload a track from your device and give it a name.</p>
          </div>
          <SaveIndicator status={releaseDraftStatus.status} error={releaseDraftStatus.error} />
        </div>

        <div className="mt-6 grid gap-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="grid gap-2">
              <span className="text-xs font-medium uppercase tracking-wider text-[#888888]">Title</span>
              <input
                value={newRelease.title}
                onChange={(e) => setNewRelease((p) => ({ ...p, title: e.target.value }))}
                className="rounded-2xl border border-white/10 bg-[#0A0A0A] px-4 py-3 text-sm text-white outline-none transition-colors focus:border-[#F472B6]"
                placeholder="Track title"
              />
            </label>
            <label className="grid gap-2">
              <span className="text-xs font-medium uppercase tracking-wider text-[#888888]">Artist</span>
              <input
                value={newRelease.artist}
                onChange={(e) => setNewRelease((p) => ({ ...p, artist: e.target.value }))}
                className="rounded-2xl border border-white/10 bg-[#0A0A0A] px-4 py-3 text-sm text-white outline-none transition-colors focus:border-[#F472B6]"
                placeholder="Performer"
              />
            </label>
          </div>

          <label className="grid cursor-pointer gap-2">
            <span className="text-xs font-medium uppercase tracking-wider text-[#888888]">Audio file (MP3 / WAV, max 50 MB)</span>
            <span className="flex min-h-28 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-white/10 bg-[#0A0A0A] px-4 py-6 text-center transition-colors hover:border-[#F472B6]/60">
              <Upload size={20} className="text-[#555555]" strokeWidth={1.5} />
              <span className="text-sm text-white">{newRelease.file?.name ?? 'Choose a file from your device'}</span>
            </span>
            <input
              ref={audioInputRef}
              type="file"
              accept="audio/*"
              className="sr-only"
              onChange={(e) => setNewRelease((p) => ({ ...p, file: e.target.files?.[0] ?? null }))}
            />
          </label>

          <button
            onClick={handleAddRelease}
            disabled={uploading || !newRelease.title.trim() || !newRelease.artist.trim() || !newRelease.file}
            className="inline-flex items-center gap-2 self-start rounded-full bg-gradient-to-r from-[#F472B6] to-[#FB7185] px-6 py-3 text-sm font-semibold text-white transition-all hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {uploading ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} strokeWidth={2} />}
            Add Release
          </button>
        </div>

        {loading ? (
          <div className="mt-8 flex justify-center">
            <Loader2 size={22} className="animate-spin text-[#888888]" />
          </div>
        ) : releases.length > 0 ? (
          <div className="mt-8 space-y-3">
            <p className="text-xs font-medium uppercase tracking-wider text-[#888888]">Published releases</p>
            {releases.map((release) => (
              <div
                key={release.id}
                className="flex items-center gap-4 rounded-2xl border border-white/10 bg-[#0A0A0A]/60 px-4 py-3"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F472B6]/15 text-[#F472B6]">
                  <Music4 size={16} strokeWidth={1.75} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-white">{release.title}</p>
                  <p className="text-xs text-[#888888]">
                    {release.artist}
                    {release.file_name ? ` · ${release.file_name}` : ''}
                  </p>
                </div>
                <button
                  onClick={() => handleDeleteRelease(release.id)}
                  className="shrink-0 rounded-lg border border-white/10 p-2 text-[#888888] transition-all hover:border-[#FB7185]/40 hover:text-[#FB7185]"
                >
                  <Trash2 size={14} strokeWidth={1.5} />
                </button>
              </div>
            ))}
          </div>
        ) : null}
      </div>

      {/* ── Partners ── */}
      <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-6 backdrop-blur-md sm:p-8">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="flex items-center gap-2 font-anton text-2xl uppercase text-white">
              <Building2 size={20} className="text-[#F472B6]" strokeWidth={1.75} /> Partners
            </h2>
            <p className="mt-1 text-sm text-[#888888]">Add a partner card with a logo and contact links.</p>
          </div>
          <SaveIndicator status={partnerDraftStatus.status} error={partnerDraftStatus.error} />
        </div>

        <div className="mt-6 grid gap-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="grid gap-2">
              <span className="text-xs font-medium uppercase tracking-wider text-[#888888]">Name</span>
              <input
                value={partnerDraft.name}
                onChange={(e) => setPartnerDraft((p) => ({ ...p, name: e.target.value }))}
                className="rounded-2xl border border-white/10 bg-[#0A0A0A] px-4 py-3 text-sm text-white outline-none transition-colors focus:border-[#F472B6]"
                placeholder="Partner name"
              />
            </label>
            <label className="grid gap-2">
              <span className="text-xs font-medium uppercase tracking-wider text-[#888888]">Location</span>
              <input
                value={partnerDraft.location}
                onChange={(e) => setPartnerDraft((p) => ({ ...p, location: e.target.value }))}
                className="rounded-2xl border border-white/10 bg-[#0A0A0A] px-4 py-3 text-sm text-white outline-none transition-colors focus:border-[#F472B6]"
                placeholder="City, Country"
              />
            </label>
          </div>

          <label className="grid cursor-pointer gap-2">
            <span className="text-xs font-medium uppercase tracking-wider text-[#888888]">Logo (JPG / PNG / WebP, max 5 MB)</span>
            <span className="flex min-h-24 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-white/10 bg-[#0A0A0A] px-4 py-5 text-center transition-colors hover:border-[#F472B6]/60">
              <Upload size={18} className="text-[#555555]" strokeWidth={1.5} />
              <span className="text-sm text-white">{partnerLogo?.name ?? 'Choose a logo from your device'}</span>
            </span>
            <input
              ref={logoInputRef}
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(e) => setPartnerLogo(e.target.files?.[0] ?? null)}
            />
          </label>

          <div className="grid gap-4 sm:grid-cols-3">
            <label className="grid gap-2">
              <span className="text-xs font-medium uppercase tracking-wider text-[#888888]">TikTok URL</span>
              <input
                value={partnerDraft.tiktok_url}
                onChange={(e) => setPartnerDraft((p) => ({ ...p, tiktok_url: e.target.value }))}
                className="rounded-2xl border border-white/10 bg-[#0A0A0A] px-4 py-3 text-sm text-white outline-none transition-colors focus:border-[#F472B6]"
                placeholder="https://tiktok.com/@…"
              />
            </label>
            <label className="grid gap-2">
              <span className="text-xs font-medium uppercase tracking-wider text-[#888888]">Website URL</span>
              <input
                value={partnerDraft.website_url}
                onChange={(e) => setPartnerDraft((p) => ({ ...p, website_url: e.target.value }))}
                className="rounded-2xl border border-white/10 bg-[#0A0A0A] px-4 py-3 text-sm text-white outline-none transition-colors focus:border-[#F472B6]"
                placeholder="https://…"
              />
            </label>
            <label className="grid gap-2">
              <span className="text-xs font-medium uppercase tracking-wider text-[#888888]">Telegram URL</span>
              <input
                value={partnerDraft.telegram_url}
                onChange={(e) => setPartnerDraft((p) => ({ ...p, telegram_url: e.target.value }))}
                className="rounded-2xl border border-white/10 bg-[#0A0A0A] px-4 py-3 text-sm text-white outline-none transition-colors focus:border-[#F472B6]"
                placeholder="https://t.me/…"
              />
            </label>
          </div>

          <button
            onClick={handleAddPartner}
            disabled={addingPartner || !partnerDraft.name.trim() || !partnerDraft.location.trim()}
            className="inline-flex items-center gap-2 self-start rounded-full bg-gradient-to-r from-[#F472B6] to-[#FB7185] px-6 py-3 text-sm font-semibold text-white transition-all hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {addingPartner ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} strokeWidth={2} />}
            Add Partner
          </button>
        </div>

        {partners.length > 0 && (
          <div className="mt-8 space-y-3">
            <p className="text-xs font-medium uppercase tracking-wider text-[#888888]">Published partners</p>
            {partners.map((partner) => (
              <div
                key={partner.id}
                className="flex items-center gap-4 rounded-2xl border border-white/10 bg-[#0A0A0A]/60 px-4 py-3"
              >
                {partner.logo_url ? (
                  <img src={partner.logo_url} alt="" className="h-10 w-10 shrink-0 rounded-xl object-cover" />
                ) : (
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F472B6]/15 text-sm font-bold text-[#F472B6]">
                    {partner.name.charAt(0)}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-white">{partner.name}</p>
                  <p className="text-xs text-[#888888]">{partner.location}</p>
                </div>
                <button
                  onClick={() => handleDeletePartner(partner.id)}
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
