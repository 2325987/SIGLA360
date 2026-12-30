import {
    obtenerTodasLasFacturas,
    obtenerTodasLasCompras,
    obtenerTodosLosGastos
} from "./localDatabase.js";

if (!sessionStorage.getItem("transportesUlateCespedes.sesion")) {
    window.location.replace("index.html");
}

const formatoMonto =
    new Intl.NumberFormat("es-CR", {
        style: "currency",
        currency: "CRC",
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });

let datos = {
    facturas: [],
    compras: [],
    gastos: []
};

function redondearMonto(valor) {
    return Math.round((valor + Number.EPSILON) * 100) / 100;
}

function obtenerRango() {
    return {
        desde: document.getElementById("resultadoFechaDesde").value,
        hasta: document.getElementById("resultadoFechaHasta").value
    };
}

function estaEnPeriodo(fecha, desde, hasta) {
    const fechaNormalizada =
        String(fecha || "").slice(0, 10);

    if (!fechaNormalizada) {
        return false;
    }

    return (!desde || fechaNormalizada >= desde) &&
        (!hasta || fechaNormalizada <= hasta);
}

function filtrarDatos() {
    const { desde, hasta } =
        obtenerRango();

    if (desde && hasta && desde > hasta) {
        throw new Error("La fecha inicial no puede ser posterior a la fecha final.");
    }

    const facturas =
        datos.facturas.filter(factura =>
            estaEnPeriodo(factura.fecha, desde, hasta) &&
            String(factura.estado || "").toLowerCase() !== "anulada"
        );
    const compras =
        datos.compras.filter(compra =>
            estaEnPeriodo(compra.fecha, desde, hasta) &&
            compra.clasificacion !== "gasto"
        );
    const gastos =
        datos.gastos.filter(gasto =>
            estaEnPeriodo(gasto.fecha, desde, hasta)
        );

    const ingresosTotal =
        redondearMonto(
            facturas.reduce(
                (suma, factura) => suma + (Number(factura.total) || 0),
                0
            )
        );
    const comprasTotal =
        redondearMonto(
            compras.reduce(
                (suma, compra) => suma + (Number(compra.total) || 0),
                0
            )
        );
    const utilidadBruta =
        redondearMonto(ingresosTotal - comprasTotal);
    const gastosTotal =
        redondearMonto(
            gastos.reduce(
                (suma, gasto) => suma + (Number(gasto.monto) || 0),
                0
            )
        );
    const utilidadNeta =
        redondearMonto(utilidadBruta - gastosTotal);

    return {
        desde,
        hasta,
        facturas,
        compras,
        gastos,
        ingresosTotal,
        comprasTotal,
        utilidadBruta,
        gastosTotal,
        utilidadNeta,
        margenBruto: ingresosTotal ? (utilidadBruta / ingresosTotal) * 100 : 0,
        margenNeto: ingresosTotal ? (utilidadNeta / ingresosTotal) * 100 : 0
    };
}

function actualizarColorResultado(elemento, monto) {
    elemento.classList.toggle("resultado-negativo", monto < 0);
    elemento.classList.toggle("resultado-positivo", monto >= 0);
}

function actualizarEstadoResultados() {
    const estado =
        document.getElementById("resultadosEstado");

    try {
        const resultado =
            filtrarDatos();

        document.getElementById("resultadoIngresos").textContent =
            formatoMonto.format(resultado.ingresosTotal);
        document.getElementById("resultadoCompras").textContent =
            `− ${formatoMonto.format(resultado.comprasTotal)}`;
        document.getElementById("resultadoUtilidadBruta").textContent =
            formatoMonto.format(resultado.utilidadBruta);
        document.getElementById("resultadoGastos").textContent =
            `− ${formatoMonto.format(resultado.gastosTotal)}`;
        document.getElementById("resultadoUtilidadNeta").textContent =
            formatoMonto.format(resultado.utilidadNeta);

        document.getElementById("resultadoCantidadFacturas").textContent =
            `${resultado.facturas.length} ${resultado.facturas.length === 1 ? "factura" : "facturas"} incluidas`;
        document.getElementById("resultadoCantidadCompras").textContent =
            `${resultado.compras.length} ${resultado.compras.length === 1 ? "compra" : "compras"} de inventario`;
        document.getElementById("resultadoCantidadGastos").textContent =
            `${resultado.gastos.length} ${resultado.gastos.length === 1 ? "registro" : "registros"} incluidos`;
        document.getElementById("resultadoMargenBruto").textContent =
            `Margen bruto: ${resultado.margenBruto.toFixed(2)}%`;
        document.getElementById("resultadoMargenNeto").textContent =
            `Margen neto: ${resultado.margenNeto.toFixed(2)}%`;

        document.getElementById("lineaIngresos").textContent =
            formatoMonto.format(resultado.ingresosTotal);
        document.getElementById("lineaCompras").textContent =
            `(${formatoMonto.format(resultado.comprasTotal)})`;
        document.getElementById("lineaUtilidadBruta").textContent =
            formatoMonto.format(resultado.utilidadBruta);
        document.getElementById("lineaGastos").textContent =
            `(${formatoMonto.format(resultado.gastosTotal)})`;
        document.getElementById("lineaUtilidadNeta").textContent =
            formatoMonto.format(resultado.utilidadNeta);

        actualizarColorResultado(
            document.getElementById("resultadoUtilidadBruta"),
            resultado.utilidadBruta
        );
        actualizarColorResultado(
            document.getElementById("resultadoUtilidadNeta"),
            resultado.utilidadNeta
        );
        actualizarColorResultado(
            document.getElementById("lineaUtilidadBruta"),
            resultado.utilidadBruta
        );
        actualizarColorResultado(
            document.getElementById("lineaUtilidadNeta"),
            resultado.utilidadNeta
        );

        document.getElementById("resultadoPeriodoEtiqueta").textContent =
            resultado.desde || resultado.hasta
                ? `Período: ${resultado.desde || "inicio"} al ${resultado.hasta || "hoy"}`
                : "Período completo";
        estado.textContent =
            "Valores calculados con las facturas, compras de inventario y gastos registrados.";
        estado.classList.remove("resultados-error");
        return resultado;
    } catch (error) {
        estado.textContent = error.message;
        estado.classList.add("resultados-error");
        return null;
    }
}

