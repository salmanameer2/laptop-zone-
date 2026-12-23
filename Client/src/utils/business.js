import { BUSINESS } from "./constants";

/**
 * Tiny runtime store for the active public business profile.
 *
 * Format helpers (WhatsApp links, etc.) are plain functions called from many
 * components, so keeping the latest public settings here lets them stay in
 * sync with the API without threading props through every call site. The
 * React context/hook in SiteSettingsProvider triggers re-renders for visible
 * contact details.
 */
let activeBusiness = BUSINESS;

export function getBusiness() {
  return activeBusiness || BUSINESS;
}

export function setBusiness(nextBusiness) {
  activeBusiness = nextBusiness || BUSINESS;
}

export function resetBusiness() {
  activeBusiness = BUSINESS;
}
