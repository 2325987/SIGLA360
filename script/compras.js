import {
    obtenerTodasLasCompras,
    registrarCompraConInventario,
    eliminarCompraYRevertirInventario
} from "./localDatabase.js";

if (!sessionStorage.getItem("transportesUlateCespedes.sesion")) {
    window.location.replace("index.html");
}

const formulario =
    document.getElementById("formularioCompra");

const formCompra =
    document.getElementById("formCompra");

const tablaCompras =
    document.getElementById("tablaCompras");

let compras = [];
let productosXmlCargados = [];
let clasificacionCompra = "gasto";

const formatoColon =
    new Intl.NumberFormat("es-CR", {
        style: "currency",
        currency: "CRC",
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });

function formatearMontoEntrada(input) {
    if (!input) {
        return;
    }

    input.value =
        (Number(input.value) || 0).toFixed(2);
}

function textoSeguro(valor) {
    return String(valor ?? "").trim();
}

function obtenerValorXml(documentoXml, nombres) {
    for (const nombre of nombres) {
        const elemento =
            Array.from(documentoXml.getElementsByTagName("*"))
                .find(item =>
                    item.localName &&
                    item.localName.toLowerCase() === nombre.toLowerCase()
                );

        if (elemento?.textContent) {
            return elemento.textContent.trim();
        }
    }

    return "";
}

function buscarTextoEnXml(elemento, nombres) {
    const buscados =
        nombres.map(nombre => nombre.toLowerCase());

    const encontrado =
        Array.from(elemento.getElementsByTagName("*"))
            .find(item =>
                item.localName &&
                buscados.includes(item.localName.toLowerCase()) &&
                item.textContent.trim()
            );

    return encontrado?.textContent.trim() || "";
}

function normalizarClaveProducto(valor) {
    return textoSeguro(valor)
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, " ")
        .trim();
}

function detectarIvaTrece(documentoXml, subtotalTexto, impuestoTexto) {
    const elementos =
        Array.from(documentoXml.getElementsByTagName("*"));

    for (const elemento of elementos) {
        const nombre =
            elemento.localName?.toLowerCase() || "";

        if (
            nombre.includes("porcentaje") ||
            nombre.includes("tarifa")
        ) {
            const valor =
                Number(
                    elemento.textContent
                        .trim()
                        .replace("%", "")
                        .replace(",", ".")
                );

            if (valor >= 12.999 && valor <= 13.001) {
                return true;
            }
        }
    }

    const subtotal =
        Number(subtotalTexto) || 0;
    const impuesto =
        Number(impuestoTexto) || 0;

    if (subtotal > 0 && impuesto > 0) {
        const porcentaje =
            (impuesto / subtotal) * 100;
        return porcentaje >= 12.5 && porcentaje <= 13.5;
    }

    return false;
}

function extraerProductosXml(documentoXml) {
    const lineas =
        Array.from(documentoXml.getElementsByTagName("*"))
            .filter(elemento =>
                elemento.localName?.toLowerCase() === "lineadetalle"
            );

    const productos = lineas.map(linea => {
        const codigoComercial =
            Array.from(linea.getElementsByTagName("*"))
                .find(item => item.localName?.toLowerCase() === "codigocomercial");

        const codigo =
            (codigoComercial
                ? buscarTextoEnXml(codigoComercial, ["Codigo"]) || codigoComercial.textContent.trim()
                : buscarTextoEnXml(linea, ["Codigo", "CodigoCABYS"])) || "";

        const detalle =
            buscarTextoEnXml(linea, ["Detalle", "Descripcion", "Nombre"]);

        const nombre =
            detalle || codigo;

        const cantidad =
            Number(buscarTextoEnXml(linea, ["Cantidad"])) || 0;

        const precioUnitario =
            Number(buscarTextoEnXml(linea, ["PrecioUnitario", "Precio"])) || 0;

        const total =
            Number(buscarTextoEnXml(linea, ["MontoTotalLinea", "TotalLinea"])) ||
            cantidad * precioUnitario;

        const identidad =
            detalle
                ? `nombre:${normalizarClaveProducto(detalle)}`
                : `codigo:${normalizarClaveProducto(codigo)}`;

        return {
            claveProducto: identidad,
            codigo,
            nombre,
            cantidad,
            unidad: buscarTextoEnXml(linea, ["UnidadMedida", "Unidad"]),
            precioUnitario,
            total
        };
    }).filter(producto =>
        producto.cantidad > 0 &&
        producto.nombre &&
        producto.claveProducto !== "nombre:"
    );

    const consolidados = new Map();
    for (const producto of productos) {
        const actual = consolidados.get(producto.claveProducto);
        if (actual) {
            actual.cantidad += producto.cantidad;
            actual.total += producto.total;
            actual.precioUnitario = actual.total / actual.cantidad;
            actual.unidad ||= producto.unidad;
            actual.nombre ||= producto.nombre;
            actual.codigo ||= producto.codigo;
        } else {
            consolidados.set(producto.claveProducto, { ...producto });
        }
    }

    return Array.from(consolidados.values());
}

