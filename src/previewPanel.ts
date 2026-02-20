// src/previewPanel.ts
import * as vscode from "vscode";
import { TicketSummary } from "./types";

export class PreviewPanel {
  public static currentPanel: PreviewPanel | undefined;
  private readonly _panel: vscode.WebviewPanel;
  private _disposables: vscode.Disposable[] = [];

  private constructor(
    panel: vscode.WebviewPanel,
    onConfirm: (selectedTickets: string[]) => void,
  ) {
    this._panel = panel;

    this._panel.onDidDispose(() => this.dispose(), null, this._disposables);

    this._panel.webview.onDidReceiveMessage(
      (message) => {
        switch (message.command) {
          case "confirm":
            onConfirm(message.selectedTickets);
            this.dispose();
            return;
          case "cancel":
            vscode.window.showInformationMessage("Jira update cancelled.");
            this.dispose();
            return;
        }
      },
      null,
      this._disposables,
    );
  }

  public static createOrShow(
    extensionUri: vscode.Uri,
    summaries: TicketSummary[],
    onConfirm: (selectedTickets: string[]) => void,
  ) {
    const column = vscode.window.activeTextEditor
      ? vscode.window.activeTextEditor.viewColumn
      : undefined;

    if (PreviewPanel.currentPanel) {
      PreviewPanel.currentPanel._panel.reveal(column);
      PreviewPanel.currentPanel.update(summaries);
      return;
    }

    const panel = vscode.window.createWebviewPanel(
      "jiraUpdatePreview",
      "Jira Daily Update Preview",
      column || vscode.ViewColumn.One,
      {
        enableScripts: true,
        localResourceRoots: [vscode.Uri.joinPath(extensionUri, "media")],
      },
    );

    PreviewPanel.currentPanel = new PreviewPanel(panel, onConfirm);
    PreviewPanel.currentPanel.update(summaries);
  }

  public update(summaries: TicketSummary[]) {
    this._panel.webview.html = this._getHtmlForWebview(summaries);
  }

  public dispose() {
    PreviewPanel.currentPanel = undefined;
    this._panel.dispose();
    while (this._disposables.length) {
      const x = this._disposables.pop();
      if (x) {
        x.dispose();
      }
    }
  }

  private _getHtmlForWebview(summaries: TicketSummary[]) {
    if (summaries.length === 0) {
      return `
                <!DOCTYPE html>
                <html lang="en">
                <body>
                    <h2>No commits with Jira tickets found today.</h2>
                </body>
                </html>
            `;
    }

    // Generate checkboxes for each ticket
    let ticketsHtml = "";
    for (const summary of summaries) {
      ticketsHtml += `
            <div class="ticket-group">
                <div class="ticket-header">
                    <input type="checkbox" id="${summary.ticketId}" name="ticket" value="${summary.ticketId}" checked>
                    <label for="${summary.ticketId}"><strong>${summary.ticketId}</strong> (${summary.commits.length} commits)</label>
                </div>
                <div class="ticket-commits">
                    ${summary.displayText}
                </div>
            </div>
            `;
    }

    return `
            <!DOCTYPE html>
            <html lang="en">
            <head>
                <meta charset="UTF-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                <title>Jira Update Preview</title>
                <style>
                    body {
                        font-family: var(--vscode-font-family);
                        color: var(--vscode-editor-foreground);
                        padding: 20px;
                    }
                    .ticket-group {
                        margin-bottom: 24px;
                        border: 1px solid var(--vscode-panel-border);
                        border-radius: 4px;
                        padding: 12px;
                        background-color: var(--vscode-editor-background);
                    }
                    .ticket-header {
                        font-size: 1.2em;
                        margin-bottom: 12px;
                        display: flex;
                        align-items: center;
                    }
                    .ticket-header input {
                        margin-right: 8px;
                        width: 16px;
                        height: 16px;
                    }
                    .commit-list {
                        list-style-type: none;
                        padding-left: 0;
                        margin: 0;
                    }
                    .commit-list li {
                        margin-bottom: 6px;
                        line-height: 1.4;
                    }
                    .commit-hash {
                        color: var(--vscode-textLink-foreground);
                        font-family: var(--vscode-editor-font-family);
                        font-size: 0.9em;
                    }
                    input[type="checkbox"] {
                        accent-color: var(--vscode-button-background);
                    }
                    .actions {
                        margin-top: 30px;
                        display: flex;
                        gap: 12px;
                    }
                    button {
                        background-color: var(--vscode-button-background);
                        color: var(--vscode-button-foreground);
                        border: none;
                        padding: 8px 16px;
                        cursor: pointer;
                        font-size: 14px;
                        border-radius: 2px;
                    }
                    button:hover {
                        background-color: var(--vscode-button-hoverBackground);
                    }
                    button.secondary {
                        background-color: var(--vscode-button-secondaryBackground);
                        color: var(--vscode-button-secondaryForeground);
                    }
                    button.secondary:hover {
                        background-color: var(--vscode-button-secondaryHoverBackground);
                    }
                </style>
            </head>
            <body>
                <h2>Review Daily Jira Update</h2>
                <p>The following comments will be posted to your Jira Server. Uncheck any tickets you don't want to update.</p>
                
                <div id="tickets">
                    ${ticketsHtml}
                </div>

                <div class="actions">
                    <button id="postBtn">Post Selected Updates to Jira</button>
                    <button id="cancelBtn" class="secondary">Cancel</button>
                </div>

                <script>
                    const vscode = acquireVsCodeApi();

                    document.getElementById('postBtn').addEventListener('click', () => {
                        const checkboxes = document.querySelectorAll('input[name="ticket"]:checked');
                        const selectedTickets = Array.from(checkboxes).map(cb => cb.value);
                        
                        if (selectedTickets.length === 0) {
                            // User could uncheck everything but still click post. 
                            return;
                        }

                        vscode.postMessage({
                            command: 'confirm',
                            selectedTickets: selectedTickets
                        });
                    });

                    document.getElementById('cancelBtn').addEventListener('click', () => {
                        vscode.postMessage({ command: 'cancel' });
                    });
                </script>
            </body>
            </html>
        `;
  }
}
