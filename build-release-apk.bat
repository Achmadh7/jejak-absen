@echo off
setlocal EnableExtensions

title Jejak Absen - Build APK Release

rem Move to android project folder next to this script
set "ROOT_DIR=%~dp0"
set "ANDROID_DIR=%ROOT_DIR%android"

if not exist "%ANDROID_DIR%\gradlew.bat" (
    echo [ERROR] Folder android atau gradlew.bat tidak ditemukan di:
    echo         %ANDROID_DIR%
    pause
    exit /b 1
)

rem Auto-detect JAVA_HOME (prefer existing JAVA_HOME, fallback to Android Studio JBR)
if defined JAVA_HOME if exist "%JAVA_HOME%\bin\java.exe" goto :java_ok
if exist "C:\Program Files\Android\Android Studio\jbr\bin\java.exe" (
    set "JAVA_HOME=C:\Program Files\Android\Android Studio\jbr"
    goto :java_ok
)

echo [ERROR] JAVA_HOME tidak ditemukan. Install Android Studio atau set JAVA_HOME ke JDK 17+.
pause
exit /b 1

:java_ok
set "PATH=%JAVA_HOME%\bin;%PATH%"
echo [INFO] JAVA_HOME = %JAVA_HOME%

set "CLEAN_TASK="
if /I "%~1"=="clean" set "CLEAN_TASK=clean"

pushd "%ANDROID_DIR%"
echo [INFO] Menjalankan Gradle: %CLEAN_TASK% assembleRelease ...
if defined CLEAN_TASK (
    call gradlew.bat clean assembleRelease
) else (
    call gradlew.bat assembleRelease
)
set "BUILD_CODE=%ERRORLEVEL%"
popd

if not "%BUILD_CODE%"=="0" (
    echo.
    echo [GAGAL] Build APK release berhenti dengan kode %BUILD_CODE%.
    pause
    exit /b %BUILD_CODE%
)

set "OUT_DIR=%ANDROID_DIR%\app\build\outputs\apk\release"
set "APK_SIGNED=%OUT_DIR%\app-release.apk"
set "APK_UNSIGNED=%OUT_DIR%\app-release-unsigned.apk"

echo.
echo [SUKSES] Build selesai.
if exist "%APK_SIGNED%" (
    echo [OUTPUT] %APK_SIGNED%
    explorer /select,"%APK_SIGNED%"
) else if exist "%APK_UNSIGNED%" (
    echo [OUTPUT] %APK_UNSIGNED%
    echo [PERINGATAN] APK ini BELUM ditandatangani ^(unsigned^).
    echo              Android menolak install APK unsigned.
    echo              Tambahkan signingConfigs.release di android\app\build.gradle atau sign dengan apksigner.
    explorer /select,"%APK_UNSIGNED%"
) else (
    echo [INFO] Cek folder output: %OUT_DIR%
    if exist "%OUT_DIR%" explorer "%OUT_DIR%"
)

pause
exit /b 0
