import {
    obtenerInventarioLocal,
    registrarGastosDesdeInventario
} from "./localDatabase.js";

if (!sessionStorage.getItem("transportesUlateCespedes.sesion")) {
    window.location.replace("index.html");
}

const tabla =
    document.getElementById("tablaInventario");

const formatoCantidad =
    new Intl.NumberFormat("es-CR", { maximumFractionDigits: 3 });

const formatoMonto =
    new Intl.NumberFormat("es-CR", {
        style: "currency",
        currency: "CRC",
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });

let todosLosProductos = [];

function agregarCelda(fila, valor) {
    const celda = document.createElement("td");
    celda.textContent = String(valor ?? "");
    fila.append(celda);
}

function obtenerTotalesProducto(producto) {
    const cantidad =
        Number(producto.cantidad) || 0;
    const totalRegistrado =
        Number(producto.totalMonto) ||
        Math.round((
            (Number(producto.precioUnitario) || 0) * cantidad +
            Number.EPSILON
        ) * 100) / 100;
    const subtotal =
        Number(producto.subtotal) ||
        Math.round(((totalRegistrado / 1.13) + Number.EPSILON) * 100) / 100;
    const iva =
        Math.round(((subtotal * 0.13) + Number.EPSILON) * 100) / 100;
    const total =
        Math.round(((subtotal + iva) + Number.EPSILON) * 100) / 100;

    return { subtotal, iva, total };
}

function textoSeguro(valor) {
    return String(valor ?? "").trim();
}

function escaparHtml(valor) {
    return textoSeguro(valor)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;");
}

function obtenerFechaInventario(producto) {
    return textoSeguro(producto.actualizado).slice(0, 10);
}

function cargarProveedoresInventario() {
    const select =
        document.getElementById("filtroProveedorInventario");
    const valorActual =
        select.value;
    const proveedores =
        Array.from(new Set(
            todosLosProductos.flatMap(producto =>
                textoSeguro(producto.proveedorCompra)
                    ? producto.proveedorCompra.split(",").map(valor => valor.trim())
                    : ["Sin proveedor"]
            )
        )).sort((a, b) => a.localeCompare(b, "es"));

    select.replaceChildren();
    const todos = document.createElement("option");
    todos.value = "";
    todos.textContent = "Todos los proveedores";
    select.append(todos);

    for (const proveedor of proveedores) {
        const opcion = document.createElement("option");
        opcion.value = proveedor;
        opcion.textContent = proveedor;
        select.append(opcion);
    }

    if (proveedores.includes(valorActual)) {
        select.value = valorActual;
    }
}

function obtenerProductosFiltrados() {
    const proveedor =
        document.getElementById("filtroProveedorInventario").value;
    const desde =
        document.getElementById("filtroFechaInventarioDesde").value;
    const hasta =
        document.getElementById("filtroFechaInventarioHasta").value;
    const productoBuscado =
        document.getElementById("filtroProductoInventario").value.trim().toLowerCase();

    return todosLosProductos.filter(producto => {
        if (proveedor) {
            const proveedores =
                textoSeguro(producto.proveedorCompra)
                    ? producto.proveedorCompra.split(",").map(valor => valor.trim())
                    : ["Sin proveedor"];

            if (!proveedores.includes(proveedor)) {
                return false;
            }
        }

        const fecha =
            obtenerFechaInventario(producto);

        if (desde && (!fecha || fecha < desde)) {
            return false;
        }

        if (hasta && (!fecha || fecha > hasta)) {
            return false;
        }

        if (productoBuscado) {
            const contenido =
                `${producto.nombre || ""} ${producto.codigo || ""}`.toLowerCase();

            if (!contenido.includes(productoBuscado)) {
                return false;
            }
        }

        return true;
    });
}

