// src/summaryGenerator.ts
import { Commit, TicketSummary } from "./types";

export class SummaryGenerator {
  /**
   * Generates both the friendly HTML display text and Jira Wiki Markup payload for each ticket.
   */
  generateSummaries(groupedCommits: Map<string, Commit[]>): TicketSummary[] {
    const summaries: TicketSummary[] = [];

    for (const [ticketId, commits] of groupedCommits.entries()) {
      summaries.push({
        ticketId,
        commits,
        displayText: this.buildHtml(commits),
        wikiMarkup: this.buildWikiMarkup(commits),
      });
    }

    return summaries;
  }

  private buildHtml(commits: Commit[]): string {
    const todayStr = new Date().toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });

    let html = `<div class="summary-header"><strong>📋 Daily Update — ${todayStr}</strong></div>`;
    html += `<ul class="commit-list">`;

    for (const commit of commits) {
      const shortHash = commit.hash.substring(0, 7);
      html += `<li>`;
      html += `<span class="commit-hash">[${shortHash}]</span> `;
      // html escape message basic
      const safeMsg = commit.message
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
      html += `<span class="commit-msg">${safeMsg}</span>`;
      html += `</li>`;
    }

    html += `</ul>`;
    return html;
  }

  private buildWikiMarkup(commits: Commit[]): string {
    const todayStr = new Date().toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });

    let markup = `*📋 Daily Update — ${todayStr}*\n\n`;

    for (const commit of commits) {
      const shortHash = commit.hash.substring(0, 7);
      // In Jira wiki markup, {{text}} is for monospace (like a code block or hash)
      markup += `* {{${shortHash}}} — ${commit.message}\n`;
    }

    return markup;
  }
}
