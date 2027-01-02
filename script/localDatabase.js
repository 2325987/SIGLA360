const DB_NAME = "transportes-ulate-cespedes";
const DB_VERSION = 8;
const STORE_GUIAS = "guias";
const STORE_CONFIG = "config";
const STORE_COMPRAS = "compras";
const STORE_INVENTARIO = "inventario";
const STORE_GASTOS = "gastos";
const STORE_ACTIVOS = "activos";
const STORE_FACTURAS = "facturas";
const STORE_RH = "recursosHumanos";
const STORE_ASIENTOS = "asientosContables";

let databasePromise = null;

function abrirBaseDatos() {
    if (!("indexedDB" in window)) {
        return Promise.reject(new Error("Este navegador no admite IndexedDB."));
    }

    if (databasePromise) {
        return databasePromise;
    }

    databasePromise = new Promise((resolve, reject) => {
        const solicitud = indexedDB.open(DB_NAME, DB_VERSION);

        solicitud.onupgradeneeded = () => {
            const db = solicitud.result;

            if (!db.objectStoreNames.contains(STORE_GUIAS)) {
                db.createObjectStore(STORE_GUIAS, { keyPath: "id", autoIncrement: true });
            }

            if (!db.objectStoreNames.contains(STORE_CONFIG)) {
                db.createObjectStore(STORE_CONFIG, { keyPath: "clave" });
            }

            if (!db.objectStoreNames.contains(STORE_COMPRAS)) {
                const compras = db.createObjectStore(STORE_COMPRAS, { keyPath: "id", autoIncrement: true });
                compras.createIndex("claveCompra", "claveCompra", { unique: true });
            } else {
                const compras = solicitud.transaction.objectStore(STORE_COMPRAS);
                if (!compras.indexNames.contains("claveCompra")) {
                    compras.createIndex("claveCompra", "claveCompra", { unique: true });
                }
            }

            if (!db.objectStoreNames.contains(STORE_INVENTARIO)) {
                db.createObjectStore(STORE_INVENTARIO, { keyPath: "claveProducto" });
            }

            if (!db.objectStoreNames.contains(STORE_GASTOS)) {
                db.createObjectStore(STORE_GASTOS, { keyPath: "id", autoIncrement: true });
            }

            if (!db.objectStoreNames.contains(STORE_ACTIVOS)) {
                db.createObjectStore(STORE_ACTIVOS, { keyPath: "id", autoIncrement: true });
            }

            if (!db.objectStoreNames.contains(STORE_FACTURAS)) {
                const facturas = db.createObjectStore(STORE_FACTURAS, {
                    keyPath: "id",
                    autoIncrement: true
                });
                facturas.createIndex("claveFactura", "claveFactura", { unique: true });
            } else {
                const facturas =
                    solicitud.transaction.objectStore(STORE_FACTURAS);
                if (!facturas.indexNames.contains("claveFactura")) {
                    facturas.createIndex("claveFactura", "claveFactura", { unique: true });
                }
            }

            if (!db.objectStoreNames.contains(STORE_RH)) {
                db.createObjectStore(STORE_RH, { keyPath: "id", autoIncrement: true });
            }

            if (!db.objectStoreNames.contains(STORE_ASIENTOS)) {
                const asientos = db.createObjectStore(STORE_ASIENTOS, {
                    keyPath: "id",
                    autoIncrement: true
                });
                asientos.createIndex("origen", "origen", { unique: false });
            }
        };

        solicitud.onsuccess = () => resolve(solicitud.result);
        solicitud.onerror = () => reject(solicitud.error);
        solicitud.onblocked = () => reject(
            new Error("Cierre las otras pestañas abiertas del sistema y vuelva a intentar.")
        );
    });

    return databasePromise;
}

function ejecutarTransaccion(storeName, modo, operacion) {
    return abrirBaseDatos().then(db => new Promise((resolve, reject) => {
        const transaccion = db.transaction(storeName, modo);
        const store = transaccion.objectStore(storeName);
        let resultado;

        transaccion.oncomplete = () => resolve(resultado);
        transaccion.onerror = () => reject(transaccion.error);
        transaccion.onabort = () => reject(transaccion.error);

        resultado = operacion(store);
    }));
}

