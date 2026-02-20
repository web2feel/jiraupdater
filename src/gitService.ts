// src/gitService.ts
import simpleGit, { SimpleGit } from "simple-git";

export interface Commit {
  hash: string;
  message: string;
  author: string;
  date: string;
}

export class GitService {
  private git: SimpleGit;

  constructor(workspacePath: string) {
    this.git = simpleGit(workspacePath);
  }

  /**
   * Get all commits made today (since midnight)
   */
  async getTodaysCommits(): Promise<Commit[]> {
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      // simple-git's .log() is powerful. We use string args for raw exactness
      const logResult = await this.git.log([
        "--since=midnight",
        "--format=%H|%s|%an|%ai",
      ]);

      return logResult.all.map((c) => ({
        hash: c.hash,
        message: c.message,
        author: c.author_name,
        date: c.date,
      }));
    } catch (error) {
      console.error("Error fetching git commits:", error);
      return [];
    }
  }

  /**
   * Group commits by abstracting out the Jira ticket IDs
   */
  groupCommitsByTicket(
    commits: Commit[],
    pattern: string,
  ): Map<string, Commit[]> {
    const grouped = new Map<string, Commit[]>();
    const regex = new RegExp(pattern, "g");

    for (const commit of commits) {
      const matches = commit.message.match(regex);

      if (matches && matches.length > 0) {
        // Determine unique tickets mentioned in this commit
        const uniqueTickets = Array.from(new Set(matches));

        for (const ticket of uniqueTickets) {
          if (!grouped.has(ticket)) {
            grouped.set(ticket, []);
          }
          grouped.get(ticket)!.push(commit);
        }
      } else {
        // Optional: handle commits with no ticket ID (e.g., put in "Unlinked" bucket)
        // For now, we only care about commits that have a ticket ID to post to Jira.
      }
    }

    return grouped;
  }
}