async function leerXml(archivo) {
    if (!archivo) {
        return null;
    }

    const texto =
        await archivo.text();

    const documento =
        new DOMParser().parseFromString(texto, "application/xml");

    if (documento.querySelector("parsererror")) {
        throw new Error("El archivo XML no tiene un formato válido.");
    }

    return { documento, texto };
}

function aplicarDatosXml(documentoXml) {
    const proveedor =
        obtenerValorXml(documentoXml, ["NombreEmisor", "Nombre", "Proveedor"]);

    const factura =
        obtenerValorXml(documentoXml, ["NumeroConsecutivo", "NumeroDocumento", "Clave"]);

    const fecha =
        obtenerValorXml(documentoXml, ["FechaEmision", "Fecha"]);

    const total =
        obtenerValorXml(documentoXml, ["TotalComprobante", "MontoTotal", "Total"]);

    const subtotal =
        obtenerValorXml(documentoXml, ["TotalVenta", "SubTotal", "Subtotal"]);

    const impuesto =
        obtenerValorXml(documentoXml, ["TotalImpuesto", "Impuesto"]);

    const descripcion =
        obtenerValorXml(documentoXml, ["Detalle", "Descripcion"]);

    clasificacionCompra =
        detectarIvaTrece(documentoXml, subtotal, impuesto)
            ? "inventario"
            : "gasto";

    const productos =
        extraerProductosXml(documentoXml);

    renderizarProductosCompra(productos);

    const mensaje =
        document.getElementById("compraMensaje");
    if (mensaje) {
        mensaje.textContent =
            clasificacionCompra === "inventario"
                ? "Factura con 13%: los productos pasarán a Inventario."
                : "Factura sin 13%: los productos pasarán a Gastos.";
    }

    if (proveedor) {
        document.getElementById("compraProveedor").value = proveedor;
    }

    if (factura) {
        document.getElementById("compraFactura").value = factura;
    }

    if (fecha) {
        document.getElementById("compraFecha").value =
            fecha.slice(0, 10);
    }

    if (subtotal) {
        document.getElementById("compraSubtotal").value =
            (Number(subtotal) || 0).toFixed(2);
    }

    if (impuesto) {
        document.getElementById("compraImpuesto").value =
            (Number(impuesto) || 0).toFixed(2);
    }

    if (total) {
        document.getElementById("compraTotal").value =
            (Number(total) || 0).toFixed(2);
    }

    if (productos.length) {
        document.getElementById("compraDescripcion").value =
            productos.map(producto => `${producto.nombre} (${producto.cantidad} ${producto.unidad})`).join("; ");

        if (!total) {
            document.getElementById("compraTotal").value =
                productos.reduce((suma, producto) => suma + producto.total, 0).toFixed(2);
        }
    } else if (descripcion) {
        document.getElementById("compraDescripcion").value = descripcion;
    }

    return productos;
}

function renderizarProductosCompra(productos) {
    const panel =
        document.getElementById("productosCompraPanel");

    const tabla =
        document.getElementById("tablaProductosCompra");

    tabla.replaceChildren();
    panel.hidden = productos.length === 0;

    for (const producto of productos) {
        const fila = document.createElement("tr");
        agregarCelda(fila, producto.codigo || "—");
        agregarCelda(fila, producto.nombre);
        agregarCelda(fila, producto.cantidad);
        agregarCelda(fila, producto.unidad || "—");
        agregarCelda(fila, formatoColon.format(producto.precioUnitario));
        agregarCelda(fila, formatoColon.format(producto.total));
        tabla.append(fila);
    }
}

async function cargarCompras() {
    compras =
        await obtenerTodasLasCompras();

    compras.sort((a, b) =>
        String(b.fecha).localeCompare(String(a.fecha))
    );

    renderizarCompras();
}

