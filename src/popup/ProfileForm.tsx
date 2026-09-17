import { useState } from "react";
import type { Profile } from "../shared/profile";
import { estimateProfileBytes, MAX_PROFILE_BYTES } from "../shared/storage";

interface Props {
  initial: Profile;
  onSave: (profile: Profile) => void;
  onCancel: () => void;
  saving: boolean;
  error: string | null;
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      resolve(result.slice(result.indexOf(",") + 1));
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export function ProfileForm({ initial, onSave, onCancel, saving, error }: Props) {
  const [profile, setProfile] = useState<Profile>(initial);
  const [sizeWarning, setSizeWarning] = useState<string | null>(null);
  const address = profile.addresses[0];

  function updateAddress(patch: Partial<Profile["addresses"][0]>) {
    setProfile((p) => ({ ...p, addresses: [{ ...p.addresses[0], ...patch }] }));
  }

  async function handleResumeChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataBase64 = await fileToBase64(file);
    const next: Profile = {
      ...profile,
      resume: { fileName: file.name, mimeType: file.type || "application/octet-stream", sizeBytes: file.size, dataBase64 },
    };
    const bytes = estimateProfileBytes(next);
    if (bytes > MAX_PROFILE_BYTES) {
      setSizeWarning(`That file makes the profile too large to save (${Math.round(bytes / 1024)}KB). Try a smaller file.`);
      return;
    }
    setSizeWarning(null);
    setProfile(next);
  }

  return (
    <form
      className="profile-form"
      onSubmit={(e) => {
        e.preventDefault();
        onSave(profile);
      }}
    >
      <label>
        Full name
        <input
          required
          value={profile.fullName}
          onChange={(e) => setProfile((p) => ({ ...p, fullName: e.target.value }))}
        />
      </label>

      <label>
        Email
        <input
          type="email"
          required
          value={profile.email}
          onChange={(e) => setProfile((p) => ({ ...p, email: e.target.value }))}
        />
      </label>

      <label>
        Phone
        <input
          type="tel"
          value={profile.phone}
          onChange={(e) => setProfile((p) => ({ ...p, phone: e.target.value }))}
        />
      </label>

      <fieldset>
        <legend>Address</legend>
        <input placeholder="Street address" value={address.line1} onChange={(e) => updateAddress({ line1: e.target.value })} />
        <input placeholder="Apt / suite (optional)" value={address.line2} onChange={(e) => updateAddress({ line2: e.target.value })} />
        <div className="address-row">
          <input placeholder="City" value={address.city} onChange={(e) => updateAddress({ city: e.target.value })} />
          <input placeholder="State" value={address.state} onChange={(e) => updateAddress({ state: e.target.value })} />
        </div>
        <div className="address-row">
          <input placeholder="ZIP" value={address.zip} onChange={(e) => updateAddress({ zip: e.target.value })} />
          <input placeholder="Country" value={address.country} onChange={(e) => updateAddress({ country: e.target.value })} />
        </div>
      </fieldset>

      <label>
        Resume
        <input type="file" accept=".pdf,.doc,.docx" onChange={handleResumeChange} />
      </label>
      {profile.resume && <p className="file-name">Attached: {profile.resume.fileName}</p>}
      {sizeWarning && <p className="error-text">{sizeWarning}</p>}
      {error && <p className="error-text">{error}</p>}

      <div className="form-actions">
        <button type="button" className="btn-secondary" onClick={onCancel} disabled={saving}>
          Cancel
        </button>
        <button type="submit" className="btn-primary" disabled={saving}>
          {saving ? "Saving…" : "Save profile"}
        </button>
      </div>
    </form>
  );
}
