# Ambrogio (ZCS)

Controla tus robots cortacésped Ambrogio (ZCS) desde Gladys, a través de la nube ZCS.

## Instalación

1. En Gladys, abre **Integraciones** y luego la tienda de integraciones externas.
2. Busca **Ambrogio (ZCS)** y haz clic en **Instalar**.
3. Espera a que arranque el contenedor: la integración aparece en la lista.

## Configuración

Abre la pestaña **Configuración** e indica:

- **Clave de cliente ZCS** y **Token de la aplicación**: las credenciales de tu cuenta de la nube ZCS (el servicio de las apps Connect de Ambrogio / Techline / Wiper);
- **IMEI de los cortacéspedes**: el IMEI del módulo Connect de cada cortacésped, separados por comas;
- **Intervalo de actualización**: con qué frecuencia se leen los cortacéspedes (mínimo 60 s, 300 s por defecto).

**Probar la nube ZCS** comprueba las credenciales. La integración funciona solo a través de la nube: no existe conexión local.

## Uso

Abre la pestaña Descubrimiento: se ofrece un dispositivo por IMEI. Cada cortacésped tiene tres funciones: **Corte** (interruptor: encendido inicia el corte, apagado lo envía a la estación), **Estado** (charge, work, pause, fail...) y **Código de error** (`0` si no hay). Un cortacésped en reposo se despierta por SMS antes de un comando; puede tardar un par de minutos. El botón **Despertar un cortacésped** de la pestaña Configuración lo hace a demanda.

## Escenas y paneles

**Disparadores**: _Estado del cortacésped modificado_ (filtro por cortacésped y nuevo estado), _Error del cortacésped_ (nuevo código de error) y _Cortacésped sin conexión_. La primera lectura tras un arranque solo fija una referencia y no dispara nada.

**Acciones**: _Enviar un comando a un cortacésped_ (cortar ahora, volver a la estación, cortar el borde, despertar; salida `sent`) y _Actualizar un cortacésped_ (salidas `state`, `error_code`, `connected`).

**Widget**: _Cortacésped_ muestra el interruptor de corte en vivo, el estado, la conexión, el código de error y la posición, con los botones _Cortar ahora_ y _Volver a la estación_. Elige el cortacésped en los ajustes del widget (el primero por defecto).

## Ayuda

¿Una pregunta o un problema? Pregunta en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abre un issue en el [repositorio de GitHub](https://github.com/gboulvin/gladys-ambrogio-zcs/issues).
