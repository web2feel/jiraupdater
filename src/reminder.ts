// src/reminder.ts
import * as vscode from "vscode";
import { ConfigService } from "./config";

export class ReminderService {
  private intervalId?: NodeJS.Timeout;
  private hasRemindedToday: boolean = false;
  private lastRemindedDate: number = 0; // Epoch day

  constructor(private configService: ConfigService) {}

  public start() {
    if (!this.configService.isReminderEnabled()) {
      return;
    }

    // Check every minute
    this.intervalId = setInterval(() => {
      this.checkAndRemind();
    }, 60 * 1000);
  }

  public stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = undefined;
    }
  }

  private checkAndRemind() {
    if (!this.configService.isReminderEnabled()) {
      this.stop();
      return;
    }

    const now = new Date();
    const currentDay = Math.floor(now.getTime() / (1000 * 60 * 60 * 24));

    // Reset if it's a new day
    if (currentDay > this.lastRemindedDate) {
      this.hasRemindedToday = false;
    }

    if (this.hasRemindedToday) {
      return;
    }

    const reminderTimeStr = this.configService.getReminderTime(); // e.g. "17:30"
    const [targetHour, targetMinute] = reminderTimeStr.split(":").map(Number);

    if (isNaN(targetHour) || isNaN(targetMinute)) {
      console.error("Invalid reminder time format in settings");
      return;
    }

    // If current time is past the target time, trigger reminder
    if (
      now.getHours() > targetHour ||
      (now.getHours() === targetHour && now.getMinutes() >= targetMinute)
    ) {
      this.showReminder();
      this.hasRemindedToday = true;
      this.lastRemindedDate = currentDay;
    }
  }

  private showReminder() {
    vscode.window
      .showInformationMessage(
        "🕐 Time to post your daily Jira update!",
        "Generate Now",
      )
      .then((selection) => {
        if (selection === "Generate Now") {
          vscode.commands.executeCommand("jiraupdater.generateUpdate");
        }
      });
  }
}
