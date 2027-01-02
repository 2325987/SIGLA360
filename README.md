# Transportes Ulate Cespedes

## Base de datos local

La aplicación usa IndexedDB en el navegador. No necesita Supabase ni ningún servidor de base de datos.

1. Abra `index.html` desde Live Server.
2. Inicie sesión con el usuario `Ulate2026`.
3. La contraseña inicial es `Transportes2026`.
4. Use **¿Olvidaste tu contraseña?** para establecer una contraseña local nueva.

Las guías y la configuración se guardan en IndexedDB. Los datos existentes en `localStorage` se migran automáticamente la primera vez que inicia sesión.

Después del inicio de sesión se muestra el centro de módulos. **Transportes** abre el registro de guías, **Informes** abre el panel de análisis, **Compras** abre una página independiente y **Inventario** muestra las existencias registradas.

En Compras se pueden registrar proveedores, facturas, fechas, montos y detalles. Al cargar un XML compatible, el sistema lee las líneas de producto, combina líneas del mismo código o nombre y muestra cantidades y precios; al guardar la factura, suma las cantidades al Inventario sin duplicar productos ni contar dos veces la misma factura. El XML actualizado exporta los datos editados y la lista de productos; también se conservan los adjuntos originales. Si se elimina una compra, las cantidades de inventario se revierten.

## Copia de seguridad

Desde el centro de módulos puede usar **Descargar respaldo** para guardar todos los datos de IndexedDB y los adjuntos XML/PDF en un archivo JSON plano. **Recuperar respaldo** permite seleccionar ese archivo y reemplazar los datos locales actuales por el contenido restaurado.

## Recursos Humanos

El módulo de **Recursos Humanos** permite registrar empleados, datos personales y de contacto, departamento, puesto, contrato, salario, jornada, supervisor, fechas laborales y estado. Incluye filtros, edición, eliminación e informe PDF.

Cada empleado puede adjuntar una fotocopia de cédula y una copia del contrato en formato PDF o imagen. Los archivos quedan asociados a su expediente y pueden descargarse desde la lista de personal. Al editar el empleado se conservan los documentos existentes si no se seleccionan archivos nuevos.

## Estado de comprobación

Contabilidad incluye el Balance de comprobación con filtro anual o por fechas. La tabla muestra las cuentas en débitos y créditos y permite imprimir o guardar el reporte en PDF con los datos registrados en facturas, compras, gastos, activos, inventario y guías.

## Asientos contables

La opción **Asientos contables** genera borradores automáticamente desde facturas, compras, gastos, activos y guías. Los movimientos pueden editarse, verificarse por partida doble y aprobarse antes de contabilizarse. Los asientos aprobados pueden volverse a convertir en borradores; los contabilizados quedan bloqueados para evitar cambios accidentales.

Los asientos de facturación y transporte registran las ventas sin impuesto: el ingreso se acredita por la base gravable o subtotal y el IVA se acredita por separado en la cuenta correspondiente.

En la revisión de movimientos existe un catálogo editable de cuentas contables. Las cuentas nuevas se guardan localmente y quedan disponibles en los desplegables de edición. También pueden agregarse o quitarse líneas dentro de cada asiento antes de aprobarlo.

El catálogo clasifica las cuentas por tipo y subclasificación contable. Puede ordenarse por código, nombre, tipo o clasificación e imprimirse como reporte independiente.