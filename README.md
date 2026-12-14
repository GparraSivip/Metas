# Seguimiento de actividades 2026

Informe web para consultar la meta 2026 y la ejecución mensual por líder, departamento y actividad. Conserva la paleta azul y la organización visual del informe de coberturas.

## Publicación

El repositorio es `https://github.com/GparraSivip/Metas`. Para activar GitHub Pages, en el repositorio abre **Settings → Pages**, elige **Deploy from a branch**, selecciona `main` y la carpeta `/(root)`. Una vez publicado, el informe estará en `https://gparrasivip.github.io/Metas/`.

## Abrir el informe

Desde esta carpeta ejecuta `npm run servir` y abre `http://localhost:8000`. Se requiere servirlo por HTTP para que el navegador pueda cargar el archivo JSON.

## Actualización mensual

El origen es `../actividadesLideres.xlsx`, hoja `base`. Cada mes, incorpora allí las ejecuciones mensuales y guarda el Excel. Desde la carpeta `actividades-dashboard`:

1. Instala las dependencias una sola vez: `npm install`.
2. Regenera los datos del informe: `npm run actualizar`.
3. Publica el archivo actualizado `data/actividades.json` en la rama `main`.
4. GitHub Pages publica los cambios; recarga el sitio para ver los nuevos datos.

El corte se determina automáticamente con el último mes que tenga ejecución reportada. Si el último mes tuvo ejecución cero, puedes especificarlo manualmente; por ejemplo: `npm run actualizar -- --corte diciembre`. Se aceptan los nombres completos de los meses en español.

Los valores totales combinan actividades que pueden tener unidades distintas; el indicador de avance promedio compara cada registro con su propia meta, sin mezclar unidades.