function imprimirEstadoResultados() {
    const resultado =
        actualizarEstadoResultados();

    if (!resultado) {
        return;
    }

    const ventana =
        window.open("", "_blank");
    if (!ventana) {
        alert("Permita las ventanas emergentes para imprimir o guardar el reporte en PDF.");
        return;
    }

    const periodo =
        resultado.desde || resultado.hasta
            ? `${resultado.desde || "Inicio"} al ${resultado.hasta || "Hoy"}`
            : "Todo el historial";
    const fila =
        (etiqueta, valor, clase = "") =>
            `<tr class="${clase}"><td>${etiqueta}</td><td>${formatoMonto.format(valor)}</td></tr>`;

    ventana.document.write(`
        <!DOCTYPE html>
        <html lang="es">
        <head>
            <meta charset="UTF-8">
            <title>Estado de resultados</title>
            <style>
                body { font-family: Arial, sans-serif; color: #172033; max-width: 900px; margin: 36px auto; padding: 24px; }
                header { border-bottom: 3px solid #1d4ed8; padding-bottom: 16px; }
                h1 { margin: 0 0 6px; font-size: 25px; }
                h2 { margin: 0; color: #64748b; font-size: 16px; font-weight: 500; }
                .meta { display: flex; justify-content: space-between; color: #475569; margin: 20px 0; }
                table { width: 100%; border-collapse: collapse; }
                th, td { padding: 13px 15px; border-bottom: 1px solid #dbe3ee; text-align: left; }
                td:last-child, th:last-child { text-align: right; }
                .section { background: #f1f5f9; color: #334155; font-weight: 700; }
                .gross { background: #eff6ff; font-weight: 700; }
                .net { background: #dbeafe; font-size: 18px; font-weight: 800; border-top: 2px solid #2563eb; }
                .negative { color: #b91c1c; }
                footer { margin-top: 24px; color: #64748b; font-size: 12px; }
                @media print { body { margin: 0 auto; padding: 12px; } }
            </style>
        </head>
        <body>
            <header>
                <h1>Transportes Ulate Cespedes</h1>
                <h2>Estado de resultados</h2>
            </header>
            <div class="meta">
                <span><strong>Período:</strong> ${periodo}</span>
                <span><strong>Generado:</strong> ${new Date().toLocaleString("es-CR")}</span>
            </div>
            <table>
                <thead><tr><th>Concepto</th><th>Monto (CRC)</th></tr></thead>
                <tbody>
                    <tr class="section"><td colspan="2">INGRESOS</td></tr>
                    ${fila("Ingresos por facturación", resultado.ingresosTotal)}
                    <tr class="section"><td colspan="2">COSTO DE VENTAS</td></tr>
                    ${fila("(−) Compras de inventario", resultado.comprasTotal)}
                    ${fila("UTILIDAD BRUTA", resultado.utilidadBruta, `gross${resultado.utilidadBruta < 0 ? " negative" : ""}`)}
                    <tr class="section"><td colspan="2">GASTOS DEL PERÍODO</td></tr>
                    ${fila("(−) Gastos registrados", resultado.gastosTotal)}
                    ${fila("UTILIDAD NETA", resultado.utilidadNeta, `net${resultado.utilidadNeta < 0 ? " negative" : ""}`)}
                </tbody>
            </table>
            <footer>
                <p>Margen bruto: ${resultado.margenBruto.toFixed(2)}% | Margen neto: ${resultado.margenNeto.toFixed(2)}%</p>
                <p>Utilidad bruta = ingresos − compras de inventario. Utilidad neta = utilidad bruta − gastos.</p>
                <p>Facturas consideradas: ${resultado.facturas.length}. Compras de inventario: ${resultado.compras.length}. Registros de gastos: ${resultado.gastos.length}.</p>
            </footer>
        </body>
        </html>
    `);
    ventana.document.close();
    ventana.focus();
    ventana.print();
}

async function cargarDatos() {
    const estado =
        document.getElementById("resultadosEstado");

    try {
        const [facturas, compras, gastos] =
            await Promise.all([
                obtenerTodasLasFacturas(),
                obtenerTodasLasCompras(),
                obtenerTodosLosGastos()
            ]);

        datos = { facturas, compras, gastos };
        estado.textContent = "";
        actualizarEstadoResultados();
    } catch (error) {
        console.error("No se pudo calcular el estado de resultados:", error);
        estado.textContent =
            "No se pudieron cargar los datos contables. Intente recargar la página.";
        estado.classList.add("resultados-error");
    }
}

document.getElementById("btnAplicarPeriodo")
    .addEventListener("click", actualizarEstadoResultados);

document.getElementById("btnPeriodoCompleto")
    .addEventListener("click", () => {
        document.getElementById("resultadoFechaDesde").value = "";
        document.getElementById("resultadoFechaHasta").value = "";
        actualizarEstadoResultados();
    });

document.getElementById("btnImprimirResultados")
    .addEventListener("click", imprimirEstadoResultados);

cargarDatos();
