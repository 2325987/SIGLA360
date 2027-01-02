import {
    obtenerTodasLasGuias,
    obtenerTodasLasCompras,
    obtenerTodosLosGastos,
    obtenerTodosLosActivos,
    obtenerTodasLasFacturas,
    obtenerTodosLosAsientos,
    guardarAsientoContable,
    eliminarAsientoContable,
    obtenerConfiguracion,
    guardarConfiguracion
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

const CLAVE_CUENTAS_CONTABLES = "catalogoCuentasContables";

const cuentasBase = [
    "Caja",
    "Banco",
    "Cuenta por cobrar",
    "Documento por cobrar",
    "Inventario",
    "Equipo de transporte",
    "Maquinaria y herramientas",
    "Mobiliario y equipo de oficina",
    "IVA crédito fiscal",
    "Cuenta por pagar",
    "Documento por pagar",
    "IVA por pagar",
    "Capital social",
    "Utilidad no distribuida",
    "Ingresos por facturación",
    "Ingresos por servicios de transporte",
    "Gastos administrativos",
    "Gastos de ventas y distribución",
    "Gastos operativos",
    "Depreciación"
];

let cuentasPersonalizadas = [];
let cuentas = [...cuentasBase];
let ordenCatalogo = "codigo";

const subtiposContables = {
    Activo: ["Activo circulante", "Activo no circulante"],
    Pasivo: ["Pasivo circulante", "Pasivo no circulante"],
    Patrimonio: [
        "Capital social",
        "Utilidad neta",
        "Utilidad del período",
        "Utilidad período anterior"
    ],
    Gasto: [
        "Gastos administrativos",
        "Gastos de ventas",
        "Gastos financieros"
    ],
    Ingreso: [
        "Ingresos por transporte",
        "Ingresos por servicios",
        "Ingresos por ventas"
    ],
    Costo: ["Costo de ventas", "Costo operativo"],
    Otro: ["Otros"]
};

let datosFuente = {
    guias: [],
    compras: [],
    gastos: [],
    activos: [],
    facturas: []
};
let asientos = [];
let editandoId = null;

function redondear(valor) {
    return Math.round((Number(valor || 0) + Number.EPSILON) * 100) / 100;
}

function fechaNormalizada(valor) {
    return String(valor || "").slice(0, 10);
}

function estaEnRango(fecha) {
    const desde = document.getElementById("asientoFechaDesde").value;
    const hasta = document.getElementById("asientoFechaHasta").value;
    const normalizada = fechaNormalizada(fecha);
    return (!normalizada && (!desde && !hasta)) ||
        (normalizada && (!desde || normalizada >= desde) &&
            (!hasta || normalizada <= hasta));
}

function linea(cuenta, debe = 0, haber = 0) {
    return { cuenta, debe: redondear(debe), haber: redondear(haber) };
}

function obtenerVentaSinImpuesto(registro) {
    const total = redondear(registro.total || registro.totalPagar || registro.monto);
    const impuesto = redondear(
        registro.impuesto ||
        registro.iva ||
        registro.totalImpuesto ||
        0
    );
    const subtotalRegistrado = redondear(
        registro.subtotal ||
        registro.ventaNeta ||
        registro.gravado ||
        0
    );
    const subtotal = subtotalRegistrado > 0
        ? subtotalRegistrado
        : redondear(total - impuesto);

    return {
        total,
        subtotal: redondear(subtotal),
        impuesto: redondear(Math.max(0, total - subtotal))
    };
}

function generarAsientosFaltantes() {
    const generados = [];

    for (const factura of datosFuente.facturas) {
        if (String(factura.estado || "").toLowerCase() === "anulada") continue;
        const origen = `factura:${factura.id}`;
        const venta = obtenerVentaSinImpuesto(factura);
        const total = venta.total;
        const subtotal = venta.subtotal;
        const impuesto = venta.impuesto;
        const pagada = String(factura.estado || "").toLowerCase() === "pagada";
        const estadoCuenta = pagada ? "Caja" : "Cuenta por cobrar";
        generados.push({
            origen,
            fecha: fechaNormalizada(factura.fecha),
            concepto: `Factura ${factura.numero || factura.id} - ${factura.cliente || "Cliente"}`,
            tipoOrigen: "Factura",
            aprobado: false,
            contabilizado: false,
            editado: false,
            lineas: [
                linea(estadoCuenta, total),
                linea("Ingresos por facturación", 0, subtotal),
                linea("IVA por pagar", 0, impuesto)
            ].filter(item => item.debe || item.haber)
        });
    }

    for (const compra of datosFuente.compras) {
        const origen = `compra:${compra.id}`;
        const total = redondear(compra.total);
        const impuesto = redondear(compra.impuesto);
        const subtotal = redondear(compra.subtotal || (total - impuesto));
        const esInventario = compra.clasificacion !== "gasto";
        generados.push({
            origen,
            fecha: fechaNormalizada(compra.fecha),
            concepto: `Compra ${compra.factura || compra.claveCompra || compra.id} - ${compra.proveedor || "Proveedor"}`,
            tipoOrigen: "Compra",
            aprobado: false,
            contabilizado: false,
            editado: false,
            lineas: [
                linea(esInventario ? "Inventario" : "Gastos operativos", subtotal),
                linea("IVA crédito fiscal", impuesto),
                linea("Cuenta por pagar", 0, total)
            ].filter(item => item.debe || item.haber)
        });
    }

    for (const gasto of datosFuente.gastos) {
        const origen = `gasto:${gasto.id}`;
        const monto = redondear(gasto.monto);
        generados.push({
            origen,
            fecha: fechaNormalizada(gasto.fecha),
            concepto: `Gasto ${gasto.descripcion || gasto.codigo || gasto.id} - ${gasto.proveedor || "Proveedor"}`,
            tipoOrigen: "Gasto",
            aprobado: false,
            contabilizado: false,
            editado: false,
            lineas: [
                linea("Gastos administrativos", monto),
                linea("Caja", 0, monto)
            ].filter(item => item.debe || item.haber)
        });
    }

    for (const activo of datosFuente.activos) {
        const origen = `activo:${activo.id}`;
        const costo = redondear(activo.costo);
        const categoria = String(activo.categoria || "").toLowerCase();
        const cuentaActivo = categoria.includes("vehiculo")
            ? "Equipo de transporte"
            : categoria.includes("maquinaria")
                ? "Maquinaria y herramientas"
                : categoria.includes("mobiliario")
                    ? "Mobiliario y equipo de oficina"
                    : "Equipo de transporte";
        generados.push({
            origen,
            fecha: fechaNormalizada(activo.fechaCompra || activo.createdAt),
            concepto: `Activo ${activo.codigo || activo.id} - ${activo.nombre || "Activo"}`,
            tipoOrigen: "Activo",
            aprobado: false,
            contabilizado: false,
            editado: false,
            lineas: [
                linea(cuentaActivo, costo),
                linea("Cuenta por pagar", 0, costo)
            ].filter(item => item.debe || item.haber)
        });
    }

    for (const guia of datosFuente.guias) {
        const origen = `guia:${guia.id}`;
        const venta = obtenerVentaSinImpuesto(guia);
        const monto = venta.total;
        if (!monto) continue;
        generados.push({
            origen,
            fecha: fechaNormalizada(guia.fecha),
            concepto: `Guía ${guia.factura || guia.id} - Transporte`,
            tipoOrigen: "Guía",
            aprobado: false,
            contabilizado: false,
            editado: false,
            lineas: [
                linea("Cuenta por cobrar", monto),
                linea("Ingresos por servicios de transporte", 0, venta.subtotal),
                linea("IVA por pagar", 0, venta.impuesto)
            ].filter(item => item.debe || item.haber)
        });
    }

    return generados;
}

async function actualizarAsientos(generarFaltantes = true) {
    try {
        asientos = await obtenerTodosLosAsientos();

        if (generarFaltantes) {
            for (const propuesta of generarAsientosFaltantes()) {
                const indice = asientos.findIndex(
                    asiento => asiento.origen === propuesta.origen
                );

                if (indice >= 0) {
                    const existente = asientos[indice];
                    if (!existente.editado && !existente.aprobado && !existente.contabilizado) {
                        const actualizado = {
                            ...propuesta,
                            id: existente.id,
                            createdAt: existente.createdAt || new Date().toISOString(),
                            updatedAt: new Date().toISOString()
                        };
                        await guardarAsientoContable(actualizado);
                        asientos[indice] = actualizado;
                    }
                    continue;
                }

                propuesta.createdAt = new Date().toISOString();
                const id = await guardarAsientoContable(propuesta);
                propuesta.id = id;
                asientos.push(propuesta);
            }
        }

        renderizarAsientos();
        document.getElementById("asientosEstado").textContent =
            "Asientos generados y listos para revisión.";
        document.getElementById("asientosEstado").classList.remove("resultados-error");
    } catch (error) {
        document.getElementById("asientosEstado").textContent =
            `No se pudieron cargar los asientos: ${error.message}`;
        document.getElementById("asientosEstado").classList.add("resultados-error");
    }
}

function totalesLineas(lineas) {
    return lineas.reduce((totales, lineaItem) => ({
        debe: redondear(totales.debe + Number(lineaItem.debe || 0)),
        haber: redondear(totales.haber + Number(lineaItem.haber || 0))
    }), { debe: 0, haber: 0 });
}

function estadoActual(asiento) {
    if (asiento.contabilizado) return "contabilizado";
    if (asiento.aprobado) return "aprobado";
    return "borrador";
}

function crearBoton(texto, accion, clase = "") {
    const boton = document.createElement("button");
    boton.type = "button";
    boton.className = `compras-boton ${clase}`;
    boton.textContent = texto;
    boton.addEventListener("click", accion);
    return boton;
}

function crearSelectCuenta(valor) {
    const select = document.createElement("select");
    for (const cuenta of cuentas) {
        const opcion = document.createElement("option");
        opcion.value = cuenta;
        opcion.textContent = cuenta;
        select.append(opcion);
    }
    for (const cuentaPersonalizada of cuentasPersonalizadas) {
        if (cuentas.includes(cuentaPersonalizada.nombre)) continue;
        const opcion = document.createElement("option");
        opcion.value = cuentaPersonalizada.nombre;
        opcion.textContent =
            [cuentaPersonalizada.codigo, cuentaPersonalizada.nombre]
                .filter(Boolean)
                .join(" - ");
        select.append(opcion);
    }
    if (!cuentas.includes(valor)) {
        const opcion = document.createElement("option");
        opcion.value = valor || "";
        opcion.textContent = valor || "Seleccione";
        select.append(opcion);
    }
    select.value = valor || "";
    return select;
}

async function cargarCuentasContables() {
    const configuracion =
        await obtenerConfiguracion(CLAVE_CUENTAS_CONTABLES);
    const guardadas =
        configuracion?.valor;

    cuentasPersonalizadas =
        Array.isArray(guardadas)
            ? guardadas
            : [];
    cuentas = [
        ...cuentasBase,
        ...cuentasPersonalizadas.map(cuenta => cuenta.nombre)
    ];
    renderizarCatalogoCuentas();
}

async function guardarCatalogoCuentas() {
    await guardarConfiguracion(
        CLAVE_CUENTAS_CONTABLES,
        cuentasPersonalizadas
    );
    cuentas = [
        ...cuentasBase,
        ...cuentasPersonalizadas.map(cuenta => cuenta.nombre)
    ];
}

function renderizarCatalogoCuentas() {
    const tabla =
        document.getElementById("tablaCuentasContables");
    if (!tabla) return;
    tabla.replaceChildren();

    const clasificarCuentaBase = nombre => {
        const texto = nombre.toLowerCase();
        if (texto.includes("iva crédito") || texto.includes("inventario") ||
            texto.includes("caja") || texto.includes("banco") ||
            texto.includes("por cobrar") || texto.includes("equipo") ||
            texto.includes("maquinaria") || texto.includes("mobiliario")) {
            return {
                tipo: "Activo",
                subtipo: texto.includes("inventario") ||
                    texto.includes("caja") || texto.includes("banco") ||
                    texto.includes("por cobrar") || texto.includes("iva crédito")
                    ? "Activo circulante"
                    : "Activo no circulante"
            };
        }
        if (texto.includes("por pagar") || texto.includes("iva por pagar")) {
            return {
                tipo: "Pasivo",
                subtipo: "Pasivo circulante"
            };
        }
        if (texto.includes("capital") || texto.includes("utilidad")) {
            return {
                tipo: "Patrimonio",
                subtipo: texto.includes("capital")
                    ? "Capital social"
                    : texto.includes("período anterior")
                        ? "Utilidad período anterior"
                        : texto.includes("no distribuida")
                            ? "Utilidad neta"
                            : "Utilidad del período"
            };
        }
        if (texto.includes("ingreso")) {
            return {
                tipo: "Ingreso",
                subtipo: texto.includes("transporte")
                    ? "Ingresos por transporte"
                    : texto.includes("servicio")
                        ? "Ingresos por servicios"
                        : "Ingresos por ventas"
            };
        }
        if (texto.includes("gasto") || texto.includes("depreciación")) {
            return {
                tipo: "Gasto",
                subtipo: texto.includes("administrativo")
                    ? "Gastos administrativos"
                    : texto.includes("ventas")
                        ? "Gastos de ventas"
                        : "Gastos financieros"
            };
        }
        return { tipo: "Otro", subtipo: "Otros" };
    };

    const catalogo =
        [
            ...cuentasBase.map((nombre, indice) => ({
                id: `base-${indice}`,
                codigo: "",
                nombre,
                ...clasificarCuentaBase(nombre),
                esBase: true
            })),
            ...cuentasPersonalizadas.map(cuenta => ({
                ...cuenta,
                subtipo: cuenta.subtipo || "",
                esBase: false
            }))
        ].sort((a, b) => {
            const valorA = String(a[ordenCatalogo] || "").toLocaleLowerCase("es");
            const valorB = String(b[ordenCatalogo] || "").toLocaleLowerCase("es");
            return valorA.localeCompare(valorB, "es", { numeric: true });
        });

    if (catalogo.length === 0) {
        const fila = document.createElement("tr");
        const celda = document.createElement("td");
        celda.colSpan = 5;
        celda.className = "compras-sin-registros";
        celda.textContent = "No se han agregado cuentas personalizadas.";
        fila.append(celda);
        tabla.append(fila);
        return;
    }

    for (const cuenta of catalogo) {
        const fila = document.createElement("tr");
        for (const valor of [
            cuenta.codigo || "—",
            cuenta.nombre,
            cuenta.tipo,
            cuenta.subtipo || "—"
        ]) {
            const celda = document.createElement("td");
            celda.textContent = valor;
            fila.append(celda);
        }
        const celdaAcciones = document.createElement("td");
        if (!cuenta.esBase) {
            const botonEliminar = document.createElement("button");
            botonEliminar.type = "button";
            botonEliminar.className = "compras-boton compras-boton-eliminar";
            botonEliminar.textContent = "Eliminar";
            botonEliminar.addEventListener("click", async () => {
                if (!window.confirm(`¿Eliminar la cuenta "${cuenta.nombre}"?`)) return;
                cuentasPersonalizadas =
                    cuentasPersonalizadas.filter(item => item.id !== cuenta.id);
                await guardarCatalogoCuentas();
                renderizarCatalogoCuentas();
                renderizarAsientos();
            });
            celdaAcciones.append(botonEliminar);
        } else {
            celdaAcciones.textContent = "Sistema";
        }
        fila.append(celdaAcciones);
        tabla.append(fila);
    }
}

function renderizarAsientos() {
    const filtroEstado = document.getElementById("filtroEstadoAsiento").value;
    const filtrados = asientos
        .filter(asiento => estaEnRango(asiento.fecha))
        .filter(asiento => !filtroEstado || estadoActual(asiento) === filtroEstado)
        .sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)));

    document.getElementById("totalAsientosBorrador").textContent =
        String(asientos.filter(asiento => estadoActual(asiento) === "borrador").length);
    document.getElementById("totalAsientosAprobado").textContent =
        String(asientos.filter(asiento => estadoActual(asiento) === "aprobado").length);
    document.getElementById("totalAsientosContabilizado").textContent =
        String(asientos.filter(asiento => estadoActual(asiento) === "contabilizado").length);
    document.getElementById("totalAsientosCuadrados").textContent =
        String(asientos.filter(asiento => {
            const totales = totalesLineas(asiento.lineas || []);
            return redondear(totales.debe - totales.haber) === 0;
        }).length);
    document.getElementById("asientosResumen").textContent =
        `${filtrados.length} ${filtrados.length === 1 ? "asiento encontrado" : "asientos encontrados"}`;

    const contenedor = document.getElementById("listaAsientos");
    contenedor.replaceChildren();

    if (filtrados.length === 0) {
        const vacio = document.createElement("p");
        vacio.className = "compras-sin-registros";
        vacio.textContent = "No hay asientos que coincidan con los filtros.";
        contenedor.append(vacio);
        return;
    }

    for (const asiento of filtrados) {
        const estado = estadoActual(asiento);
        const editando = editandoId === asiento.id;
        const card = document.createElement("article");
        card.className = `asiento-card asiento-card-${estado}`;
        card.dataset.asientoId = String(asiento.id);

        const header = document.createElement("div");
        header.className = "asiento-card-header";
        const titulo = document.createElement("div");
        const h4 = document.createElement("h4");
        h4.textContent = asiento.concepto || asiento.tipoOrigen;
        const meta = document.createElement("p");
        meta.textContent = `${asiento.fecha || "Sin fecha"} | ${asiento.tipoOrigen || "Manual"} | ${asiento.origen || "Sin origen"}`;
        titulo.append(h4, meta);
        const badge = document.createElement("span");
        badge.className = `estado-asiento estado-${estado}`;
        badge.textContent = estado;
        header.append(titulo, badge);

        const tabla = document.createElement("table");
        tabla.className = "asiento-tabla";
        tabla.innerHTML = `
            <thead><tr><th>Línea</th><th>Cuenta</th><th>Descripción</th><th>Debe</th><th>Haber</th></tr></thead>
        `;
        const tbody = document.createElement("tbody");

        for (const [indiceLinea, lineaItem] of (asiento.lineas || []).entries()) {
            const fila = document.createElement("tr");
            const celdaLinea = document.createElement("td");
            const celdaCuenta = document.createElement("td");
            const celdaDescripcion = document.createElement("td");
            const celdaDebe = document.createElement("td");
            const celdaHaber = document.createElement("td");
            celdaLinea.textContent = String(indiceLinea + 1).padStart(2, "0");
            celdaLinea.className = "asiento-numero-linea";
            celdaDescripcion.textContent = "Movimiento automático";

            if (editando) {
                celdaDescripcion.replaceChildren();
                celdaDescripcion.append(crearBoton("Quitar línea", () => {
                    asiento.lineas =
                        asiento.lineas.filter(item => item !== lineaItem);
                    renderizarAsientos();
                }, "compras-boton-eliminar"));
                celdaCuenta.append(crearSelectCuenta(lineaItem.cuenta));
                const debe = document.createElement("input");
                debe.type = "number";
                debe.min = "0";
                debe.step = "0.01";
                debe.value = Number(lineaItem.debe || 0).toFixed(2);
                debe.dataset.tipo = "debe";
                celdaDebe.append(debe);
                const haber = document.createElement("input");
                haber.type = "number";
                haber.min = "0";
                haber.step = "0.01";
                haber.value = Number(lineaItem.haber || 0).toFixed(2);
                haber.dataset.tipo = "haber";
                celdaHaber.append(haber);
            } else {
                celdaCuenta.textContent = lineaItem.cuenta;
                celdaDebe.textContent = lineaItem.debe ? formatoMonto.format(lineaItem.debe) : "";
                celdaHaber.textContent = lineaItem.haber ? formatoMonto.format(lineaItem.haber) : "";
            }
            fila.append(celdaLinea, celdaCuenta, celdaDescripcion, celdaDebe, celdaHaber);
            tbody.append(fila);
        }
        tabla.append(tbody);

        const totales = totalesLineas(asiento.lineas || []);
        const diferencia = redondear(totales.debe - totales.haber);
        const footer = document.createElement("div");
        footer.className = "asiento-card-footer";
        const totalInfo = document.createElement("div");
        totalInfo.className = "asiento-totales";
        totalInfo.innerHTML =
            `<span>Debe: <strong>${formatoMonto.format(totales.debe)}</strong></span>` +
            `<span>Haber: <strong>${formatoMonto.format(totales.haber)}</strong></span>` +
            `<span class="${diferencia === 0 ? "asiento-cuadrado" : "asiento-diferencia"}">` +
            `${diferencia === 0 ? "Cuadrado" : `Diferencia ${formatoMonto.format(Math.abs(diferencia))}`}</span>`;
        const acciones = document.createElement("div");
        acciones.className = "asiento-acciones";

        if (editando) {
            acciones.append(
                crearBoton("Cancelar", () => {
                    editandoId = null;
                    renderizarAsientos();
                }),
                crearBoton("Agregar línea", () => {
                    asiento.lineas = [
                        ...(asiento.lineas || []),
                        linea(cuentas[0], 0, 0)
                    ];
                    renderizarAsientos();
                }),
                crearBoton("Guardar cambios", () => guardarEdicion(asiento), "btn-nuevo-compra")
            );
        } else {
            if (!asiento.contabilizado) {
                acciones.append(crearBoton("Editar", () => {
                    editandoId = asiento.id;
                    renderizarAsientos();
                }));
            }
            if (!asiento.aprobado && !asiento.contabilizado) {
                acciones.append(crearBoton("Aprobar", () => aprobarAsiento(asiento), "btn-nuevo-compra"));
            }
            if (asiento.aprobado && !asiento.contabilizado) {
                acciones.append(
                    crearBoton("Contabilizar", () => contabilizarAsiento(asiento), "btn-nuevo-compra"),
                    crearBoton("Desaprobar", () => desaprobarAsiento(asiento))
                );
            }
            if (!asiento.aprobado && !asiento.contabilizado) {
                acciones.append(crearBoton("Eliminar", () => eliminarAsiento(asiento), "compras-boton-eliminar"));
            }
        }

        footer.append(totalInfo, acciones);
        card.append(header, tabla, footer);
        contenedor.append(card);
    }
}

