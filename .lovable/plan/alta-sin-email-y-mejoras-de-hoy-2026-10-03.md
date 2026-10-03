# Alta sin email y mejoras de Hoy

## Qué se va a construir
- Permitir que Administración cree un voluntario solo con nombre, teléfono, colonias y días de turno. Se mostrará en Equipo y podrá tener turnos, pero no podrá entrar aún.
- Al editar ese voluntario, permitir añadir correo y contraseña para crear su acceso sin perder sus colonias ni próximos turnos.
- Añadir en cada colonia un campo editable de bienvenida y mostrar ese texto justo debajo del nombre de la colonia en Hoy.
- Ordenar las tareas pendientes primero y las completadas al final; las completadas tendrán una presentación más compacta.
- Mostrar en “Turno de hoy” tres estados visuales claros: “Aún no ha llegado”, “Está en la colonia” y “Visita completada” cuando haya llegado y todas las tareas diarias estén hechas.

## Detalles técnicos
- Añadir un campo opcional de bienvenida a las colonias mediante una migración segura.
- Los voluntarios sin acceso tendrán un perfil interno sin cuenta de inicio de sesión. Al activar su acceso, se creará la cuenta y se trasladarán sus asignaciones actuales al nuevo perfil; el perfil provisional quedará oculto pero conservará las referencias históricas.
- Mantener las comprobaciones administrativas en el servidor y el aislamiento de datos por colonia.
- Verificar creación sin email, activación posterior y los estados de Hoy en móvil y escritorio.
