// A request we understood but refuse, such as adding a dish with an allergen.
// The code is for programs and the message is for people. Anything else that
// goes wrong is a bug, and stays an ordinary Error.
export type RefusalCode =
  | "NOT_FOUND"
  | "ALLERGEN"
  | "DIET"
  | "RESTAURANT_CLOSED"
  | "OUTSIDE_CITY"
  | "OTHER_RESTAURANT"
  | "QUANTITY"
  | "EMPTY_CART"
  | "CONFIRMATION_INVALID"
  | "CONFIRMATION_EXPIRED"
  | "CART_CHANGED"
  | "TOO_LATE_TO_CANCEL";

export class Refusal extends Error {
  constructor(
    readonly code: RefusalCode,
    message: string,
  ) {
    super(message);
  }
}
