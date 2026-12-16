# Redesign experimental "o registro" (só local)

Branch `redesign-estudio`. Nada aqui foi publicado na VPS nem mexe em banco de produção.

## Rodar a prévia
```
open -a Docker
cd ~/DevPulse-redesign
docker compose -p reflogredesign up -d postgres redis      # Postgres :26772, Redis :41356
cd packages/api
pnpm exec prisma migrate deploy
pnpm exec tsx prisma/seed-preview.ts                       # usuário demo "danielmoliari" (só aceita DB/Redis locais)
pnpm build && node dist/main                               # API em :17642
cd ../web && pnpm build && pnpm exec next start --port 38929   # web em :38929
cd ../api && pnpm exec tsx prisma/preview-login.ts         # login de prévia em :17643 (só localhost)
```
- Dashboard logado: abra http://localhost:17643 (entra e redireciona para http://localhost:38929/dashboard)
- Sem login: http://localhost:38929/ , /u/danielmoliari , /r/DanielMoliari/reflog
- Cartão SVG: http://localhost:17642/api/v1/card/danielmoliari
- Imagem OG: http://localhost:38929/u/danielmoliari/opengraph-image

## Capturas
`CHROME=<chrome-headless-shell> node docs/redesign/shoot.mjs docs/redesign/depois [filtro]`
Pastas `antes/` (main) e `depois/` (redesign), desktop 1440x900 e celular 390x844, mais `console.json`.
