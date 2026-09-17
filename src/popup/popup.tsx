import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { MessageType } from "../shared/messages";
import type {
  AutofillRequestPayload,
  DeleteProfileResponsePayload,
  FillFieldsResultPayload,
  GetProfileResponsePayload,
  SaveProfileRequestPayload,
  SaveProfileResponsePayload,
} from "../shared/messages";
import { createEmptyProfile, type Profile } from "../shared/profile";
import { sendToBackground } from "./sendMessage";
import { ProfileForm } from "./ProfileForm";
import { ProfileView } from "./ProfileView";

type Mode = "loading" | "empty" | "view" | "edit";

function App() {
  const [mode, setMode] = useState<Mode>("loading");
  const [profile, setProfile] = useState<Profile | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [autofilling, setAutofilling] = useState(false);
  const [lastResult, setLastResult] = useState<FillFieldsResultPayload | null>(null);
  const [selectedAddressIndex, setSelectedAddressIndex] = useState(0);

  useEffect(() => {
    sendToBackground<undefined, GetProfileResponsePayload>(MessageType.GET_PROFILE_REQUEST, undefined).then(
      ({ profile: loaded }) => {
        setProfile(loaded);
        setMode(loaded ? "view" : "empty");
      },
    );
  }, []);

  async function handleSave(next: Profile) {
    setSaving(true);
    setSaveError(null);
    const result = await sendToBackground<SaveProfileRequestPayload, SaveProfileResponsePayload>(
      MessageType.SAVE_PROFILE_REQUEST,
      { profile: next },
    );
    setSaving(false);
    if (!result.ok) {
      setSaveError(result.error ?? "Couldn't save profile.");
      return;
    }
    setProfile(next);
    setSelectedAddressIndex((i) => (i < next.addresses.length ? i : 0));
    setMode("view");
  }

  async function handleDelete() {
    await sendToBackground<undefined, DeleteProfileResponsePayload>(MessageType.DELETE_PROFILE_REQUEST, undefined);
    setProfile(null);
    setLastResult(null);
    setMode("empty");
  }

  async function handleAutofill() {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) return;
    setAutofilling(true);
    setLastResult(null);
    const result = await sendToBackground<AutofillRequestPayload, FillFieldsResultPayload>(
      MessageType.AUTOFILL_REQUEST,
      { tabId: tab.id, addressIndex: selectedAddressIndex },
    );
    setAutofilling(false);
    setLastResult(result);
  }

  return (
    <div className="popup">
      <h1 className="brand">Fillora</h1>

      {mode === "loading" && <p className="status-text">Loading…</p>}

      {mode === "empty" && (
        <div className="empty-state">
          <p>Save your info once, autofill any form.</p>
          <button className="btn-primary" onClick={() => setMode("edit")}>
            Create profile
          </button>
        </div>
      )}

      {mode === "edit" && (
        <ProfileForm
          initial={profile ?? createEmptyProfile()}
          onSave={handleSave}
          onCancel={() => setMode(profile ? "view" : "empty")}
          saving={saving}
          error={saveError}
        />
      )}

      {mode === "view" && profile && (
        <ProfileView
          profile={profile}
          onEdit={() => setMode("edit")}
          onDelete={handleDelete}
          onAutofill={handleAutofill}
          autofilling={autofilling}
          lastResult={lastResult}
          selectedAddressIndex={selectedAddressIndex}
          onSelectAddressIndex={setSelectedAddressIndex}
        />
      )}
    </div>
  );
}

const root = document.getElementById("root");
if (!root) {
  throw new Error("Popup root element not found");
}

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
