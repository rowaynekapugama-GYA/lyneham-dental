'use client';
/** Whether an editor on the screen has unsaved changes, so the sidebar can ask before leaving. */
let dirty = false;
export const setDirty = (v: boolean) => {
  dirty = v;
};
export const isDirty = () => dirty;
export const LEAVE = 'You have unsaved changes. Leave without saving?';
export const confirmLeave = (e: { preventDefault: () => void }) => {
  if (dirty && !window.confirm(LEAVE)) e.preventDefault();
  else dirty = false;
};
