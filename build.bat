call npx quasar build -m pwa 
:: npx quasar build -m spa
echo copy to dist folder in local machine

set DIST_FOLDER=..\kikoeru-express\dist\src\public
rmdir /s /q %DIST_FOLDER%
mkdir %DIST_FOLDER%

echo copy dist to kikoeru-express
robocopy .\dist\pwa\ %DIST_FOLDER% /E
:: cp .\dist\spa\*.* %DIST_FOLDER%
echo copy finished
