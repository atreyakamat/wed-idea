// What the app calls things for each kind of event.

export const EVENT_TYPES = ["wedding", "birthday", "popup", "other"] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export const EVENT_TYPE_LABELS: Record<EventType, string> = {
  wedding: "Wedding",
  birthday: "Birthday",
  popup: "Pop-up or market",
  other: "Other event",
};

/** Label and example for the event's name field. */
export const NAME_FIELD: Record<EventType, { label: string; placeholder: string }> = {
  wedding: { label: "Couple", placeholder: "Priya & Rahul" },
  birthday: { label: "Whose birthday", placeholder: "Anya turns 5" },
  popup: { label: "Pop-up or brand name", placeholder: "Sunday Soul Sante" },
  other: { label: "Event name", placeholder: "Office Diwali party" },
};

export function toEventType(value: unknown): EventType {
  return EVENT_TYPES.find((t) => t === value) ?? "wedding";
}

/** "Priya & Rahul's wedding", "Anya's birthday", or just the event's name. */
export function occasion(type: EventType, names: string): string {
  if (type === "wedding") return `${names}'s wedding`;
  if (type === "birthday") return /birthday|turns/i.test(names) ? names : `${names}'s birthday`;
  return names;
}
