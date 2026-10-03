# Organización de tareas y simplificación de turnos

## Cambios
- En Administración → Tareas, separar la lista en “Tareas diarias” y “Tareas mensuales”, manteniendo la creación, edición y activación actuales.
- En Hoy, destacar con el color de aviso la tarjeta del turno cuando esté buscando sustituto, sin cambiar su funcionamiento.
- En Turnos, dejar únicamente el calendario, el detalle del día seleccionado y las solicitudes de cambio pendientes.
- Excluir de “Solicitudes de cambio” los turnos que ya estén cubiertos y retirar “Mis próximos turnos” y “Cambios recientes”.

## Detalles técnicos
- Reutilizar los datos y controles existentes; no se requieren cambios en la base de datos.
- Mantener desde el calendario la información del responsable original y del sustituto cuando corresponda.
- Comprobar las tres vistas en móvil y escritorio, además de revisar que no haya errores.
