// src/types.ts

export interface Commit {
  hash: string;
  message: string;
  author: string;
  date: string;
}

export interface TicketSummary {
  ticketId: string;
  commits: Commit[];
  displayText: string; // HTML for webview
  wikiMarkup: string; // For Jira Server API
}