async function guardarEdicion(asiento) {
    const card = Array.from(document.querySelectorAll(".asiento-card"))
        .find(item => item.dataset.asientoId === String(asiento.id));
    if (!card) return;
    const filas = card.querySelectorAll(".asiento-tabla tbody tr");
    const lineas = Array.from(filas).map(fila => ({
        cuenta: fila.querySelector("select")?.value || "",
        debe: redondear(fila.querySelector('[data-tipo="debe"]')?.value),
        haber: redondear(fila.querySelector('[data-tipo="haber"]')?.value)
    }));
    const totales = totalesLineas(lineas);
    if (redondear(totales.debe - totales.haber) !== 0) {
        alert("El asiento no está cuadrado. Debe y haber deben ser iguales.");
        return;
    }
    if (lineas.some(item => !item.cuenta)) {
        alert("Seleccione una cuenta para cada línea.");
        return;
    }

    const actualizado = {
        ...asiento,
        lineas,
        aprobado: false,
        contabilizado: false,
        editado: true,
        updatedAt: new Date().toISOString()
    };
    await guardarAsientoContable(actualizado);
    const indice = asientos.findIndex(item => item.id === asiento.id);
    if (indice >= 0) asientos[indice] = actualizado;
    editandoId = null;
    renderizarAsientos();
}