function renderizarInventario(productos) {
    tabla.replaceChildren();

    document.getElementById("inventarioResumen").textContent =
        `${productos.length} ${productos.length === 1 ? "producto encontrado" : "productos encontrados"}`;

    if (productos.length === 0) {
        const fila = document.createElement("tr");
        const celda = document.createElement("td");
        celda.colSpan = 12;
        celda.className = "compras-sin-registros";
        celda.textContent = "No hay productos que coincidan con los filtros.";
        fila.append(celda);
        tabla.append(fila);
        return;
    }

    for (const producto of productos) {
        const totales =
            obtenerTotalesProducto(producto);
        const fila = document.createElement("tr");
        agregarCelda(fila, producto.codigo || "—");
        agregarCelda(fila, producto.nombre);
        agregarCelda(fila, producto.proveedorCompra || "Sin proveedor");
        agregarCelda(fila, formatoCantidad.format(Number(producto.cantidad) || 0));
        agregarCelda(fila, producto.unidad || "—");
        agregarCelda(fila, formatoMonto.format(totales.subtotal));
        agregarCelda(fila, formatoMonto.format(totales.iva));
        agregarCelda(fila, formatoMonto.format(totales.total));

        const celdaCantidad =
            document.createElement("td");
        const cantidadGasto =
            document.createElement("input");
        cantidadGasto.type = "number";
        cantidadGasto.className = "inventario-cantidad-gasto";
        cantidadGasto.min = "0";
        cantidadGasto.step = "0.001";
        cantidadGasto.max = String(Number(producto.cantidad) || 0);
        cantidadGasto.value = "0";
        cantidadGasto.dataset.clave = producto.claveProducto;
        celdaCantidad.append(cantidadGasto);
        fila.append(celdaCantidad);

        agregarCelda(fila, producto.compras || 0);
        agregarCelda(
            fila,
            producto.actualizado
                ? new Date(producto.actualizado).toLocaleString("es-CR")
                : "—"
        );

        const celdaSeleccion =
            document.createElement("td");
        const seleccion =
            document.createElement("input");
        seleccion.type = "checkbox";
        seleccion.className = "inventario-seleccion";
        seleccion.dataset.clave = producto.claveProducto;
        seleccion.dataset.nombre = producto.nombre;
        seleccion.setAttribute("aria-label", `Seleccionar ${producto.nombre}`);
        celdaSeleccion.append(seleccion);
        fila.append(celdaSeleccion);
        tabla.append(fila);
    }
}

function obtenerCriteriosInventario() {
    const proveedor =
        document.getElementById("filtroProveedorInventario").value;
    const desde =
        document.getElementById("filtroFechaInventarioDesde").value;
    const hasta =
        document.getElementById("filtroFechaInventarioHasta").value;
    const producto =
        document.getElementById("filtroProductoInventario").value.trim();
    const criterios = [];

    if (proveedor) criterios.push(`Proveedor: ${proveedor}`);
    if (desde) criterios.push(`Desde: ${desde}`);
    if (hasta) criterios.push(`Hasta: ${hasta}`);
    if (producto) criterios.push(`Producto: ${producto}`);

    return criterios.length ? criterios.join(" | ") : "Sin filtros";
}

