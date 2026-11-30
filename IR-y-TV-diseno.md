# Cómo darle control de TV a Mati

## Punto clave

El infrarrojo **no se crea por software**. Es luz infrarroja emitida por un LED; el PC y el celular necesitan hardware. Lo que sí se puede crear es el **puente de software** entre Mati y ese hardware.

Tu Infinix NOTE 50 Pro ya trae emisor IR en la parte superior. Eso abre una opción sin comprar nada.

## Opciones

| Opción | Hardware | Costo | Cómo lo maneja Mati | Dificultad |
|---|---|---|---|---|
| **Puente con el Infinix** | El IR del celular | $0 | Mati llama a una URL local; una app en el celular dispara el IR | Media |
| **Emisor USB IR** | Transceptor USB + WinLIRC/LIRC | ~US$10 | Mati envía el código NEC directo desde la PC | Media |
| **BroadLink RM4 Mini** | Caja WiFi con IR | ~US$25 | API local HTTP; aprende el código del mando original | Baja |
| **Solo WiFi** | Ninguno | $0 | Activar *Encender por Wi‑Fi* una vez con el mando; después Mati usa WoL + API webOS | Baja |

## Cómo sería el puente con el Infinix

```
Mati (PC)  --HTTP/WiFi-->  App en el Infinix  --IR-->  Tele Quantic webOS
```

1. Instalar en el celular una app que pueda recibir comandos por red y transmitir IR (por ejemplo MacroDroid + webhook, AnyMote con API local, o una app propia usando `ConsumerIrManager` de Android).
2. "Aprender" o cargar el código de *power* de la tele con el mando original.
3. Mati ejecuta `tv_control --accion power` y llama a `http://IP_DEL_CELU:PUERTO/power`.
4. El celular emite el IR y la tele enciende.

Ventajas: gratis, usa hardware que ya tenés.  
Desventajas: el celular debe estar cerca, despierto y en la misma WiFi.

## Cómo sería el emisor USB IR

```
Mati (PC)  --WinLIRC-->  Transceptor USB IR  --IR-->  Tele
```

1. Conectar el transceptor USB.
2. Instalar WinLIRC y capturar el código del mando original.
3. Mati ejecuta `irsend SEND_ONCE quantic KEY_POWER`.

Ventajas: estable, siempre listo, sin celular.  
Desventajas: hay que comprar el dispositivo e instalar un driver.

## Cómo sería BroadLink

```
Mati (PC)  --HTTP local-->  BroadLink RM4  --IR-->  Tele
```

1. Conectar el RM4 al mismo WiFi.
2. Aprender el código con la app del fabricante.
3. Mati llama a la API local del RM4.

Ventajas: muy confiable, sin drivers en la PC.  
Desventajas: costo.

## Recomendación

Para **probar hoy**: usar el mando original una vez y activar *Encender por Wi‑Fi* en webOS. Después Mati controla la tele por red, sin IR.

Para que **Mati encienda la tele desde apagada sin depender del mando**: conviene el puente con el Infinix (gratis) o, si querés algo fijo y estable, el emisor USB IR.

En todos los casos el tool de Mati será el mismo:

```
tv_control: encender | apagar | volumen | entrada | estado
```

Cambia solo el adaptador interno: `wifi`, `ir-phone`, `ir-usb` o `broadlink`.
