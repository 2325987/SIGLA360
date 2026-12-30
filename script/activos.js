import {
    obtenerTodosLosActivos,
    registrarActivoLocal,
    modificarActivoLocal,
    eliminarActivoLocal,
    obtenerTodasLasCompras
} from "./localDatabase.js";

if (!sessionStorage.getItem("transportesUlateCespedes.sesion")) {
    window.location.replace("index.html");
}

const formulario =
    document.getElementById("formularioActivo");
const formActivo =
    document.getElementById("formActivo");
const tablaActivos =
    document.getElementById("tablaActivos");

let activos = [];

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

function calcularDepreciacion(costo, vidaUtil) {
    const valor =
        Number(costo) || 0;
    const anos =
        Number(vidaUtil) || 0;
    const anual =
        anos > 0 ? valor / anos : 0;

    return {
        anual,
        mensual: anual / 12,
        diaria: anual / 12 / 30
    };
}

function actualizarDepreciacionFormulario() {
    const depreciacion =
        calcularDepreciacion(
            document.getElementById("activoCosto").value,
            document.getElementById("activoVidaUtil").value
        );

    document.getElementById("activoDepreciacionDiaria").textContent =
        formatoMonto.format(depreciacion.diaria);
    document.getElementById("activoDepreciacionMensual").textContent =
        formatoMonto.format(depreciacion.mensual);
    document.getElementById("activoDepreciacionAnual").textContent =
        formatoMonto.format(depreciacion.anual);
}

