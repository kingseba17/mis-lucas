# Guía: Apple Pay → Mis Lucas con Atajos

Al pagar con Apple Pay, el iPhone abre Mis Lucas con el **monto**, el **comercio** y la **tarjeta** listos. Tú solo eliges la categoría y tocas Guardar.

> 🔒 Los datos van después del `#` del link. El navegador **no los envía a ningún servidor** (tampoco a GitHub): quedan solo en tu iPhone. La app los borra de la dirección apenas los lee.

Esta guía también está dentro de la app: **Ajustes → Apple Pay → Ver guía paso a paso**. Ahí aparece tu link real listo para copiar.

---

## 1. Crear la automatización

1. Abre la app **Atajos** y toca la pestaña **Automatización** (abajo).
2. Toca **+** (o **Nueva automatización**) y elige **Transacción** (el ícono de Wallet).
3. En **Tarjeta**, toca **Elegir** y marca tus tarjetas. Deja categorías y comerciantes en "Cualquiera" y el disparador en **Al tocar**.
4. Marca **Ejecutar inmediatamente** (no "tras confirmar"). Toca **Siguiente**.
5. Toca **Nuevo atajo en blanco**.

## 2. Dejar el monto como número

Wallet entrega el monto con símbolo, por ejemplo "$12.990". Hay que dejarlo como `12990`.

6. Agrega la acción **Reemplazar texto**. En el texto, elige la variable **Entrada del atajo**, tócala y elige la propiedad **Importe** (puede llamarse "Monto").
   - Buscar: `[,.]\d{1,2}$`
   - Reemplazar con: *(vacío)*
   - Activa **Expresión regular**.
   - Esto quita centavos si vienen ("12.990,00" → "12.990").
7. Agrega otra **Reemplazar texto** sobre el resultado anterior (**Texto reemplazado**).
   - Buscar: `[^0-9]`
   - Reemplazar con: *(vacío)*
   - **Expresión regular** activada.
   - Esto quita "$", puntos y espacios: queda `12990`.

## 3. Comercio y tarjeta

8. Agrega **Codificar URL** con **Entrada del atajo** → propiedad **Comerciante**.
9. Agrega otra **Codificar URL** con **Entrada del atajo** → propiedad **Tarjeta o pase**.

"Codificar URL" cambia espacios y tildes por códigos que un link sí acepta.

## 4. Armar el link

10. Agrega la acción **Texto** y escribe (las variables se insertan desde la barra sobre el teclado):

```
https://TU-USUARIO.github.io/mis-lucas/#nuevo?monto=[Texto reemplazado]&comercio=[URL codificada]&tarjeta=[URL codificada]
```

Hay dos "URL codificada". Para elegir la correcta, mantén presionado donde va la variable → **Seleccionar variable** → toca el resultado del paso 8 (comercio) y después el del paso 9 (tarjeta).

## 5. El último paso: elige A o B

**A) Abrir directo (lo más rápido)**

11. Agrega **Abrir URL** con la variable **Texto**. Toca **Listo**.

> ⚠️ "Abrir URL" abre **Safari**. El iPhone guarda los datos de Safari **separados** de los de la app instalada en la pantalla de inicio. Si al probar el gasto no aparece en tu app instalada, usa Mis Lucas siempre desde Safari (en una pestaña o como favorito) **o** usa el camino B.

**B) Copiar y pegar (si usas la app instalada)**

11. En vez de "Abrir URL", agrega **Copiar al portapapeles** con la variable **Texto**.
12. Agrega **Mostrar notificación** con el texto "💸 Gasto copiado: abre Mis Lucas y toca Pegar".
13. Después de pagar, abre Mis Lucas y toca **📋 Pegar** (arriba en Agregar, o en Revisar). Cuando el iPhone muestre el globo **Pegar**, tócalo.

## 6. Probar

- Paga algo chico con Apple Pay. Deberías ver el formulario con el monto y el comercio. Elige la categoría y toca **Guardar**.
- Si no terminas, el gasto queda guardado en **Revisar** para completarlo después.
- La app aprende: la próxima vez que pagues en el mismo comercio, la categoría ya viene elegida.
- Sin pagar nada: **Ajustes → Apple Pay → Probar con un gasto de prueba**.

## Si algo falla

| Problema | Qué hacer |
|---|---|
| No pasa nada al pagar | Ajustes del iPhone → **Datos móviles** → baja hasta **Wallet** y actívalo (también **Atajos**). Wallet necesita internet para avisar el pago. Revisa que la automatización esté activada y en "Ejecutar inmediatamente". |
| Pagué con la tarjeta física | La automatización solo funciona con Apple Pay (iPhone o Apple Watch). A veces tarda unos segundos. |
| El iPhone pregunta si permitir abrir el link | Toca **Permitir siempre**. |
| El monto sale raro (por ejemplo 1299000) | Revisa que en los pasos 6 y 7 esté activada "Expresión regular". |
| El comercio llega vacío | Algunos bancos no lo envían. El gasto se guarda igual y eliges la categoría a mano. |
| Se abre Safari y el gasto no está en mi app | Es la separación de datos del iPhone. Mira el paso 5. |
| Mi tarjeta de débito queda como crédito | Cámbiala una vez al guardar. La app aprende qué es cada tarjeta. |
