import {
    obtenerTodasLasFacturas,
    registrarFacturaLocal,
    eliminarFacturaLocal
} from "./localDatabase.js";

if (!sessionStorage.getItem("transportesUlateCespedes.sesion")) {
    window.location.replace("index.html");
}

const formulario =
    document.getElementById("formularioFactura");
const formFactura =
    document.getElementById("formFactura");
const tablaFacturas =
    document.getElementById("tablaFacturas");

let facturas = [];

const formatoMonto =
    new Intl.NumberFormat("es-CR", {
        style: "currency",
        currency: "CRC",
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });

function textoSeguro(valor) {
    return String(valor ?? "").trim();
}

function escaparXml(valor) {
    return textoSeguro(valor)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;");
}

function agregarCelda(fila, valor) {
    const celda =
        document.createElement("td");
    celda.textContent =
        textoSeguro(valor);
    fila.append(celda);
}

function crearBoton(texto, accion, clase = "") {
    const boton =
        document.createElement("button");
    boton.type = "button";
    boton.className = `compras-boton ${clase}`;
    boton.textContent = texto;
    boton.addEventListener("click", accion);
    return boton;
}

function obtenerValorXml(documento, nombres) {
    for (const nombre of nombres) {
        const elemento =
            Array.from(documento.getElementsByTagName("*"))
                .find(item =>
                    item.localName?.toLowerCase() === nombre.toLowerCase() &&
                    item.textContent.trim()
                );

        if (elemento) {
            return elemento.textContent.trim();
        }
    }

    return "";
}

function normalizarClave(valor) {
    return textoSeguro(valor)
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, " ")
        .trim();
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

    return documento;
}

function convertirFechaFactura(valor) {
    const texto = textoSeguro(valor);
    if (/^\d{4}-\d{2}-\d{2}/.test(texto)) {
        return texto.slice(0, 10);
    }

    const iso =
        texto.match(/^(\d{2})[\/\-](\d{2})[\/\-](\d{4})/);
    if (iso) {
        return `${iso[3]}-${iso[2]}-${iso[1]}`;
    }

    const fecha =
        new Date(texto);
    if (!Number.isNaN(fecha.getTime())) {
        return fecha.toISOString().slice(0, 10);
    }

    return "";
}

function convertirMontoFactura(valor) {
    let texto =
        textoSeguro(valor)
            .replace(/[₡$\s]/g, "");

    if (texto.includes(",") && texto.includes(".")) {
        texto = texto.replace(/\./g, "").replace(",", ".");
    } else if (texto.includes(",")) {
        texto = /,\d{1,2}$/.test(texto)
            ? texto.replace(",", ".")
            : texto.replace(/,/g, "");
    } else {
        texto = texto.replace(/\.(?=\d{3}(?:\D|$))/g, "");
    }

    return (Number(texto) || 0).toFixed(2);
}

function obtenerValorPdf(texto, patrones, opciones = {}) {
    const lineas =
        texto
            .split(/\r?\n/)
            .map(linea => linea.replace(/\s+/g, " ").trim())
            .filter(Boolean);

    for (const patron of patrones) {
        for (let indice = 0; indice < lineas.length; indice++) {
            const linea = lineas[indice];
            const coincidencia =
                linea.match(patron);

            if (coincidencia) {
                let valor =
                    opciones.captura
                        ? coincidencia[opciones.captura]
                        : coincidencia[1];

                if (!valor && indice + 1 < lineas.length) {
                    valor = lineas[indice + 1];
                }

                if (valor) {
                    return valor.trim();
                }
            }
        }
    }

    return "";
}

