// src/config.ts
import * as vscode from "vscode";

export class ConfigService {
  private readonly context: vscode.ExtensionContext;

  constructor(context: vscode.ExtensionContext) {
    this.context = context;
  }

  private get config() {
    return vscode.workspace.getConfiguration("jiraupdater");
  }

  getJiraBaseUrl(): string {
    return this.config.get<string>("jiraBaseUrl") || "";
  }

  getTicketPattern(): string {
    return this.config.get<string>("ticketPattern") || "[A-Z]+-\\d+";
  }

  isReminderEnabled(): boolean {
    return this.config.get<boolean>("reminderEnabled") ?? true;
  }

  getReminderTime(): string {
    return this.config.get<string>("reminderTime") || "17:30";
  }

  async getApiToken(): Promise<string | undefined> {
    return await this.context.secrets.get("jiraupdater.apiToken");
  }

  async setApiToken(token: string): Promise<void> {
    await this.context.secrets.store("jiraupdater.apiToken", token);
  }
}
