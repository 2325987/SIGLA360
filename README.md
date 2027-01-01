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