async function leerPdf(archivo) {
    if (!archivo) {
        return "";
    }
    if (!window.pdfjsLib) {
        throw new Error("No se pudo cargar el lector de PDF. Revise su conexión e intente nuevamente.");
    }

    window.pdfjsLib.GlobalWorkerOptions.workerSrc =
        "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

    const contenido =
        await archivo.arrayBuffer();
    const pdf =
        await window.pdfjsLib.getDocument({ data: contenido }).promise;
    const paginas = [];

    for (let numero = 1; numero <= pdf.numPages; numero++) {
        const pagina =
            await pdf.getPage(numero);
        const contenidoPagina =
            await pagina.getTextContent();

        const lineaActual = [];
        let ultimaY = null;
        let textoPagina = "";

        for (const elemento of contenidoPagina.items) {
            if (!elemento.str) continue;

            if (ultimaY !== null && Math.abs(elemento.transform[5] - ultimaY) > 5) {
                textoPagina += lineaActual.join(" ").trim() + "\n";
                lineaActual.length = 0;
            }

            lineaActual.push(elemento.str);
            ultimaY = elemento.transform[5];
        }

        if (lineaActual.length) {
            textoPagina += lineaActual.join(" ").trim();
        }
        paginas.push(textoPagina);
    }

    return paginas.join("\n");
}