export function obtenerTodasLasGuias() {
    return ejecutarTransaccion(STORE_GUIAS, "readonly", store => {
        const solicitud = store.getAll();
        solicitud.onsuccess = () => solicitud.result;
        return solicitud;
    }).then(solicitud => solicitud.result);
}

export function agregarGuiaLocal(guia) {
    return ejecutarTransaccion(STORE_GUIAS, "readwrite", store => {
        const solicitud = store.add(guia);
        solicitud.onsuccess = () => solicitud.result;
        return solicitud;
    }).then(solicitud => solicitud.result);
}

export function modificarGuiaLocal(guia) {
    return ejecutarTransaccion(STORE_GUIAS, "readwrite", store => {
        store.put(guia);
        return null;
    }).then(() => guia);
}

export function eliminarGuiaLocal(id) {
    return ejecutarTransaccion(STORE_GUIAS, "readwrite", store => {
        store.delete(id);
        return null;
    });
}

export function obtenerConfiguracion(clave) {
    return ejecutarTransaccion(STORE_CONFIG, "readonly", store => {
        const solicitud = store.get(clave);
        return solicitud;
    }).then(solicitud => solicitud.result);
}

export function guardarConfiguracion(clave, valor) {
    return ejecutarTransaccion(STORE_CONFIG, "readwrite", store => {
        store.put({ clave, valor });
        return null;
    });
}

export function obtenerTodasLasCompras() {
    return ejecutarTransaccion(STORE_COMPRAS, "readonly", store => {
        const solicitud = store.getAll();
        solicitud.onsuccess = () => solicitud.result;
        return solicitud;
    }).then(solicitud => solicitud.result);
}

export function agregarCompraLocal(compra) {
    return ejecutarTransaccion(STORE_COMPRAS, "readwrite", store => {
        const solicitud = store.add(compra);
        solicitud.onsuccess = () => solicitud.result;
        return solicitud;
    }).then(solicitud => solicitud.result);
}

export function modificarCompraLocal(compra) {
    return ejecutarTransaccion(STORE_COMPRAS, "readwrite", store => {
        store.put(compra);
        return null;
    }).then(() => compra);
}

export function eliminarCompraLocal(id) {
    return ejecutarTransaccion(STORE_COMPRAS, "readwrite", store => {
        store.delete(id);
        return null;
    });
}

