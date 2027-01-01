import type { EventTheme } from "@/lib/polaroid/theme";
import type { StripTheme } from "./strip";
import type { EventType } from "./wording";

/** A live event as the booth needs it; kept on the device for offline use. */
export type BoothEvent = {
  id: string;
  organizationId: string;
  name: string;
  type: EventType;
  theme: EventTheme;
  galleryExpiresAt: string;
  printPricePaise: number;
};

export type BoothConfig = {
  organizationId: string;
  siteUrl: string;
  events: BoothEvent[];
  fetchedAt: string;
};

export type PaymentMethod = "cash" | "upi";

export type Payment = {
  id: string;
  method: PaymentMethod;
  amountPaise: number;
  at: string;
  /** Undone by the operator. Kept until the server has been told. */
  voided: boolean;
  synced: boolean;
};

export type BoothPhoto = {
  id: string;
  full: Blob;
  thumb: Blob;
  width: number;
  height: number;
  uploaded: boolean;
};

export type ServerGuest = { id: string; code: string; accessToken: string };

/** One turn at the booth: a photo, or a strip of them, and the guest it belongs to. */
export type Visit = {
  id: string;
  eventId: string;
  organizationId: string;
  createdAt: string;
  /** "draft" until the guest's number and consent are in. Drafts never leave the device. */
  status: "draft" | "ready";
  photo: BoothPhoto;
  /** The rest of a strip's photos, after `photo`. */
  more?: BoothPhoto[];
  /** Set when this turn prints as a strip instead of a polaroid. */
  strip?: StripTheme;
  phone: string;
  name: string;
  consentAt: string | null;
  guest: ServerGuest | null;
  payment: Payment | null;
  prints: number;
  linkSentAt: string | null;
  /** Why the last upload was refused, in words for the operator. */
  error: string | null;
};
