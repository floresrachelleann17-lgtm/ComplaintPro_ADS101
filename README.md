# ComplaintPro: Complaint Management System of Barangay Kingking

## Project Overview

ComplaintPro is a web-based complaint management system designed to streamline the recording, processing, assignment, monitoring, and resolution of barangay complaints. It provides a centralized platform for authorized barangay personnel to manage resident information, complaint records, hearing and mediation schedules, and historical activities.

The system was developed as a final project for ADS101 – Distributed Database, emphasizing advanced database management, data security, referential integrity, and transaction management.

## Project Information

- **Developer:** Rachelle Ann A. Flores
- **Program:** Bachelor of Science in Information Technology
- **Institution:** ACES Tagum College, Inc.
- **Department:** Institute of Information and Communications Technology
- **Subject:** ADS101 – Distributed Database
- **Instructor:** Ebrahim E. Diangca
- **Academic Year:** 2026–2027

## System Features

- Role-based access control
- User account management
- Resident information management and duplicate prevention
- Complaint recording and automatic tracking code generation
- Officer assignment and reassignment
- Complaint assignment history
- Administrative approval and override mechanisms
- Hearing and mediation scheduling
- Automated reminders, notifications, and audible alerts
- Overdue schedule monitoring
- Officer reports and recommendations
- Administrative reports and statistical analytics
- Staff-assisted complaint tracking portal
- Complaint history and timeline
- Account deactivation and reactivation
- Soft and permanent account deletion
- Audit trail and activity monitoring
- Automatic session timeout

## User Roles

### Administrator

- Manages user accounts, residents, and complaints.
- Assigns and reassigns barangay officers.
- Reviews and processes approval requests.
- Manages hearing and mediation schedules.
- Monitors statistical summaries, reports, and audit trail records.

### Barangay Secretary

- Registers and retrieves resident information.
- Records and monitors complaints.
- Submits requests for complaint modifications.
- Monitors schedules and notifications.
- Assists residents with complaint tracking.

### Barangay Officer

- Views and monitors assigned complaints.
- Records authorized complaint progress.
- Submits reports and recommendations.
- Requests administrative approval for restricted modifications.
- Receives assignment notifications and schedule reminders.

## Technologies Used

| Technology | Purpose |
|---|---|
| HTML5 | Web page structure |
| CSS3 | User interface styling |
| JavaScript | Client-side functionality |
| PHP 8.2.12 | Server-side application logic |
| MariaDB 10.4.32 | Relational database management |
| PDO | Database connectivity and prepared statements |
| XAMPP | Local development and server environment |
| Apache | Web server |
| phpMyAdmin | Database administration |
| OpenSSL | Data encryption |
| Windows Task Scheduler | Automated reminder execution |
| Web Audio API | Audible reminder alerts |
| Visual Studio Code | Source code development |

## System Architecture

ComplaintPro follows a centralized client-server architecture designed for Local Area Network (LAN) deployment.

The application consists of three logical layers:

- **Presentation Layer:** HTML, CSS, and JavaScript interfaces.
- **Application Layer:** PHP business logic, validation, authentication, and authorization.
- **Database Layer:** MariaDB relational database.

Authorized users access the same centralized database through the web application. The system does not implement distributed database replication or fragmentation.

## Advanced Database Features

| Database Feature | Quantity |
|---|---:|
| Relational Tables | 13 |
| Foreign Key Relationships | 22 |
| B-Tree Indexes | 41 |
| Database Views | 1 |
| User-Defined Functions | 1 |
| Stored Procedures | 2 |
| Database Triggers | 2 |

### Database View

- `vw_complaint_summary` – Provides a combined representation of complaint, resident, and assigned officer information.

### User-Defined Function

- `fn_complaint_group` – Classifies complaints into Active or History groups according to their status.

### Stored Procedures

- `sp_assign_officer` – Handles officer assignment and reassignment while preserving assignment history.
- `sp_create_notification` – Provides a reusable operation for creating system notifications.

### Database Triggers

- `trg_complaint_status` – Supports complaint schedule date validation.
- `trg_user_audit` – Automatically records user account creation in the audit trail.

### Transaction Management

Database transactions are implemented to maintain consistency during critical operations, including officer reassignment and administrative approval processing.

## Security and Data Integrity

- AES-256-CBC encryption for sensitive complaint descriptions.
- Bcrypt password hashing.
- SHA-256 state hashing for outdated approval request detection.
- Officer assignment reference validation.
- Role-based authentication and authorization.
- PDO prepared statements.
- Input and schedule date validation.
- Foreign key constraints and restrictive deletion rules.
- Soft deletion for accounts with historical references.
- Session inactivity timeout of 15 minutes with a one-minute warning.
- Audit trail for significant system activities.

## Installation and Setup

### Prerequisites

- XAMPP with PHP and MariaDB
- Modern web browser
- Git or downloaded project source code
- ComplaintPro database backup (.sql)

### Step 1: Download the Project

Clone this repository:

`git clone https://github.com/floresrachelleann17-lgtm/ComplaintPro_ADS101.git`

Alternatively, download the repository as a ZIP file and extract it.

### Step 2: Configure the Project Directory

Place the project folder inside the XAMPP htdocs directory:

`C:\xampp\htdocs\ComplaintPro`

### Step 3: Start XAMPP

Open the XAMPP Control Panel and start:

- Apache
- MySQL

### Step 4: Import the Database

1. Open `http://localhost/phpmyadmin`.
2. Create a database named `complaintpro`.
3. Select the newly created database.
4. Open the Import tab.
5. Select the separately provided ComplaintPro SQL backup.
6. Complete the import process.

### Step 5: Configure the Database Connection

Open `config.php` and configure the database connection according to your local environment.

Ensure that the database name, host, username, and password match your MariaDB configuration.

### Step 6: Configure the Encryption Key

The private encryption configuration is intentionally excluded from this repository for security purposes.

Configure the required private encryption key outside the public web directory, according to the encryption configuration specified in `config.php`.

Existing encrypted complaint descriptions require the corresponding original encryption key to be decrypted successfully.

Do not publish or commit private encryption keys to GitHub.

### Step 7: Configure Automated Reminders

1. Open Windows Task Scheduler.
2. Create a task for the reminder script located at `scripts/reminder_runner.php`.
3. Configure the task to execute using PHP CLI.
4. Set the task to repeat every five minutes.
5. Ensure that the database service is running.

Automated reminders require the server and configured task scheduler to remain operational.

### Step 8: Access the System

Open the following URL in your browser:

`http://localhost/ComplaintPro/`

Log in using an authorized account provided separately by the project developer.

## System Limitations

- Designed specifically for Barangay Kingking.
- Intended for local network deployment.
- Requires an operational central server and database.
- Does not provide independent resident accounts or online complaint submission.
- Complaint tracking is intended to be assisted by authorized barangay personnel.
- Does not support SMS or email notifications.
- Audible alerts require an active browser session with audio playback enabled.
- Complaint investigation, mediation, and final resolution remain the responsibility of authorized barangay officials.

## Project Files

The following project deliverables are provided separately through Google Drive:

- Project Presentation
- Project Documentation
- System Demonstration Video
- Database Backup (.sql)

Private configuration files, encryption keys, and confidential database backups are intentionally excluded from this public repository.

## Academic Purpose

This project was developed in partial fulfillment of the requirements for ADS101 – Distributed Database at ACES Tagum College, Inc.

© 2026 Rachelle Ann A. Flores. All rights reserved.