export function registrarCompraConInventario(compra) {
    return abrirBaseDatos().then(db => new Promise((resolve, reject) => {
        const transaccion = db.transaction(
            [STORE_COMPRAS, STORE_INVENTARIO, STORE_GASTOS],
            "readwrite"
        );
        const compras = transaccion.objectStore(STORE_COMPRAS);
        const inventario = transaccion.objectStore(STORE_INVENTARIO);
        const gastos = transaccion.objectStore(STORE_GASTOS);
        const existente = compras.index("claveCompra").get(compra.claveCompra);

        existente.onsuccess = () => {
            if (existente.result) {
                transaccion.abort();
                reject(new Error("Esta factura ya fue registrada; no se volvió a sumar al inventario."));
                return;
            }

            compras.add(compra);
            for (const productoCompra of compra.productos) {
                const claveProducto = productoCompra.claveProducto;

                if (compra.clasificacion === "gasto") {
                    const cantidad =
                        Number(productoCompra.cantidad) || 0;
                    const precioUnitario =
                        Number(productoCompra.precioUnitario) ||
                        (cantidad > 0
                            ? (Number(productoCompra.total) || 0) / cantidad
                            : 0);
                    const monto =
                        Math.round(((Number(productoCompra.total) || 0) + Number.EPSILON) * 100) / 100;

                    gastos.add({
                        fecha: compra.fecha,
                        proveedor: compra.proveedor || "Sin proveedor",
                        descripcion: productoCompra.nombre,
                        codigo: productoCompra.codigo || "",
                        unidad: productoCompra.unidad || "",
                        cantidad,
                        precioUnitario,
                        monto,
                        claveProducto,
                        claveCompra: compra.claveCompra,
                        createdAt: new Date().toISOString()
                    });
                    continue;
                }

                const solicitudProducto = inventario.get(claveProducto);

                solicitudProducto.onsuccess = () => {
                    const actual = solicitudProducto.result;
                    const totalProducto =
                        Math.round((
                            (Number(productoCompra.total) ||
                                (Number(productoCompra.cantidad) || 0) *
                                (Number(productoCompra.precioUnitario) || 0)) +
                            Number.EPSILON
                        ) * 100) / 100;
                    const subtotalProducto =
                        Math.round(((totalProducto / 1.13) + Number.EPSILON) * 100) / 100;
                    const ivaProducto =
                        Math.round(((subtotalProducto * 0.13) + Number.EPSILON) * 100) / 100;
                    const proveedores =
                        [actual?.proveedorCompra, compra.proveedor]
                            .filter((valor, indice, lista) =>
                                String(valor || "").trim() &&
                                lista.indexOf(valor) === indice
                            )
                            .join(", ");
                    inventario.put({
                        ...(actual || {}),
                        ...productoCompra,
                        claveProducto,
                        proveedorCompra: proveedores,
                        facturaCompra: actual?.facturaCompra || compra.factura || "",
                        cantidad: (Number(actual?.cantidad) || 0) +
                            (Number(productoCompra.cantidad) || 0),
                        subtotal:
                            Math.round((
                                (Number(actual?.subtotal) || 0) +
                                subtotalProducto +
                                Number.EPSILON
                            ) * 100) / 100,
                        iva:
                            Math.round((
                                (Number(actual?.iva) || 0) +
                                ivaProducto +
                                Number.EPSILON
                            ) * 100) / 100,
                        totalMonto:
                            Math.round((
                                (Number(actual?.totalMonto) || 0) +
                                totalProducto +
                                Number.EPSILON
                            ) * 100) / 100,
                        compras: (Number(actual?.compras) || 0) + 1,
                        actualizado: new Date().toISOString()
                    });
                };
            }

            if (
                compra.clasificacion === "gasto" &&
                (!compra.productos || compra.productos.length === 0)
            ) {
                gastos.add({
                    fecha: compra.fecha,
                    proveedor: compra.proveedor || "Sin proveedor",
                    descripcion: compra.descripcion || "Compra sin detalle de productos",
                    codigo: compra.factura || "",
                    unidad: "",
                    cantidad: 1,
                    precioUnitario: Number(compra.total) || 0,
                    monto: Number(compra.total) || 0,
                    claveCompra: compra.claveCompra,
                    createdAt: new Date().toISOString()
                });
            }
        };

        transaccion.oncomplete = () => resolve();
        transaccion.onerror = () => reject(transaccion.error);
        transaccion.onabort = () => reject(transaccion.error || new Error("No se pudo guardar la compra."));
    }));
}

export function obtenerInventarioLocal() {
    return ejecutarTransaccion(STORE_INVENTARIO, "readonly", store => {
        const solicitud = store.getAll();
        solicitud.onsuccess = () => solicitud.result;
        return solicitud;
    }).then(solicitud => solicitud.result);
}

