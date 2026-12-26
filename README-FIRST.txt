SUJATHA DIGITAL KHATA — QUICK START

This is a separate app. It does not modify the existing booking website or its database.

REQUIREMENTS ON YOUR WINDOWS PC
1. Java 21 or newer
2. Node.js LTS (includes npm)
3. Internet connection for the first run (Maven and frontend packages download automatically)

START
1. Extract the entire ZIP folder.
2. Double-click RUN-APP.bat.
3. Enter the Enzonic database password when prompted.
4. Wait for backend and frontend windows to start.
5. Open http://localhost:5173

DATABASE ALREADY CONFIGURED
Host: sujathaspa-n8p9d5.db.enzonic.com
Port: 8082
Database: main
Username: u_upiq8yk9bz.sujathaspa-n8p9d5

The app uses the existing khata_entries table in the `main` database and creates a separate khata_payments table at startup for dated Cash/UPI instalments. It does not attempt to create a new database/schema. Existing paid amounts are carried into payment history using the original bill date and recorded payment method.

IMPORTANT
- Never share your database password in chat or commit it to Git. The password is read from the RUN-APP.bat prompt and is not stored in application.properties. The prompt is visible while typing.
- If Enzonic requires a different SSL setting, the JDBC connection may need its provided SSL parameters.
- After installing this updated ZIP, change/rotate the Enzonic database password because the previously uploaded ZIP contained a database password in its configuration. Enter the new password when RUN-APP.bat asks for it.
- This starter is for local testing. It does not yet include user login, audit/reversal controls, automated backups, or production security hardening. Do not expose it publicly or store highly sensitive data until those are added.
- Java and Node.js must already be installed. The ZIP includes a Maven bootstrap script, so a separate Maven installation is not required.

CUSTOMER PAYMENT FEATURE
1. Open Customer Khata.
2. Find the customer's unpaid bill.
3. Select Receive, enter the amount actually received, choose Cash or UPI, and set the payment date.
4. Save. The bill's paid amount and pending amount update automatically. You can receive several instalments until the pending amount reaches zero.
5. Select History to review recorded payments for that bill.

The app prevents a payment larger than the remaining balance. Each payment is stored separately in khata_payments; the original bill remains unchanged.