function renderizarCompras() {
    tablaCompras.replaceChildren();

    document.getElementById("comprasResumen").textContent =
        `${compras.length} ${compras.length === 1 ? "compra" : "compras"}`;

    if (compras.length === 0) {
        const fila =
            document.createElement("tr");

        const celda =
            document.createElement("td");

        celda.colSpan = 7;
        celda.className = "compras-sin-registros";
        celda.textContent = "No hay compras registradas.";
        fila.append(celda);
        tablaCompras.append(fila);
        return;
    }

    for (const compra of compras) {
        const fila =
            document.createElement("tr");

        agregarCelda(fila, compra.fecha);
        agregarCelda(fila, compra.proveedor);
        agregarCelda(fila, compra.factura);
        agregarCelda(fila, compra.descripcion);
        agregarCelda(fila, formatoColon.format(Number(compra.total) || 0));

        const celdaArchivos =
            document.createElement("td");

        if (compra.xmlFileName) {
            const botonXml =
                crearBoton("Ver XML", () => verXmlCompra(compra));
            celdaArchivos.append(botonXml);

            const botonXmlOriginal =
                crearBoton("XML original", () => descargarArchivo(compra.xmlBlob, compra.xmlFileName));
            celdaArchivos.append(botonXmlOriginal);
        }

        if (compra.pdfFileName) {
            const botonPdf =
                crearBoton("PDF", () => descargarArchivo(compra.pdfBlob, compra.pdfFileName));
            celdaArchivos.append(botonPdf);
        }

        if (!compra.xmlFileName && !compra.pdfFileName) {
            celdaArchivos.textContent = "Sin adjuntos";
        }

        fila.append(celdaArchivos);

        const celdaAcciones =
            document.createElement("td");

        const botonActivo =
            crearBoton(
                "Registrar activo",
                () => {
                    window.location.href =
                        `activos.html?compra=${encodeURIComponent(compra.id)}`;
                }
            );

        const botonReporte =
            crearBoton("Reporte PDF", () => imprimirCompra(compra));

        const botonXmlActualizado =
            crearBoton("XML actualizado", () =>
                descargarArchivo(
                    new Blob([generarXmlCompra(compra)], {
                        type: "application/xml;charset=utf-8"
                    }),
                    `compra-${compra.factura}.xml`
                )
            );

        const botonEliminar =
            crearBoton("Eliminar", async () => {
                if (!confirm(`¿Eliminar la compra ${compra.factura}?`)) {
                    return;
                }

                try {
                    await eliminarCompraYRevertirInventario(compra.id);
                    await cargarCompras();
                } catch (error) {
                    alert("No se pudo eliminar la compra: " + error.message);
                }
            });

        botonEliminar.classList.add("compras-boton-eliminar");
        celdaAcciones.append(botonActivo, botonReporte, botonXmlActualizado, botonEliminar);
        fila.append(celdaAcciones);
        tablaCompras.append(fila);
    }
}

function agregarCelda(fila, texto) {
    const celda =
        document.createElement("td");

    celda.textContent =
        textoSeguro(texto);

    fila.append(celda);
}

function crearBoton(texto, accion) {
    const boton =
        document.createElement("button");

    boton.type = "button";
    boton.className = "compras-boton";
    boton.textContent = texto;
    boton.addEventListener("click", accion);
    return boton;
}

function descargarArchivo(contenido, nombre) {
    if (!contenido) {
        alert("El archivo adjunto no está disponible.");
        return;
    }

    const url =
        URL.createObjectURL(contenido);

    const enlace =
        document.createElement("a");

    enlace.href = url;
    enlace.download = nombre;
    enlace.click();
    URL.revokeObjectURL(url);
}

function escaparXml(valor) {
    return textoSeguro(valor)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;");
}

function generarXmlCompra(compra) {
    return `<?xml version="1.0" encoding="UTF-8"?>
<Compra>
  <Proveedor>${escaparXml(compra.proveedor)}</Proveedor>
  <Factura>${escaparXml(compra.factura)}</Factura>
  <Fecha>${escaparXml(compra.fecha)}</Fecha>
  <Descripcion>${escaparXml(compra.descripcion)}</Descripcion>
  <Subtotal>${(Number(compra.subtotal) || 0).toFixed(2)}</Subtotal>
  <Impuesto>${(Number(compra.impuesto) || 0).toFixed(2)}</Impuesto>
  <Total>${(Number(compra.total) || 0).toFixed(2)}</Total>
  <Productos>
${(compra.productos || []).map(producto => `    <Producto>
      <Codigo>${escaparXml(producto.codigo)}</Codigo>
      <Nombre>${escaparXml(producto.nombre)}</Nombre>
      <Cantidad>${Number(producto.cantidad) || 0}</Cantidad>
      <Unidad>${escaparXml(producto.unidad)}</Unidad>
      <PrecioUnitario>${(Number(producto.precioUnitario) || 0).toFixed(2)}</PrecioUnitario>
      <TotalLinea>${(Number(producto.total) || 0).toFixed(2)}</TotalLinea>
    </Producto>`).join("\n")}
  </Productos>
</Compra>`;
}

