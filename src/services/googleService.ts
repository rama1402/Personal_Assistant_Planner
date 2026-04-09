export interface GoogleTokens {
  access_token?: string;
  refresh_token?: string;
  scope?: string;
  token_type?: string;
  expiry_date?: number;
}

export async function getGmailMessages(tokens: GoogleTokens) {
  const response = await fetch("/api/google/gmail", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ tokens }),
  });
  if (!response.ok) throw new Error("Failed to fetch Gmail");
  return response.json();
}

export async function getCalendarEvents(tokens: GoogleTokens) {
  const response = await fetch("/api/google/calendar", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ tokens }),
  });
  if (!response.ok) throw new Error("Failed to fetch Calendar");
  return response.json();
}