async function aprobarAsiento(asiento) {
    const totales = totalesLineas(asiento.lineas || []);
    if (redondear(totales.debe - totales.haber) !== 0) {
        alert("Solo puede aprobarse un asiento cuadrado.");
        return;
    }
    const actualizado = {
        ...asiento,
        aprobado: true,
        contabilizado: false,
        aprobadoAt: new Date().toISOString()
    };
    await guardarAsientoContable(actualizado);
    const indice = asientos.findIndex(item => item.id === asiento.id);
    if (indice >= 0) asientos[indice] = actualizado;
    renderizarAsientos();
}

async function desaprobarAsiento(asiento) {
    const actualizado = { ...asiento, aprobado: false, approvedAt: null };
    await guardarAsientoContable(actualizado);
    const indice = asientos.findIndex(item => item.id === asiento.id);
    if (indice >= 0) asientos[indice] = actualizado;
    renderizarAsientos();
}

async function contabilizarAsiento(asiento) {
    if (!asiento.aprobado) {
        alert("Debe aprobar el asiento antes de contabilizarlo.");
        return;
    }
    if (!window.confirm(`¿Contabilizar definitivamente "${asiento.concepto}"?`)) return;
    const actualizado = {
        ...asiento,
        contabilizado: true,
        contabilizadoAt: new Date().toISOString()
    };
    await guardarAsientoContable(actualizado);
    const indice = asientos.findIndex(item => item.id === asiento.id);
    if (indice >= 0) asientos[indice] = actualizado;
    renderizarAsientos();
}