function generarInformeInventarioPdf() {
    const productos =
        obtenerProductosFiltrados();

    if (productos.length === 0) {
        alert("No hay productos para incluir en el informe.");
        return;
    }

    const cantidadTotal =
        productos.reduce(
            (suma, producto) => suma + (Number(producto.cantidad) || 0),
            0
        );
    const subtotalGeneral =
        productos.reduce(
            (suma, producto) =>
                suma + obtenerTotalesProducto(producto).subtotal,
            0
        );
    const ivaGeneral =
        productos.reduce(
            (suma, producto) =>
                suma + obtenerTotalesProducto(producto).iva,
            0
        );
    const totalGeneral =
        productos.reduce(
            (suma, producto) =>
                suma + obtenerTotalesProducto(producto).total,
            0
        );

    const ventana =
        window.open("", "_blank");

    if (!ventana) {
        alert("Permita las ventanas emergentes para generar el informe.");
        return;
    }

    const filas =
        productos.map(producto => {
            const totales =
                obtenerTotalesProducto(producto);
            return `
            <tr>
                <td>${escaparHtml(producto.codigo || "—")}</td>
                <td>${escaparHtml(producto.nombre)}</td>
                <td>${escaparHtml(producto.proveedorCompra || "Sin proveedor")}</td>
                <td>${formatoCantidad.format(Number(producto.cantidad) || 0)}</td>
                <td>${escaparHtml(producto.unidad || "—")}</td>
                <td>${formatoMonto.format(totales.subtotal)}</td>
                <td>${formatoMonto.format(totales.iva)}</td>
                <td>${formatoMonto.format(totales.total)}</td>
                <td>${Number(producto.compras) || 0}</td>
                <td>${escaparHtml(producto.actualizado ? new Date(producto.actualizado).toLocaleString("es-CR") : "—")}</td>
            </tr>
        `}).join("");

    ventana.document.write(`
        <!DOCTYPE html>
        <html lang="es">
        <head>
            <meta charset="UTF-8">
            <title>Resumen de inventario</title>
            <style>
                body { font-family: Arial, sans-serif; color: #1e293b; padding: 28px; }
                h1 { margin-bottom: 4px; }
                h2 { color: #64748b; font-size: 14px; margin-top: 0; }
                table { width: 100%; border-collapse: collapse; margin-top: 20px; }
                th, td { border: 1px solid #cbd5e1; padding: 8px; text-align: left; font-size: 12px; }
                th { background: #eff6ff; }
                .total { margin-top: 16px; text-align: right; font-size: 18px; }
                @media print { body { padding: 0; } }
            </style>
        </head>
        <body>
            <h1>Transportes Ulate Cespedes</h1>
            <h2>Resumen de inventario</h2>
            <p><strong>Criterios:</strong> ${escaparHtml(obtenerCriteriosInventario())}</p>
            <p><strong>Generado:</strong> ${new Date().toLocaleString("es-CR")}</p>
            <table>
                <thead>
                    <tr>
                        <th>Código</th>
                        <th>Producto</th>
                        <th>Proveedor</th>
                        <th>Cantidad</th>
                        <th>Unidad</th>
                        <th>Subtotal</th>
                        <th>IVA</th>
                        <th>Total</th>
                        <th>Compras</th>
                        <th>Última actualización</th>
                    </tr>
                </thead>
                <tbody>${filas}</tbody>
            </table>
            <p class="total">
                <strong>Productos: ${productos.length} | Cantidad total: ${formatoCantidad.format(cantidadTotal)}</strong><br>
                <strong>Subtotal: ${formatoMonto.format(subtotalGeneral)} | IVA: ${formatoMonto.format(ivaGeneral)} | Total: ${formatoMonto.format(totalGeneral)}</strong>
            </p>
        </body>
        </html>
    `);
    ventana.document.close();
    ventana.focus();
    ventana.print();
}

