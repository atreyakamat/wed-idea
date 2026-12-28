/**
 * Something the person can act on, like "This event isn't live". Its message is safe to show.
 * Any other error is a fault: the details stay on the server.
 */
export class Refusal extends Error {}
