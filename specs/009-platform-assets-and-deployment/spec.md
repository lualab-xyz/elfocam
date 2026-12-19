# FEAT-0009 — Plataforma, recursos y despliegue

**Checklist:** [tasks.md](./tasks.md)

## Propósito

La aplicación se ejecuta íntegramente en el navegador y se despliega como sitio estático bajo una ruta base configurable. Esta especificación cubre el catálogo de sprites y props, la carga local de recursos, el motor compartido entre modos, la ruta pública con proxy de CodePods y el build estático.

## Requisitos

### 1. Paquete gráfico y catálogo de props

- **FEAT-0009:REQ-1.1** — El paquete gráfico debe contener 51 PNG transparentes: 18 poses de elfos (9 chico y 9 chica), 4 primeros planos (2 chico y 2 chica) y 29 props con variantes. Las hojas originales se conservan en `art/source/` y el inventario reproducible en `art/manifest.json`.
- **FEAT-0009:REQ-1.2** — Cada recorte conserva transparencia, orientación y proporciones, sin bordes de cuadrícula ni elementos de celdas vecinas.
- **FEAT-0009:REQ-1.3** — Los PNG están recortados a su contenido útil y optimizados para su tamaño máximo de renderizado en 1280 × 720, sin deformación.
- **FEAT-0009:REQ-1.4** — El catálogo usa nombres reales de objeto y variantes `v2`, `v3`, etc. Los props son Guirnalda de luces navideñas, Calcetín navideño, Gorro de Papá Noel, Galleta de jengibre, Bola de Navidad, Rollo de papel de regalo, Cascabel dorado, Zapatilla navideña, Piña navideña y Caja de regalo; la Bola de nieve se usa en dado y juego.
- **FEAT-0009:REQ-1.5** — Las variantes de props se respetan en todos los modos: los props con variantes dibujan el sprite elegido (`prop-05-v5`, `prop-02-v3`, etc., nunca el sprite base cuando la variante no es cero) en juego, captura y renderizado de vídeo; la bola de nieve usa `prop-globe.png` con variante 0. Los planes de vídeo incluyen la bola de nieve y mantienen variantes enteras, dentro de rango y reproducibles con la misma semilla.

### 2. Carga local, motor compartido y recursos

- **FEAT-0009:REQ-2.1** — El motor carga localmente poses, primeros planos y objetos, y resuelve sus rutas mediante la base pública configurada.
- **FEAT-0009:REQ-2.2** — La creación automática y el sandbox comparten el modelo de acciones, el renderizador de sprites y los recursos de audio.

### 3. Base pública, despliegue y build estático

- **FEAT-0009:REQ-3.1** — Cuando `VITE_BASE_PATH` defina una subruta, módulos, sprites, escenas, audio y favicon deben usarla. En desarrollo, el mapeo de CodePods desde la subruta pública a `/` debe responder sin bucles de redirección, incluidos los WebSockets de HMR, tanto con la URL prefijada como sin prefijo.
- **FEAT-0009:REQ-3.2** — La aplicación debe compilarse como sitio estático sin backend para fotos, generación o descarga.

## Fuera de alcance

- No incluye backend, base de datos ni servicios de procesado remoto.
- No sirve recursos gráficos o sonoros desde CDN propias ni de terceros en producción.
- No contempla despliegue en contenedores o infraestructura gestionada por la app.