function generarExcelInventario() {
    const productos =
        obtenerProductosFiltrados();

    if (productos.length === 0) {
        alert("No hay productos para exportar.");
        return;
    }

    const productosOrdenados =
        [...productos].sort((a, b) => {
            const porProveedor =
                String(a.proveedorCompra || "Sin proveedor")
                    .localeCompare(
                        String(b.proveedorCompra || "Sin proveedor"),
                        "es"
                    );

            if (porProveedor !== 0) {
                return porProveedor;
            }

            return String(a.nombre || "")
                .localeCompare(String(b.nombre || ""), "es");
        });

    const cantidadTotal =
        productosOrdenados.reduce(
            (suma, producto) => suma + (Number(producto.cantidad) || 0),
            0
        );
    const subtotalGeneral =
        productosOrdenados.reduce(
            (suma, producto) =>
                suma + obtenerTotalesProducto(producto).subtotal,
            0
        );
    const ivaGeneral =
        productosOrdenados.reduce(
            (suma, producto) =>
                suma + obtenerTotalesProducto(producto).iva,
            0
        );
    const totalGeneral =
        productosOrdenados.reduce(
            (suma, producto) =>
                suma + obtenerTotalesProducto(producto).total,
            0
        );

    const escaparExcel =
        valor => String(valor ?? "")
            .replaceAll("&", "&amp;")
            .replaceAll("<", "&lt;")
            .replaceAll(">", "&gt;");

    const celdaTexto =
        (valor, estilo = "") =>
            `<Cell${estilo ? ` ss:StyleID="${estilo}"` : ""}><Data ss:Type="String">${escaparExcel(valor)}</Data></Cell>`;

    const celdaNumero =
        (valor, estilo = "") =>
            `<Cell${estilo ? ` ss:StyleID="${estilo}"` : ""}><Data ss:Type="Number">${Number(valor) || 0}</Data></Cell>`;

    const filasDatos =
        productosOrdenados.map(producto => {
            const totales =
                obtenerTotalesProducto(producto);
            return `
            <Row>
                ${celdaTexto(producto.codigo || "—")}
                ${celdaTexto(producto.nombre || "")}
                ${celdaTexto(producto.proveedorCompra || "Sin proveedor")}
                ${celdaNumero(Number(producto.cantidad) || 0)}
                ${celdaTexto(producto.unidad || "—")}
                ${celdaNumero(totales.subtotal)}
                ${celdaNumero(totales.iva)}
                ${celdaNumero(totales.total)}
                ${celdaNumero(Number(producto.compras) || 0)}
                ${celdaTexto(producto.actualizado
                    ? new Date(producto.actualizado).toLocaleString("es-CR")
                    : "—")}
            </Row>
        `}).join("");

    const ultimaFila =
        7 + productosOrdenados.length;

    const excel =
        `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:html="http://www.w3.org/TR/REC-html40">
 <Styles>
  <Style ss:ID="Default" ss:Name="Normal">
   <Alignment ss:Vertical="Center"/>
   <Borders/>
   <Font ss:FontName="Calibri" ss:Size="11"/>
   <Interior/>
   <NumberFormat/>
   <Protection/>
  </Style>
  <Style ss:ID="Titulo">
   <Font ss:FontName="Calibri" ss:Size="16" ss:Bold="1" ss:Color="#FFFFFF"/>
   <Interior ss:Color="#1D4ED8" ss:Pattern="Solid"/>
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
  </Style>
  <Style ss:ID="Encabezado">
   <Font ss:Bold="1" ss:Color="#FFFFFF"/>
   <Interior ss:Color="#2563EB" ss:Pattern="Solid"/>
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1"/>
   </Borders>
  </Style>
  <Style ss:ID="Dato">
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
   </Borders>
  </Style>
  <Style ss:ID="Numero">
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
   </Borders>
   <NumberFormat ss:Format="0.000"/>
  </Style>
  <Style ss:ID="Resumen">
   <Font ss:Bold="1"/>
   <Interior ss:Color="#DBEAFE" ss:Pattern="Solid"/>
   <Borders>
    <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="2" ss:Color="#2563EB"/>
   </Borders>
  </Style>
 </Styles>
 <Worksheet ss:Name="Inventario">
  <Table>
   <Column ss:Width="100"/>
   <Column ss:Width="240"/>
   <Column ss:Width="220"/>
   <Column ss:Width="90"/>
   <Column ss:Width="90"/>
   <Column ss:Width="110"/>
   <Column ss:Width="110"/>
   <Column ss:Width="110"/>
   <Column ss:Width="80"/>
   <Column ss:Width="170"/>
   <Row ss:Height="24">
    <Cell ss:MergeAcross="9" ss:StyleID="Titulo"><Data ss:Type="String">Transportes Ulate Cespedes</Data></Cell>
   </Row>
   <Row>
    <Cell ss:MergeAcross="9" ss:StyleID="Encabezado"><Data ss:Type="String">Resumen de inventario</Data></Cell>
   </Row>
   <Row>
    <Cell ss:MergeAcross="9"><Data ss:Type="String">${escaparExcel(`Criterios: ${obtenerCriteriosInventario()}`)}</Data></Cell>
   </Row>
   <Row>
    <Cell ss:MergeAcross="9"><Data ss:Type="String">${escaparExcel(`Generado: ${new Date().toLocaleString("es-CR")}`)}</Data></Cell>
   </Row>
   <Row/>
   <Row>
    ${celdaTexto("Código", "Encabezado")}
    ${celdaTexto("Producto", "Encabezado")}
    ${celdaTexto("Proveedor", "Encabezado")}
    ${celdaTexto("Cantidad", "Encabezado")}
    ${celdaTexto("Unidad", "Encabezado")}
    ${celdaTexto("Subtotal", "Encabezado")}
    ${celdaTexto("IVA", "Encabezado")}
    ${celdaTexto("Total", "Encabezado")}
    ${celdaTexto("Compras", "Encabezado")}
    ${celdaTexto("Última actualización", "Encabezado")}
   </Row>
   ${filasDatos}
   <Row>
    ${celdaTexto("RESUMEN", "Resumen")}
    ${celdaTexto(`Productos: ${productosOrdenados.length}`, "Resumen")}
    ${celdaTexto("", "Resumen")}
    ${celdaNumero(cantidadTotal, "Resumen")}
    ${celdaTexto(`Cantidad total: ${formatoCantidad.format(cantidadTotal)}`, "Resumen")}
    ${celdaNumero(subtotalGeneral, "Resumen")}
    ${celdaNumero(ivaGeneral, "Resumen")}
    ${celdaNumero(totalGeneral, "Resumen")}
    ${celdaTexto("", "Resumen")}
    ${celdaTexto("", "Resumen")}
   </Row>
  </Table>
  <WorksheetOptions xmlns="urn:schemas-microsoft-com:office:excel">
   <FreezePanes/>
   <FrozenNoSplit/>
   <SplitHorizontal>6</SplitHorizontal>
   <TopRowBottomPane>6</TopRowBottomPane>
   <Selected/>
   <ProtectObjects>False</ProtectObjects>
   <ProtectScenarios>False</ProtectScenarios>
  </WorksheetOptions>
  <AutoFilter x:Range="R6C1:R${ultimaFila}C10"
   xmlns="urn:schemas-microsoft-com:office:excel"/>
 </Worksheet>
</Workbook>`;

    const enlace =
        document.createElement("a");
    enlace.href =
        URL.createObjectURL(new Blob([excel], {
            type: "application/vnd.ms-excel;charset=utf-8"
        }));
    enlace.download =
        `inventario-${new Date().toISOString().slice(0, 10)}.xls`;
    enlace.click();
    URL.revokeObjectURL(enlace.href);
}

