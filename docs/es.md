# OMIE

Precios de electricidad OMIE España-Portugal: precio actual, mín/máx y precio de mañana.

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **OMIE** y haga clic en **Instalar**.
3. Espere a que arranque el contenedor: la integración aparece en la lista.

## Configuración

- **Zona de precios**: España o Portugal (los precios difieren cuando la interconexión está saturada).
- **Intervalo de actualización**: frecuencia de lectura del precio (mínimo un minuto, 60 s por defecto).
- Botón **Probar la conexión con OMIE**: lee el precio actual para comprobar que el servicio responde.

Los precios proceden de los ficheros públicos del mercado diario de OMIE: sin cuenta ni clave de API. El servicio funciona solo en la nube y afecta a España y Portugal.

## Uso

Descubra el dispositivo **OMIE electricity price** en Gladys. Sus funciones, todas en €/kWh: precio actual, precio del periodo siguiente, precio más bajo, más alto y medio de hoy, y precio más bajo y más alto de mañana (disponibles cuando OMIE los publica, hacia las 13:00 hora de Madrid). El historial se conserva para los gráficos.

### Escenas y paneles

- Disparador **Nuevo periodo de precio**: se emite al empezar cada periodo (cada 15 o 60 minutos). Filtro por nivel de precio (el más barato del día, por debajo de la media, por encima de la media, el más caro del día); variables: precio, precio siguiente, precio más bajo y más alto del día.
- Disparador **Precios de mañana publicados**: se emite cuando OMIE publica el día siguiente; variables: precio más bajo, más alto y medio.
- Acción de escena **Actualizar precios de OMIE**: descarga de nuevo los precios; salidas: precio actual, más bajo, más alto y medio, nivel, precios de mañana disponibles.
- Widget del panel **Precios OMIE**: precio actual, nivel, periodos más baratos y caros, rango de mañana, gráfico de precios y un botón para actualizar.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abra una incidencia en el [repositorio de GitHub](https://github.com/gboulvin/gladys-omie/issues).
