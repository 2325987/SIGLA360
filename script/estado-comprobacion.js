import {
    obtenerTodasLasGuias,
    obtenerTodasLasCompras,
    obtenerTodosLosGastos,
    obtenerTodosLosActivos,
    obtenerTodasLasFacturas,
    obtenerInventarioLocal
} from "./localDatabase.js";

if (!sessionStorage.getItem("transportesUlateCespedes.sesion")) {
    window.location.replace("index.html");
}

const formatoMonto = new Intl.NumberFormat("es-CR", {
    style: "currency",
    currency: "CRC",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
});

let datos = {
    guias: [],
    compras: [],
    gastos: [],
    activos: [],
    facturas: [],
    inventario: []
};

function redondear(valor) {
    return Math.round((Number(valor || 0) + Number.EPSILON) * 100) / 100;
}

function estaEnPeriodo(fecha, desde, hasta) {
    const normalizada = String(fecha || "").slice(0, 10);
    if (!normalizada) return false;
    return (!desde || normalizada >= desde) && (!hasta || normalizada <= hasta);
}

function obtenerRango() {
    return {
        desde: document.getElementById("comprobacionDesde").value,
        hasta: document.getElementById("comprobacionHasta").value
    };
}

function calcularComprobacion() {
    const rango = obtenerRango();
    if (rango.desde && rango.hasta && rango.desde > rango.hasta) {
        throw new Error("La fecha inicial no puede ser posterior a la fecha final.");
    }

    const dentro = item => {
        const fecha = item.fecha || item.fechaCompra || item.fechaIngreso || item.createdAt;
        return estaEnPeriodo(fecha, rango.desde, rango.hasta);
    };

    const facturas = datos.facturas.filter(item =>
        dentro(item) && String(item.estado || "").toLowerCase() !== "anulada"
    );
    const compras = datos.compras.filter(dentro);
    const gastos = datos.gastos.filter(dentro);
    const guias = datos.guias.filter(dentro);
    const activos = datos.activos.filter(dentro);

    const facturasPagadas = facturas.filter(item =>
        String(item.estado || "").toLowerCase() === "pagada"
    );
    const facturasPendientes = facturas.filter(item =>
        ["pendiente", "vencida"].includes(String(item.estado || "").toLowerCase())
    );

    const efectivo = redondear(
        facturasPagadas.reduce((sum, item) => sum + (Number(item.total) || 0), 0)
    );
    const cuentasPorCobrar = redondear(
        facturasPendientes.reduce((sum, item) => sum + (Number(item.total) || 0), 0)
    );
    const cuentasPorPagar = redondear(
        compras.reduce((sum, item) => sum + (Number(item.total) || 0), 0)
    );
    const inventario = redondear(
        datos.inventario.reduce((sum, item) =>
            sum + (Number(item.totalMonto) || Number(item.total) || 0),
        0)
    );
    const ingresosFacturacion = redondear(
        facturas.reduce((sum, item) => sum + (Number(item.total) || 0), 0)
    );
    const ingresosTransporte = redondear(
        guias.reduce((sum, item) =>
            sum + (Number(item.totalPagar) || Number(item.monto) || 0),
        0)
    );
    const gastosOperativos = redondear(
        gastos.reduce((sum, item) => sum + (Number(item.monto) || 0), 0)
    );
    const comprasGasto = redondear(
        compras
            .filter(item => item.clasificacion === "gasto")
            .reduce((sum, item) => sum + (Number(item.total) || 0), 0)
    );

    const porCategoria = categoria =>
        activos
            .filter(item => String(item.categoria || "").toLowerCase().includes(categoria))
            .reduce((sum, item) => sum + (Number(item.costo) || 0), 0);

    const equipoTransporte = redondear(porCategoria("vehiculo"));
    const maquinaria = redondear(porCategoria("maquinaria"));
    const mobiliario = redondear(porCategoria("mobiliario"));
    const terreno = redondear(porCategoria("terreno"));

    const ivaVentas = redondear(
        facturas.reduce((sum, item) => sum + (Number(item.impuesto) || 0), 0)
    );
    const ivaCompras = redondear(
        compras.reduce((sum, item) => sum + (Number(item.impuesto) || 0), 0)
    );
    const ivaPorPagar = redondear(Math.max(0, ivaVentas - ivaCompras));

    const ingresoTotal = redondear(ingresosFacturacion + ingresosTransporte);
    const gastoTotal = redondear(gastosOperativos + comprasGasto);
    const utilidadPeriodo = redondear(ingresoTotal - gastoTotal);

    return {
        rango,
        cuentas: [
            ["Efectivo", efectivo, 0],
            ["Cuenta por cobrar", cuentasPorCobrar, 0],
            ["Documento por cobrar", 0, 0],
            ["Inventario", inventario, 0],
            ["Equipo de transporte", equipoTransporte, 0],
            ["Depreciación equipo de transporte", 0, 0],
            ["Maquinaria y herramientas", maquinaria, 0],
            ["Depreciación de maquinaria y herramientas", 0, 0],
            ["Terreno", terreno, 0],
            ["Mobiliario y equipo de oficina", mobiliario, 0],
            ["Depreciación mobiliario y equipo", 0, 0],
            ["Cuenta por pagar", 0, cuentasPorPagar],
            ["Documento por pagar", 0, 0],
            ["Impuesto del valor agregado por pagar", 0, ivaPorPagar],
            ["Capital social", 0, 0],
            ["Utilidad no distribuida", 0, 0],
            ["Utilidades del período anterior", 0, 0],
            ["Ingresos servicios transporte", 0, ingresosTransporte],
            ["Ingresos por facturación", 0, ingresosFacturacion],
            ["Gastos administrativos", gastosOperativos, 0],
            ["Gastos de ventas y distribución", comprasGasto, 0],
            ["Utilidad del período", 0, Math.max(0, utilidadPeriodo)]
        ].map(([cuenta, debito, credito]) => [
            cuenta,
            redondear(debito),
            redondear(credito)
        ]),
        totalDebito: 0,
        totalCredito: 0
    };
}