async function cargarInventario() {
    try {
        todosLosProductos =
            await obtenerInventarioLocal();

        todosLosProductos.sort((a, b) =>
            String(a.nombre).localeCompare(String(b.nombre), "es")
        );

        cargarProveedoresInventario();
        renderizarInventario(obtenerProductosFiltrados());
    } catch (error) {
        console.error("No se pudo cargar el inventario local:", error);
        document.getElementById("inventarioResumen").textContent =
            "Error al cargar el inventario.";
    }
}

cargarInventario();

document.getElementById("filtroProveedorInventario")
    .addEventListener("change", () =>
        renderizarInventario(obtenerProductosFiltrados())
    );

document.getElementById("filtroFechaInventarioDesde")
    .addEventListener("change", () =>
        renderizarInventario(obtenerProductosFiltrados())
    );

document.getElementById("filtroFechaInventarioHasta")
    .addEventListener("change", () =>
        renderizarInventario(obtenerProductosFiltrados())
    );

document.getElementById("filtroProductoInventario")
    .addEventListener("input", () =>
        renderizarInventario(obtenerProductosFiltrados())
    );

document.getElementById("btnLimpiarFiltrosInventario")
    .addEventListener("click", () => {
        document.getElementById("filtroProveedorInventario").value = "";
        document.getElementById("filtroFechaInventarioDesde").value = "";
        document.getElementById("filtroFechaInventarioHasta").value = "";
        document.getElementById("filtroProductoInventario").value = "";
        renderizarInventario(todosLosProductos);
    });

document.getElementById("btnInformeInventarioPdf")
    .addEventListener("click", generarInformeInventarioPdf);

document.getElementById("btnInformeInventarioExcel")
    .addEventListener("click", generarExcelInventario);

document.getElementById("btnPasarGastos")
    .addEventListener("click", async () => {
        const selecciones =
            Array.from(document.querySelectorAll(".inventario-seleccion:checked"))
                .map(seleccion => {
                    const clave =
                        seleccion.dataset.clave;
                    const cantidadInput =
                        Array.from(
                            document.querySelectorAll(".inventario-cantidad-gasto")
                        ).find(input => input.dataset.clave === clave);

                    return {
                        claveProducto: clave,
                        nombre: seleccion.dataset.nombre,
                        cantidad: Number(cantidadInput?.value) || 0
                    };
                })
                .filter(seleccion => seleccion.cantidad > 0);

        if (selecciones.length === 0) {
            alert("Seleccione al menos un producto e indique una cantidad mayor que cero.");
            return;
        }

        if (!confirm(`¿Pasar ${selecciones.length} producto(s) seleccionado(s) a gastos?`)) {
            return;
        }

        try {
            await registrarGastosDesdeInventario(selecciones);
            await cargarInventario();
            alert("Los productos seleccionados fueron registrados como gastos.");
        } catch (error) {
            alert(error.message);
        }
    });
