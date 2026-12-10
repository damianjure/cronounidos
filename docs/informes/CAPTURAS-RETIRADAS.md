# Capturas retiradas del árbol

Para aligerar la carpeta del proyecto se quitó del árbol de trabajo la carpeta de capturas de abajo. Sigue completa en el historial de git; los informes que la citan conservan su texto.

| Carpeta | Retirada | Último commit que la tiene |
| --- | --- | --- |
| `docs/informes/relevamiento-ui-celular-2026-11-18/` (630 PNG, 2 JPG y su `README.md` con el índice) | 10/12/2026 | `f9ca5c4` |
| `docs/informes/pasada-android/` (260 PNG; queda su `INDICE.md`) | 10/12/2026 | `89b09f4` |
| `docs/auditoria-pantallas/evidencia/` (642 imágenes JPG y PNG; quedan sus `.md`, `.json`, `.jsonl` y `.txt`) | 10/12/2026 | `7b560a1` |

Para ver el índice o una captura:

```bash
git show f9ca5c4:docs/informes/relevamiento-ui-celular-2026-11-18/README.md
git show f9ca5c4:docs/informes/relevamiento-ui-celular-2026-11-18/01-ingresar-oscuro.png > /tmp/captura.png
git show 89b09f4:docs/informes/pasada-android/E1-001.png > /tmp/captura.png   # ejemplo; los nombres están en INDICE.md
```

Para recuperar una carpeta entera: `git checkout <commit> -- <carpeta>`, con el commit de la tabla.
