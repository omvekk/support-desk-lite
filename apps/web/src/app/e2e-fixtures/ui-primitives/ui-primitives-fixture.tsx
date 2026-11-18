"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogError,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsPanel, TabsTab } from "@/components/ui/tabs";

type MessageMode = "reply" | "note";
type EditorMode = "edit" | "preview";

/**
 * Proves the Dialog and Tabs contracts that Tickets 05/06 will consume:
 * Escape/backdrop dismissal policy (including a pending lock), focus entry,
 * trapping and return, `role="alert"` errors, tab aria wiring, roving tabIndex,
 * arrow-key focus, manual activation, and `keepMounted` draft retention.
 */
export function UiPrimitivesFixture() {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [dialogError, setDialogError] = useState<string | null>(null);

  const [mode, setMode] = useState<MessageMode>("reply");
  const [replyDraft, setReplyDraft] = useState("");
  const [noteDraft, setNoteDraft] = useState("");

  const [editorMode, setEditorMode] = useState<EditorMode>("edit");
  const [editorBody, setEditorBody] = useState("");

  return (
    <>
      <section aria-label="Dialog fixture" className="grid gap-3">
        <h2 className="text-sm font-semibold">Dialog</h2>
        <Button
          className="w-fit"
          id="fixture-open-dialog"
          onClick={() => setDialogOpen(true)}
          type="button"
        >
          Open dialog
        </Button>
        <Dialog
          dismissOnEscape={!pending}
          onOpenChange={(open) => {
            if (!open) setDialogError(null);
            setDialogOpen(open);
          }}
          open={dialogOpen}
        >
          <DialogContent>
            <DialogTitle>Fixture dialog</DialogTitle>
            <DialogDescription>
              Escape and outside presses are suppressed while pending.
            </DialogDescription>
            {dialogError ? <DialogError>{dialogError}</DialogError> : null}
            <label className="mt-3 flex w-fit items-center gap-2 text-xs">
              <input
                checked={pending}
                id="fixture-dialog-pending"
                onChange={(event) => setPending(event.target.checked)}
                type="checkbox"
              />
              Simulate pending close
            </label>
            <DialogFooter>
              <Button
                id="fixture-dialog-cancel"
                onClick={() => setDialogOpen(false)}
                type="button"
                variant="outline"
              >
                Cancel
              </Button>
              <Button
                id="fixture-dialog-confirm"
                onClick={() => setDialogError("Fixture failure stays visible.")}
                type="button"
              >
                Confirm
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </section>

      <section aria-label="Composer tabs fixture" className="grid gap-3">
        <h2 className="text-sm font-semibold">Pill tabs (composer)</h2>
        <Tabs
          onValueChange={(value) => setMode(value as MessageMode)}
          value={mode}
        >
          <TabsList aria-label="Fixture message composer">
            <TabsTab id="fixture-reply-tab" value="reply">
              Public reply
            </TabsTab>
            <TabsTab id="fixture-note-tab" value="note">
              Internal note
            </TabsTab>
          </TabsList>
          <TabsPanel className="mt-2" keepMounted value="reply">
            <label className="grid gap-1 text-xs">
              Public reply draft
              <textarea
                className="min-h-16 rounded-md border border-input p-2 text-sm"
                id="fixture-reply-draft"
                onChange={(event) => setReplyDraft(event.target.value)}
                value={replyDraft}
              />
            </label>
          </TabsPanel>
          <TabsPanel className="mt-2" keepMounted value="note">
            <label className="grid gap-1 text-xs">
              Internal note draft
              <textarea
                className="min-h-16 rounded-md border border-input p-2 text-sm"
                id="fixture-note-draft"
                onChange={(event) => setNoteDraft(event.target.value)}
                value={noteDraft}
              />
            </label>
          </TabsPanel>
        </Tabs>
      </section>

      <section aria-label="Knowledge tabs fixture" className="grid gap-3">
        <h2 className="text-sm font-semibold">Segmented tabs (knowledge)</h2>
        <Tabs
          onValueChange={(value) => setEditorMode(value as EditorMode)}
          value={editorMode}
        >
          <TabsList aria-label="Fixture article editor">
            <TabsTab id="fixture-edit-tab" value="edit" variant="segmented">
              Edit
            </TabsTab>
            <TabsTab
              id="fixture-preview-tab"
              value="preview"
              variant="segmented"
            >
              Preview
            </TabsTab>
          </TabsList>
          <TabsPanel className="mt-2" keepMounted value="edit">
            <label className="grid gap-1 text-xs">
              Article body
              <textarea
                className="min-h-16 rounded-md border border-input p-2 text-sm"
                id="fixture-editor-body"
                onChange={(event) => setEditorBody(event.target.value)}
                value={editorBody}
              />
            </label>
          </TabsPanel>
          <TabsPanel className="mt-2" keepMounted value="preview">
            <p className="text-sm" id="fixture-editor-preview">
              {editorBody || "Nothing to preview yet."}
            </p>
          </TabsPanel>
        </Tabs>
      </section>
      <section aria-label="Select field fixture" className="grid gap-3">
        <h2 className="text-sm font-semibold">Select field variant</h2>
        <Select defaultValue="open">
          <SelectTrigger
            aria-label="Fixture ticket status"
            className="w-[220px]"
            id="fixture-field-select"
            variant="field"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent align="start" alignItemWithTrigger={false}>
            <SelectItem value="open">Open</SelectItem>
            <SelectItem value="in_progress">In progress</SelectItem>
            <SelectItem value="resolved">Resolved</SelectItem>
          </SelectContent>
        </Select>
        <Select defaultValue="open" disabled>
          <SelectTrigger
            aria-label="Fixture disabled status"
            className="w-[220px]"
            id="fixture-field-select-disabled"
            variant="field"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent align="start" alignItemWithTrigger={false}>
            <SelectItem value="open">Open</SelectItem>
          </SelectContent>
        </Select>
      </section>
    </>
  );
}