async function eliminarAsiento(asiento) {
    if (!window.confirm(`¿Eliminar el asiento "${asiento.concepto}"?`)) return;
    await eliminarAsientoContable(asiento.id);
    asientos = asientos.filter(item => item.id !== asiento.id);
    renderizarAsientos();
}

async function cargarFuentes() {
    const [guias, compras, gastos, activos, facturas] = await Promise.all([
        obtenerTodasLasGuias(),
        obtenerTodasLasCompras(),
        obtenerTodosLosGastos(),
        obtenerTodosLosActivos(),
        obtenerTodasLasFacturas()
    ]);
    datosFuente = { guias, compras, gastos, activos, facturas };
}

async function cargarPagina() {
    const estado = document.getElementById("asientosEstado");
    try {
        await cargarCuentasContables();
        await cargarFuentes();
        await actualizarAsientos(true);
    } catch (error) {
        estado.textContent = `No se pudieron cargar los datos: ${error.message}`;
        estado.classList.add("resultados-error");
    }
}

document.getElementById("btnActualizarAsientos")
    .addEventListener("click", async () => {
        await cargarFuentes();
        await actualizarAsientos(true);
    });
document.getElementById("btnAplicarFiltrosAsientos")
    .addEventListener("click", renderizarAsientos);
document.getElementById("btnLimpiarFiltrosAsientos")
    .addEventListener("click", () => {
        document.getElementById("asientoFechaDesde").value = "";
        document.getElementById("asientoFechaHasta").value = "";
        document.getElementById("filtroEstadoAsiento").value = "";
        renderizarAsientos();
    });
