# Gestor de Inventario - Tienda

## Integrantes y Roles
- **[Orlando Roger Fernandez Flores]** - Product Owner
- **[Leonardo Favio Marzo Castro]** - Dev Backend A (Productos)
- **[Ivan Gabriel Tito Apaza]** - Dev Backend B (Auth + Ventas)

## Tecnologías
Node.js + Express (Backend) | Persistencia en memoria

## Regla de Negocio
El stock nunca queda negativo. Una venta con varios productos es atómica: si un item no tiene stock suficiente, la venta completa se cancela y no se descuenta nada.