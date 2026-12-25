/** The person who just made a party goes straight in. Everyone else presses Join first. */
let code = "";
export const rememberCreated = (created: string) => {
  code = created;
};
export const wasJustCreated = (candidate: string) => code === candidate;
