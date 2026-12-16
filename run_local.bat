@echo off
cd /d "%~dp0"
echo ==================================================
echo    Lancement de Protocole Hydra en local...
echo ==================================================
echo.

:: Verifier si les modules Node sont installes, sinon les installer
IF NOT EXIST "node_modules\" (
    echo [Installation] Les dependances ne sont pas installees. Execution de npm install...
    call npm install
)

:: Verifier si le fichier .env.local existe (optionnel : mode degrade/hors-ligne sinon)
IF NOT EXIST ".env.local" (
    echo.
    echo [AVERTISSEMENT] Le fichier .env.local n'existe pas.
    echo L'application va demarrer en mode degrade / hors-ligne :
    echo  - Les niveaux 1 a 12 fonctionnent normalement.
    echo  - Le niveau 13 utilisera le mode secours / schema sobre local sans IA.
    echo  - Le mode enseignant utilise le code par defaut ^(dev123^) si DEV_PASSWORD est absent.
    echo.
    echo Pour activer l'evaluation IA Gemini, creez .env.local avec :
    echo    GEMINI_API_KEY=votre_cle_ici
    echo    DEV_PASSWORD=votre_mot_de_passe_enseignant
    echo.
)

echo [Demarrage] Lancement du serveur de developpement...
echo Le navigateur va s'ouvrir automatiquement dans quelques secondes...

:: Ouvrir le navigateur apres un court delai (3 secondes)
start /b cmd /c "timeout /t 3 /nobreak >nul && start http://localhost:3000"

:: Lancer le serveur Express + Vite
call npm run dev
if %ERRORLEVEL% NEQ 0 (
    echo.
    echo [ERREUR] Le serveur s'est arrete avec le code %ERRORLEVEL%.
    pause
)