function agregarFila(tabla, cuenta, debito, credito) {
    const fila = document.createElement("tr");
    const celdaCuenta = document.createElement("td");
    const celdaDebito = document.createElement("td");
    const celdaCredito = document.createElement("td");
    celdaCuenta.textContent = cuenta;
    celdaDebito.textContent = debito ? formatoMonto.format(debito) : "";
    celdaCredito.textContent = credito ? formatoMonto.format(credito) : "";
    fila.append(celdaCuenta, celdaDebito, celdaCredito);
    tabla.append(fila);
}

function renderizarComprobacion() {
    const estado = document.getElementById("comprobacionEstado");
    const tabla = document.getElementById("tablaComprobacion");

    try {
        const resultado = calcularComprobacion();
        tabla.replaceChildren();

        let totalDebito = 0;
        let totalCredito = 0;
        resultado.cuentas.forEach(([cuenta, debito, credito]) => {
            agregarFila(tabla, cuenta, debito, credito);
            totalDebito = redondear(totalDebito + debito);
            totalCredito = redondear(totalCredito + credito);
        });

        document.getElementById("comprobacionTotalDebito").textContent =
            formatoMonto.format(totalDebito);
        document.getElementById("comprobacionTotalCredito").textContent =
            formatoMonto.format(totalCredito);
        document.getElementById("comprobacionPeriodo").textContent =
            resultado.rango.desde || resultado.rango.hasta
                ? `Período: ${resultado.rango.desde || "inicio"} al ${resultado.rango.hasta || "hoy"}`
                : "Período completo";

        const diferencia = redondear(totalDebito - totalCredito);
        const cuadra = diferencia === 0;
        document.getElementById("comprobacionCuadre").textContent =
            cuadra
                ? "Estado cuadrado: los débitos y créditos tienen el mismo total."
                : `Estado no cuadrado: diferencia de ${formatoMonto.format(Math.abs(diferencia))}.`;
        document.getElementById("comprobacionCuadre").className =
            `resultados-nota ${cuadra ? "comprobacion-cuadrado" : "comprobacion-diferencia"}`;
        estado.textContent =
            "Valores calculados con facturas, compras, gastos, inventario, activos y guías registradas.";
        estado.classList.remove("resultados-error");

        return { ...resultado, totalDebito, totalCredito, diferencia };
    } catch (error) {
        estado.textContent = error.message;
        estado.classList.add("resultados-error");
        return null;
    }
}

