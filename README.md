# EDUCORE School Management

EDUCORE is a local, offline school management demonstration app built with HTML, CSS and vanilla JavaScript. It has no server or installation dependencies.

## Start

1. Extract the project folder.
2. Double-click `start.bat`, or open `index.html` in a current desktop browser.
3. Sign in with the demo administrator account:
   - Email: `admin@educore.local`
   - Password: `admin123`

Some browsers isolate or clear `file://` storage differently. If data does not persist in your browser, use `start.bat` and keep using the same browser and profile. Do not clear that browser's site data unless you have a backup.

## Included modules

- Dashboard with enrollment and attendance summaries
- Student and teacher records, classes, and six English subjects: Grammar, Vocabulary, Reading, Writing, Listening, and Speaking. Add more subjects and set an editable full score for each.
- Set a required monthly fee per class; automatic student dues use that class fee.
- Attendance registers and class/date-filtered history with CSV report downloads
- Exams with scores, totals and percentages calculated from the configured full scores (total earned divided by combined full scores), grades and printable results. Previous single-score results remain available as legacy totals until re-entered.
- Monthly payment schedules, payment history, unpaid reminders and printable receipts
- Announcements and CSV/printable reports
- Local role accounts, preferences, JSON backup and restore

The application stores data in the browser's local storage. Student profile photos are optional; an enrollment date is required. Automatic dues start 30 days after enrollment and recur every 30 days, using the student's required class fee. Missed cycles are backfilled as unpaid, and new dues are scheduled three days before their due date. The Monthly payments list and dashboard show a yellow warning with a 3/2/1-day countdown, orange on the due date, and red with the overdue-day count. Students need an enrollment date, class assignment and class monthly fee for automatic dues. The included class fees are demonstration values; set your school's actual fees before using the data. Filter payment records by month and class. Record one full payment per due at the billed amount and print receipts. In the print dialog, choose **Save as PDF** to download a receipt. Monthly payment data is included in JSON backups. Older fee/payment records are retained in backups but are not shown in the monthly payment module. Use **Settings & backup → Download backup** regularly. A backup includes the complete database, including uploaded profile photos. `data/sample-data.json` is a copy of the initial sample dataset and can be restored from the app's backup interface.

Existing subject catalogs are migrated to the six English study skills; additional subjects and teacher assignments keep their references. All subjects are included in exam score entry and total calculations.

All amounts use Cambodian Riel (KHR). Existing USD fee and payment records are converted to Riel using the previous reference rate of 1 USD = 4,000៛ when data is loaded or restored.

## Privacy and authentication limits

Data stays in the local browser profile and is not sent to a server. Local accounts and role-based navigation are demonstration conveniences, not production security: anyone with access to the browser profile or the computer can inspect or modify the stored data. Do not use this app as a secure system for sensitive student records without a properly secured, reviewed deployment.

## Notes

- No internet connection or external library is needed. Dashboard charts are drawn locally on canvas.
- Browser local storage is intended for small to medium school datasets. Large photos can fill its quota; keep images under 700 KB and export backups.
- Backups are portable JSON files. Restore replaces the current local records after confirmation.
