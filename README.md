# Gestor de Inventario - Tienda

## Integrantes y Roles
- **[Orlando Roger Fernandez Flores]** - Product Owner
- **[Leonardo Favio Marzo Castro]** - Dev Backend A (Productos)
- **[Ivan Gabriel Tito Apaza]** - Dev Backend B (Auth + Ventas)

## Backend - Gestor de Inventario

API RESTful desarrollada con Node.js y Express para el sistema de Gestión de Inventario. Aquí reside el núcleo de la lógica de negocio, la seguridad de la aplicación y la comunicación directa con la base de datos PostgreSQL.

##  Tecnologías Utilizadas
*   **Node.js + Express:** Servidor web y enrutamiento.
*   **PostgreSQL:** Base de datos relacional.
*   **pg (node-postgres):** Driver oficial para conectar Node.js con PostgreSQL.
*   **JSON Web Tokens (JWT):** Autenticación basada en tokens.
*   **Bcrypt:** Encriptación de contraseñas de usuarios.
*   **CORS:** Permitir peticiones desde el frontend.
*   **Dotenv:** Manejo de variables de entorno.

##  Instalación y Ejecución

1. **Instalar dependencias:**
   Asegúrate de estar dentro de la carpeta `backend` en tu terminal y ejecuta:
   ```bash
   npm install