@echo off
title Sujatha Digital Khata
cd /d "%~dp0"
echo ==========================================
echo       SUJATHA DIGITAL KHATA
echo ==========================================
echo.
where java >nul 2>nul || (echo Java is required. Install Java 21 or newer, then run again.& pause& exit /b 1)
where node >nul 2>nul || (echo Node.js is required. Install Node.js LTS, then run again.& pause& exit /b 1)
set /p DB_PASSWORD=Enter your Enzonic database password (characters will be visible): 
set DB_USERNAME=u_upiq8yk9bz.sujathaspa-n8p9d5
set DB_URL=jdbc:mysql://sujathaspa-n8p9d5.db.enzonic.com:8082/main?sslMode=REQUIRED^&allowPublicKeyRetrieval=true^&serverTimezone=UTC
start "Sujatha Khata Backend" cmd /k "cd /d ""%~dp0backend"" && mvnw.cmd spring-boot:run"
echo Installing frontend packages if needed...
cd /d "%~dp0frontend"
if not exist node_modules call npm.cmd install
if errorlevel 1 (echo Frontend dependency installation failed.& pause& exit /b 1)
start "Sujatha Khata Frontend" cmd /k "cd /d ""%~dp0frontend"" && npm.cmd run dev"
echo.
echo Wait for the two terminal windows to finish starting.
echo Then open: http://localhost:5173
start "" http://localhost:5173
pause