document.getElementById("filtroEstadoAsiento")
    .addEventListener("change", renderizarAsientos);
document.getElementById("asientoFechaDesde")
    .addEventListener("change", renderizarAsientos);
document.getElementById("asientoFechaHasta")
    .addEventListener("change", renderizarAsientos);

function actualizarOpcionesSubtipo() {
    const tipo =
        document.getElementById("cuentaTipo").value;
    const select =
        document.getElementById("cuentaSubtipo");
    const opciones =
        subtiposContables[tipo] || ["Otros"];
    select.replaceChildren();
    for (const opcionTexto of opciones) {
        const opcion =
            document.createElement("option");
        opcion.value = opcionTexto;
        opcion.textContent = opcionTexto;
        select.append(opcion);
    }
}

document.getElementById("cuentaTipo")
    .addEventListener("change", actualizarOpcionesSubtipo);
document.getElementById("btnOrdenarCuentas")
    .addEventListener("click", () => {
        ordenCatalogo =
            document.getElementById("cuentasOrden").value;
        renderizarCatalogoCuentas();
    });
document.getElementById("cuentasOrden")
    .addEventListener("change", event => {
        ordenCatalogo = event.target.value;
        renderizarCatalogoCuentas();
    });
document.getElementById("btnImprimirCuentas")
    .addEventListener("click", () => {
        renderizarCatalogoCuentas();
        const tabla =
            document.getElementById("tablaCuentasContables")
                .closest("table")
                .cloneNode(true);
        tabla.querySelectorAll("button").forEach(boton => boton.remove());
        const ventana =
            window.open("", "_blank");
        if (!ventana) {
            alert("Permita las ventanas emergentes para imprimir el catálogo.");
            return;
        }
        ventana.document.write(`<!DOCTYPE html>
            <html lang="es">
            <head>
                <meta charset="UTF-8">
                <title>Catálogo de cuentas contables</title>
                <style>
                    body { font-family: Arial, sans-serif; color: #172033; padding: 28px; }
                    h1 { margin: 0 0 4px; }
                    h2 { margin: 0 0 18px; color: #64748b; font-size: 15px; }
                    table { width: 100%; border-collapse: collapse; }
                    th, td { border: 1px solid #cbd5e1; padding: 8px; text-align: left; font-size: 11px; }
                    th { background: #eff6ff; }
                    button { display: none; }
                    footer { margin-top: 18px; color: #64748b; text-align: center; font-size: 11px; }
                    @media print { body { padding: 0; } }
                </style>
            </head>
            <body>
                <h1>Transportes Ulate Cespedes</h1>
                <h2>Catálogo de cuentas contables</h2>
                ${tabla.outerHTML}
                <footer>
                    <p>Generado: ${new Date().toLocaleString("es-CR")}</p>
                    <p>Diseñador: Juan Carlos Ulate Cardenal | Corporacion Ulate Cespedes y Asociados © 2026 CR</p>
                </footer>
            </body>
            </html>`);
        ventana.document.close();
        ventana.focus();
        ventana.print();
    });

