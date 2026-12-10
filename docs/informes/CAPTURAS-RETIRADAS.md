# Capturas retiradas del árbol

Para aligerar la carpeta del proyecto se quitó del árbol de trabajo la carpeta de capturas de abajo. Sigue completa en el historial de git; los informes que la citan conservan su texto.

| Carpeta | Retirada | Último commit que la tiene |
| --- | --- | --- |
| `docs/informes/relevamiento-ui-celular-2026-11-18/` (630 PNG, 2 JPG y su `README.md` con el índice) | 10/12/2026 | `f9ca5c4` |

Para ver el índice o una captura:

```bash
git show f9ca5c4:docs/informes/relevamiento-ui-celular-2026-11-18/README.md
git show f9ca5c4:docs/informes/relevamiento-ui-celular-2026-11-18/01-ingresar-oscuro.png > /tmp/captura.png
```

Para recuperar la carpeta entera: `git checkout f9ca5c4 -- docs/informes/relevamiento-ui-celular-2026-11-18`.
