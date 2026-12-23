import usePageMeta from "./usePageMeta";

/**
 * Backwards-compatible helper: sets the browser tab title (and basic meta)
 * using the live public business name. Pages that need richer metadata call
 * usePageMeta directly.
 */
export default function usePageTitle(title) {
  usePageMeta({ title: title || "" });
}