actualizarOpcionesSubtipo();

document.getElementById("formCuentaContable")
    .addEventListener("submit", async event => {
        event.preventDefault();
        const codigo =
            document.getElementById("cuentaCodigo").value.trim();
        const nombre =
            document.getElementById("cuentaNombre").value.trim();
        const tipo =
            document.getElementById("cuentaTipo").value;
        const subtipo =
            document.getElementById("cuentaSubtipo").value;
        const mensaje =
            document.getElementById("cuentasMensaje");

        if (!nombre) {
            mensaje.textContent = "Ingrese el nombre de la cuenta.";
            return;
        }
        const existe =
            cuentas.some(cuenta =>
                cuenta.toLowerCase() === nombre.toLowerCase()
            );
        if (existe) {
            mensaje.textContent = "Ya existe una cuenta con ese nombre.";
            return;
        }

        try {
            cuentasPersonalizadas.push({
                id:
                    globalThis.crypto?.randomUUID
                        ? globalThis.crypto.randomUUID()
                        : `${Date.now()}-${Math.random()}`,
                codigo,
                nombre,
                tipo,
                subtipo,
                createdAt: new Date().toISOString()
            });
            await guardarCatalogoCuentas();
            document.getElementById("formCuentaContable").reset();
            actualizarOpcionesSubtipo();
            renderizarCatalogoCuentas();
            renderizarAsientos();
            mensaje.textContent = "Cuenta guardada correctamente.";
        } catch (error) {
            cuentasPersonalizadas.pop();
            mensaje.textContent =
                `No se pudo guardar la cuenta: ${error.message}`;
        }
    });

