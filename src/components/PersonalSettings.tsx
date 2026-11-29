import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { Camera, Monitor, Moon, Sun, UserRound } from 'lucide-react';
import type { AppearanceTheme, AppLanguage, UserPreferences } from '../types';
import './personalSettings.css';
import './darkAppearance.css';

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_CONTEXT = 700;
const AVATAR_SIZE = 192;
const defaultAvatar = import.meta.env.BASE_URL + 'assets/profile/avatar.png';
const avatarTypes = ['image/jpeg', 'image/png', 'image/webp'];

interface SettingsProps {
  language: AppLanguage;
  preferences: UserPreferences;
  updatePreferences: (change: Partial<UserPreferences>) => void;
}

export function safeProfileAvatar(value: unknown): string | undefined {
  return typeof value === 'string' && value.length < 96_000 && /^data:image\/jpeg;base64,[a-z0-9+/]+=*$/i.test(value)
    ? value : undefined;
}

async function prepareAvatar(file: File) {
  const imageUrl = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = imageUrl;
    await image.decode();
    const side = Math.min(image.naturalWidth, image.naturalHeight);
    if (!side) throw new Error('Image has no usable dimensions');
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = AVATAR_SIZE;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Image canvas is unavailable');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, AVATAR_SIZE, AVATAR_SIZE);
    context.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2,
      side, side, 0, 0, AVATAR_SIZE, AVATAR_SIZE);
    const avatar = safeProfileAvatar(canvas.toDataURL('image/jpeg', .83));
    if (!avatar) throw new Error('Image could not be encoded');
    return avatar;
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}

const profileText = {
  en: {
    title: 'Profile', description: 'Your profile is stored in this browser.',
    photo: 'Profile photo', choosePhoto: 'Change photo', remove: 'Use default photo',
    photoRules: 'JPG, PNG, or WebP · up to 10 MB', displayName: 'Display name', fullName: 'Full name',
    username: 'Username', usernameHint: 'Shown on this device in your profile.',
    photoError: 'This photo could not be opened. Try a JPG, PNG, or WebP under 10 MB.',
    photoSize: 'Choose a JPG, PNG, or WebP under 10 MB.', photoSaved: 'Profile photo updated.',
  },
  id: {
    title: 'Profil', description: 'Profilmu disimpan di browser ini.',
    photo: 'Foto profil', choosePhoto: 'Ubah foto', remove: 'Pakai foto bawaan',
    photoRules: 'JPG, PNG, atau WebP · maksimal 10 MB', displayName: 'Nama panggilan', fullName: 'Nama lengkap',
    username: 'Nama pengguna', usernameHint: 'Tampil di profilmu pada perangkat ini.',
    photoError: 'Foto ini tidak dapat dibuka. Coba JPG, PNG, atau WebP di bawah 10 MB.',
    photoSize: 'Pilih JPG, PNG, atau WebP di bawah 10 MB.', photoSaved: 'Foto profil diperbarui.',
  },
} as const;

export function ProfileSettings({ language, preferences, updatePreferences }: SettingsProps) {
  const copy = profileText[language];
  const fileInput = useRef<HTMLInputElement>(null);
  const [avatarState, setAvatarState] = useState<'saving' | 'saved' | 'error' | 'invalid'>();
  const avatar = safeProfileAvatar(preferences.avatarDataUrl);
  const error = avatarState === 'error' || avatarState === 'invalid';
  const usernameHelp = useId();

  async function changeAvatar(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    if (!avatarTypes.includes(file.type) || file.size > MAX_IMAGE_BYTES) {
      setAvatarState('invalid');
      return;
    }
    setAvatarState('saving');
    try {
      const avatarDataUrl = await prepareAvatar(file);
      updatePreferences({ avatarDataUrl });
      setAvatarState('saved');
    } catch {
      setAvatarState('error');
    }
  }

  return <section className="personal-settings">
    <h2>{copy.title}</h2>
    <p className="settings-lead">{copy.description}</p>
    <div className="personal-profile-photo">
      <div className="personal-avatar" aria-hidden="true">
        <UserRound size={24} />
        <img key={avatar ?? defaultAvatar} src={avatar ?? defaultAvatar} alt="" onError={(event) => { event.currentTarget.hidden = true; }} />
      </div>
      <div className="personal-photo-controls">
        <strong>{copy.photo}</strong>
        <small>{copy.photoRules}</small>
        <div className="personal-settings-actions">
          <button type="button" onClick={() => fileInput.current?.click()} disabled={avatarState === 'saving'}>
            <Camera aria-hidden="true" size={16} />{copy.choosePhoto}
          </button>
          {!!avatar && <button type="button" onClick={() => { updatePreferences({ avatarDataUrl: undefined }); setAvatarState(undefined); }}
            disabled={avatarState === 'saving'}>{copy.remove}</button>}
        </div>
        <input ref={fileInput} type="file" accept={avatarTypes.join(',')} onChange={changeAvatar} hidden />
        {error && <small className="personal-settings-error" role="status">{avatarState === 'invalid' ? copy.photoSize : copy.photoError}</small>}
        {avatarState === 'saved' && <small role="status">{copy.photoSaved}</small>}
      </div>
    </div>
    <div className="personal-profile-fields">
      <label className="settings-field">{copy.displayName}
        <input autoComplete="nickname" maxLength={45} value={preferences.name} onChange={(event) => updatePreferences({ name: event.currentTarget.value })} />
      </label>
      <label className="settings-field">{copy.fullName}
        <input autoComplete="name" maxLength={85} value={preferences.fullName ?? ''}
          onChange={(event) => updatePreferences({ fullName: event.currentTarget.value })} />
      </label>
      <label className="settings-field">{copy.username}
        <input autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={40}
          value={preferences.username ?? ''} aria-describedby={usernameHelp}
          onChange={(event) => updatePreferences({ username: event.currentTarget.value })} />
        <small id={usernameHelp}>{copy.usernameHint}</small>
      </label>
    </div>
  </section>;
}

