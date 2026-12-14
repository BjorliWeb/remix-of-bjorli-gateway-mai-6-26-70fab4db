/** True on Lovable preview hosts (draft or main preview), which are built without DEV. */
export const isLovablePreviewHost = (): boolean =>
  typeof window !== 'undefined' && /^id-preview-[^.]*\.lovable\.app$/.test(window.location.hostname);
