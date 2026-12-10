@echo off
set MYSQL_BIN=C:\xampp\mysql\bin
set DB=complaintpro
set USER=root
set PASS=
set BACKUP_DIR=%~dp0..\backups
if not exist "%BACKUP_DIR%" mkdir "%BACKUP_DIR%"
for /f "tokens=1-4 delims=/ " %%a in ('date /t') do set DS=%%d-%%b-%%c
"%MYSQL_BIN%\mysqldump.exe" -u %USER% %DB% > "%BACKUP_DIR%\%DB%_%DS%.sql"