export function PersonalMemorySettings({ language, preferences, updatePreferences }: SettingsProps) {
  const [draft, setDraft] = useState(preferences.personalContext ?? '');
  const [saved, setSaved] = useState(false);
  const descriptionId = useId();
  const id = language === 'id';
  const useMemory = id ? 'Pakai memori dalam jawaban' : 'Use memory in replies';
  const dirty = draft.trim() !== (preferences.personalContext ?? '');

  useEffect(() => setDraft(preferences.personalContext ?? ''), [preferences.personalContext]);

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!dirty) return;
    updatePreferences({ personalContext: draft.trim() });
    setSaved(true);
  }

  return <form className="personal-memory-form" onSubmit={save}>
    <label className="settings-field">
      {id ? 'Memori personal' : 'Personal memory'}
      <textarea rows={4} maxLength={MAX_CONTEXT} value={draft} aria-describedby={descriptionId}
        placeholder={id ? 'Saya menjalankan studio desain. Saya lebih suka opsi dengan biaya dan langkah berikutnya.' : 'I run a design studio. Give me options with costs and a next step.'}
        onChange={(event) => { setDraft(event.currentTarget.value); setSaved(false); }} />
    </label>
    <p id={descriptionId}>
      {id ? 'Catat peran, fokus, atau gaya jawaban yang kamu suka. Konteks ini dipakai untuk mendukung jawaban AI di perangkat saat memori aktif.'
        : 'Add your role, priorities, or preferred answer style. On-device AI uses this context when memory is enabled.'}
    </p>
    <div className="personal-settings-actions">
      <button type="submit" disabled={!dirty}>{id ? 'Simpan memori' : 'Save memory'}</button>
      {saved && <small role="status">{id ? 'Memori diperbarui.' : 'Memory updated.'}</small>}
    </div>
    <div className="settings-toggle-row personal-memory-toggle">
      <div><strong>{useMemory}</strong>
        <span>{id ? 'Berlaku untuk memori personal dan konteks proyek saat AI berjalan di perangkat.' : 'Applies to personal memory and project context when AI runs on this device.'}</span></div>
      <button type="button" role="switch" aria-label={useMemory} aria-checked={preferences.memoryEnabled}
        className={`switch ${preferences.memoryEnabled ? 'is-on' : ''}`}
        onClick={() => updatePreferences({ memoryEnabled: !preferences.memoryEnabled })}><span /></button>
    </div>
  </form>;
}

const themes = [
  { value: 'light', en: 'Light', id: 'Terang', icon: Sun },
  { value: 'dark', en: 'Dark', id: 'Gelap', icon: Moon },
  { value: 'system', en: 'System', id: 'Sistem', icon: Monitor },
] as const;

export function AppearanceSettings({ language, preferences, updatePreferences }: SettingsProps) {
  const id = language === 'id';
  const title = id ? 'Tema' : 'Theme';
  const compact = id ? 'Jarak rapat' : 'Compact spacing';

  return <section className="personal-settings">
    <h2>{id ? 'Tampilan' : 'Appearance'}</h2>
    <fieldset className="appearance-theme-options">
      <legend>{title}</legend>
      <div>
        {themes.map(({ value, icon: Icon, ...label }) => <label key={value}>
          <input type="radio" name="appearance-theme" value={value} checked={(preferences.appearanceTheme ?? 'light') === value}
            onChange={() => updatePreferences({ appearanceTheme: value })} />
          <span><Icon aria-hidden="true" size={19} />{label[language]}</span>
        </label>)}
      </div>
    </fieldset>
    <div className="settings-toggle-row">
      <div><strong>{compact}</strong><span>{id ? 'Kurangi jarak antar pesan di chat.' : 'Use less space between chat messages.'}</span></div>
      <button type="button" role="switch" aria-label={compact} aria-checked={preferences.compactMode}
        className={`switch ${preferences.compactMode ? 'is-on' : ''}`}
        onClick={() => updatePreferences({ compactMode: !preferences.compactMode })}><span /></button>
    </div>
  </section>;
}

export function useAppearanceTheme(choice: AppearanceTheme = 'light') {
  useLayoutEffect(() => {
    const system = matchMedia('(prefers-color-scheme: dark)');
    const theme = document.documentElement;
    const setTheme = () => {
      theme.dataset.theme = (choice === 'dark' || (choice === 'system' && system.matches)) ? 'dark' : 'light';
    };
    setTheme();
    if (choice === 'system') system.addEventListener('change', setTheme);
    return () => {
      system.removeEventListener('change', setTheme);
      delete theme.dataset.theme;
    };
  }, [choice]);
}
