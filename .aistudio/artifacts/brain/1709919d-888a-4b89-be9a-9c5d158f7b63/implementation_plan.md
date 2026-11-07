# Remaster Visual 16-Bits: Paredes, Cajas, Enemigos y Colapso de Mapa

Plan integral para dotar a Bomberman Roguelike de una estética pixel art de 16 bits en muros y cajas destructibles, restaurar y potenciar las skins y habilidades activas de los enemigos contra el jugador, calibrar el impacto letal y reubicación con inmunidad ante el colapso perimetral, y garantizar el encuadre completo de la arena sin recortes.

---

### Decisiones Críticas y Resumen de Alcance

> [!IMPORTANT]
> Este plan unifica el rediseño estético y las correcciones de mecánicas críticas solicitadas:
> 1. **Paredes y Cajas Pixel Art 16-Bits**: Generación procedural detallada de texturas con biseles, vetas de madera, refuerzos de hierro, remaches y relieve de ladrillos según cada bioma.
> 2. **Renderizado de Enemigos y Poderes Hostiles**: Reparación del pipeline visual de los enemigos para que sus skins resalten con siluetas y contrastes de 16 bits, restaurando sus habilidades activas contra el jugador (embestidas, saltos, estelas y manipulación de bombas).
> 3. **Impacto de Paredes que Caen (Colapso)**: Eliminación instantánea de cualquier entidad sobre la que caiga una pared. Si golpea al jugador, inflige daño (1 corazón), activa invencibilidad temporal (iframes) y lo traslada de inmediato al santuario central 5x5 para evitar quedar atrapado dentro de una pared sólida.
> 4. **Abarcamiento Total del Mapa**: Ajuste de la resolución interna del canvas al tamaño completo de la cuadrícula (15x15 / 720px) y eliminación del estrangulamiento CSS en contenedores para que el juego aproveche la pantalla de tablets y escritorios.

---

## 1. Visión General del Proyecto

- **Objetivo**: Elevar la calidad visual del juego a un estándar auténtico de 16 bits (SNES / Neo Geo / Arcade Clásico), donde cada bloque y personaje tenga textura, volumen y legibilidad instantánea, mientras se garantiza una jugabilidad justa y dinámica en el colapso perimetral.
- **Público Objetivo**: Jugadores de roguelikes arcade retro que buscan partidas tácticas, estéticamente atractivas y sin frustraciones por bugs de colisión o enemigos invisibles.
- **Beneficio Clave**: La arena es 100% visible sin barras de corte; los muros indestructibles y las cajas de madera tienen volumen e identidad; los enemigos presentan amenazas claras con advertencias visuales; y el colapso castiga con daño y reubicación segura en lugar de muertes injustas por asfixia.

---

## 2. Experiencia de Usuario y Diseño Visual (16-Bits)

### A. Paredes Indestructibles (Walls / Pilares de Acero y Piedra)
- **Bloque Exterior y Pilares Fijos (48x48 px)**:
  - Bisel superior iluminado de 3px y sombra inferior profunda de 4px para generar relieve tridimensional ortogonal.
  - Textura de piedra sillar o placas de acero reforzado con remaches oscuros en las 4 esquinas.
  - Variaciones según el bioma activo:
    - *Invierno*: Mampostería de granito ártico con escarcha cristalina y bordes de nieve compacta.
    - *Clásico / Mazmorra*: Bloques de piedra tallada con juntas oscuras y musgo procedural.
    - *Infierno*: Basalto oscuro con grietas de magma brillante que emiten un leve resplandor.
    - *Subterráneo*: Piedra de cueva con incrustaciones de amatista / cristales luminosos.

### B. Cajas Destructibles (Blocks / Cajas de Madera y Contenedores)
- **Cajas de Madera Clásicas de 16 Bits**:
  - Tablones horizontales con líneas de separación nítidas y vetas de madera estilizadas.
  - Refuerzo en "X" o bandas metálicas remachadas en los bordes.
  - Efecto de volumen: cara superior ligeramente más clara (iluminación cenital) y cara inferior en penumbra.
  - Partículas de destrucción personalizadas: astillas de madera y polvo de aserrín al explotar con bombas.

### C. Rediseño y Restauración de Enemigos (Skins & Siluetas)
- **Contorno y Silueta de Alto Contraste**: Borde oscuro exterior de 2px para que los enemigos nunca se fundan con el piso de nieve, pasto o roca.
- **Rastreros (Rojos / Depredadores Terrestres)**: Cuerpo esférico expresivo con ojos desafiantes y cejas marcadas, sombra animada y paso rítmico.
- **Voladores (Fantasmas / Demonios Alados)**: Movimiento ondulante vertical, cola espectral dividida, aleteo o halo brillante que indica que sobrevuelan bloques.
- **Especiales (Criaturas Élite)**: Detalles metálicos, antenas o púas defensivas, pupilas luminosas y auras sutiles.
- **Visibilidad Garantizada**: Corrección del cálculo de renderizado y viewport para que ningún enemigo quede oculto fuera de los límites de la pantalla.

---

## 3. Mecánicas Hostiles y Daño por Colapso

### A. Restauración y Reactivación de Poderes Enemigos
- **Embestida de Carga (Jabalí / Rastrero Agresivo)**: Línea de advertencia punteada (telegrafiado de 600ms) antes de acelerar en línea recta hacia la posición del jugador.
- **Salto Evasivo (Rana / Rastrero Ágil)**: Capacidad de saltar por encima de una bomba colocada si está en su celda adyacente.
- **Caparazón Protector (Cangrejo / Rastrero Acorazado)**: La primera explosión solo quiebra su coraza externa; requiere una segunda bomba para ser eliminado.
- **Estela Resbaladiza / Congelante (Lobo de Hielo)**: Deja una breve huella en las baldosas que ralentiza levemente al jugador al pisarla.

