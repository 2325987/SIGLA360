import { obtenerTodosLosGastos } from "./localDatabase.js";

if (!sessionStorage.getItem("transportesUlateCespedes.sesion")) {
    window.location.replace("index.html");
}

const tabla =
    document.getElementById("tablaGastos");

let todosLosGastos = [];

const formatoMonto =
    new Intl.NumberFormat("es-CR", {
        style: "currency",
        currency: "CRC",
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });

const formatoCantidad =
    new Intl.NumberFormat("es-CR", {
        maximumFractionDigits: 3
    });

function agregarCelda(fila, valor) {
    const celda =
        document.createElement("td");
    celda.textContent =
        String(valor ?? "");
    fila.append(celda);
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

function obtenerGastosFiltrados() {
    const proveedor =
        document.getElementById("filtroProveedorGasto").value;
    const fechaDesde =
        document.getElementById("filtroFechaDesde").value;
    const fechaHasta =
        document.getElementById("filtroFechaHasta").value;
    const palabra =
        textoSeguro(document.getElementById("filtroPalabraGasto").value)
            .toLowerCase();

    return todosLosGastos.filter(gasto => {
        const proveedorGasto =
            textoSeguro(gasto.proveedor) || "Sin proveedor";

        if (proveedor && proveedorGasto !== proveedor) {
            return false;
        }

        if (fechaDesde && textoSeguro(gasto.fecha) < fechaDesde) {
            return false;
        }

        if (fechaHasta && textoSeguro(gasto.fecha) > fechaHasta) {
            return false;
        }

        if (palabra) {
            const contenido =
                [
                    proveedorGasto,
                    gasto.descripcion,
                    gasto.codigo,
                    gasto.unidad
                ]
                    .map(textoSeguro)
                    .join(" ")
                    .toLowerCase();

            if (!contenido.includes(palabra)) {
                return false;
            }
        }

        return true;
    });
}

function cargarProveedores() {
    const select =
        document.getElementById("filtroProveedorGasto");
    const valorActual =
        select.value;
    const proveedores =
        Array.from(new Set(
            todosLosGastos.map(gasto =>
                textoSeguro(gasto.proveedor) || "Sin proveedor"
            )
        ))
            .sort((a, b) => a.localeCompare(b, "es"));

    select.replaceChildren();
    const todos =
        document.createElement("option");
    todos.value = "";
    todos.textContent = "Todos los proveedores";
    select.append(todos);

    for (const proveedor of proveedores) {
        const opcion =
            document.createElement("option");
        opcion.value = proveedor;
        opcion.textContent = proveedor;
        select.append(opcion);
    }

    if (proveedores.includes(valorActual)) {
        select.value = valorActual;
    }
}

function renderizarGastos(gastos) {
    tabla.replaceChildren();

    document.getElementById("gastosResumen").textContent =
        `${gastos.length} ${gastos.length === 1 ? "gasto encontrado" : "gastos encontrados"}`;

    const total =
        gastos.reduce(
            (suma, gasto) => suma + (Number(gasto.monto) || 0),
            0
        );

    document.getElementById("gastosTotal").textContent =
        formatoMonto.format(total);

    if (gastos.length === 0) {
        const fila =
            document.createElement("tr");
        const celda =
            document.createElement("td");
        celda.colSpan = 8;
        celda.className = "compras-sin-registros";
        celda.textContent =
            "No hay gastos que coincidan con los filtros.";
        fila.append(celda);
        tabla.append(fila);
        return;
    }

    for (const gasto of gastos) {
        const fila =
            document.createElement("tr");
        agregarCelda(fila, gasto.fecha);
        agregarCelda(fila, gasto.proveedor || "Sin proveedor");
        agregarCelda(fila, gasto.codigo || "—");
        agregarCelda(fila, gasto.descripcion);
        agregarCelda(
            fila,
            formatoCantidad.format(Number(gasto.cantidad) || 0)
        );
        agregarCelda(fila, gasto.unidad || "—");
        agregarCelda(
            fila,
            formatoMonto.format(Number(gasto.precioUnitario) || 0)
        );
        agregarCelda(
            fila,
            formatoMonto.format(Number(gasto.monto) || 0)
        );
        tabla.append(fila);
    }
}

function obtenerCriteriosInforme() {
    const proveedor =
        document.getElementById("filtroProveedorGasto").value;
    const desde =
        document.getElementById("filtroFechaDesde").value;
    const hasta =
        document.getElementById("filtroFechaHasta").value;
    const palabra =
        document.getElementById("filtroPalabraGasto").value.trim();
    const criterios = [];

    if (proveedor) criterios.push(`Proveedor: ${proveedor}`);
    if (desde) criterios.push(`Desde: ${desde}`);
    if (hasta) criterios.push(`Hasta: ${hasta}`);
    if (palabra) criterios.push(`Palabra clave: ${palabra}`);

    return criterios.length
        ? criterios.join(" | ")
        : "Sin filtros";
}

function generarInforme() {
    const gastos =
        obtenerGastosFiltrados();

    if (gastos.length === 0) {
        alert("No hay gastos para incluir en el informe.");
        return;
    }

    const total =
        gastos.reduce(
            (suma, gasto) => suma + (Number(gasto.monto) || 0),
            0
        );

    const ventana =
        window.open("", "_blank");

    if (!ventana) {
        alert("Permita las ventanas emergentes para generar el informe.");
        return;
    }

    const filas =
        gastos.map(gasto => `
            <tr>
                <td>${escaparHtml(gasto.fecha)}</td>
                <td>${escaparHtml(gasto.proveedor || "Sin proveedor")}</td>
                <td>${escaparHtml(gasto.codigo || "—")}</td>
                <td>${escaparHtml(gasto.descripcion)}</td>
                <td>${formatoCantidad.format(Number(gasto.cantidad) || 0)}</td>
                <td>${escaparHtml(gasto.unidad || "—")}</td>
                <td>${formatoMonto.format(Number(gasto.precioUnitario) || 0)}</td>
                <td>${formatoMonto.format(Number(gasto.monto) || 0)}</td>
            </tr>
        `).join("");

    ventana.document.write(`
        <!DOCTYPE html>
        <html lang="es">
        <head>
            <meta charset="UTF-8">
            <title>Informe de gastos</title>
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
            <h2>Informe de gastos</h2>
            <p><strong>Criterios:</strong> ${escaparHtml(obtenerCriteriosInforme())}</p>
            <p><strong>Generado:</strong> ${new Date().toLocaleString("es-CR")}</p>
            <table>
                <thead>
                    <tr>
                        <th>Fecha</th>
                        <th>Proveedor</th>
                        <th>Código</th>
                        <th>Producto</th>
                        <th>Cantidad</th>
                        <th>Unidad</th>
                        <th>Precio unitario</th>
                        <th>Gasto</th>
                    </tr>
                </thead>
                <tbody>${filas}</tbody>
            </table>
            <p class="total"><strong>Total: ${formatoMonto.format(total)}</strong></p>
        </body>
        </html>
    `);
    ventana.document.close();
    ventana.focus();
    ventana.print();
}

async function cargarGastos() {
    try {
        todosLosGastos =
            await obtenerTodosLosGastos();

        todosLosGastos.sort((a, b) =>
            String(b.createdAt).localeCompare(String(a.createdAt))
        );

        cargarProveedores();
        renderizarGastos(obtenerGastosFiltrados());
    } catch (error) {
        console.error("No se pudieron cargar los gastos:", error);
        document.getElementById("gastosResumen").textContent =
            "Error al cargar los gastos.";
    }
}

cargarGastos();

document.getElementById("filtroProveedorGasto")
    .addEventListener("change", () =>
        renderizarGastos(obtenerGastosFiltrados())
    );

document.getElementById("filtroFechaDesde")
    .addEventListener("change", () =>
        renderizarGastos(obtenerGastosFiltrados())
    );

document.getElementById("filtroFechaHasta")
    .addEventListener("change", () =>
        renderizarGastos(obtenerGastosFiltrados())
    );

document.getElementById("filtroPalabraGasto")
    .addEventListener("input", () =>
        renderizarGastos(obtenerGastosFiltrados())
    );

document.getElementById("btnLimpiarFiltrosGasto")
    .addEventListener("click", () => {
        document.getElementById("filtroProveedorGasto").value = "";
        document.getElementById("filtroFechaDesde").value = "";
        document.getElementById("filtroFechaHasta").value = "";
        document.getElementById("filtroPalabraGasto").value = "";
        renderizarGastos(todosLosGastos);
    });

document.getElementById("btnInformeGastos")
    .addEventListener("click", generarInforme);