async function verXmlCompra(compra) {
    const visor =
        document.getElementById("visorXmlCompra");

    const nombre =
        document.getElementById("visorXmlNombre");

    const contenido =
        document.getElementById("contenidoXmlCompra");

    nombre.textContent = `${compra.factura}.xml (XML actualizado)`;
    visor.hidden = false;
    contenido.textContent = "Cargando contenido XML...";

    try {
        contenido.textContent = generarXmlCompra(compra);

        visor.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    } catch (error) {
        contenido.textContent =
            "No se pudo leer el archivo XML: " + error.message;
    }
}

function exportarXmlCompras() {
    if (compras.length === 0) {
        alert("No hay compras para exportar.");
        return;
    }

    const contenido =
        `<?xml version="1.0" encoding="UTF-8"?>\n<Compras>\n${compras
            .map(compra =>
                generarXmlCompra(compra)
                    .replace('<?xml version="1.0" encoding="UTF-8"?>\n', "")
                    .split("\n")
                    .map(linea => `  ${linea}`)
                    .join("\n")
            )
            .join("\n")}\n</Compras>`;

    descargarArchivo(
        new Blob([contenido], { type: "application/xml;charset=utf-8" }),
        "compras.xml"
    );
}

function imprimirCompra(compra) {
    const ventana =
        window.open("", "_blank");

    if (!ventana) {
        alert("Permita las ventanas emergentes para generar el PDF.");
        return;
    }

    ventana.document.write(`
        <!DOCTYPE html>
        <html lang="es">
        <head>
            <meta charset="UTF-8">
            <title>Compra ${escaparXml(compra.factura)}</title>
            <style>
                body { font-family: Arial, sans-serif; color: #1e293b; padding: 32px; }
                h1 { margin-bottom: 4px; }
                h2 { color: #64748b; font-size: 16px; margin-top: 0; }
                table { width: 100%; border-collapse: collapse; margin-top: 24px; }
                th, td { border: 1px solid #cbd5e1; padding: 10px; text-align: left; }
                th { background: #eff6ff; }
            </style>
        </head>
        <body>
            <h1>Transportes Ulate Cespedes</h1>
            <h2>Reporte de compra</h2>
            <table>
                <tr><th>Proveedor</th><td>${escaparXml(compra.proveedor)}</td></tr>
                <tr><th>Factura</th><td>${escaparXml(compra.factura)}</td></tr>
                <tr><th>Fecha</th><td>${escaparXml(compra.fecha)}</td></tr>
                <tr><th>Descripción</th><td>${escaparXml(compra.descripcion)}</td></tr>
                <tr><th>Subtotal</th><td>${formatoColon.format(Number(compra.subtotal) || 0)}</td></tr>
                <tr><th>Impuesto</th><td>${formatoColon.format(Number(compra.impuesto) || 0)}</td></tr>
                <tr><th>Total</th><td>${formatoColon.format(Number(compra.total) || 0)}</td></tr>
                <tr><th>XML adjunto</th><td>${escaparXml(compra.xmlFileName || "No adjunto")}</td></tr>
                <tr><th>PDF adjunto</th><td>${escaparXml(compra.pdfFileName || "No adjunto")}</td></tr>
            </table>
            <h2>Productos comprados</h2>
            <table>
                <thead><tr><th>Código</th><th>Producto</th><th>Cantidad</th><th>Unidad</th><th>Precio unitario</th><th>Total</th></tr></thead>
                <tbody>${(compra.productos || []).map(producto => `
                    <tr>
                        <td>${escaparXml(producto.codigo)}</td>
                        <td>${escaparXml(producto.nombre)}</td>
                        <td>${Number(producto.cantidad) || 0}</td>
                        <td>${escaparXml(producto.unidad)}</td>
                        <td>${formatoColon.format(Number(producto.precioUnitario) || 0)}</td>
                        <td>${formatoColon.format(Number(producto.total) || 0)}</td>
                    </tr>`).join("")}</tbody>
            </table>
            <script>window.onload = () => window.print();<\/script>
        </body>
        </html>
    `);

    ventana.document.close();
}