export function eliminarCompraYRevertirInventario(id) {
    return abrirBaseDatos().then(db => new Promise((resolve, reject) => {
        const transaccion = db.transaction(
            [STORE_COMPRAS, STORE_INVENTARIO, STORE_GASTOS],
            "readwrite"
        );
        const compras = transaccion.objectStore(STORE_COMPRAS);
        const inventario = transaccion.objectStore(STORE_INVENTARIO);
        const gastos = transaccion.objectStore(STORE_GASTOS);
        const solicitudCompra = compras.get(id);

        solicitudCompra.onsuccess = () => {
            const compra = solicitudCompra.result;

            if (!compra) {
                transaccion.abort();
                reject(new Error("No se encontró la compra."));
                return;
            }

            if (compra.clasificacion === "gasto") {
                const indiceGastos =
                    gastos.indexNames.contains("claveCompra")
                        ? gastos.index("claveCompra")
                        : null;

                if (indiceGastos) {
                    const solicitudGastos =
                        indiceGastos.openCursor(
                            IDBKeyRange.only(compra.claveCompra)
                        );
                    solicitudGastos.onsuccess = () => {
                        const cursor = solicitudGastos.result;
                        if (cursor) {
                            cursor.delete();
                            cursor.continue();
                        }
                    };
                } else {
                    const todosLosGastos = gastos.getAll();
                    todosLosGastos.onsuccess = () => {
                        for (const gasto of todosLosGastos.result) {
                            if (gasto.claveCompra === compra.claveCompra) {
                                gastos.delete(gasto.id);
                            }
                        }
                    };
                }
            }

            for (const productoCompra of compra.productos || []) {
                const solicitudProducto =
                    inventario.get(productoCompra.claveProducto);

                solicitudProducto.onsuccess = () => {
                    const actual = solicitudProducto.result;

                    if (!actual) {
                        return;
                    }

                    const cantidad =
                        Math.max(0, (Number(actual.cantidad) || 0) -
                            (Number(productoCompra.cantidad) || 0));

                    if (cantidad === 0) {
                        inventario.delete(productoCompra.claveProducto);
                    } else {
                        inventario.put({
                            ...actual,
                            cantidad,
                            compras: Math.max(0, (Number(actual.compras) || 0) - 1),
                            actualizado: new Date().toISOString()
                        });
                    }
                };
            }

            compras.delete(id);
        };

        transaccion.oncomplete = () => resolve();
        transaccion.onerror = () => reject(transaccion.error);
        transaccion.onabort = () => reject(transaccion.error || new Error("No se pudo eliminar la compra."));
    }));
}

export function registrarGastosDesdeInventario(selecciones) {
    return abrirBaseDatos().then(db => new Promise((resolve, reject) => {
        const transaccion = db.transaction(
            [STORE_INVENTARIO, STORE_GASTOS],
            "readwrite"
        );
        const inventario = transaccion.objectStore(STORE_INVENTARIO);
        const gastos = transaccion.objectStore(STORE_GASTOS);

        selecciones.forEach(seleccion => {
            const solicitudProducto =
                inventario.get(seleccion.claveProducto);

            solicitudProducto.onsuccess = () => {
                const actual = solicitudProducto.result;
                const disponible = Number(actual?.cantidad) || 0;
                const cantidad = Number(seleccion.cantidad) || 0;

                if (!actual || cantidad <= 0 || cantidad > disponible) {
                    transaccion.abort();
                    reject(new Error(
                        `La cantidad seleccionada para "${seleccion.nombre || "el producto"}" no está disponible.`
                    ));
                    return;
                }

                const restante =
                    Math.round((disponible - cantidad) * 1000) / 1000;
                const monto =
                    Math.round(((Number(actual.precioUnitario) || 0) * cantidad + Number.EPSILON) * 100) / 100;

                if (restante === 0) {
                    inventario.delete(seleccion.claveProducto);
                } else {
                    inventario.put({
                        ...actual,
                        cantidad: restante,
                        actualizado: new Date().toISOString()
                    });
                }

                gastos.add({
                    fecha: new Date().toISOString().slice(0, 10),
                    proveedor: actual.proveedorCompra || "Sin proveedor",
                    descripcion: actual.nombre,
                    codigo: actual.codigo || "",
                    unidad: actual.unidad || "",
                    cantidad,
                    precioUnitario: Number(actual.precioUnitario) || 0,
                    monto,
                    claveProducto: actual.claveProducto,
                    createdAt: new Date().toISOString()
                });
            };
        });

        transaccion.oncomplete = () => resolve();
        transaccion.onerror = () => reject(transaccion.error);
        transaccion.onabort = () => reject(
            transaccion.error || new Error("No se pudo registrar el gasto.")
        );
    }));
}