function aplicarPdf(textoPdf) {
    const texto =
        textoPdf
            .replace(/\u00a0/g, " ")
            .replace(/[ \t]+\n/g, "\n");

    const cliente =
        obtenerValorPdf(texto, [
            /(?:receptor|cliente|raz[oó]n social|se(?:ñ|n)or(?:es)?)[\s:]*([^\n]+)/i
        ], { captura: 1 });

    const identificacion =
        obtenerValorPdf(texto, [
            /(?:identificaci[oó]n(?:\s*de[l]?\s*(?:receptor|cliente))?|c[eé]dula\s*(?:jur[ií]dica|f[ií]sica|nacional)?|ruc)[\s:#\-]*([0-9][0-9\-]+)/i,
            /(?:receptor|cliente)[^\n]*(?:c[eé]dula|identificaci[oó]n)[^\n]*([0-9][0-9\-]+)/i
        ], { captura: 1 });

    const numero =
        obtenerValorPdf(texto, [
            /(?:n(?:[°.]*|úmero)?\s*(?:de)?\s*factura|factura(?: electr[oó]nica)?|consecutivo|n[oó]mero)[\s:#\-]*([A-Z0-9\-]{4,})/i,
            /\bclave[\s:#\-]*([0-9]{20,50})/i
        ], { captura: 1 });

    const fecha =
        obtenerValorPdf(texto, [
            /(?:fecha\s*(?:de\s*)?(?:emisi[oó]n|factura)|emitida)[\s:]*([\d]{1,4}[\/\-][\d]{1,2}[\/\-][\d]{2,4})/i
        ], { captura: 1 });

    const vencimiento =
        obtenerValorPdf(texto, [
            /(?:fecha\s*(?:de\s*)?vencimiento|vence)[\s:]*([\d]{1,4}[\/\-][\d]{1,2}[\/\-][\d]{2,4})/i
        ], { captura: 1 });

    const subtotal =
        obtenerValorPdf(texto, [
            /(?:subtotal|total\s*venta|venta\s*(?:gravada|neta))[\s:]*([₡$]?[\d.,]+\s*)/i
        ], { captura: 1 });
    const exento =
        obtenerValorPdf(texto, [
            /(?:venta|monto)\s*exenta[\s:]*([₡$]?[\d.,]+\s*)/i,
            /exento[\s:]*([₡$]?[\d.,]+\s*)/i
        ], { captura: 1 });
    const gravado =
        obtenerValorPdf(texto, [
            /(?:venta|monto)\s*gravada[\s:]*([₡$]?[\d.,]+\s*)/i,
            /gravado[\s:]*([₡$]?[\d.,]+\s*)/i
        ], { captura: 1 });

    const impuesto =
        obtenerValorPdf(texto, [
            /(?:iva|impuesto|total\s*impuesto)[\s:]*([₡$]?[\d.,]+\s*)/i
        ], { captura: 1 });

    const total =
        obtenerValorPdf(texto, [
            /(?:total\s*(?:comprobante|factura|a\s*pagar)|monto\s*total|importe\s*total)[\s:]*([₡$]?[\d.,]+\s*)/i
        ], { captura: 1 });

    const descripcion =
        texto
            .split(/\r?\n/)
            .filter(linea =>
                /(?:detalle|descripci[oó]n|servicio|producto)/i.test(linea)
            )
            .map(linea => linea.replace(/^(?:detalle|descripci[oó]n|servicio|producto)[\s:]*$/i, "").trim())
            .filter(Boolean)
            .join("; ");

    if (cliente) document.getElementById("facturaCliente").value = cliente;
    if (identificacion) document.getElementById("facturaIdentificacion").value = identificacion;
    if (numero) document.getElementById("facturaNumero").value = numero;
    if (convertirFechaFactura(fecha)) {
        document.getElementById("facturaFecha").value = convertirFechaFactura(fecha);
    }
    if (convertirFechaFactura(vencimiento)) {
        document.getElementById("facturaVencimiento").value = convertirFechaFactura(vencimiento);
    }
    if (subtotal) document.getElementById("facturaSubtotal").value = convertirMontoFactura(subtotal);
    if (exento) document.getElementById("facturaExento").value = convertirMontoFactura(exento);
    if (gravado) document.getElementById("facturaGravado").value = convertirMontoFactura(gravado);
    if (impuesto) document.getElementById("facturaImpuesto").value = convertirMontoFactura(impuesto);
    if (total) document.getElementById("facturaTotal").value = convertirMontoFactura(total);
    if (descripcion) document.getElementById("facturaDescripcion").value = descripcion;
}

function aplicarXml(documento) {
    const receptor =
        Array.from(documento.getElementsByTagName("*"))
            .find(elemento =>
                elemento.localName?.toLowerCase() === "receptor"
            );

    const obtenerDentroReceptor = nombres => {
        if (!receptor) return "";

        for (const nombre of nombres) {
            const elemento =
                Array.from(receptor.getElementsByTagName("*"))
                    .find(item =>
                        item.localName?.toLowerCase() === nombre.toLowerCase() &&
                        item.textContent.trim()
                    );

            if (elemento) {
                return elemento.textContent.trim();
            }
        }

        return "";
    };

    const cliente =
        obtenerDentroReceptor(["Nombre", "NombreComercial", "RazonSocial", "NombreReceptor"]) ||
        obtenerValorXml(documento, ["NombreReceptor", "NombreCliente", "Cliente"]);
    const identificacion =
        obtenerDentroReceptor([
            "NumeroIdentificacion",
            "Numero",
            "Identificacion",
            "IdentificacionReceptor",
            "NumeroIdentificacionReceptor"
        ]) ||
        obtenerValorXml(documento, [
            "NumeroIdentificacionReceptor",
            "IdentificacionReceptor"
        ]);
    const numero =
        obtenerValorXml(documento, ["NumeroConsecutivo", "NumeroDocumento", "Clave"]);
    const fecha =
        obtenerValorXml(documento, ["FechaEmision", "Fecha"]);
    const subtotal =
        obtenerValorXml(documento, ["TotalVenta", "SubTotal", "Subtotal"]);
    const exento =
        obtenerValorXml(documento, [
            "TotalVentaExenta",
            "VentaExenta",
            "MontoExento",
            "Exento"
        ]);
    const gravado =
        obtenerValorXml(documento, [
            "TotalVentaGravada",
            "VentaGravada",
            "MontoGravado",
            "Gravado"
        ]);
    const impuesto =
        obtenerValorXml(documento, ["TotalImpuesto", "Impuesto"]);
    const total =
        obtenerValorXml(documento, ["TotalComprobante", "MontoTotal", "Total"]);
    const descripcion =
        Array.from(documento.getElementsByTagName("*"))
            .filter(elemento =>
                elemento.localName?.toLowerCase() === "lineadetalle"
            )
            .map(linea => {
                const detalle =
                    Array.from(linea.getElementsByTagName("*"))
                        .find(elemento =>
                            ["detalle", "descripcion"].includes(
                                elemento.localName?.toLowerCase()
                            ) &&
                            elemento.textContent.trim()
                        );
                return detalle?.textContent.trim() || "";
            })
            .filter(Boolean)
            .join("; ") ||
        obtenerValorXml(documento, ["Detalle", "Descripcion"]);

    if (cliente) document.getElementById("facturaCliente").value = cliente;
    if (identificacion) {
        document.getElementById("facturaIdentificacion").value = identificacion;
    }
    if (numero) document.getElementById("facturaNumero").value = numero;
    if (fecha) {
        document.getElementById("facturaFecha").value =
            convertirFechaFactura(fecha);
    }
    if (subtotal) {
        document.getElementById("facturaSubtotal").value =
            convertirMontoFactura(subtotal);
    }
    if (exento) {
        document.getElementById("facturaExento").value =
            convertirMontoFactura(exento);
    }
    if (gravado) {
        document.getElementById("facturaGravado").value =
            convertirMontoFactura(gravado);
    }
    if (impuesto) {
        document.getElementById("facturaImpuesto").value =
            convertirMontoFactura(impuesto);
    }
    if (total) {
        document.getElementById("facturaTotal").value =
            convertirMontoFactura(total);
    }
    if (descripcion) {
        document.getElementById("facturaDescripcion").value = descripcion;
    }
}

function obtenerFacturasFiltradas() {
    const cliente =
        document.getElementById("filtroClienteFactura").value;
    const desde =
        document.getElementById("filtroFacturaDesde").value;
    const hasta =
        document.getElementById("filtroFacturaHasta").value;
    const palabra =
        document.getElementById("filtroFacturaTexto").value.trim().toLowerCase();

    return facturas.filter(factura => {
        if (cliente && factura.cliente !== cliente) {
            return false;
        }
        if (desde && textoSeguro(factura.fecha) < desde) {
            return false;
        }
        if (hasta && textoSeguro(factura.fecha) > hasta) {
            return false;
        }
        if (palabra) {
            const contenido =
                [
                    factura.cliente,
                    factura.identificacion,
                    factura.numero,
                    factura.descripcion,
                    factura.estado
                ].map(textoSeguro).join(" ").toLowerCase();
            if (!contenido.includes(palabra)) {
                return false;
            }
        }
        return true;
    });
}

function cargarClientesFiltro() {
    const select =
        document.getElementById("filtroClienteFactura");
    const seleccionado =
        select.value;
    const clientes =
        Array.from(new Set(
            facturas.map(factura => textoSeguro(factura.cliente)).filter(Boolean)
        )).sort((a, b) => a.localeCompare(b, "es"));

    select.replaceChildren();
    const todos =
        document.createElement("option");
    todos.value = "";
    todos.textContent = "Todos los clientes";
    select.append(todos);

    for (const cliente of clientes) {
        const opcion =
            document.createElement("option");
        opcion.value = cliente;
        opcion.textContent = cliente;
        select.append(opcion);
    }

    if (clientes.includes(seleccionado)) {
        select.value = seleccionado;
    }
}

function generarXmlFactura(factura) {
    return `<?xml version="1.0" encoding="UTF-8"?>
<Factura>
  <Cliente>${escaparXml(factura.cliente)}</Cliente>
  <IdentificacionCliente>${escaparXml(factura.identificacion)}</IdentificacionCliente>
  <Numero>${escaparXml(factura.numero)}</Numero>
  <Fecha>${escaparXml(factura.fecha)}</Fecha>
  <FechaVencimiento>${escaparXml(factura.vencimiento)}</FechaVencimiento>
  <Descripcion>${escaparXml(factura.descripcion)}</Descripcion>
  <Subtotal>${(Number(factura.subtotal) || 0).toFixed(2)}</Subtotal>
  <Exento>${(Number(factura.exento) || 0).toFixed(2)}</Exento>
  <Gravado>${(Number(factura.gravado) || 0).toFixed(2)}</Gravado>
  <Impuesto>${(Number(factura.impuesto) || 0).toFixed(2)}</Impuesto>
  <Total>${(Number(factura.total) || 0).toFixed(2)}</Total>
  <Estado>${escaparXml(factura.estado)}</Estado>
</Factura>`;
}

function descargarArchivo(contenido, nombre) {
    if (!contenido) {
        alert("El documento adjunto no está disponible.");
        return;
    }

    const url =
        URL.createObjectURL(contenido);
    const enlace =
        document.createElement("a");
    enlace.href = url;
    enlace.download = nombre;
    enlace.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function escaparHtml(valor) {
    return textoSeguro(valor)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;");
}

function imprimirInforme(facturasInforme, titulo) {
    if (facturasInforme.length === 0) {
        alert("No hay facturas para incluir en el informe.");
        return;
    }

    const ventana =
        window.open("", "_blank");
    if (!ventana) {
        alert("Permita las ventanas emergentes para generar el informe.");
        return;
    }

    const totalGeneral =
        facturasInforme.reduce(
            (suma, factura) => suma + (Number(factura.total) || 0),
            0
        );
    const subtotalGeneral =
        facturasInforme.reduce(
            (suma, factura) => suma + (Number(factura.subtotal) || 0),
            0
        );
    const exentoGeneral =
        facturasInforme.reduce(
            (suma, factura) => suma + (Number(factura.exento) || 0),
            0
        );
    const gravadoGeneral =
        facturasInforme.reduce(
            (suma, factura) => suma + (Number(factura.gravado) || (
                Number(factura.exento) ? 0 : (Number(factura.subtotal) || 0)
            )),
            0
        );
    const ivaGeneral =
        facturasInforme.reduce(
            (suma, factura) => suma + (Number(factura.impuesto) || 0),
            0
        );
    const filas =
        facturasInforme.map(factura => `
            <tr>
                <td>${escaparHtml(factura.fecha)}</td>
                <td>${escaparHtml(factura.cliente)}</td>
                <td>${escaparHtml(factura.numero)}</td>
                <td>${escaparHtml(factura.descripcion || "—")}</td>
                <td>${formatoMonto.format(Number(factura.subtotal) || 0)}</td>
                <td>${formatoMonto.format(Number(factura.exento) || 0)}</td>
                <td>${formatoMonto.format(Number(factura.gravado) || (
                    Number(factura.exento) ? 0 : (Number(factura.subtotal) || 0)
                ))}</td>
                <td>${formatoMonto.format(Number(factura.impuesto) || 0)}</td>
                <td>${formatoMonto.format(Number(factura.total) || 0)}</td>
                <td>${escaparHtml(factura.estado)}</td>
            </tr>
        `).join("");

    ventana.document.write(`
        <!DOCTYPE html>
        <html lang="es">
        <head>
            <meta charset="UTF-8">
            <title>${escaparHtml(titulo)}</title>
            <style>
                * { box-sizing: border-box; }
                body { font-family: Arial, sans-serif; color: #172033; margin: 0; padding: 28px; background: #fff; }
                .encabezado-informe { display: flex; justify-content: space-between; align-items: flex-end; padding: 0 0 16px; border-bottom: 3px solid #1d4ed8; }
                .encabezado-informe h1 { margin: 0 0 5px; font-size: 25px; letter-spacing: -0.3px; }
                .encabezado-informe h2 { margin: 0; color: #64748b; font-size: 15px; font-weight: 500; }
                .fecha-informe { text-align: right; color: #475569; font-size: 12px; line-height: 1.6; }
                .resumen { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; margin: 18px 0; }
                .tarjeta-resumen { border: 1px solid #dbe3ee; border-radius: 6px; padding: 11px 10px; background: #f8fafc; }
                .tarjeta-resumen.destacada { background: #eff6ff; border-color: #93b4ef; }
                .tarjeta-resumen span { display: block; color: #64748b; font-size: 10px; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 5px; }
                .tarjeta-resumen strong { display: block; color: #172033; font-size: 14px; }
                .cantidad-facturas { margin: 0 0 10px; color: #475569; font-size: 12px; }
                table { width: 100%; border-collapse: collapse; table-layout: fixed; }
                th, td { border: 1px solid #d9e1ec; padding: 7px 6px; text-align: left; font-size: 9.5px; vertical-align: top; }
                th { background: #1e3a5f; color: #fff; text-transform: uppercase; font-size: 8.5px; letter-spacing: 0.25px; }
                tbody tr:nth-child(even) td { background: #f8fafc; }
                td:nth-child(n+5), th:nth-child(n+5) { text-align: right; }
                .pie-informe { display: flex; justify-content: space-between; margin-top: 14px; color: #64748b; font-size: 10px; }
                @page { size: landscape; margin: 12mm; }
                @media print { body { padding: 0; } }
            </style>
        </head>
        <body>
            <header class="encabezado-informe">
                <div>
                    <h1>Transportes Ulate Cespedes</h1>
                    <h2>${escaparHtml(titulo)}</h2>
                </div>
                <div class="fecha-informe">
                    <strong>Reporte financiero</strong><br>
                    Generado: ${new Date().toLocaleString("es-CR")}
                </div>
            </header>
            <section class="resumen">
                <article class="tarjeta-resumen">
                    <span>Subtotal</span>
                    <strong>${formatoMonto.format(subtotalGeneral)}</strong>
                </article>
                <article class="tarjeta-resumen">
                    <span>Exento</span>
                    <strong>${formatoMonto.format(exentoGeneral)}</strong>
                </article>
                <article class="tarjeta-resumen">
                    <span>Gravado</span>
                    <strong>${formatoMonto.format(gravadoGeneral)}</strong>
                </article>
                <article class="tarjeta-resumen">
                    <span>IVA</span>
                    <strong>${formatoMonto.format(ivaGeneral)}</strong>
                </article>
                <article class="tarjeta-resumen destacada">
                    <span>Total</span>
                    <strong>${formatoMonto.format(totalGeneral)}</strong>
                </article>
            </section>
            <p class="cantidad-facturas"><strong>Facturas incluidas:</strong> ${facturasInforme.length}</p>
            <table>
                <thead>
                    <tr>
                        <th>Fecha</th><th>Cliente</th><th>Factura</th>
                        <th>Descripción</th><th>Subtotal</th><th>Exento</th><th>Gravado</th><th>IVA</th>
                        <th>Total</th><th>Estado</th>
                    </tr>
                </thead>
                <tbody>${filas}</tbody>
            </table>
            <div class="pie-informe">
                <span>Corporacion Ulate Cespedes y Asociados © 2026 CR</span>
                <span>Diseñador: Juan Carlos Ulate Cardenal</span>
            </div>
        </body>
        </html>
    `);
    ventana.document.close();
    ventana.focus();
    ventana.print();
}

function renderizarFacturas() {
    const filtradas =
        obtenerFacturasFiltradas();
    tablaFacturas.replaceChildren();

    const subtotal =
        filtradas.reduce(
            (suma, factura) => suma + (Number(factura.subtotal) || 0),
            0
        );
    const exento =
        filtradas.reduce(
            (suma, factura) => suma + (Number(factura.exento) || 0),
            0
        );
    const gravado =
        filtradas.reduce(
            (suma, factura) => suma + (Number(factura.gravado) || (
                Number(factura.exento) ? 0 : (Number(factura.subtotal) || 0)
            )),
            0
        );
    const iva =
        filtradas.reduce(
            (suma, factura) => suma + (Number(factura.impuesto) || 0),
            0
        );
    const total =
        filtradas.reduce(
            (suma, factura) => suma + (Number(factura.total) || 0),
            0
        );
    document.getElementById("facturasResumen").textContent =
        `${filtradas.length} ${filtradas.length === 1 ? "factura" : "facturas"} | ` +
        `Subtotal: ${formatoMonto.format(subtotal)} | Exento: ${formatoMonto.format(exento)} | ` +
        `Gravado: ${formatoMonto.format(gravado)} | IVA: ${formatoMonto.format(iva)} | ` +
        `Total: ${formatoMonto.format(total)}`;
    document.getElementById("totalResumenSubtotal").textContent =
        formatoMonto.format(subtotal);
    document.getElementById("totalResumenExento").textContent =
        formatoMonto.format(exento);
    document.getElementById("totalResumenGravado").textContent =
        formatoMonto.format(gravado);
    document.getElementById("totalResumenIva").textContent =
        formatoMonto.format(iva);
    document.getElementById("totalResumenTotal").textContent =
        formatoMonto.format(total);
    document.getElementById("totalResumenCantidad").textContent =
        `${filtradas.length} ${filtradas.length === 1 ? "factura" : "facturas"} incluidas`;

    if (filtradas.length === 0) {
        const fila =
            document.createElement("tr");
        const celda =
            document.createElement("td");
        celda.colSpan = 12;
        celda.className = "compras-sin-registros";
        celda.textContent = "No hay facturas que coincidan con los filtros.";
        fila.append(celda);
        tablaFacturas.append(fila);
        return;
    }

    for (const factura of filtradas) {
        const fila =
            document.createElement("tr");
        agregarCelda(fila, factura.fecha);
        agregarCelda(fila, factura.cliente);
        agregarCelda(fila, factura.numero);
        agregarCelda(fila, factura.descripcion || "—");
        agregarCelda(fila, formatoMonto.format(Number(factura.subtotal) || 0));
        agregarCelda(fila, formatoMonto.format(Number(factura.exento) || 0));
        agregarCelda(fila, formatoMonto.format(Number(factura.gravado) || (
            Number(factura.exento) ? 0 : (Number(factura.subtotal) || 0)
        )));
        agregarCelda(fila, formatoMonto.format(Number(factura.impuesto) || 0));
        agregarCelda(fila, formatoMonto.format(Number(factura.total) || 0));
        agregarCelda(fila, factura.estado || "Pendiente");

        const celdaDocumentos =
            document.createElement("td");
        if (factura.xmlBlob) {
            celdaDocumentos.append(
                crearBoton("XML", () =>
                    descargarArchivo(factura.xmlBlob, factura.xmlFileName || `factura-${factura.numero}.xml`)
                )
            );
        }
        if (factura.pdfBlob) {
            celdaDocumentos.append(
                crearBoton("PDF original", () =>
                    descargarArchivo(factura.pdfBlob, factura.pdfFileName || `factura-${factura.numero}.pdf`)
                )
            );
        }
        if (!factura.xmlBlob && !factura.pdfBlob) {
            celdaDocumentos.textContent = "Sin adjuntos";
        }
        fila.append(celdaDocumentos);

        const celdaAcciones =
            document.createElement("td");
        celdaAcciones.append(
            crearBoton("Informe", () =>
                imprimirInforme([factura], `Factura ${factura.numero}`)
            ),
            crearBoton("XML actualizado", () =>
                descargarArchivo(
                    new Blob([generarXmlFactura(factura)], {
                        type: "application/xml;charset=utf-8"
                    }),
                    `factura-${factura.numero}.xml`
                )
            ),
            crearBoton("Eliminar", async () => {
                if (!confirm(`¿Eliminar la factura ${factura.numero}?`)) {
                    return;
                }

                try {
                    await eliminarFacturaLocal(factura.id);
                    await cargarFacturas();
                } catch (error) {
                    alert("No se pudo eliminar la factura: " + error.message);
                }
            }, "compras-boton-eliminar")
        );
        fila.append(celdaAcciones);
        tablaFacturas.append(fila);
    }
}

async function cargarFacturas() {
    try {
        facturas =
            await obtenerTodasLasFacturas();
        facturas.sort((a, b) =>
            String(b.fecha).localeCompare(String(a.fecha))
        );
        cargarClientesFiltro();
        renderizarFacturas();
    } catch (error) {
        console.error("No se pudieron cargar las facturas:", error);
        document.getElementById("facturasResumen").textContent =
            "Error al cargar las facturas.";
    }
}

document.getElementById("btnNuevaFactura")
    .addEventListener("click", () => {
        formFactura.reset();
        document.getElementById("facturaFecha").value =
            new Date().toISOString().slice(0, 10);
        document.getElementById("facturaMensaje").textContent = "";
        formulario.hidden = false;
        formulario.scrollIntoView({ behavior: "smooth", block: "start" });
    });

document.getElementById("btnCerrarFactura")
    .addEventListener("click", () => {
        formulario.hidden = true;
    });

document.getElementById("facturaXml")
    .addEventListener("change", async event => {
        const mensaje =
            document.getElementById("facturaMensaje");
        const archivo =
            event.target.files[0];
        if (!archivo) return;

        try {
            const documento =
                await leerXml(archivo);
            aplicarXml(documento);
            mensaje.textContent =
                "Datos cargados desde el XML. Revise la información antes de guardar.";
        } catch (error) {
            mensaje.textContent = error.message;
        }
    });

document.getElementById("facturaPdf")
    .addEventListener("change", async event => {
        const mensaje =
            document.getElementById("facturaMensaje");
        const archivo =
            event.target.files[0];
        if (!archivo) return;

        try {
            mensaje.textContent =
                "Leyendo el PDF y llenando los campos...";
            const texto =
                await leerPdf(archivo);
            if (!texto.trim()) {
                throw new Error("No se pudo extraer texto del PDF. La factura puede estar escaneada.");
            }
            aplicarPdf(texto);
            mensaje.textContent =
                "Datos cargados desde el PDF. Revise la información antes de guardar.";
        } catch (error) {
            mensaje.textContent =
                error?.message || "No se pudo leer el archivo PDF.";
        }
    });

formFactura.addEventListener("submit", async event => {
    event.preventDefault();

    const archivoXml =
        document.getElementById("facturaXml").files[0] || null;
    const archivoPdf =
        document.getElementById("facturaPdf").files[0] || null;

    try {
        if (archivoXml) {
            aplicarXml(await leerXml(archivoXml));
        }
        if (archivoPdf) {
            aplicarPdf(await leerPdf(archivoPdf));
        }
    } catch (error) {
        document.getElementById("facturaMensaje").textContent = error.message;
        return;
    }

    const cliente =
        document.getElementById("facturaCliente").value.trim();
    const numero =
        document.getElementById("facturaNumero").value.trim();
    const factura = {
        cliente,
        identificacion: document.getElementById("facturaIdentificacion").value.trim(),
        numero,
        claveFactura: `${normalizarClave(cliente)}|${normalizarClave(numero)}`,
        fecha: document.getElementById("facturaFecha").value,
        vencimiento: document.getElementById("facturaVencimiento").value,
        subtotal: Math.round(((Number(document.getElementById("facturaSubtotal").value) || 0) + Number.EPSILON) * 100) / 100,
        exento: Math.round(((Number(document.getElementById("facturaExento").value) || 0) + Number.EPSILON) * 100) / 100,
        gravado: Math.round(((Number(document.getElementById("facturaGravado").value) || 0) + Number.EPSILON) * 100) / 100,
        impuesto: Math.round(((Number(document.getElementById("facturaImpuesto").value) || 0) + Number.EPSILON) * 100) / 100,
        total: Math.round(((Number(document.getElementById("facturaTotal").value) || 0) + Number.EPSILON) * 100) / 100,
        descripcion: document.getElementById("facturaDescripcion").value.trim(),
        estado: document.getElementById("facturaEstado").value,
        xmlFileName: archivoXml?.name || "",
        xmlBlob: archivoXml,
        pdfFileName: archivoPdf?.name || "",
        pdfBlob: archivoPdf,
        createdAt: new Date().toISOString()
    };

    try {
        await registrarFacturaLocal(factura);
        formulario.hidden = true;
        formFactura.reset();
        await cargarFacturas();
    } catch (error) {
        const mensaje =
            error.name === "ConstraintError"
                ? "Ya existe una factura con ese número para este cliente."
                : `No se pudo guardar la factura: ${error.message}`;
        document.getElementById("facturaMensaje").textContent = mensaje;
    }
});

for (const id of [
    "filtroClienteFactura",
    "filtroFacturaDesde",
    "filtroFacturaHasta"
]) {
    document.getElementById(id)
        .addEventListener("change", renderizarFacturas);
}

document.getElementById("filtroFacturaTexto")
    .addEventListener("input", renderizarFacturas);

document.getElementById("btnLimpiarFiltrosFacturas")
    .addEventListener("click", () => {
        document.getElementById("filtroClienteFactura").value = "";
        document.getElementById("filtroFacturaDesde").value = "";
        document.getElementById("filtroFacturaHasta").value = "";
        document.getElementById("filtroFacturaTexto").value = "";
        renderizarFacturas();
    });

document.getElementById("btnInformeFacturas")
    .addEventListener("click", () =>
        imprimirInforme(obtenerFacturasFiltradas(), "Informe de facturación")
    );

document.getElementById("btnExportarFacturasXml")
    .addEventListener("click", () => {
        const filtradas =
            obtenerFacturasFiltradas();
        if (filtradas.length === 0) {
            alert("No hay facturas para exportar.");
            return;
        }

        const contenido =
            `<?xml version="1.0" encoding="UTF-8"?>\n<Facturas>\n${filtradas
                .map(factura =>
                    generarXmlFactura(factura)
                        .replace('<?xml version="1.0" encoding="UTF-8"?>\n', "")
                        .split("\n")
                        .map(linea => `  ${linea}`)
                        .join("\n")
                )
                .join("\n")}\n</Facturas>`;
        descargarArchivo(
            new Blob([contenido], { type: "application/xml;charset=utf-8" }),
            "facturas.xml"
        );
    });

cargarFacturas();
