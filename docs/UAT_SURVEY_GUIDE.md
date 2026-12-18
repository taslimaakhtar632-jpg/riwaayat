# Riwaayat UAT Survey — Collection Guide

## Purpose

The customer-facing UAT questionnaire evaluates whether real users can navigate and use the Riwaayat storefront. It covers product discovery, search and filters, product details, cart, wishlist, pre-orders, AI recommendations, currency display, tracking/notifications and mobile usability.

The questionnaire is anonymous. It does not ask for names, email addresses, phone numbers, passwords, addresses, payment details or IP addresses. Submission requires participants to confirm that they are at least 18, consent to participate and have tried the website.

## Public survey link

After starting the frontend and backend, open:

- Local development: `http://localhost:5173/uat-survey`
- Deployed website: `https://YOUR-WEBSITE-DOMAIN/uat-survey`

Replace the deployed URL with the actual domain after deployment. The survey is also linked in the storefront footer under Customer Care.

## Set-up

1. Back up the MySQL database.
2. Configure `backend/.env` using `backend/.env.example`.
3. In the backend folder, run `npm install`.
4. Run `npm run db:migrate`. This applies migration v6 and creates `uat_survey_responses`. The API also attempts to create the table automatically at startup.
5. Start the backend with `npm run dev`.
6. In the frontend folder, run `npm install`, then `npm run dev`.
7. Open `/uat-survey` and submit one clearly identified test response.
8. Sign in with an administrator account, open Admin Studio → Reports → UAT Survey, and confirm that the test submission appears and CSV export works.
9. Before beginning the real collection, remove the test record(s) from the survey table. Example SQL, after confirming the database backup and that the table contains only test entries:

```sql
DELETE FROM uat_survey_responses;
```

Do not run this command after real responses have been collected.

## Collecting the sample

- Target: 30–50 genuine, eligible completed responses.
- Recruit participants who are at least 18 years old and can access the website.
- Ask each participant to try at least five of the ten listed tasks before submitting.
- Do not ask participants to enter real payment details or personal account credentials.
- If a feature cannot be accessed in the test environment, respondents should mark it as not attempted/not available or N/A.
- Do not create dummy or invented participant responses. Keep the raw CSV export as the evidence of collected responses.
- Record the actual collection dates, test environment, recruitment method and number of valid responses in the report.

## Viewing and exporting results

1. Sign in as an administrator.
2. Open Admin Studio → Reports → UAT Survey.
3. Review the total number of submissions, average Likert ratings and task outcome counts.
4. Select **Download CSV** to export the anonymous response-level dataset.
5. Retain the original CSV unchanged. Work on a separate analysis copy.

The dashboard shows up to the latest 500 response records. The total count reflects all stored submissions.

## Reporting the findings

For the project report, include:

- Participant count and non-identifying profile frequencies/percentages.
- Task outcomes: independent completion, completion with help, unable to complete and not attempted.
- For each Likert statement: valid n, response frequencies/percentages, mean and standard deviation where appropriate. Exclude N/A from the valid denominator.
- A concise thematic summary of written feedback.
- Limitations, including features participants could not access and any deployment/test-environment constraints.

Do not claim that all respondents tested a feature if the responses show otherwise. Do not claim the survey proves security, payment compliance or production readiness; those require separate technical testing.

## Admin access and data protection

The public endpoint accepts anonymous survey submissions with server-side validation and rate limiting. Survey responses are visible only through the administrator-protected endpoint and Admin Studio. The application does not store participant contact details or IP addresses in the UAT response table.