export function obtenerTodosLosGastos() {
    return ejecutarTransaccion(STORE_GASTOS, "readonly", store => {
        const solicitud = store.getAll();
        solicitud.onsuccess = () => solicitud.result;
        return solicitud;
    }).then(solicitud => solicitud.result);
}

export function obtenerTodosLosActivos() {
    return ejecutarTransaccion(STORE_ACTIVOS, "readonly", store => {
        const solicitud = store.getAll();
        solicitud.onsuccess = () => solicitud.result;
        return solicitud;
    }).then(solicitud => solicitud.result);
}

export function registrarActivoLocal(activo) {
    return ejecutarTransaccion(STORE_ACTIVOS, "readwrite", store => {
        const solicitud = store.add(activo);
        solicitud.onsuccess = () => solicitud.result;
        return solicitud;
    }).then(solicitud => solicitud.result);
}

export function modificarActivoLocal(activo) {
    return ejecutarTransaccion(STORE_ACTIVOS, "readwrite", store => {
        store.put(activo);
        return null;
    }).then(() => activo);
}

export function eliminarActivoLocal(id) {
    return ejecutarTransaccion(STORE_ACTIVOS, "readwrite", store => {
        store.delete(id);
        return null;
    });
}

export function obtenerTodasLasFacturas() {
    return ejecutarTransaccion(STORE_FACTURAS, "readonly", store => {
        const solicitud = store.getAll();
        solicitud.onsuccess = () => solicitud.result;
        return solicitud;
    }).then(solicitud => solicitud.result);
}

export function registrarFacturaLocal(factura) {
    return ejecutarTransaccion(STORE_FACTURAS, "readwrite", store => {
        const solicitud = store.add(factura);
        solicitud.onsuccess = () => solicitud.result;
        return solicitud;
    }).then(solicitud => solicitud.result);
}

export function eliminarFacturaLocal(id) {
    return ejecutarTransaccion(STORE_FACTURAS, "readwrite", store => {
        store.delete(id);
        return null;
    });
}

export function obtenerTodoPersonalLocal() {
    return ejecutarTransaccion(STORE_RH, "readonly", store => {
        const solicitud = store.getAll();
        solicitud.onsuccess = () => solicitud.result;
        return solicitud;
    }).then(solicitud => solicitud.result);
}

export function registrarPersonalLocal(persona) {
    return ejecutarTransaccion(STORE_RH, "readwrite", store => {
        const solicitud = store.add(persona);
        solicitud.onsuccess = () => solicitud.result;
        return solicitud;
    }).then(solicitud => solicitud.result);
}

export function modificarPersonalLocal(persona) {
    return ejecutarTransaccion(STORE_RH, "readwrite", store => {
        store.put(persona);
        return null;
    }).then(() => persona);
}

export function eliminarPersonalLocal(id) {
    return ejecutarTransaccion(STORE_RH, "readwrite", store => {
        store.delete(id);
        return null;
    });
}

export function obtenerTodosLosAsientos() {
    return ejecutarTransaccion(STORE_ASIENTOS, "readonly", store => {
        const solicitud = store.getAll();
        solicitud.onsuccess = () => solicitud.result;
        return solicitud;
    }).then(solicitud => solicitud.result);
}

export function guardarAsientoContable(asiento) {
    return ejecutarTransaccion(STORE_ASIENTOS, "readwrite", store => {
        const solicitud = asiento.id
            ? store.put(asiento)
            : store.add(asiento);
        solicitud.onsuccess = () => solicitud.result;
        return solicitud;
    }).then(solicitud => solicitud.result);
}

export function eliminarAsientoContable(id) {
    return ejecutarTransaccion(STORE_ASIENTOS, "readwrite", store => {
        store.delete(id);
        return null;
    });
}

