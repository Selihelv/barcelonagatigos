# Ajustes de turnos y sustituciones

## Cambios
- Quitar “Día completo” de todas las tarjetas de turno.
- En Turnos, eliminar el contador superior de próximos turnos.
- Renombrar “Necesitan sustituto” a “Solicitudes de cambio”.
- Mantener en esa lista tanto las solicitudes pendientes como las ya cubiertas.
- En Calendario, para un turno cubierto, mostrar al voluntario original con “Solicitó cambio” y señalar claramente quién le sustituye.

## Detalles técnicos
- Reutilizar la tarjeta de turno con una presentación específica para Calendario, sin alterar la lógica de sustitución.
- Considerar una solicitud cubierta cuando el turno tenga estado `covered` y conserve un voluntario original.
- Verificar la vista de Turnos y Calendario en el navegador y comprobar que no haya errores.
