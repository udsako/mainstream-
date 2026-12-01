export type OpportunityCategory = string;

/**
 * Who can register for an opportunity:
 *  - "both"         participants and viewers (competitions, championships)
 *  - "participants" participants only (trainings, camps, classes)
 *  - "viewers"      viewers only (ticketed games, shows)
 *  - "none"         info only, no registration form
 */
export type RegistrationMode = "both" | "participants" | "viewers" | "none";

export const REGISTRATION_MODE_LABELS: Record<RegistrationMode, string> = {
  participants: "Participants only (no viewer option)",
  both: "Participants and viewers",
  viewers: "Viewers only",
  none: "Info only (no registration form)",
};

export interface Opportunity {
  id: string;
  title: string;
  category: OpportunityCategory;
  venue: string;
  ticketLink?: string;
  bankDetails?: string;
  description: string;
  deadline: string; // ISO date string, e.g. "2026-08-15"
  keepVisibleAfterDeadline?: boolean;
  registrationMode?: RegistrationMode;
  /**
   * Optional list of sub-events bundled under this one posting —
   * e.g. ["Draft Combine", "Draft Night", "Championship Games", "Award Ceremony"].
   * One registration on this opportunity covers everything listed here.
   * Leave empty/undefined for a standalone single-event posting.
   */
  subEvents?: string[];
}

export function isOpen(opportunity: Opportunity): boolean {
  return new Date(opportunity.deadline).getTime() >= Date.now();
}

export function getRegistrationMode(opportunity: Opportunity): RegistrationMode {
  return opportunity.registrationMode ?? "both";
}

/** Competition-style events keep "Player / trying out" wording. */
export function isCompetitive(category: string): boolean {
  return /tryout|tournament|championship|competition|combine|draft|league/i.test(category);
}