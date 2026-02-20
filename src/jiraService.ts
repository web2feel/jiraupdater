// src/jiraService.ts
import axios from "axios";
import { ConfigService } from "./config";

export class JiraService {
  private configService: ConfigService;

  constructor(configService: ConfigService) {
    this.configService = configService;
  }

  /**
   * Posts a Wiki Markup comment to the given Jira Issue using REST API v2
   */
  async postSelfHostedComment(
    ticketId: string,
    wikiMarkupBody: string,
  ): Promise<void> {
    const baseUrl = this.configService.getJiraBaseUrl();
    const apiToken = await this.configService.getApiToken();

    if (!baseUrl) {
      throw new Error(
        "Jira Base URL is not configured. Please check your settings.",
      );
    }

    if (!apiToken) {
      throw new Error(
        'Jira API Token is missing. Run "Jira Auto Logger: Configure Credentials".',
      );
    }

    // Remove trailing slashes if present
    const sanitizedBaseUrl = baseUrl.replace(/\/+$/, "");
    const endpoint = `${sanitizedBaseUrl}/rest/api/2/issue/${ticketId}/comment`;

    try {
      await axios.post(
        endpoint,
        { body: wikiMarkupBody },
        {
          headers: {
            Authorization: `Bearer ${apiToken}`,
            "Content-Type": "application/json",
            Accept: "application/json",
          },
        },
      );
    } catch (error: any) {
      console.error(`Failed to post to Jira for ticket ${ticketId}`, error);

      if (error.response) {
        const status = error.response.status;
        if (status === 401 || status === 403) {
          throw new Error(
            `Authentication failed (HTTP ${status}). Check your Jira API Token and permissions.`,
          );
        } else if (status === 404) {
          throw new Error(
            `Issue ${ticketId} not found or you lack permission to view it.`,
          );
        }
        throw new Error(
          `Jira API Error HTTP ${status}: ${JSON.stringify(error.response.data)}`,
        );
      }
      throw new Error(`Failed to reach Jira Server: ${error.message}`);
    }
  }
}