function escaparHtml(valor) {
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

function limpiarFormulario() {
    formActivo.reset();
    document.getElementById("activoId").value = "";
    document.getElementById("activoVidaUtil").value = "5";
    document.getElementById("activoEstado").value = "Disponible";
    document.getElementById("activoFechaCompra").value =
        new Date().toISOString().slice(0, 10);
    document.getElementById("tituloFormularioActivo").textContent =
        "Registrar activo";
    document.getElementById("activoMensaje").textContent = "";
    actualizarDepreciacionFormulario();
}

function abrirFormulario(activo = null) {
    limpiarFormulario();

    if (activo) {
        document.getElementById("activoId").value = activo.id;
        document.getElementById("activoCodigo").value = activo.codigo || "";
        document.getElementById("activoNombre").value = activo.nombre || "";
        document.getElementById("activoCategoria").value = activo.categoria || "";
        document.getElementById("activoMarca").value = activo.marca || "";
        document.getElementById("activoModelo").value = activo.modelo || "";
        document.getElementById("activoSerie").value = activo.serie || "";
        document.getElementById("activoPlaca").value = activo.placa || "";
        document.getElementById("activoProveedor").value = activo.proveedor || "";
        document.getElementById("activoFactura").value = activo.factura || "";
        document.getElementById("activoFechaCompra").value = activo.fechaCompra || "";
        document.getElementById("activoCosto").value = activo.costo || 0;
        document.getElementById("activoVidaUtil").value = activo.vidaUtil || 5;
        document.getElementById("activoUbicacion").value = activo.ubicacion || "";
        document.getElementById("activoResponsable").value = activo.responsable || "";
        document.getElementById("activoEstado").value = activo.estado || "Disponible";
        document.getElementById("activoObservaciones").value = activo.observaciones || "";
        document.getElementById("tituloFormularioActivo").textContent =
            "Editar ficha de activo";
    }

    actualizarDepreciacionFormulario();
    formulario.hidden = false;
    formulario.scrollIntoView({ behavior: "smooth", block: "start" });
}

function obtenerActivosFiltrados() {
    const categoria =
        document.getElementById("filtroActivoCategoria").value;
    const estado =
        document.getElementById("filtroActivoEstado").value;
    const texto =
        document.getElementById("filtroActivoTexto").value.trim().toLowerCase();

    return activos.filter(activo => {
        if (categoria && activo.categoria !== categoria) {
            return false;
        }

        if (estado && activo.estado !== estado) {
            return false;
        }

        if (texto) {
            const contenido =
                [
                    activo.codigo,
                    activo.nombre,
                    activo.categoria,
                    activo.marca,
                    activo.modelo,
                    activo.serie,
                    activo.placa,
                    activo.proveedor
                ].map(textoSeguro).join(" ").toLowerCase();

            if (!contenido.includes(texto)) {
                return false;
            }
        }

        return true;
    });
}

function cargarOpcionesFiltro() {
    const filtroCategoria =
        document.getElementById("filtroActivoCategoria");
    const categoriaActual =
        filtroCategoria.value;
    const categorias =
        Array.from(new Set(activos.map(activo => textoSeguro(activo.categoria)).filter(Boolean)))
            .sort((a, b) => a.localeCompare(b, "es"));

    filtroCategoria.replaceChildren();
    const opcionTodos =
        document.createElement("option");
    opcionTodos.value = "";
    opcionTodos.textContent = "Todos";
    filtroCategoria.append(opcionTodos);

    for (const categoria of categorias) {
        const opcion =
            document.createElement("option");
        opcion.value = categoria;
        opcion.textContent = categoria;
        filtroCategoria.append(opcion);
    }

    if (categorias.includes(categoriaActual)) {
        filtroCategoria.value = categoriaActual;
    }

    const filtroEstado =
        document.getElementById("filtroActivoEstado");
    const estadoActual =
        filtroEstado.value;
    const estados =
        Array.from(new Set(activos.map(activo => textoSeguro(activo.estado)).filter(Boolean)))
            .sort((a, b) => a.localeCompare(b, "es"));

    filtroEstado.replaceChildren();
    const estadoTodos =
        document.createElement("option");
    estadoTodos.value = "";
    estadoTodos.textContent = "Todos";
    filtroEstado.append(estadoTodos);

    for (const estado of estados) {
        const opcion =
            document.createElement("option");
        opcion.value = estado;
        opcion.textContent = estado;
        filtroEstado.append(opcion);
    }

    if (estados.includes(estadoActual)) {
        filtroEstado.value = estadoActual;
    }
}

function imprimirFichaActivo(activo) {
    const ventana =
        window.open("", "_blank");

    if (!ventana) {
        alert("Permita las ventanas emergentes para imprimir la ficha.");
        return;
    }

    const depreciacion =
        calcularDepreciacion(activo.costo, activo.vidaUtil);

    ventana.document.write(`
        <!DOCTYPE html>
        <html lang="es">
        <head>
            <meta charset="UTF-8">
            <title>Ficha de activo ${escaparHtml(activo.codigo)}</title>
            <style>
                body { font-family: Arial, sans-serif; color: #1e293b; padding: 28px; }
                h1 { margin-bottom: 4px; }
                h2 { color: #64748b; font-size: 15px; margin-top: 0; }
                table { width: 100%; border-collapse: collapse; margin-top: 20px; }
                th, td { border: 1px solid #cbd5e1; padding: 9px; text-align: left; }
                th { width: 23%; background: #eff6ff; }
                @media print { body { padding: 0; } }
            </style>
        </head>
        <body>
            <h1>Transportes Ulate Cespedes</h1>
            <h2>Ficha de activo empresarial</h2>
            <table>
                <tr><th>Código</th><td>${escaparHtml(activo.codigo)}</td><th>Estado</th><td>${escaparHtml(activo.estado)}</td></tr>
                <tr><th>Descripción</th><td colspan="3">${escaparHtml(activo.nombre)}</td></tr>
                <tr><th>Categoría</th><td>${escaparHtml(activo.categoria)}</td><th>Marca / modelo</th><td>${escaparHtml([activo.marca, activo.modelo].filter(Boolean).join(" / ") || "—")}</td></tr>
                <tr><th>Serie / chasis</th><td>${escaparHtml(activo.serie || "—")}</td><th>Placa</th><td>${escaparHtml(activo.placa || "—")}</td></tr>
                <tr><th>Proveedor</th><td>${escaparHtml(activo.proveedor || "—")}</td><th>Factura</th><td>${escaparHtml(activo.factura || "—")}</td></tr>
                <tr><th>Fecha de compra</th><td>${escaparHtml(activo.fechaCompra)}</td><th>Costo</th><td>${formatoMonto.format(Number(activo.costo) || 0)}</td></tr>
                <tr><th>Vida útil</th><td>${escaparHtml(activo.vidaUtil)} años</td><th>Depreciación diaria</th><td>${formatoMonto.format(depreciacion.diaria)}</td></tr>
                <tr><th>Depreciación mensual</th><td>${formatoMonto.format(depreciacion.mensual)}</td><th>Depreciación anual</th><td>${formatoMonto.format(depreciacion.anual)}</td></tr>
                <tr><th>Ubicación</th><td>${escaparHtml(activo.ubicacion || "—")}</td><th>Responsable</th><td>${escaparHtml(activo.responsable || "—")}</td></tr>
                <tr><th>Observaciones</th><td colspan="3">${escaparHtml(activo.observaciones || "—")}</td></tr>
            </table>
            <p><strong>Generado:</strong> ${new Date().toLocaleString("es-CR")}</p>
        </body>
        </html>
    `);
    ventana.document.close();
    ventana.focus();
    ventana.print();
}

function renderizarActivos() {
    const filtrados =
        obtenerActivosFiltrados();
    tablaActivos.replaceChildren();

    document.getElementById("activosResumen").textContent =
        `${filtrados.length} ${filtrados.length === 1 ? "activo encontrado" : "activos encontrados"}`;

    if (filtrados.length === 0) {
        const fila =
            document.createElement("tr");
        const celda =
            document.createElement("td");
        celda.colSpan = 13;
        celda.className = "compras-sin-registros";
        celda.textContent =
            "No hay activos registrados.";
        fila.append(celda);
        tablaActivos.append(fila);
        return;
    }

    activos.sort((a, b) =>
        String(a.codigo).localeCompare(String(b.codigo), "es")
    );

    for (const activo of filtrados) {
        const depreciacion =
            calcularDepreciacion(activo.costo, activo.vidaUtil);
        const fila =
            document.createElement("tr");
        agregarCelda(fila, activo.codigo);
        agregarCelda(fila, activo.nombre);
        agregarCelda(fila, activo.categoria);
        agregarCelda(
            fila,
            [activo.marca, activo.modelo].filter(Boolean).join(" / ") || "—"
        );
        agregarCelda(
            fila,
            [activo.serie, activo.placa].filter(Boolean).join(" / ") || "—"
        );
        agregarCelda(fila, activo.proveedor || "—");
        agregarCelda(fila, activo.fechaCompra);
        agregarCelda(fila, formatoMonto.format(Number(activo.costo) || 0));
        agregarCelda(fila, formatoMonto.format(depreciacion.diaria));
        agregarCelda(fila, formatoMonto.format(depreciacion.mensual));
        agregarCelda(fila, formatoMonto.format(depreciacion.anual));
        agregarCelda(fila, activo.estado);

        const celdaAcciones =
            document.createElement("td");
        celdaAcciones.append(
            crearBoton("Ficha", () => imprimirFichaActivo(activo)),
            crearBoton("Editar", () => abrirFormulario(activo)),
            crearBoton("Eliminar", async () => {
                if (!confirm(`¿Eliminar el activo ${activo.codigo}?`)) {
                    return;
                }

                await eliminarActivoLocal(activo.id);
                await cargarActivos();
            }, "compras-boton-eliminar")
        );
        fila.append(celdaAcciones);
        tablaActivos.append(fila);
    }
}

async function cargarActivos() {
    try {
        activos =
            await obtenerTodosLosActivos();
        cargarOpcionesFiltro();
        renderizarActivos();
    } catch (error) {
        console.error("No se pudieron cargar los activos:", error);
        document.getElementById("activosResumen").textContent =
            "Error al cargar los activos.";
    }
}

async function precargarDesdeCompra() {
    const parametros =
        new URLSearchParams(window.location.search);
    const compraId =
        Number(parametros.get("compra"));

    if (!compraId) {
        return;
    }

    const compras =
        await obtenerTodasLasCompras();
    const compra =
        compras.find(item => item.id === compraId);

    if (!compra) {
        return;
    }

    abrirFormulario();
    document.getElementById("activoProveedor").value =
        compra.proveedor || "";
    document.getElementById("activoFactura").value =
        compra.factura || "";
    document.getElementById("activoFechaCompra").value =
        compra.fecha || "";
    document.getElementById("activoCosto").value =
        compra.total || 0;
    document.getElementById("activoNombre").value =
        compra.descripcion || compra.productos?.map(producto => producto.nombre).join(", ") || "";
    document.getElementById("activoObservaciones").value =
        compra.descripcion || "";
}

document.getElementById("btnNuevoActivo")
    .addEventListener("click", () => abrirFormulario());

document.getElementById("btnCerrarActivo")
    .addEventListener("click", () => {
        formulario.hidden = true;
    });

formActivo.addEventListener("submit", async event => {
    event.preventDefault();

    const activo = {
        codigo: document.getElementById("activoCodigo").value.trim(),
        nombre: document.getElementById("activoNombre").value.trim(),
        categoria: document.getElementById("activoCategoria").value,
        marca: document.getElementById("activoMarca").value.trim(),
        modelo: document.getElementById("activoModelo").value.trim(),
        serie: document.getElementById("activoSerie").value.trim(),
        placa: document.getElementById("activoPlaca").value.trim(),
        proveedor: document.getElementById("activoProveedor").value.trim(),
        factura: document.getElementById("activoFactura").value.trim(),
        fechaCompra: document.getElementById("activoFechaCompra").value,
        costo: Math.round(((Number(document.getElementById("activoCosto").value) || 0) + Number.EPSILON) * 100) / 100,
        vidaUtil: Number(document.getElementById("activoVidaUtil").value) || 0,
        ubicacion: document.getElementById("activoUbicacion").value.trim(),
        responsable: document.getElementById("activoResponsable").value.trim(),
        estado: document.getElementById("activoEstado").value,
        observaciones: document.getElementById("activoObservaciones").value.trim(),
        updatedAt: new Date().toISOString()
    };

    const id =
        Number(document.getElementById("activoId").value);

    try {
        if (id) {
            await modificarActivoLocal({ ...activo, id });
        } else {
            activo.createdAt = new Date().toISOString();
            await registrarActivoLocal(activo);
        }

        formulario.hidden = true;
        await cargarActivos();
    } catch (error) {
        document.getElementById("activoMensaje").textContent =
            "No se pudo guardar la ficha: " + error.message;
    }
});

document.getElementById("filtroActivoCategoria")
    .addEventListener("change", renderizarActivos);
document.getElementById("filtroActivoEstado")
    .addEventListener("change", renderizarActivos);
document.getElementById("filtroActivoTexto")
    .addEventListener("input", renderizarActivos);

document.getElementById("activoCosto")
    .addEventListener("input", actualizarDepreciacionFormulario);
document.getElementById("activoVidaUtil")
    .addEventListener("input", actualizarDepreciacionFormulario);

document.getElementById("btnLimpiarFiltrosActivos")
    .addEventListener("click", () => {
        document.getElementById("filtroActivoCategoria").value = "";
        document.getElementById("filtroActivoEstado").value = "";
        document.getElementById("filtroActivoTexto").value = "";
        renderizarActivos();
    });

document.getElementById("btnInformeActivos")
    .addEventListener("click", () => {
        const filtrados =
            obtenerActivosFiltrados();

        if (filtrados.length === 0) {
            alert("No hay activos para incluir en el informe.");
            return;
        }

        const totalCosto =
            filtrados.reduce(
                (suma, activo) => suma + (Number(activo.costo) || 0),
                0
            );

        const ventana =
            window.open("", "_blank");

        if (!ventana) {
            alert("Permita las ventanas emergentes para generar el informe.");
            return;
        }

        const filas =
            filtrados.map(activo => {
                const depreciacion =
                    calcularDepreciacion(activo.costo, activo.vidaUtil);

                return `
                <tr>
                    <td>${escaparHtml(activo.codigo)}</td>
                    <td>${escaparHtml(activo.nombre)}</td>
                    <td>${escaparHtml(activo.categoria)}</td>
                    <td>${escaparHtml([activo.marca, activo.modelo].filter(Boolean).join(" / ") || "—")}</td>
                    <td>${escaparHtml([activo.serie, activo.placa].filter(Boolean).join(" / ") || "—")}</td>
                    <td>${escaparHtml(activo.proveedor || "—")}</td>
                    <td>${escaparHtml(activo.fechaCompra)}</td>
                    <td>${formatoMonto.format(Number(activo.costo) || 0)}</td>
                    <td>${formatoMonto.format(depreciacion.diaria)}</td>
                    <td>${formatoMonto.format(depreciacion.mensual)}</td>
                    <td>${formatoMonto.format(depreciacion.anual)}</td>
                    <td>${escaparHtml(activo.estado)}</td>
                </tr>
            `;
            }).join("");

        ventana.document.write(`
            <!DOCTYPE html>
            <html lang="es">
            <head>
                <meta charset="UTF-8">
                <title>Informe de activos</title>
                <style>
                    body { font-family: Arial, sans-serif; color: #1e293b; padding: 28px; }
                    h1 { margin-bottom: 4px; }
                    h2 { color: #64748b; font-size: 14px; margin-top: 0; }
                    table { width: 100%; border-collapse: collapse; margin-top: 20px; }
                    th, td { border: 1px solid #cbd5e1; padding: 8px; text-align: left; font-size: 11px; }
                    th { background: #eff6ff; }
                    .total { text-align: right; font-size: 18px; margin-top: 16px; }
                    @media print { body { padding: 0; } }
                </style>
            </head>
            <body>
                <h1>Transportes Ulate Cespedes</h1>
                <h2>Informe de activos</h2>
                <p><strong>Generado:</strong> ${new Date().toLocaleString("es-CR")}</p>
                <table>
                    <thead>
                        <tr>
                            <th>Código</th>
                            <th>Activo</th>
                            <th>Categoría</th>
                            <th>Marca / modelo</th>
                            <th>Serie / placa</th>
                            <th>Proveedor</th>
                            <th>Fecha compra</th>
                            <th>Costo</th>
                            <th>Dep. diaria</th>
                            <th>Dep. mensual</th>
                            <th>Dep. anual</th>
                            <th>Estado</th>
                        </tr>
                    </thead>
                    <tbody>${filas}</tbody>
                </table>
                <p class="total"><strong>Activos: ${filtrados.length} | Costo total: ${formatoMonto.format(totalCosto)}</strong></p>
            </body>
            </html>
        `);
        ventana.document.close();
        ventana.focus();
        ventana.print();
    });

cargarActivos().then(precargarDesdeCompra);
