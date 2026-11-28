# Impeccable en ShowtimeProp

Copia de [pbakaus/impeccable](https://github.com/pbakaus/impeccable) (Apache-2.0, ver LICENSE y
NOTICE.md), versión del skill **4.12.0** (tag `skill-v4.12.0`, commit `e8bb443` del 27-nov-2026),
motor **0.1.32**. Instalada el 22-nov-2026 (4.10.0) y actualizada el 28-nov-2026.

Cambios respecto del original:

- **Sin hooks automáticos:** no se copiaron `.claude/settings.json` ni `.codex/hooks.json`, y
  `.impeccable/config.json` registra `"hook": {"enabled": false}` (escrito con
  `impeccable hooks off`, que no instala nada). El detector se corre a mano cuando hace falta.
- **Modo en vivo deshabilitado:** se quitaron `scripts/live-browser*.js`,
  `scripts/modern-screenshot.umd.js`, `reference/live.md` y `reference/generate.md`, y en `SKILL.md`
  los comandos `live` y `generate` dicen «DESHABILITADO». El modo en vivo puede lanzar `codex` o
  `claude` sin permisos. No usarlo.
- **Sin el subagente `impeccable-manual-edit-applier`** (sólo sirve para el modo en vivo).
- **Telemetría apagada** para todo el proyecto en `.impeccable/config.json` (`"telemetry": false`)
  y también a nivel usuario en `~/.impeccable/config.json` del servidor.
- **Sin cuenta de impeccable.style:** no iniciar sesión (`impeccable login`, `connect`, `mcp`).
  Desde la 4.12.0 los uploads (críticas, capturas, Foundations) exigen sesión iniciada y además
  activar cada tipo a mano; con la telemetría apagada tampoco salen.

Qué sale a la red en el uso normal (`context`, `detect`, `critique`): un GET a
`https://impeccable.style/api/version` para avisar si hay versión nueva. Nada del proyecto.

## Motor

La primera vez que un comando necesita el motor, el lanzador lo descarga de GitHub
(`releases/download/engine-v<versión>/`) y lo verifica contra `scripts/engine-checksums.txt`.
Queda en `~/.impeccable/bin/<versión>/`. Donde corre Codex (que no puede escribir en
`/root/.impeccable`) se copia como `scripts/bin/linux-x64/impeccable`, que está en `.gitignore`;
ese binario hermano **no** se re-verifica, así que copiarlo sólo desde el caché verificado.
0.1.32 linux-x64: `739c719e…6a6913`, coincide con el archivo de sumas y con el digest de GitHub.

## Cómo actualizar

No usar `npx impeccable update`: reescribe estos archivos y vuelve a instalar hooks y modo en vivo.
1. Clonar el repo en una carpeta temporal y comparar el tag nuevo contra el instalado
   (`.claude/skills/impeccable`, `.agents/skills/impeccable`, `.claude/agents`).
2. Revisar en `crates/` los cambios de red (telemetría, uploads, cuenta, `connect`, hooks).
3. Copiar con las mismas exclusiones y reponer las dos filas «DESHABILITADO» del `SKILL.md`.
4. Bajar el motor con el lanzador nuevo y comparar el sha256 con el digest del release.
