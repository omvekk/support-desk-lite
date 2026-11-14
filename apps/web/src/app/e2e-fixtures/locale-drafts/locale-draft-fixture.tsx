"use client";

import { useState } from "react";

type LocaleDraftFixtureProps = {
  internalLabel: string;
  publicLabel: string;
};

export function LocaleDraftFixture({
  internalLabel,
  publicLabel,
}: LocaleDraftFixtureProps) {
  const [publicDraft, setPublicDraft] = useState("");
  const [internalDraft, setInternalDraft] = useState("");

  return (
    <section aria-label="Independent local draft state">
      <label>
        {publicLabel}
        <textarea
          data-testid="public-reply-draft"
          onChange={(event) => setPublicDraft(event.target.value)}
          value={publicDraft}
        />
      </label>
      <label>
        {internalLabel}
        <textarea
          data-testid="internal-note-draft"
          onChange={(event) => setInternalDraft(event.target.value)}
          value={internalDraft}
        />
      </label>
    </section>
  );
}
