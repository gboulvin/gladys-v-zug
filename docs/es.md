# V-ZUG

Electrodomésticos V-ZUG: estado, programa en curso y tiempo restante, en local

## Instalación

1. En Gladys, abra **Integraciones** y después la tienda de integraciones externas.
2. Busque **V-ZUG** y pulse **Instalar**.
3. Espere a que arranque el contenedor: la integración aparece en la lista.

## Configuración

Abra la pestaña **Configuración** y rellene **Direcciones de los aparatos**: las direcciones IP locales (o nombres de host) de sus aparatos V-ZUG, separadas por comas (las verá en la app V-ZUG-Home o en su router; es mejor una dirección fija). Pulse **Probar la conexión**: indica cuántos aparatos han respondido. La integración habla directamente con los aparatos en su red (API local): sin cuenta ni nube. Después abra la pestaña Descubrimiento y añada los aparatos encontrados.

## Dispositivos

Cada aparato crea un dispositivo con: **En marcha** (on/off), **Estado** (`running` o `standby`), **Programa en curso** y **Tiempo restante** (segundos). Se leen cada **Intervalo de actualización** segundos (5 minutos por defecto, un minuto como mínimo).

## Escenas y paneles

- **Disparadores**: _Programa iniciado_, _Programa terminado_ y _Aparato inaccesible_, con filtro por aparato y las variables `device_name` y `program`.
- **Acción**: _Actualizar un aparato_ lo lee de inmediato y devuelve `reachable`, `state`, `program` y `remaining_seconds`.
- **Widget**: _Aparatos V-ZUG_ muestra el estado, el programa y el tiempo restante de cada aparato, con un botón Actualizar.

## Límites

Los aparatos son de solo lectura (sin arranque remoto). Las respuestas de la API local varían según el modelo y el firmware: si un aparato no se encuentra o no muestra programa, abra una issue con los registros de la integración.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad de Gladys](https://community.gladysassistant.com) o abra una issue en el [repositorio de GitHub](https://github.com/gboulvin/gladys-v-zug/issues).
