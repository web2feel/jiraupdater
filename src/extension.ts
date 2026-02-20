import * as vscode from "vscode";
import { ConfigService } from "./config";
import { GitService } from "./gitService";
import { JiraService } from "./jiraService";
import { SummaryGenerator } from "./summaryGenerator";
import { PreviewPanel } from "./previewPanel";
import { ReminderService } from "./reminder";

let reminderService: ReminderService | undefined;

export function activate(context: vscode.ExtensionContext) {
  console.log("Jira Daily Auto Logger is now active");

  const configService = new ConfigService(context);
  const jiraService = new JiraService(configService);
  const summaryGenerator = new SummaryGenerator();

  reminderService = new ReminderService(configService);
  reminderService.start();

  // Command to Configure Credentials
  const configureCmd = vscode.commands.registerCommand(
    "jiraupdater.configureCredentials",
    async () => {
      const token = await vscode.window.showInputBox({
        prompt: "Enter your Jira Personal Access Token (PAT)",
        password: true,
        ignoreFocusOut: true,
      });

      if (token) {
        await configService.setApiToken(token);
        vscode.window.showInformationMessage("Jira API Token saved securely.");
      }
    },
  );

  // Main Command: Generate Update
  const generateUpdateCmd = vscode.commands.registerCommand(
    "jiraupdater.generateUpdate",
    async () => {
      const workspaceFolders = vscode.workspace.workspaceFolders;
      if (!workspaceFolders || workspaceFolders.length === 0) {
        vscode.window.showErrorMessage(
          "No workspace folder open. Open a git repository to use this extension.",
        );
        return;
      }

      const workspacePath = workspaceFolders[0].uri.fsPath;
      const gitService = new GitService(workspacePath);

      try {
        // 1. Get today's commits
        const commits = await gitService.getTodaysCommits();
        if (commits.length === 0) {
          vscode.window.showInformationMessage("No commits found today.");
          return;
        }

        // 2. Group by ticket
        const pattern = configService.getTicketPattern();
        const groupedCommits = gitService.groupCommitsByTicket(
          commits,
          pattern,
        );

        if (groupedCommits.size === 0) {
          vscode.window.showInformationMessage(
            "No Jira ticket IDs found in today's commit messages.",
          );
          return;
        }

        // 3. Generate Summaries
        const summaries = summaryGenerator.generateSummaries(groupedCommits);

        // 4. Show Preview Panel
        PreviewPanel.createOrShow(
          context.extensionUri,
          summaries,
          async (selectedTicketIds: string[]) => {
            // User confirmed, now post to Jira
            vscode.window.withProgress(
              {
                location: vscode.ProgressLocation.Notification,
                title: "Posting updates to Jira...",
                cancellable: false,
              },
              async (progress) => {
                let successCount = 0;
                let errorCount = 0;

                for (const ticketId of selectedTicketIds) {
                  const summary = summaries.find(
                    (s) => s.ticketId === ticketId,
                  );
                  if (summary) {
                    try {
                      await jiraService.postSelfHostedComment(
                        ticketId,
                        summary.wikiMarkup,
                      );
                      successCount++;
                    } catch (err: any) {
                      console.error(err);
                      vscode.window.showErrorMessage(
                        `Failed to update ${ticketId}: ${err.message}`,
                      );
                      errorCount++;
                    }
                  }
                }

                if (successCount > 0) {
                  vscode.window.showInformationMessage(
                    `Successfully posted ${successCount} Jira update(s).`,
                  );
                }
              },
            );
          },
        );
      } catch (error: any) {
        vscode.window.showErrorMessage(
          `Error generating update: ${error.message}`,
        );
      }
    },
  );

  context.subscriptions.push(configureCmd, generateUpdateCmd);

  // Watch for config changes to restart reminder if needed
  vscode.workspace.onDidChangeConfiguration((e) => {
    if (
      e.affectsConfiguration("jiraupdater.reminderEnabled") ||
      e.affectsConfiguration("jiraupdater.reminderTime")
    ) {
      if (reminderService) {
        reminderService.stop();
        reminderService.start();
      }
    }
  });
}

export function deactivate() {
  if (reminderService) {
    reminderService.stop();
  }
}