export async function exportarBaseDatosCompleta() {
    const nombresStores = [
        STORE_GUIAS,
        STORE_CONFIG,
        STORE_COMPRAS,
        STORE_INVENTARIO,
        STORE_GASTOS,
        STORE_ACTIVOS,
        STORE_FACTURAS,
        STORE_RH,
        STORE_ASIENTOS
    ];

    const db = await abrirBaseDatos();
    const datos = {};

    for (const nombreStore of nombresStores) {
        datos[nombreStore] = await new Promise((resolve, reject) => {
            const transaccion = db.transaction(nombreStore, "readonly");
            const solicitud = transaccion.objectStore(nombreStore).getAll();
            solicitud.onsuccess = () => resolve(solicitud.result);
            solicitud.onerror = () => reject(solicitud.error);
        });
    }

    return convertirDatosParaArchivo(datos);
}

async function convertirDatosParaArchivo(valor) {
    if (valor instanceof Blob) {
        const buffer = await valor.arrayBuffer();
        const bytes = new Uint8Array(buffer);
        let binario = "";
        const fragmento = 0x8000;

        for (let indice = 0; indice < bytes.length; indice += fragmento) {
            binario += String.fromCharCode(...bytes.subarray(indice, indice + fragmento));
        }

        return {
            __tipoArchivoPlano: "Blob",
            nombre: valor.name || "",
            tipo: valor.type || "application/octet-stream",
            datos: btoa(binario)
        };
    }

    if (Array.isArray(valor)) {
        return Promise.all(valor.map(item => convertirDatosParaArchivo(item)));
    }

    if (valor && typeof valor === "object") {
        const resultado = {};
        for (const [clave, contenido] of Object.entries(valor)) {
            resultado[clave] = await convertirDatosParaArchivo(contenido);
        }
        return resultado;
    }

    return valor;
}

function restaurarDatoDesdeArchivo(valor) {
    if (
        valor &&
        typeof valor === "object" &&
        valor.__tipoArchivoPlano === "Blob"
    ) {
        const binario = atob(valor.datos || "");
        const bytes = new Uint8Array(binario.length);
        for (let indice = 0; indice < binario.length; indice++) {
            bytes[indice] = binario.charCodeAt(indice);
        }
        const archivo = new Blob([bytes], { type: valor.tipo || "application/octet-stream" });
        if (valor.nombre) {
            Object.defineProperty(archivo, "name", { value: valor.nombre });
        }
        return archivo;
    }

    if (Array.isArray(valor)) {
        return valor.map(item => restaurarDatoDesdeArchivo(item));
    }

    if (valor && typeof valor === "object") {
        const resultado = {};
        for (const [clave, contenido] of Object.entries(valor)) {
            resultado[clave] = restaurarDatoDesdeArchivo(contenido);
        }
        return resultado;
    }

    return valor;
}

export async function importarBaseDatosCompleta(datos) {
    if (!datos || typeof datos !== "object") {
        throw new Error("El archivo de respaldo no contiene datos válidos.");
    }

    const nombresPermitidos = new Set([
        STORE_GUIAS,
        STORE_CONFIG,
        STORE_COMPRAS,
        STORE_INVENTARIO,
        STORE_GASTOS,
        STORE_ACTIVOS,
        STORE_FACTURAS,
        STORE_RH,
        STORE_ASIENTOS
    ]);

    const db = await abrirBaseDatos();
    await new Promise((resolve, reject) => {
        const nombresStores = Array.from(nombresPermitidos);
        const transaccion = db.transaction(nombresStores, "readwrite");

        transaccion.oncomplete = () => resolve();
        transaccion.onerror = () => reject(transaccion.error);
        transaccion.onabort = () => reject(transaccion.error || new Error("No se pudo restaurar el respaldo."));

        for (const nombreStore of nombresStores) {
            const store = transaccion.objectStore(nombreStore);
            store.clear();

            const registros = Array.isArray(datos[nombreStore])
                ? datos[nombreStore]
                : [];

            for (const registroPlano of registros) {
                store.put(restaurarDatoDesdeArchivo(registroPlano));
            }
        }
    });
}
