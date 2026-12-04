senhas e emails 
Scuderia Ferrari: usuário ferrari | senha 123

Red Bull Racing: usuário redbull | senha 123

Mercedes-AMG Petronas: usuário mercedes | senha 123

McLaren F1 Team: usuário mclaren | senha 123

Aston Martin F1: usuário astonmartin | senha 123

para rodar
node server.js

atualizar/comit
$git = "$env:USERPROFILE\PortableGit\cmd\git.exe"
function gpush([string]$msg = "Atualiza codigo F1 TrackPass") {
    & $git add .
    & $git commit -m $msg
    & $git push origin main
}
