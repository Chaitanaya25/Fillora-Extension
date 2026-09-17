import type { Profile } from "../shared/profile";
import type { FillFieldsResultPayload } from "../shared/messages";

interface Props {
  profile: Profile;
  onEdit: () => void;
  onDelete: () => void;
  onAutofill: () => void;
  autofilling: boolean;
  lastResult: FillFieldsResultPayload | null;
  selectedAddressIndex: number;
  onSelectAddressIndex: (index: number) => void;
}

function summarizeAddress(address: Profile["addresses"][number]): string {
  const parts = [address.line1, address.city, address.state, address.zip].filter(Boolean);
  return parts.length ? parts.join(", ") : "No address saved";
}

function resultMessage(result: FillFieldsResultPayload): string {
  if (!result.ok) return result.error ?? "Autofill failed.";
  if (result.matchedCount === 0 && result.ambiguousCount === 0) {
    return "No fillable fields found on this page.";
  }
  const parts = [`Filled ${result.filledCount} of ${result.matchedCount} recognized field(s).`];
  const needsAttention = result.ambiguousCount + result.unmatchedFieldTypes.length;
  if (needsAttention > 0) {
    parts.push(`${needsAttention} field(s) need your attention — highlighted on the page.`);
  }
  if (result.resumeFieldFound) {
    parts.push(result.resumeAttached ? "Resume attached." : "Resume field found but no resume saved.");
  }
  return parts.join(" ");
}

export function ProfileView({
  profile,
  onEdit,
  onDelete,
  onAutofill,
  autofilling,
  lastResult,
  selectedAddressIndex,
  onSelectAddressIndex,
}: Props) {
  const selectedAddress = profile.addresses[selectedAddressIndex] ?? profile.addresses[0];

  return (
    <div className="profile-view">
      {profile.addresses.length > 1 && (
        <label className="address-picker">
          Fill using address
          <select
            value={selectedAddressIndex}
            onChange={(e) => onSelectAddressIndex(Number(e.target.value))}
          >
            {profile.addresses.map((address, index) => (
              <option key={index} value={index}>
                {address.label || `Address ${index + 1}`}
              </option>
            ))}
          </select>
        </label>
      )}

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
        <p className="profile-detail">{summarizeAddress(selectedAddress)}</p>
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