document.getElementById("btnImprimirAsientos")
    .addEventListener("click", () => {
        const estado = document.getElementById("filtroEstadoAsiento").value;
        const filtrados = asientos
            .filter(asiento => estaEnRango(asiento.fecha))
            .filter(asiento => !estado || estadoActual(asiento) === estado);
        if (filtrados.length === 0) {
            alert("No hay asientos para incluir en el informe.");
            return;
        }
        const ventanas = window.open("", "_blank");
        if (!ventanas) {
            alert("Permita las ventanas emergentes para imprimir el informe.");
            return;
        }
        const filas = filtrados.flatMap(asiento =>
            (asiento.lineas || []).map(item => `
                <tr>
                    <td>${asiento.fecha || ""}</td>
                    <td>${asiento.concepto || ""}</td>
                    <td>${item.cuenta}</td>
                    <td>${item.debe ? formatoMonto.format(item.debe) : ""}</td>
                    <td>${item.haber ? formatoMonto.format(item.haber) : ""}</td>
                    <td>${estadoActual(asiento)}</td>
                </tr>
            `)
        ).join("");
        ventanas.document.write(`<!DOCTYPE html>
            <html lang="es"><head><meta charset="UTF-8"><title>Asientos contables</title>
            <style>body{font-family:Arial,sans-serif;color:#172033;padding:28px}h1{margin-bottom:4px}h2{color:#64748b;font-size:15px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #d9e1ec;padding:7px;font-size:10px}th{background:#1e3a5f;color:#fff}th:nth-child(n+4),td:nth-child(n+4){text-align:right}.pie{text-align:center;margin-top:20px;color:#64748b;font-size:11px}@page{size:landscape;margin:12mm}@media print{body{padding:0}}</style>
            </head><body><h1>Transportes Ulate Cespedes</h1><h2>Asientos contables</h2><p><strong>Generado:</strong> ${new Date().toLocaleString("es-CR")} | <strong>Asientos:</strong> ${filtrados.length}</p>
            <table><thead><tr><th>Fecha</th><th>Concepto</th><th>Cuenta</th><th>Debe</th><th>Haber</th><th>Estado</th></tr></thead><tbody>${filas}</tbody></table>
            <div class="pie">Diseñador: Juan Carlos Ulate Cardenal | Corporacion Ulate Cespedes y Asociados © 2026 CR</div></body></html>`);
        ventanas.document.close();
        ventanas.focus();
        ventanas.print();
    });

cargarPagina();
