@echo off
setlocal
set "BASE=%~dp0"
set "MAVEN_HOME=%BASE%.mvn\apache-maven-3.9.11"
if not exist "%MAVEN_HOME%\bin\mvn.cmd" (
  echo First run: downloading Maven 3.9.11. This may take a few minutes...
  if not exist "%BASE%.mvn" mkdir "%BASE%.mvn"
  curl.exe -fL "https://repo.maven.apache.org/maven2/org/apache/maven/apache-maven/3.9.11/apache-maven-3.9.11-bin.zip" -o "%TEMP%\apache-maven-3.9.11-bin.zip"
  if errorlevel 1 (echo Maven download failed. Check internet connection.& exit /b 1)
  tar.exe -xf "%TEMP%\apache-maven-3.9.11-bin.zip" -C "%BASE%.mvn"
  if errorlevel 1 (echo Maven extraction failed.& exit /b 1)
)
call "%MAVEN_HOME%\bin\mvn.cmd" %*
exit /b %ERRORLEVEL%
