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

const formatoNumero =
    new Intl.NumberFormat("es-CR", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });

const camposCostos = [
    ["Combustible", "costoCombustible"],
    ["Chofer / salarios", "costoChofer"],
    ["Peajes", "costoPeajes"],
    ["Mantenimiento", "costoMantenimiento"],
    ["Viáticos", "costoViaticos"],
    ["Carga / descarga", "costoCarga"],
    ["Otros costos", "costoOtros"]
];

function obtenerNumero(id) {
    return Number(document.getElementById(id).value) || 0;
}

function agregarFila(tabla, concepto, monto, total = false) {
    const fila =
        document.createElement("tr");
    const celdaConcepto =
        document.createElement("td");
    const celdaMonto =
        document.createElement("td");

    celdaConcepto.textContent = concepto;
    celdaMonto.textContent = formatoMonto.format(monto);

    if (total) {
        celdaConcepto.className = "costos-fila-total";
        celdaMonto.className = "costos-fila-total";
    }

    fila.append(celdaConcepto, celdaMonto);
    tabla.append(fila);
}

function calcularCostos() {
    const distancia =
        obtenerNumero("costoDistancia");
    const rendimiento =
        obtenerNumero("costoRendimiento");
    const precioCombustible =
        obtenerNumero("costoPrecioCombustible");
    const mensaje =
        document.getElementById("costosMensaje");

    if (distancia < 0 || rendimiento < 0 || precioCombustible < 0) {
        mensaje.textContent = "Los valores no pueden ser negativos.";
        return;
    }

    const costosAdicionales =
        camposCostos
            .filter(([, propiedad]) => propiedad !== "costoCombustible")
            .map(([, propiedad]) =>
                Number(document.getElementById(propiedad).value) || 0
            );

    if (costosAdicionales.some(costo => costo < 0)) {
        mensaje.textContent = "Los costos adicionales no pueden ser negativos.";
        return;
    }

    if (distancia > 0 && rendimiento === 0) {
        mensaje.textContent =
            "Indique el rendimiento del vehículo en kilómetros por litro.";
        return;
    }

    mensaje.textContent = "";

    const litros =
        rendimiento > 0 ? distancia / rendimiento : 0;
    const desglose = {
        costoCombustible: Math.round((litros * precioCombustible + Number.EPSILON) * 100) / 100,
        costoChofer: obtenerNumero("costoChofer"),
        costoPeajes: obtenerNumero("costoPeajes"),
        costoMantenimiento: obtenerNumero("costoMantenimiento"),
        costoViaticos: obtenerNumero("costoViaticos"),
        costoCarga: obtenerNumero("costoCarga"),
        costoOtros: obtenerNumero("costoOtros")
    };
    const total =
        Math.round((Object.values(desglose).reduce((suma, costo) => suma + costo, 0) + Number.EPSILON) * 100) / 100;
    const costoPorKm =
        distancia > 0 ? total / distancia : 0;

    document.getElementById("resultadoLitros").textContent =
        `${formatoNumero.format(litros)} L`;
    document.getElementById("resultadoCostoCombustible").textContent =
        formatoMonto.format(desglose.costoCombustible);
    document.getElementById("resultadoCostoTotal").textContent =
        formatoMonto.format(total);
    document.getElementById("resultadoCostoKilometro").textContent =
        `${formatoMonto.format(costoPorKm)} por km`;

    const ruta =
        document.getElementById("costoRuta").value.trim();
    const vehiculo =
        document.getElementById("costoVehiculo").value.trim();
    const fecha =
        document.getElementById("costoFecha").value;
    const detalles =
        [ruta, vehiculo, fecha, `${formatoNumero.format(distancia)} km`]
            .filter(Boolean);

    document.getElementById("resumenViaje").textContent =
        detalles.length
            ? detalles.join(" | ")
            : `${formatoNumero.format(distancia)} km`;

    const tabla =
        document.getElementById("tablaDesgloseCostos");
    tabla.replaceChildren();

    for (const [concepto, propiedad] of camposCostos) {
        agregarFila(tabla, concepto, desglose[propiedad]);
    }
    agregarFila(tabla, "Costo total del viaje", total, true);
    agregarFila(tabla, "Costo por kilómetro", costoPorKm, true);
}

document.getElementById("formCostos")
    .addEventListener("input", calcularCostos);

document.getElementById("btnLimpiarCostos")
    .addEventListener("click", () => {
        document.getElementById("formCostos").reset();
        document.getElementById("costoFecha").value =
            new Date().toISOString().slice(0, 10);
        document.getElementById("costosMensaje").textContent = "";
        document.getElementById("resumenViaje").textContent =
            "Complete los datos para ver el cálculo.";
        document.getElementById("tablaDesgloseCostos").replaceChildren();
        document.getElementById("resultadoLitros").textContent = "0.00 L";
        document.getElementById("resultadoCostoCombustible").textContent = formatoMonto.format(0);
        document.getElementById("resultadoCostoTotal").textContent = formatoMonto.format(0);
        document.getElementById("resultadoCostoKilometro").textContent =
            `${formatoMonto.format(0)} por km`;
    });

document.getElementById("costoFecha").value =
    new Date().toISOString().slice(0, 10);
calcularCostos();
