# Mis Lucas 💸

App personal para registrar gastos en segundos y ver en qué se va la plata. Pesos chilenos, pensada para iPhone.

- **Privada:** los datos viven solo en tu dispositivo (IndexedDB). Este repositorio tiene solo el código; ningún gasto se sube a GitHub. La app no usa analytics ni servicios externos.
- **Funciona sin internet** (service worker) y se instala en la pantalla de inicio.
- **Captura con Apple Pay** usando Atajos: ver [GUIA-ATAJOS.md](GUIA-ATAJOS.md).

## Desarrollo

```bash
node tools/servidor.mjs   # abre http://localhost:5173
node --test tests/        # corre los tests
```

Sin dependencias: HTML, CSS y JavaScript puro.
