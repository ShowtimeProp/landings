# Impeccable en ShowtimeProp

Copia de [pbakaus/impeccable](https://github.com/pbakaus/impeccable) (Apache-2.0, ver LICENSE y
NOTICE.md), versión del skill 4.10.0, commit `b49177d` del 18-nov-2026. Instalada el 22-nov-2026.

Cambios respecto del original:

- **Sin hooks automáticos:** no se copiaron `.claude/settings.json` ni `.codex/hooks.json`. El
  detector se corre a mano cuando hace falta.
- **Modo en vivo deshabilitado:** se quitaron `scripts/live-browser*.js`,
  `scripts/modern-screenshot.umd.js`, `reference/live.md` y `reference/generate.md`, y en `SKILL.md`
  los comandos `live` y `generate` dicen «DESHABILITADO». El modo en vivo puede lanzar `codex` o
  `claude` sin permisos. No usarlo.
- **Sin el subagente `impeccable-manual-edit-applier`** (sólo sirve para el modo en vivo).
- **Telemetría apagada** para todo el proyecto en `.impeccable/config.json` (`"telemetry": false`).

La primera vez que un comando necesita el motor, el lanzador descarga el binario de GitHub y lo
verifica contra `scripts/engine-checksums.txt`. Queda en `scripts/bin/`, que está en `.gitignore`.
