import type { Profile } from "../shared/profile";
import type { FillFieldsResultPayload } from "../shared/messages";

interface Props {
  profile: Profile;
  onEdit: () => void;
  onDelete: () => void;
  onAutofill: () => void;
  autofilling: boolean;
  lastResult: FillFieldsResultPayload | null;
}

function summarizeAddress(profile: Profile): string {
  const a = profile.addresses[0];
  const parts = [a.line1, a.city, a.state, a.zip].filter(Boolean);
  return parts.length ? parts.join(", ") : "No address saved";
}

function resultMessage(result: FillFieldsResultPayload): string {
  if (!result.ok) return result.error ?? "Autofill failed.";
  if (result.detectedCount === 0) return "No fillable fields found on this page.";
  const parts = [`Filled ${result.filledCount} of ${result.detectedCount} detected field(s).`];
  if (result.resumeFieldFound) {
    parts.push(result.resumeAttached ? "Resume attached." : "Resume field found but no resume saved.");
  }
  return parts.join(" ");
}

export function ProfileView({ profile, onEdit, onDelete, onAutofill, autofilling, lastResult }: Props) {
  return (
    <div className="profile-view">
      <button className="btn-primary btn-autofill" onClick={onAutofill} disabled={autofilling}>
        {autofilling ? "Autofilling…" : "Autofill this page"}
      </button>

      {lastResult && (
        <p className={lastResult.ok ? "status-text" : "error-text"}>{resultMessage(lastResult)}</p>
      )}

      <div className="profile-card">
        <p className="profile-name">{profile.fullName || "(no name)"}</p>
        <p className="profile-detail">{profile.email}</p>
        {profile.phone && <p className="profile-detail">{profile.phone}</p>}
        <p className="profile-detail">{summarizeAddress(profile)}</p>
        <p className="profile-detail">{profile.resume ? `Resume: ${profile.resume.fileName}` : "No resume saved"}</p>

        <div className="form-actions">
          <button className="btn-secondary" onClick={onEdit}>
            Edit
          </button>
          <button className="btn-secondary" onClick={onDelete}>
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}