### B. Letalidad y Daño de Paredes que Caen (Map Collapse)
- **Aplastamiento Instantáneo**:
  - Cualquier enemigo, bloque destructible, power-up o bomba ubicado en la casilla donde cae un pilar es destruido de inmediato con partículas de impacto masivo y texto flotante `"¡APLASTADO!"`.
- **Efecto de Daño y Salvaguarda del Jugador**:
  - Si el bloque cae sobre la casilla del jugador:
    1. Se descuenta **1 corazón / punto de vida**.
    2. Se activan **2 segundos de inmunidad total (iframes)** con parpadeo visual.
    3. Se aplica un impulso / traslación segura hacia el santuario central (área segura de 5x5 casillas).
    4. Nunca queda incrustado dentro del pilar sólido recién formado.

---

## 4. Arquitectura del Sistema y Flujo de Renderizado

```
┌─────────────────────────────────────────────────────────────────┐
│                 BOMBERMAN CANVAS ENGINE (720x720)               │
└────────────────────────────────┬────────────────────────────────┘
                                 │
         ┌───────────────────────┴───────────────────────┐
         ▼                                               ▼
┌─────────────────────────────────┐   ┌─────────────────────────────────┐
│     TERRAIN CACHE (16-BITS)     │   │      ENTITY RENDER PIPELINE     │
├─────────────────────────────────┤   ├─────────────────────────────────┤
│ • drawBiomeWall16Bit()          │   │ • drawEnemy16BitSprite()        │
│   - Biseles, juntas y remaches  │   │   - Silueta & contorno oscuro   │
│ • drawBiomeBlock16Bit()         │   │   - Ojos direccionales & gestos │
│   - Tablones X, vetas y clavos  │   │ • drawTelegraphAuras()          │
│ • drawFloorBiome()              │   │   - Líneas de carga & alertas   │
└────────────────┬────────────────┘   └────────────────┬────────────────┘
                 │                                     │
                 └───────────────────┬─────────────────┘
                                     ▼
                      ┌─────────────────────────────┐
                      │    MAP COLLAPSE MANAGER     │
                      ├─────────────────────────────┤
                      │ • Instakill enemigos/cajas  │
                      │ • Daño a jugador (-1 HP)    │
                      │ • Iframes + Escape al centro│
                      └─────────────────────────────┘
```

---

## 5. Plan de Ejecución por Fases

### Fase 1: Envolvente de Pantalla y Resolución Completa del Mapa
- Ajustar `#gameCanvas` para renderizar nativamente a la resolución completa del mapa (720x720 para 15x15), asegurando que todas las casillas desde (0,0) hasta (14,14) estén dentro del viewport sin recorte.
- Modificar `#app-wrapper` y `#root` para eliminar restricciones rígidas (`max-width: 540px` y `width: 280px` por auto-shrink), permitiendo que la arena escale de forma óptima en tablets y pantallas táctiles.

### Fase 2: Módulos de Dibujo 16-Bits para Muros y Cajas
- Crear `drawBiomeWall16Bit()`: Generador procedural de baldosas de piedra tallada y acero remachado de 16 bits adaptado al bioma activo.
- Crear `drawBiomeBlock16Bit()`: Renderizado de cajas de embalaje con tablones de madera, refuerzo en aspa y clavos de hierro.
- Invalidar y regenerar el caché del terreno (`buildTerrainCacheV317`) con los nuevos acabados de alta definición pixelada.

### Fase 3: Renderizado y Silueta de Enemigos
- Reemplazar el dibujo de círculos básicos por sprites procedimentales de 16 bits con contorno nítido, sombreado y rasgos animados.
- Asegurar que la referencia de contexto (`ctx`) y perfiles de skin no dependan de llamadas rotas o variables no definidas.

### Fase 4: Habilidades Hostiles y Telegrafiado
- Verificar y reconectar los controladores de habilidades en `installRastreroAbilitiesV630`: carga en línea recta, salto de obstáculos y coraza.
- Dibujar advertencias visuales de suelo y auras de telegrafiado antes de la activación de cada ataque.

### Fase 5: Impacto y Salvamento por Colapso de Mapa
- Asegurar la eliminación inmediata de enemigos y bloques cuando un pilar impacta el suelo.
- Implementar la mecánica de daño (-1 HP), activación de frames de invencibilidad y empuje / traslación al santuario central cuando el pilar cae sobre el jugador.

---

## 6. Verificación y Criterios de Aceptación

1. **Inspección Visual 16-Bits**: Las paredes y cajas presentan volumen, sombreado y texturas de alta calidad retro sin romper el estilo Bomberman.
2. **Cobertura Completa del Mapa**: Toda la arena (incluyendo los muros perimetrales completos y las 4 esquinas) es visible en el canvas sin scroll forzado ni recortes.
3. **Visibilidad de Enemigos**: Los enemigos se reconocen a simple vista en cualquier bioma gracias a su contorno y paleta contrastada.
4. **Respuesta ante el Colapso**: Los pilares aplastan cajas y enemigos al tocar el piso; el jugador recibe 1 punto de daño, entra en invulnerabilidad temporal y es desplazado a una baldosa segura en el centro.
5. **Estabilidad Técnica**: Cero errores de sintaxis o runtime, compilación limpia con `compile_applet` y ejecución de tests automatizados con `node:test`.