document.getElementById("btnNuevoCompra").addEventListener("click", () => {
    formCompra.reset();
    clasificacionCompra = "gasto";
    productosXmlCargados = [];
    document.getElementById("tablaProductosCompra").replaceChildren();
    document.getElementById("productosCompraPanel").hidden = true;
    document.getElementById("compraMensaje").textContent = "";
    document.getElementById("compraFecha").value =
        new Date().toISOString().slice(0, 10);
    formulario.hidden = false;
});

document.getElementById("btnCerrarCompra").addEventListener("click", () => {
    formulario.hidden = true;
});

document.getElementById("compraXml").addEventListener("change", async event => {
    const mensaje =
        document.getElementById("compraMensaje");

    try {
        const leido =
            await leerXml(event.target.files[0]);

        if (leido) {
            productosXmlCargados = aplicarDatosXml(leido.documento);
            mensaje.textContent = productosXmlCargados.length
                ? `Datos del XML cargados. ${productosXmlCargados.length} productos sin duplicados.`
                : "Datos del XML cargados; no se encontraron líneas de productos.";
        }
    } catch (error) {
        productosXmlCargados = [];
        document.getElementById("tablaProductosCompra").replaceChildren();
        document.getElementById("productosCompraPanel").hidden = true;
        mensaje.textContent = error.message;
    }
});

formCompra.addEventListener("submit", async event => {
    event.preventDefault();

    const xmlFile =
        document.getElementById("compraXml").files[0] || null;

    const pdfFile =
        document.getElementById("compraPdf").files[0] || null;

    try {
        if (xmlFile) {
            const leido = await leerXml(xmlFile);
            productosXmlCargados = aplicarDatosXml(leido.documento);
        }
    } catch (error) {
        document.getElementById("compraMensaje").textContent = error.message;
        return;
    }

    const proveedor =
        document.getElementById("compraProveedor").value.trim();

    const factura =
        document.getElementById("compraFactura").value.trim();

    const claveCompra =
        `${normalizarClaveProducto(proveedor)}|${normalizarClaveProducto(factura)}`;

    if (!xmlFile) {
        const subtotal =
            Number(document.getElementById("compraSubtotal").value) || 0;
        const impuesto =
            Number(document.getElementById("compraImpuesto").value) || 0;
        const porcentaje =
            subtotal > 0 ? (impuesto / subtotal) * 100 : 0;
        clasificacionCompra =
            porcentaje >= 12.5 && porcentaje <= 13.5
                ? "inventario"
                : "gasto";
    }

    const compra = {
        proveedor,
        factura,
        claveCompra,
        fecha: document.getElementById("compraFecha").value,
        subtotal: Math.round(((Number(document.getElementById("compraSubtotal").value) || 0) + Number.EPSILON) * 100) / 100,
        impuesto: Math.round(((Number(document.getElementById("compraImpuesto").value) || 0) + Number.EPSILON) * 100) / 100,
        total: Math.round(((Number(document.getElementById("compraTotal").value) || 0) + Number.EPSILON) * 100) / 100,
        descripcion: document.getElementById("compraDescripcion").value.trim(),
        productos: productosXmlCargados,
        clasificacion: clasificacionCompra,
        ivaPorcentaje: clasificacionCompra === "inventario" ? 13 : 0,
        xmlFileName: xmlFile?.name || "",
        xmlBlob: xmlFile || null,
        pdfFileName: pdfFile?.name || "",
        pdfBlob: pdfFile || null,
        createdAt: new Date().toISOString()
    };

    try {
        await registrarCompraConInventario(compra);
        await cargarCompras();
        formCompra.reset();
        productosXmlCargados = [];
        document.getElementById("tablaProductosCompra").replaceChildren();
        document.getElementById("productosCompraPanel").hidden = true;
        formulario.hidden = true;
    } catch (error) {
        alert("No se pudo guardar la compra: " + error.message);
    }
});

document.getElementById("btnExportarComprasXml")
    .addEventListener("click", exportarXmlCompras);

document.getElementById("btnCerrarXml")
    .addEventListener("click", () => {
        document.getElementById("visorXmlCompra").hidden = true;
    });

for (const id of ["compraSubtotal", "compraImpuesto", "compraTotal"]) {
    const input =
        document.getElementById(id);

    if (input) {
        input.addEventListener("blur", () =>
            formatearMontoEntrada(input)
        );
    }
}

cargarCompras();