function imprimirComprobacion() {
    const resultado = renderizarComprobacion();
    if (!resultado) return;

    const filas = resultado.cuentas
        .map(([cuenta, debito, credito]) => `
            <tr>
                <td>${cuenta}</td>
                <td>${debito ? formatoMonto.format(debito) : ""}</td>
                <td>${credito ? formatoMonto.format(credito) : ""}</td>
            </tr>
        `).join("");

    const periodo =
        resultado.rango.desde || resultado.rango.hasta
            ? `Del ${resultado.rango.desde || "inicio"} al ${resultado.rango.hasta || "hoy"}`
            : "Todo el historial";

    const ventana = window.open("", "_blank");
    if (!ventana) {
        alert("Permita las ventanas emergentes para imprimir o guardar el reporte.");
        return;
    }

    ventana.document.write(`<!DOCTYPE html>
        <html lang="es">
        <head>
            <meta charset="UTF-8">
            <title>Balance de comprobación</title>
            <style>
                body { font-family: Arial, sans-serif; color: #111827; max-width: 900px; margin: 28px auto; }
                h1 { text-align: center; margin: 0; text-transform: uppercase; font-size: 22px; }
                h2 { text-align: center; margin: 6px 0 20px; font-size: 17px; }
                h3 { text-align: center; margin: 0 0 16px; font-size: 15px; }
                table { width: 100%; border-collapse: collapse; }
                th, td { border-bottom: 1px solid #d1d5db; padding: 9px 10px; }
                th { background: #eff6ff; }
                th:nth-child(n+2), td:nth-child(n+2) { text-align: right; }
                tfoot th { border-top: 2px solid #111827; background: #fff; }
                .estado { margin-top: 14px; text-align: center; font-size: 12px; }
                footer { margin-top: 20px; color: #64748b; text-align: center; font-size: 11px; }
                @media print { body { margin: 0; } }
            </style>
        </head>
        <body>
            <h1>Balance de comprobación</h1>
            <h2>${periodo}</h2>
            <h3>Colones</h3>
            <table>
                <thead><tr><th>Cuenta</th><th>Debito</th><th>Credito</th></tr></thead>
                <tbody>${filas}</tbody>
                <tfoot><tr><th>Total</th><th>${formatoMonto.format(resultado.totalDebito)}</th><th>${formatoMonto.format(resultado.totalCredito)}</th></tr></tfoot>
            </table>
            <p class="estado">${resultado.diferencia === 0 ? "Estado cuadrado" : `Diferencia: ${formatoMonto.format(Math.abs(resultado.diferencia))}`}</p>
            <footer>
                <p>Generado: ${new Date().toLocaleString("es-CR")}</p>
                <p>Diseñador: Juan Carlos Ulate Cardenal | Corporacion Ulate Cespedes y Asociados © 2026 CR</p>
            </footer>
        </body>
        </html>`);
    ventana.document.close();
    ventana.focus();
    ventana.print();
}

async function cargarDatos() {
    try {
        const [guias, compras, gastos, activos, facturas, inventario] =
            await Promise.all([
                obtenerTodasLasGuias(),
                obtenerTodasLasCompras(),
                obtenerTodosLosGastos(),
                obtenerTodosLosActivos(),
                obtenerTodasLasFacturas(),
                obtenerInventarioLocal()
            ]);
        datos = { guias, compras, gastos, activos, facturas, inventario };
        renderizarComprobacion();
    } catch (error) {
        document.getElementById("comprobacionEstado").textContent =
            `No se pudo cargar el estado: ${error.message}`;
        document.getElementById("comprobacionEstado").classList.add("resultados-error");
    }
}

const ahora = new Date();
const anioActual = ahora.getFullYear();
document.getElementById("comprobacionAnio").value = anioActual;
document.getElementById("comprobacionDesde").value = `${anioActual}-01-01`;
document.getElementById("comprobacionHasta").value = `${anioActual}-12-31`;

document.getElementById("comprobacionAnio").addEventListener("change", event => {
    const anio = event.target.value;
    if (/^\d{4}$/.test(anio)) {
        document.getElementById("comprobacionDesde").value = `${anio}-01-01`;
        document.getElementById("comprobacionHasta").value = `${anio}-12-31`;
        renderizarComprobacion();
    }
});

document.getElementById("btnAplicarComprobacion")
    .addEventListener("click", renderizarComprobacion);
document.getElementById("btnComprobacionCompleta")
    .addEventListener("click", () => {
        document.getElementById("comprobacionDesde").value = "";
        document.getElementById("comprobacionHasta").value = "";
        renderizarComprobacion();
    });
document.getElementById("btnImprimirComprobacion")
    .addEventListener("click", imprimirComprobacion);

cargarDatos();
