# Workspace insights

## Care manager

- Open a member to see up to 30 recorded scores. The chart uses the most recent consecutive scores from the same model and prediction horizon. It needs two scores to display a trend.
- The notification bell shows up to 50 high-tier changes from the latest completed run. A high-tier score without a comparable previous score is labelled accordingly. Opening an alert marks it read for the signed-in user. The panel refreshes every minute while the workspace is open.
- Assign outreach on a member page. The Follow-up planner lists assigned or completed outreach and lets a care manager reschedule or complete an assigned item. Each status view returns up to 200 entries.

## Data engineer

- Workspace monitoring shows validation summaries for the 20 most recent uploads and the 20 most recent completed scoring runs.
- The model evidence section displays stored held-out metrics only when the report matches the model version. Synthetic evidence is labelled with its origin.
- The distribution monitor compares the latest two runs when their model version and high threshold match. Different cohorts can change the distribution. Live accuracy, calibration and clinical benefit require independently observed outcomes and validation.

## Data and access

The history joins records by organisation and external member ID. Use stable member IDs across uploads. Alerts and follow-ups are restricted to care managers. Monitoring is restricted to data engineers. The alert-read migration runs through Flyway on backend startup.

These features use stored scores and validation results. They do not generate clinical diagnoses or automatically initiate outreach.
