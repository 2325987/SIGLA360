import {
    obtenerTodasLasGuias,
    agregarGuiaLocal,
    modificarGuiaLocal,
    eliminarGuiaLocal,
    obtenerConfiguracion,
    guardarConfiguracion,
    exportarBaseDatosCompleta,
    importarBaseDatosCompleta
} from "./localDatabase.js";

// ============================================================
// CONFIGURACIÓN DE DATOS
// ============================================================

const CLAVE_ALMACENAMIENTO_GUIAS =
    "controlGuiasLogistic.guias";

const CLAVE_USUARIO_LOCAL =
    "usuarioLocal";

const CLAVE_CLAVE_LOCAL =
    "claveLocal";

const CLAVE_SESION_LOCAL =
    "transportesUlateCespedes.sesion";

const USUARIO_INICIAL =
    "Ulate2026";

const CLAVE_INICIAL =
    "Transportes2026";

let usuarioActual = null;

// ============================================================
// 2. VARIABLES DEL SISTEMA
// ============================================================

let guias = [];

let idDocumentoSeleccionado = null;


// ============================================================
// 3. LOGIN
// ============================================================

const usuarioInput =
    document.getElementById("usuario");

const claveInput =
    document.getElementById("clave");

const mostrarClaveInput =
    document.getElementById("mostrarClave");

const btnLogin =
    document.getElementById("btnLogin");

const btnRecuperarClave =
    document.getElementById("btnRecuperarClave");

const loginFormControls =
    document.getElementById("loginFormControls");

const formularioNuevaClave =
    document.getElementById("formularioNuevaClave");

const nuevaClaveInput =
    document.getElementById("nuevaClave");

const confirmarNuevaClaveInput =
    document.getElementById("confirmarNuevaClave");

const btnGuardarNuevaClave =
    document.getElementById("btnGuardarNuevaClave");

const mensajeLogin =
    document.getElementById("mensajeLogin");

const tituloLogin =
    document.querySelector("#login h2");


const loginSection =
    document.getElementById("login");

const camionLogin =
    document.querySelector(".camion-login");

const sistema =
    document.getElementById("sistema");

const cerrarSesion =
    document.getElementById("cerrarSesion");

const btnExportarDatos =
    document.getElementById("btnExportarDatos");

const btnImportarDatos =
    document.getElementById("btnImportarDatos");

const archivoRespaldo =
    document.getElementById("archivoRespaldo");

const mensajeRespaldo =
    document.getElementById("mensajeRespaldo");


// ============================================================
// 4. ELEMENTOS DEL FORMULARIO
// ============================================================

// ID
const idGuiaInput =
    document.getElementById("idGuia");


// FACTURA
const facturaInput =
    document.getElementById("factura");


// FECHA
const fechaInput =
    document.getElementById("fecha");


// FECHA DE PAGO
const fechaPagoInput =
    document.getElementById("fechaPago");


// PLACA
const placaInput =
    document.getElementById("placa");


// PESO
const pesoInput =
    document.getElementById("Peso") ||
    document.getElementById("peso");


// LUGAR
const lugarInput =
    document.getElementById("lugar");


// MONTO
const montoInput =
    document.getElementById("monto");


// MONTO DEDUCIBLE
const montoDeducibleInput =
    document.getElementById("montoDeducible");


// TOTAL
const totalPagarInput =
    document.getElementById("totalPagar");


// TIPO DE TRANSPORTE
const tipoTransporteInput =
    document.getElementById("tipoTransporte");


// ESTADO
const estadoInput =
    document.getElementById("estado");


// ============================================================
// 5. BOTONES
// ============================================================

const btnAgregar =
    document.getElementById("agregar");

const btnModificar =
    document.getElementById("modificar");

const btnEliminar =
    document.getElementById("eliminar");

const btnObtener =
    document.getElementById("obtener");

const btnLimpiar =
    document.getElementById("limpiar");


// ============================================================
// 6. TABLA
// ============================================================

const tablaGuias =
    document.getElementById("tablaGuias");

const contador =
    document.getElementById("contador");

const salida =
    document.getElementById("salida");


// ============================================================
// 7. BÚSQUEDA
// ============================================================

const buscarFactura =
    document.getElementById("buscarFactura") ||
    document.getElementById("buscarGuia");


// ============================================================
// 8. FILTROS
// ============================================================

const filtrarPeso =
    document.getElementById("filtrarPeso");

const filtrarRuta =
    document.getElementById("filtrarRuta");

const filtrarPlaca =
    document.getElementById("filtrarPlaca");

const filtrarEstado =
    document.getElementById("filtrarEstado");

const ordenar =
    document.getElementById("ordenar");

const quitarFiltros =
    document.getElementById("quitarFiltros");

const btnExportarPdf =
    document.getElementById("btnExportarPdf");

const btnMostrarInicio =
    document.getElementById("btnMostrarInicio");

const btnMostrarTransportes =
    document.getElementById("btnMostrarTransportes");

const btnMostrarInformes =
    document.getElementById("btnMostrarInformes");

const vistaModulos =
    document.getElementById("vistaModulos");

const vistaInicio =
    document.getElementById("vistaInicio");

const vistaInformes =
    document.getElementById("vistaInformes");

const btnLimpiarFiltrosInforme =
    document.getElementById("btnLimpiarFiltrosInforme");

const filtrosInforme = {
    factura: document.getElementById("informeFactura"),
    fechaDesde: document.getElementById("informeFechaDesde"),
    fechaHasta: document.getElementById("informeFechaHasta"),
    peso: document.getElementById("informePeso"),
    placa: document.getElementById("informePlaca"),
    estado: document.getElementById("informeEstado"),
    transporte: document.getElementById("informeTransporte"),
    agrupar: document.getElementById("informeAgrupar")
};

const tablaInformeGuias =
    document.getElementById("tablaInformeGuias");

const contenidoInformeImprimible =
    document.getElementById("contenidoInformeImprimible");


// ============================================================
// 9. LOGIN
// ============================================================

async function calcularHash(texto) {
    const datos =
        new TextEncoder().encode(texto);

    const digest =
        await crypto.subtle.digest("SHA-256", datos);

    return Array.from(new Uint8Array(digest))
        .map(byte => byte.toString(16).padStart(2, "0"))
        .join("");
}


async function inicializarUsuarioLocal() {
    const usuarioConfigurado =
        await obtenerConfiguracion(CLAVE_USUARIO_LOCAL);

    if (!usuarioConfigurado) {
        await guardarConfiguracion(CLAVE_USUARIO_LOCAL, USUARIO_INICIAL);
        await guardarConfiguracion(CLAVE_CLAVE_LOCAL, await calcularHash(CLAVE_INICIAL));
    }
}


async function iniciarSesion() {

    if (!usuarioInput || !claveInput) {
        return;
    }

    const usuario =
        usuarioInput.value.trim().toLowerCase();

    const password =
        claveInput.value;

    if (!usuario || !password) {
        mensajeLogin.textContent =
            "Ingrese su usuario y contraseña.";
        return;
    }

    btnLogin.disabled = true;
    mensajeLogin.textContent = "Verificando acceso...";

    try {
        await inicializarUsuarioLocal();

        const usuarioConfigurado =
            await obtenerConfiguracion(CLAVE_USUARIO_LOCAL);

        const claveConfigurada =
            await obtenerConfiguracion(CLAVE_CLAVE_LOCAL);

        if (
            usuario !== String(usuarioConfigurado?.valor || "").toLowerCase() ||
            await calcularHash(password) !== claveConfigurada?.valor
        ) {
            throw new Error("Usuario o contraseña incorrectos.");
        }

        usuarioActual = { id: "local", nombre: usuario };
        sessionStorage.setItem(CLAVE_SESION_LOCAL, usuario);

        mensajeLogin.textContent = "Acceso correcto. Cargando el sistema...";

        if (loginSection && camionLogin) {
            const finAnimacionCamion = new Promise(resolve => {
                camionLogin.addEventListener("animationend", resolve, { once: true });
            });

            loginSection.classList.add("login-saliendo");
            await finAnimacionCamion;
        }

        if (loginSection) {
            loginSection.style.display = "none";
            loginSection.classList.remove("login-saliendo");
        }

        if (sistema) {
            sistema.classList.remove("sistema-oculto");
            sistema.style.display = "block";
        }

        mostrarVista("modulos");
        mensajeLogin.textContent = "";
        claveInput.value = "";

        await cargarGuias();
    } catch (error) {
        console.error("Error al iniciar sesión local:", error);
        mensajeLogin.textContent =
            "No se pudo iniciar sesión: " + error.message;
    } finally {
        btnLogin.disabled = false;
    }
}


function mostrarFormularioNuevaClave() {

    if (loginSection) {
        loginSection.style.display = "block";
    }

    if (sistema) {
        sistema.classList.add("sistema-oculto");
        sistema.style.display = "none";
    }

    if (loginFormControls) {
        loginFormControls.hidden = true;
    }

    if (formularioNuevaClave) {
        formularioNuevaClave.hidden = false;
    }

    if (tituloLogin) {
        tituloLogin.textContent = "Restablecer contraseña";
    }

    if (mensajeLogin) {
        mensajeLogin.className = "mensaje-login";
        mensajeLogin.textContent =
            "Escribe y confirma tu nueva contraseña.";
    }
}


async function solicitarRecuperacionClave() {
    mostrarFormularioNuevaClave();
}


async function guardarNuevaClave() {

    const nuevaClave =
        nuevaClaveInput.value;

    const confirmarNuevaClave =
        confirmarNuevaClaveInput.value;

    if (nuevaClave.length < 6) {
        mensajeLogin.className =
            "mensaje-login error";
        mensajeLogin.textContent =
            "La contraseña debe tener al menos 6 caracteres.";
        return;
    }

    if (nuevaClave !== confirmarNuevaClave) {
        mensajeLogin.className =
            "mensaje-login error";
        mensajeLogin.textContent =
            "Las contraseñas no coinciden.";
        return;
    }

    btnGuardarNuevaClave.disabled = true;
    mensajeLogin.className = "mensaje-login";
    mensajeLogin.textContent = "Actualizando contraseña...";

    try {
        await inicializarUsuarioLocal();
        await guardarConfiguracion(
            CLAVE_CLAVE_LOCAL,
            await calcularHash(nuevaClave)
        );
        sessionStorage.removeItem(CLAVE_SESION_LOCAL);

        loginFormControls.hidden = false;
        formularioNuevaClave.hidden = true;
        tituloLogin.textContent = "Inicio de sesión";
        usuarioInput.value = "";
        claveInput.value = "";
        nuevaClaveInput.value = "";
        confirmarNuevaClaveInput.value = "";

        window.history.replaceState(
            {},
            document.title,
            `${window.location.pathname}${window.location.search}`
        );

        mensajeLogin.className =
            "mensaje-login exito";
        mensajeLogin.textContent =
            "Contraseña actualizada. Inicia sesión con tu usuario y la nueva contraseña.";
    } catch (error) {
        console.error(
            "Error al actualizar la contraseña:",
            error
        );
        mensajeLogin.className =
            "mensaje-login error";
        mensajeLogin.textContent =
            "No se pudo actualizar la contraseña: " + error.message;
    } finally {
        btnGuardarNuevaClave.disabled = false;
    }
}


// ============================================================
// 10. VERIFICAR SESIÓN
// ============================================================

async function verificarSesion() {

    try {
        await inicializarUsuarioLocal();
        const sesion =
            sessionStorage.getItem(CLAVE_SESION_LOCAL);

        if (sesion) {
            usuarioActual = { id: "local", nombre: sesion };
            loginSection.style.display = "none";
            sistema.classList.remove("sistema-oculto");
            sistema.style.display = "block";
            mostrarVista("modulos");
            await cargarGuias();
            return;
        }

        loginSection.style.display = "block";
        sistema.classList.add("sistema-oculto");
        sistema.style.display = "none";
    } catch (error) {
        console.error("Error al verificar la sesión local:", error);
        loginSection.style.display = "block";
        sistema.classList.add("sistema-oculto");
        sistema.style.display = "none";
        mensajeLogin.textContent =
            "No se pudo verificar la sesión: " + error.message;
    }
}


// ============================================================
// 11. CERRAR SESIÓN
// ============================================================

async function cerrarSesionSistema() {

    sessionStorage.removeItem(CLAVE_SESION_LOCAL);
    usuarioActual = null;
    location.reload();
}


// ============================================================
// 12. MOSTRAR / OCULTAR CONTRASEÑA
// ============================================================

function cambiarTipoClave() {

    if (!claveInput) {
        return;
    }


    if (
        claveInput.type === "password"
    ) {

        claveInput.type = "text";

    } else {

        claveInput.type = "password";
    }
}


function generarIdGuia() {
    const ahora = new Date();
    const fecha = ahora.toISOString().slice(2, 10).replaceAll("-", "");
    const aleatorio = Math.floor(1000 + Math.random() * 9000);
    return `GU-${fecha}-${aleatorio}`;
}


async function migrarGuiasDesdeLocalStorage() {
    const claveMigracion =
        "transportesUlateCespedes.migracionCompletada";

    if (localStorage.getItem(claveMigracion)) {
        return 0;
    }

    const datos =
        localStorage.getItem(CLAVE_ALMACENAMIENTO_GUIAS);

    if (!datos) {
        localStorage.setItem(claveMigracion, "completada");
        return 0;
    }

    let guiasLocales;

    try {
        guiasLocales = JSON.parse(datos);
    } catch {
        throw new Error("Los datos locales anteriores no son válidos.");
    }

    if (!Array.isArray(guiasLocales)) {
        throw new Error("Los datos locales anteriores tienen un formato inválido.");
    }

    for (const guia of guiasLocales) {
        const copia = {
            ...guia,
            idGuia: String(guia.idGuia || "").trim() || generarIdGuia()
        };
        delete copia.id;
        await agregarGuiaLocal(copia);
    }

    localStorage.setItem(claveMigracion, "completada");
    return guiasLocales.length;
}


async function cargarGuias() {
    try {
        await migrarGuiasDesdeLocalStorage();
        guias = await obtenerTodasLasGuias();
        guias.sort((a, b) => Number(b.id) - Number(a.id));

        for (const guia of guias) {
            if (!String(guia.idGuia || "").trim()) {
                guia.idGuia = generarIdGuia();
                await modificarGuiaLocal(guia);
            }
        }

        mostrarGuias();
        actualizarFiltros();
        mostrarMensaje("Guías cargadas desde la base de datos local.");
    } catch (error) {
        console.error("Error al cargar la base local:", error);
        mostrarMensaje(
            "Error al cargar las guías desde la base local: " +
            error.message
        );
    }
}


// ============================================================
// 14. OBTENER DATOS DEL FORMULARIO
// ============================================================

function obtenerDatosFormulario() {

    const monto =
        Number(
            montoInput?.value
        ) || 0;


    let deducible =
        Number(
            montoDeducibleInput?.value
        ) || 0;


    if (deducible < 0) {

        deducible = 0;
    }


    let total =
        monto - deducible;


    if (total < 0) {

        total = 0;
    }


    if (montoDeducibleInput) {

        montoDeducibleInput.value =
            deducible.toFixed(2);
    }


    if (totalPagarInput) {

        totalPagarInput.value =
            total.toFixed(2);
    }


    return {

        // ID DEL USUARIO
        idGuia:
            idGuiaInput?.value.trim() || "",


        // FACTURA
        factura:
            facturaInput?.value.trim() || "",


        fecha:
            fechaInput?.value || "",


        fechaPago:
            fechaPagoInput?.value || "",


        placa:
            placaInput?.value.trim() || "",


        peso:
            pesoInput?.value || "",


        lugar:
            lugarInput?.value.trim() || "",


        monto:
            monto,


        montoDeducible:
            deducible,


        totalPagar:
            total,


        tipoTransporte:
            tipoTransporteInput?.value || "",


        estado:
            estadoInput?.value || ""
    };
}


// ============================================================
// 15. CALCULAR TOTAL
// ============================================================

function calcularTotal() {

    const monto =
        Number(
            montoInput?.value
        ) || 0;


    let deducible =
        Number(
            montoDeducibleInput?.value
        ) || 0;


    if (deducible < 0) {

        deducible = 0;
    }


    let total =
        monto - deducible;


    if (total < 0) {

        total = 0;
    }


    if (montoDeducibleInput) {

        montoDeducibleInput.value =
            deducible.toFixed(2);
    }


    if (totalPagarInput) {

        totalPagarInput.value =
            total.toFixed(2);
    }
}


// ============================================================
// 16. VALIDAR FORMULARIO
// ============================================================

function validarFormulario() {

    const datos =
        obtenerDatosFormulario();

    if (!datos.factura) {

        alert(
            "Debe ingresar la factura."
        );

        return false;
    }


    if (!datos.fecha) {

        alert(
            "Debe ingresar la fecha."
        );

        return false;
    }


    if (!datos.placa) {

        alert(
            "Debe ingresar la placa."
        );

        return false;
    }


    if (!datos.peso) {

        alert(
            "Debe seleccionar el peso."
        );

        return false;
    }


    if (!datos.lugar) {

        alert(
            "Debe ingresar el lugar."
        );

        return false;
    }


    if (datos.monto <= 0) {

        alert(
            "El monto debe ser mayor que cero."
        );

        return false;
    }


    if (datos.montoDeducible < 0) {

        alert(
            "El monto deducible no puede ser negativo."
        );

        return false;
    }


    if (!datos.tipoTransporte) {

        alert(
            "Debe seleccionar el tipo de transporte."
        );

        return false;
    }


    if (!datos.estado) {

        alert(
            "Debe seleccionar el estado."
        );

        return false;
    }


    return true;
}


// ============================================================
// 17. AGREGAR GUÍA
// ============================================================

async function agregarGuia() {

    if (!validarFormulario()) {

        return;
    }


    const datos =
        obtenerDatosFormulario();

    try {

        const nuevaGuia =
            {
                ...datos,
                idGuia: generarIdGuia()
            };

        const id =
            await agregarGuiaLocal(nuevaGuia);

        guias = [
            ...guias,
            { ...nuevaGuia, id }
        ];


        mostrarGuias();

        actualizarFiltros();

        limpiarFormulario();


        mostrarMensaje(
            "Guía guardada correctamente en la base local."
        );


    } catch (error) {

        console.error(
            "Error al agregar:",
            error
        );


        alert(
            "No se pudo guardar la guía.\n\n" +
            error.message
        );
    }
}


// ============================================================
// 18. MODIFICAR GUÍA
// ============================================================

async function modificarGuia() {

    if (!validarFormulario()) {

        return;
    }


    const datos =
        obtenerDatosFormulario();


    try {

        let guiaEncontrada =
            null;


        // ====================================================
        // PRIMERO BUSCAR POR ID DE SUPABASE
        // ====================================================

        if (idDocumentoSeleccionado) {

            guiaEncontrada =
                guias.find(
                    guia =>
                        guia.id ===
                        idDocumentoSeleccionado
                );
        }


        // ====================================================
        // SI NO HAY ID SELECCIONADO,
        // BUSCAR FACTURA EXACTA
        // ====================================================

        if (!guiaEncontrada) {

            guiaEncontrada =
                guias.find(
                    guia =>
                        String(
                            guia.factura
                        )
                        .trim()
                        .toLowerCase() ===
                        String(
                            datos.factura
                        )
                        .trim()
                        .toLowerCase()
                );
        }


        if (!guiaEncontrada) {

            alert(
                "No se encontró la guía para modificar."
            );

            return;
        }

        const guiaActualizada =
            {
                ...guiaEncontrada,
                ...datos,
                idGuia: guiaEncontrada.idGuia || generarIdGuia()
            };

        await modificarGuiaLocal(guiaActualizada);

        guias = guias.map(
            guia => guia.id === guiaActualizada.id
                ? guiaActualizada
                : guia
        );


        mostrarGuias();

        actualizarFiltros();


        mostrarMensaje(
            "Guía modificada correctamente."
        );


        limpiarFormulario();


    } catch (error) {

        console.error(
            "Error al modificar:",
            error
        );


        alert(
            "No se pudo modificar la guía.\n\n" +
            error.message
        );
    }
}


// ============================================================
// 19. ELIMINAR GUÍA
// ============================================================

async function eliminarGuia() {

    const factura =
        facturaInput?.value.trim() || "";


    if (!factura) {

        alert(
            "Ingrese la factura de la guía que desea eliminar."
        );

        return;
    }


    try {

        let guiaEncontrada =
            null;


        // ====================================================
        // SI HAY ID SELECCIONADO, USAR ESE ID
        // ====================================================

        if (idDocumentoSeleccionado) {

            guiaEncontrada =
                guias.find(
                    guia =>
                        guia.id ===
                        idDocumentoSeleccionado
                );
        }


        // ====================================================
        // SI NO HAY ID, BUSCAR FACTURA EXACTA
        // ====================================================

        if (!guiaEncontrada) {

            guiaEncontrada =
                guias.find(
                    guia =>
                        String(
                            guia.factura
                        )
                        .trim()
                        .toLowerCase() ===
                        String(
                            factura
                        )
                        .trim()
                        .toLowerCase()
                );
        }


        if (!guiaEncontrada) {

            alert(
                "No se encontró la guía."
            );

            return;
        }


        const confirmar =
            confirm(
                "¿Está seguro de eliminar la guía " +
                factura +
                "?"
            );


        if (!confirmar) {

            return;
        }


        await eliminarGuiaLocal(guiaEncontrada.id);

        guias = guias.filter(
            guia => guia.id !== guiaEncontrada.id
        );


        idDocumentoSeleccionado =
            null;


        mostrarGuias();

        actualizarFiltros();

        limpiarFormulario();


        mostrarMensaje(
            "Guía eliminada correctamente."
        );


    } catch (error) {

        console.error(
            "Error al eliminar:",
            error
        );


        alert(
            "No se pudo eliminar la guía.\n\n" +
            error.message
        );
    }
}


// ============================================================
// 20. OBTENER GUÍA
// ============================================================

function obtenerGuia() {

    const factura =
        facturaInput?.value.trim() || "";


    if (!factura) {

        alert(
            "Ingrese una factura para buscar."
        );

        return;
    }


    const guiaEncontrada =
        guias.find(
            guia =>
                String(
                    guia.factura
                )
                .trim()
                .toLowerCase() ===
                String(
                    factura
                )
                .trim()
                .toLowerCase()
        );


    if (!guiaEncontrada) {

        alert(
            "No se encontró la guía."
        );

        return;
    }


    cargarGuiaEnFormulario(
        guiaEncontrada
    );
}


// ============================================================
// 21. CARGAR GUÍA EN FORMULARIO
// ============================================================

function cargarGuiaEnFormulario(
    guia
) {

    idDocumentoSeleccionado =
        guia.id;


    if (idGuiaInput)

        idGuiaInput.value =
            guia.idGuia || "";


    if (facturaInput)

        facturaInput.value =
            guia.factura || "";


    if (fechaInput)

        fechaInput.value =
            guia.fecha || "";


    if (fechaPagoInput)

        fechaPagoInput.value =
            guia.fechaPago || "";


    if (placaInput)

        placaInput.value =
            guia.placa || "";


    if (pesoInput)

        pesoInput.value =
            guia.peso || "";


    if (lugarInput)

        lugarInput.value =
            guia.lugar || "";


    if (montoInput)

        montoInput.value =
            Number(
                guia.monto || 0
            ).toFixed(2);


    if (montoDeducibleInput)

        montoDeducibleInput.value =
            Number(
                guia.montoDeducible || 0
            ).toFixed(2);


    if (totalPagarInput)

        totalPagarInput.value =
            Number(
                guia.totalPagar || 0
            ).toFixed(2);


    if (tipoTransporteInput)

        tipoTransporteInput.value =
            guia.tipoTransporte || "";


    if (estadoInput)

        estadoInput.value =
            guia.estado || "";


    mostrarMensaje(
        "Guía cargada. Puede modificarla."
    );
}


// ============================================================
// 22. MOSTRAR GUÍAS EN TABLA
// ============================================================

function mostrarGuias() {

    if (!tablaGuias) {

        return;
    }


    tablaGuias.innerHTML =
        "";


    let lista =
        [...guias];


    // ========================================================
    // BÚSQUEDA EXACTA DE FACTURA
    // ========================================================

    if (buscarFactura) {

        const texto =
            buscarFactura.value
                .trim()
                .toLowerCase();


        if (texto) {

            lista =
                lista.filter(
                    guia =>

                        String(
                            guia.factura
                        )
                        .trim()
                        .toLowerCase() ===
                        texto
                );
        }
    }


    // ========================================================
    // FILTRO PESO
    // ========================================================

    if (
        filtrarPeso &&
        filtrarPeso.value &&
        filtrarPeso.value !== "todos"
    ) {

        lista =
            lista.filter(
                guia =>

                    String(
                        guia.peso
                    ) ===
                    String(
                        filtrarPeso.value
                    )
            );
    }


    // ========================================================
    // FILTRO RUTA
    // ========================================================

    if (
        filtrarRuta &&
        filtrarRuta.value &&
        filtrarRuta.value !== "todas"
    ) {

        lista =
            lista.filter(
                guia =>

                    String(
                        guia.peso
                    ) ===
                    String(
                        filtrarRuta.value
                    )
            );
    }


    // ========================================================
    // FILTRO PLACA
    // ========================================================

    if (
        filtrarPlaca &&
        filtrarPlaca.value &&
        filtrarPlaca.value !== "todas"
    ) {

        lista =
            lista.filter(
                guia =>

                    String(
                        guia.placa
                    ) ===
                    String(
                        filtrarPlaca.value
                    )
            );
    }


    // ========================================================
    // FILTRO ESTADO
    // ========================================================

    if (
        filtrarEstado &&
        filtrarEstado.value &&
        filtrarEstado.value !== "todos"
    ) {

        lista =
            lista.filter(
                guia =>

                    String(
                        guia.estado
                    ) ===
                    String(
                        filtrarEstado.value
                    )
            );
    }


    // ========================================================
    // ORDENAR
    // ========================================================

    if (
        ordenar &&
        ordenar.value
    ) {

        switch (ordenar.value) {


            // ------------------------------------------------
            // ID ASC
            // ------------------------------------------------

            case "idAsc":

                lista.sort(
                    (a, b) =>
                        String(
                            a.idGuia || ""
                        )
                        .localeCompare(
                            String(
                                b.idGuia || ""
                            ),
                            undefined,
                            {
                                numeric: true
                            }
                        )
                );

                break;


            // ------------------------------------------------
            // ID DESC
            // ------------------------------------------------

            case "idDesc":

                lista.sort(
                    (a, b) =>
                        String(
                            b.idGuia || ""
                        )
                        .localeCompare(
                            String(
                                a.idGuia || ""
                            ),
                            undefined,
                            {
                                numeric: true
                            }
                        )
                );

                break;


            // ------------------------------------------------
            // FACTURA ASC
            // ------------------------------------------------

            case "facturaAsc":

                lista.sort(
                    (a, b) =>
                        String(
                            a.factura
                        )
                        .localeCompare(
                            String(
                                b.factura
                            ),
                            undefined,
                            {
                                numeric: true
                            }
                        )
                );

                break;


            // ------------------------------------------------
            // FACTURA DESC
            // ------------------------------------------------

            case "facturaDesc":

                lista.sort(
                    (a, b) =>
                        String(
                            b.factura
                        )
                        .localeCompare(
                            String(
                                a.factura
                            ),
                            undefined,
                            {
                                numeric: true
                            }
                        )
                );

                break;


            // ------------------------------------------------
            // PESO ASC
            // ------------------------------------------------

            case "pesoAsc":

                lista.sort(
                    (a, b) =>
                        Number(a.peso) -
                        Number(b.peso)
                );

                break;


            // ------------------------------------------------
            // PESO DESC
            // ------------------------------------------------

            case "pesoDesc":

                lista.sort(
                    (a, b) =>
                        Number(b.peso) -
                        Number(a.peso)
                );

                break;


            // ------------------------------------------------
            // FECHA ASC
            // ------------------------------------------------

            case "fechaAsc":

                lista.sort(
                    (a, b) =>
                        String(
                            a.fecha
                        )
                        .localeCompare(
                            String(
                                b.fecha
                            )
                        )
                );

                break;


            // ------------------------------------------------
            // FECHA DESC
            // ------------------------------------------------

            case "fechaDesc":

                lista.sort(
                    (a, b) =>
                        String(
                            b.fecha
                        )
                        .localeCompare(
                            String(
                                a.fecha
                            )
                        )
                );

                break;


            // ------------------------------------------------
            // FECHA PAGO ASC
            // ------------------------------------------------

            case "fechaPagoAsc":

                lista.sort(
                    (a, b) =>
                        String(
                            a.fechaPago
                        )
                        .localeCompare(
                            String(
                                b.fechaPago
                            )
                        )
                );

                break;


            // ------------------------------------------------
            // FECHA PAGO DESC
            // ------------------------------------------------

            case "fechaPagoDesc":

                lista.sort(
                    (a, b) =>
                        String(
                            b.fechaPago
                        )
                        .localeCompare(
                            String(
                                a.fechaPago
                            )
                        )
                );

                break;


            // ------------------------------------------------
            // PLACA ASC
            // ------------------------------------------------

            case "placaAsc":

                lista.sort(
                    (a, b) =>
                        String(
                            a.placa
                        )
                        .localeCompare(
                            String(
                                b.placa
                            )
                        )
                );

                break;


            // ------------------------------------------------
            // PLACA DESC
            // ------------------------------------------------

            case "placaDesc":

                lista.sort(
                    (a, b) =>
                        String(
                            b.placa
                        )
                        .localeCompare(
                            String(
                                a.placa
                            )
                        )
                );

                break;


            // ------------------------------------------------
            // MONTO ASC
            // ------------------------------------------------

            case "montoAsc":

                lista.sort(
                    (a, b) =>
                        Number(a.monto) -
                        Number(b.monto)
                );

                break;


            // ------------------------------------------------
            // MONTO DESC
            // ------------------------------------------------

            case "montoDesc":

                lista.sort(
                    (a, b) =>
                        Number(b.monto) -
                        Number(a.monto)
                );

                break;


            // ------------------------------------------------
            // DEDUCIBLE ASC
            // ------------------------------------------------

            case "deducibleAsc":

                lista.sort(
                    (a, b) =>
                        Number(
                            a.montoDeducible
                        ) -
                        Number(
                            b.montoDeducible
                        )
                );

                break;


            // ------------------------------------------------
            // DEDUCIBLE DESC
            // ------------------------------------------------

            case "deducibleDesc":

                lista.sort(
                    (a, b) =>
                        Number(
                            b.montoDeducible
                        ) -
                        Number(
                            a.montoDeducible
                        )
                );

                break;


            // ------------------------------------------------
            // TOTAL ASC
            // ------------------------------------------------

            case "totalAsc":

                lista.sort(
                    (a, b) =>
                        Number(
                            a.totalPagar
                        ) -
                        Number(
                            b.totalPagar
                        )
                );

                break;


            // ------------------------------------------------
            // TOTAL DESC
            // ------------------------------------------------

            case "totalDesc":

                lista.sort(
                    (a, b) =>
                        Number(
                            b.totalPagar
                        ) -
                        Number(
                            a.totalPagar
                        )
                );

                break;
        }
    }


    // ========================================================
    // CREAR FILAS
    // ========================================================

    lista.forEach(
        guia => {

            const fila =
                document.createElement(
                    "tr"
                );


            // =================================================
            // AQUÍ ESTÁ LA CORRECCIÓN PRINCIPAL
            //
            // 1. ID
            // 2. FACTURA
            // 3. PESO
            // 4. FECHA
            // 5. FECHA DE PAGO
            // 6. PLACA
            // etc.
            // =================================================

            fila.innerHTML = `

                <!-- ID -->
                <td>
                    ${escapeHtml(
                        guia.idGuia || ""
                    )}
                </td>


                <!-- FACTURA -->
                <td>
                    ${escapeHtml(
                        guia.factura
                    )}
                </td>


                <!-- PESO -->
                <td>
                    ${escapeHtml(
                        guia.peso
                    )}
                </td>


                <!-- FECHA -->
                <td>
                    ${escapeHtml(
                        guia.fecha
                    )}
                </td>


                <!-- FECHA DE PAGO -->
                <td>
                    ${escapeHtml(
                        guia.fechaPago
                    )}
                </td>


                <!-- PLACA -->
                <td>
                    ${escapeHtml(
                        guia.placa
                    )}
                </td>


                <!-- LUGAR -->
                <td>
                    ${escapeHtml(
                        guia.lugar
                    )}
                </td>


                <!-- MONTO -->
                <td>
                    ₡${formatearNumero(
                        guia.monto
                    )}
                </td>


                <!-- MONTO DEDUCIBLE -->
                <td>
                    ₡${formatearNumero(
                        guia.montoDeducible
                    )}
                </td>


                <!-- TOTAL -->
                <td>
                    ₡${formatearNumero(
                        guia.totalPagar
                    )}
                </td>


                <!-- TIPO TRANSPORTE -->
                <td>
                    ${escapeHtml(
                        guia.tipoTransporte
                    )}
                </td>


                <!-- ESTADO -->
                <td>
                    <span
                        class="${obtenerClaseEstado(
                            guia.estado
                        )}"
                    >
                        ${escapeHtml(
                            guia.estado
                        )}
                    </span>
                </td>


                <!-- ACCIONES -->
                <td>

                    <button
                        type="button"
                        class="btn-editar"
                        data-id="${guia.id}"
                    >
                        Modificar
                    </button>


                    <button
                        type="button"
                        class="btn-eliminar"
                        data-id="${guia.id}"
                    >
                        Eliminar
                    </button>

                </td>
            `;


            tablaGuias.appendChild(
                fila
            );
        }
    );


    // ========================================================
    // CONTADOR
    // ========================================================

    if (contador) {

        contador.textContent =
            `Total de guías: ${lista.length}`;
    }


    // ========================================================
    // BOTONES MODIFICAR
    // ========================================================

    document
        .querySelectorAll(".btn-editar")
        .forEach(
            boton => {

                boton.addEventListener(
                    "click",
                    () => {

                        const id =
                            boton.dataset.id;


                        const guia =
                            guias.find(
                                item =>
                                    item.id ===
                                    id
                            );


                        if (guia) {

                            cargarGuiaEnFormulario(
                                guia
                            );


                            window.scrollTo({
                                top: 0,
                                behavior: "smooth"
                            });
                        }
                    }
                );
            }
        );


    // ========================================================
    // BOTONES ELIMINAR
    // ========================================================

    document
        .querySelectorAll(".btn-eliminar")
        .forEach(
            boton => {

                boton.addEventListener(
                    "click",
                    async () => {

                        const id =
                            boton.dataset.id;


                        const guia =
                            guias.find(
                                item =>
                                    item.id ===
                                    id
                            );


                        if (!guia) {

                            return;
                        }


                        const confirmar =
                            confirm(
                                "¿Desea eliminar la factura " +
                                guia.factura +
                                "?"
                            );


                        if (!confirmar) {

                            return;
                        }


                        try {

                            await eliminarGuiaLocal(id);

                            guias = guias.filter(
                                item => item.id !== id
                            );


                            if (
                                idDocumentoSeleccionado ===
                                id
                            ) {

                                idDocumentoSeleccionado =
                                    null;
                            }


                            mostrarGuias();

                            actualizarFiltros();


                            mostrarMensaje(
                                "Guía eliminada correctamente."
                            );


                        } catch (error) {

                            console.error(
                                error
                            );


                            alert(
                                "Error al eliminar:\n" +
                                error.message
                            );
                        }
                    }
                );
            }
        );
}


// ============================================================
// 23. ACTUALIZAR FILTROS
// ============================================================

function actualizarFiltros() {


    // ========================================================
    // FILTRO PESO
    // ========================================================

    if (filtrarPeso) {

        const valorActual =
            filtrarPeso.value;


        const valores =
            [
                ...new Set(
                    guias
                        .map(
                            guia =>
                                guia.peso
                        )
                        .filter(
                            valor =>
                                valor !== ""
                        )
                )
            ];


        filtrarPeso.innerHTML =
            `
            <option value="todos">
                Todos los pesos
            </option>
            `;


        valores.forEach(
            valor => {

                const option =
                    document.createElement(
                        "option"
                    );


                option.value =
                    valor;

                option.textContent =
                    valor;


                filtrarPeso.appendChild(
                    option
                );
            }
        );


        if (
            valores.includes(
                valorActual
            )
        ) {

            filtrarPeso.value =
                valorActual;
        }
    }


    // ========================================================
    // FILTRO RUTA
    // ========================================================

    if (filtrarRuta) {

        const valorActual =
            filtrarRuta.value;


        const valores =
            [
                ...new Set(
                    guias
                        .map(
                            guia =>
                                guia.peso
                        )
                        .filter(
                            valor =>
                                valor !== ""
                        )
                )
            ];


        filtrarRuta.innerHTML =
            `
            <option value="todas">
                Todas las rutas
            </option>
            `;


        valores.forEach(
            valor => {

                const option =
                    document.createElement(
                        "option"
                    );


                option.value =
                    valor;

                option.textContent =
                    valor;


                filtrarRuta.appendChild(
                    option
                );
            }
        );


        if (
            valores.includes(
                valorActual
            )
        ) {

            filtrarRuta.value =
                valorActual;
        }
    }


    // ========================================================
    // FILTRO PLACA
    // ========================================================

    if (filtrarPlaca) {

        const valorActual =
            filtrarPlaca.value;


        const valores =
            [
                ...new Set(
                    guias
                        .map(
                            guia =>
                                guia.placa
                        )
                        .filter(
                            valor =>
                                valor !== ""
                        )
                )
            ];


        filtrarPlaca.innerHTML =
            `
            <option value="todas">
                Todas las placas
            </option>
            `;


        valores.forEach(
            valor => {

                const option =
                    document.createElement(
                        "option"
                    );


                option.value =
                    valor;

                option.textContent =
                    valor;


                filtrarPlaca.appendChild(
                    option
                );
            }
        );


        if (
            valores.includes(
                valorActual
            )
        ) {

            filtrarPlaca.value =
                valorActual;
        }
    }


    // ========================================================
    // FILTRO ESTADO
    // ========================================================

    if (filtrarEstado) {

        const valorActual =
            filtrarEstado.value;


        const valores =
            [
                ...new Set(
                    guias
                        .map(
                            guia =>
                                guia.estado
                        )
                        .filter(
                            valor =>
                                valor !== ""
                        )
                )
            ];


        filtrarEstado.innerHTML =
            `
            <option value="todos">
                Todos los estados
            </option>
            `;


        valores.forEach(
            valor => {

                const option =
                    document.createElement(
                        "option"
                    );


                option.value =
                    valor;

                option.textContent =
                    valor;


                filtrarEstado.appendChild(
                    option
                );
            }
        );


        if (
            valores.includes(
                valorActual
            )
        ) {

            filtrarEstado.value =
                valorActual;
        }
    }
}


// ============================================================
// 24. QUITAR FILTROS
// ============================================================

function limpiarFiltros() {

    if (buscarFactura) {

        buscarFactura.value =
            "";
    }


    if (filtrarPeso) {

        filtrarPeso.value =
            "todos";
    }


    if (filtrarRuta) {

        filtrarRuta.value =
            "todas";
    }


    if (filtrarPlaca) {

        filtrarPlaca.value =
            "todas";
    }


    if (filtrarEstado) {

        filtrarEstado.value =
            "todos";
    }


    if (ordenar) {

        ordenar.value =
            "idAsc";
    }


    mostrarGuias();
}


function mostrarVista(nombreVista) {
    const mostrarModulos =
        nombreVista === "modulos";

    const mostrarTransportes =
        nombreVista === "transportes";

    const mostrarInformes =
        nombreVista === "informes";

    vistaModulos.hidden = !mostrarModulos;
    vistaInicio.hidden = !mostrarTransportes;
    vistaInformes.hidden = !mostrarInformes;

    btnMostrarInicio.classList.toggle("activa", mostrarModulos);
    btnMostrarTransportes.classList.toggle("activa", mostrarTransportes);
    btnMostrarInformes.classList.toggle("activa", mostrarInformes);

    [btnMostrarInicio, btnMostrarTransportes, btnMostrarInformes].forEach(boton => {
        boton.removeAttribute("aria-current");
    });

    if (mostrarModulos) {
        btnMostrarInicio.setAttribute("aria-current", "page");
    } else if (mostrarTransportes) {
        btnMostrarTransportes.setAttribute("aria-current", "page");
    } else if (mostrarInformes) {
        btnMostrarInformes.setAttribute("aria-current", "page");
        actualizarFiltrosInforme();
        renderizarInforme();
    }

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });
}


function actualizarOpcionesInforme(select, valores, textoTodos, valorTodos) {

    if (!select) {
        return;
    }

    const valorAnterior =
        select.value;

    select.replaceChildren();

    const opcionTodos =
        document.createElement("option");

    opcionTodos.value = valorTodos;
    opcionTodos.textContent = textoTodos;
    select.appendChild(opcionTodos);

    const valoresUnicos = [
        ...new Set(
            valores
                .map(valor => String(valor || "").trim())
                .filter(Boolean)
        )
    ].sort((a, b) => a.localeCompare(b, "es", { numeric: true }));

    valoresUnicos.forEach(valor => {
        const opcion = document.createElement("option");
        opcion.value = valor;
        opcion.textContent = valor;
        select.appendChild(opcion);
    });

    select.value =
        valoresUnicos.includes(valorAnterior)
            ? valorAnterior
            : valorTodos;
}


function actualizarFiltrosInforme() {

    actualizarOpcionesInforme(
        filtrosInforme.peso,
        guias.map(guia => guia.peso),
        "Todos los pesos",
        "todos"
    );

    actualizarOpcionesInforme(
        filtrosInforme.placa,
        guias.map(guia => guia.placa),
        "Todas las placas",
        "todas"
    );

    actualizarOpcionesInforme(
        filtrosInforme.estado,
        guias.map(guia => guia.estado),
        "Todos los estados",
        "todos"
    );

    actualizarOpcionesInforme(
        filtrosInforme.transporte,
        guias.map(guia => guia.tipoTransporte),
        "Todos los tipos",
        "todos"
    );
}


function obtenerGuiasInforme() {

    const factura =
        filtrosInforme.factura.value.trim().toLowerCase();

    const fechaDesde =
        filtrosInforme.fechaDesde.value;

    const fechaHasta =
        filtrosInforme.fechaHasta.value;

    return guias.filter(guia => {
        const fecha =
            String(guia.fecha || "");

        return (
            (!factura ||
                String(guia.factura || "").trim().toLowerCase() === factura) &&
            (!fechaDesde || (fecha && fecha >= fechaDesde)) &&
            (!fechaHasta || (fecha && fecha <= fechaHasta)) &&
            (filtrosInforme.peso.value === "todos" ||
                String(guia.peso || "") === filtrosInforme.peso.value) &&
            (filtrosInforme.placa.value === "todas" ||
                String(guia.placa || "") === filtrosInforme.placa.value) &&
            (filtrosInforme.estado.value === "todos" ||
                String(guia.estado || "") === filtrosInforme.estado.value) &&
            (filtrosInforme.transporte.value === "todos" ||
                String(guia.tipoTransporte || "") === filtrosInforme.transporte.value)
        );
    });
}


function obtenerGrupoInforme(guia) {

    switch (filtrosInforme.agrupar.value) {
        case "placa":
            return guia.placa || "Sin placa";

        case "tipoTransporte":
            return guia.tipoTransporte || "Sin tipo";

        case "mes":
            return guia.fecha
                ? guia.fecha.slice(0, 7)
                : "Sin fecha";

        default:
            return guia.estado || "Sin estado";
    }
}


function renderizarGrafico(contenedor, grupos, propiedad, color, formatoValor) {

    contenedor.replaceChildren();

    if (grupos.length === 0) {
        const mensaje = document.createElement("p");
        mensaje.className = "sin-datos-grafico";
        mensaje.textContent = "No hay datos para mostrar con estos filtros.";
        contenedor.appendChild(mensaje);
        return;
    }

    const ancho = 760;
    const altoFila = 36;
    const alto = Math.max(100, grupos.length * altoFila + 12);
    const anchoMaximoBarra = 420;
    const valorMaximo = Math.max(
        ...grupos.map(grupo => Number(grupo[propiedad]) || 0),
        1
    );

    const svg = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "svg"
    );

    svg.setAttribute("viewBox", `0 0 ${ancho} ${alto}`);
    svg.setAttribute("role", "img");
    svg.setAttribute(
        "aria-label",
        `Gráfico de ${propiedad} por ${filtrosInforme.agrupar.value}`
    );

    grupos.forEach((grupo, indice) => {
        const y = indice * altoFila + 4;
        const etiqueta = grupo.nombre.length > 22
            ? `${grupo.nombre.slice(0, 20)}...`
            : grupo.nombre;

        const textoEtiqueta = document.createElementNS(
            "http://www.w3.org/2000/svg",
            "text"
        );
        textoEtiqueta.setAttribute("x", "6");
        textoEtiqueta.setAttribute("y", String(y + 19));
        textoEtiqueta.setAttribute("class", "etiqueta-grafico");
        textoEtiqueta.textContent = etiqueta;

        const tituloEtiqueta = document.createElementNS(
            "http://www.w3.org/2000/svg",
            "title"
        );
        tituloEtiqueta.textContent = grupo.nombre;
        textoEtiqueta.appendChild(tituloEtiqueta);

        const barra = document.createElementNS(
            "http://www.w3.org/2000/svg",
            "rect"
        );
        const valor = Number(grupo[propiedad]) || 0;
        barra.setAttribute("x", "170");
        barra.setAttribute("y", String(y + 4));
        barra.setAttribute(
            "width",
            String(Math.max(valor > 0 ? 2 : 0, (valor / valorMaximo) * anchoMaximoBarra))
        );
        barra.setAttribute("height", "22");
        barra.setAttribute("rx", "4");
        barra.setAttribute("fill", color);

        const textoValor = document.createElementNS(
            "http://www.w3.org/2000/svg",
            "text"
        );
        textoValor.setAttribute("x", "605");
        textoValor.setAttribute("y", String(y + 20));
        textoValor.setAttribute("class", "valor-grafico");
        textoValor.textContent = formatoValor(valor);

        svg.append(textoEtiqueta, barra, textoValor);
    });

    contenedor.appendChild(svg);
}


function renderizarInforme() {

    const guiasFiltradas =
        obtenerGuiasInforme();

    const montoTotal =
        guiasFiltradas.reduce(
            (suma, guia) => suma + (Number(guia.monto) || 0),
            0
        );

    const montoDeducible =
        guiasFiltradas.reduce(
            (suma, guia) => suma + (Number(guia.montoDeducible) || 0),
            0
        );

    const totalPagar =
        guiasFiltradas.reduce(
            (suma, guia) => suma + (Number(guia.totalPagar) || 0),
            0
        );

    document.getElementById("informeTotalGuias").textContent =
        String(guiasFiltradas.length);

    document.getElementById("informeMontoTotal").textContent =
        `₡${formatearNumero(montoTotal)}`;

    document.getElementById("informeDeducible").textContent =
        `₡${formatearNumero(montoDeducible)}`;

    document.getElementById("informeTotalPagar").textContent =
        `₡${formatearNumero(totalPagar)}`;

    const gruposPorNombre = new Map();

    guiasFiltradas.forEach(guia => {
        const nombre = obtenerGrupoInforme(guia);
        const grupo = gruposPorNombre.get(nombre) || {
            nombre,
            cantidad: 0,
            total: 0
        };

        grupo.cantidad += 1;
        grupo.total += Number(guia.totalPagar) || 0;
        gruposPorNombre.set(nombre, grupo);
    });

    const grupos = [...gruposPorNombre.values()].sort(
        (a, b) => a.nombre.localeCompare(b.nombre, "es", { numeric: true })
    );

    renderizarGrafico(
        document.getElementById("graficoCantidadGuias"),
        grupos,
        "cantidad",
        "#2563eb",
        valor => String(valor)
    );

    renderizarGrafico(
        document.getElementById("graficoMontoGuias"),
        grupos,
        "total",
        "#16a34a",
        valor => `₡${formatearNumero(valor)}`
    );

    const criterios = [
        `Factura: ${filtrosInforme.factura.value.trim() || "Todas"}`,
        `Desde: ${filtrosInforme.fechaDesde.value || "Sin límite"}`,
        `Hasta: ${filtrosInforme.fechaHasta.value || "Sin límite"}`,
        `Peso: ${filtrosInforme.peso.selectedOptions[0]?.textContent || "Todos"}`,
        `Placa: ${filtrosInforme.placa.selectedOptions[0]?.textContent || "Todas"}`,
        `Estado: ${filtrosInforme.estado.selectedOptions[0]?.textContent || "Todos"}`,
        `Transporte: ${filtrosInforme.transporte.selectedOptions[0]?.textContent || "Todos"}`,
        `Agrupar por: ${filtrosInforme.agrupar.selectedOptions[0]?.textContent || "Estado"}`
    ];

    document.getElementById("criteriosInforme").textContent =
        `Generado: ${new Date().toLocaleString("es-CR")} | ${criterios.join(" | ")}`;

    tablaInformeGuias.replaceChildren();

    if (guiasFiltradas.length === 0) {
        const fila = document.createElement("tr");
        const celda = document.createElement("td");
        celda.colSpan = 10;
        celda.textContent = "No hay guías que coincidan con los filtros seleccionados.";
        fila.appendChild(celda);
        tablaInformeGuias.appendChild(fila);
        return;
    }

    guiasFiltradas.forEach(guia => {
        const fila = document.createElement("tr");
        const valores = [
            guia.idGuia || "",
            guia.factura || "",
            guia.fecha || "",
            guia.placa || "",
            guia.lugar || "",
            guia.tipoTransporte || "",
            guia.estado || "",
            `₡${formatearNumero(guia.monto)}`,
            `₡${formatearNumero(guia.montoDeducible)}`,
            `₡${formatearNumero(guia.totalPagar)}`
        ];

        valores.forEach(valor => {
            const celda = document.createElement("td");
            celda.textContent = String(valor);
            fila.appendChild(celda);
        });

        tablaInformeGuias.appendChild(fila);
    });
}


function limpiarFiltrosInforme() {

    filtrosInforme.factura.value = "";
    filtrosInforme.fechaDesde.value = "";
    filtrosInforme.fechaHasta.value = "";
    filtrosInforme.peso.value = "todos";
    filtrosInforme.placa.value = "todas";
    filtrosInforme.estado.value = "todos";
    filtrosInforme.transporte.value = "todos";
    filtrosInforme.agrupar.value = "estado";

    renderizarInforme();
}


function exportarInformePDF() {

    renderizarInforme();

    if (Number(document.getElementById("informeTotalGuias").textContent) === 0) {
        alert("No hay guías que coincidan con los filtros seleccionados.");
        return;
    }

    const copiaInforme =
        contenidoInformeImprimible.cloneNode(true);

    copiaInforme.removeAttribute("id");
    copiaInforme
        .querySelectorAll("[id]")
        .forEach(elemento => elemento.removeAttribute("id"));

    copiaInforme.classList.add("reporte-pdf");

    const tabla =
        copiaInforme.querySelector("table");

    if (tabla) {
        tabla.classList.add("tabla-reporte");
    }

    document
        .querySelector(".reporte-pdf")
        ?.remove();

    document.body.appendChild(copiaInforme);
    document.body.classList.add("imprimiendo-reporte");

    const limpiarInforme = () => {
        document.body.classList.remove("imprimiendo-reporte");
        copiaInforme.remove();
        window.removeEventListener("afterprint", limpiarInforme);
    };

    window.addEventListener("afterprint", limpiarInforme, { once: true });
    window.print();
}


// ============================================================
// 25. LIMPIAR FORMULARIO
// ============================================================

function limpiarFormulario() {

    idDocumentoSeleccionado =
        null;


    if (idGuiaInput)

        idGuiaInput.value =
            "";


    if (facturaInput)

        facturaInput.value =
            "";


    if (fechaInput)

        fechaInput.value =
            "";


    if (fechaPagoInput)

        fechaPagoInput.value =
            "";


    if (placaInput)

        placaInput.value =
            "";


    if (pesoInput)

        pesoInput.value =
            "";


    if (lugarInput)

        lugarInput.value =
            "";


    if (montoInput)

        montoInput.value =
            "0.00";


    if (montoDeducibleInput)

        montoDeducibleInput.value =
            "0.00";


    if (totalPagarInput)

        totalPagarInput.value =
            "0.00";


    if (tipoTransporteInput)

        tipoTransporteInput.value =
            "";


    if (estadoInput)

        estadoInput.value =
            "";


    mostrarMensaje(
        ""
    );
}


// ============================================================
// 26. ESCAPAR HTML
// ============================================================

function escapeHtml(valor) {

    if (
        valor === null ||
        valor === undefined
    ) {

        return "";
    }


    return String(valor)

        .replace(
            /&/g,
            "&amp;"
        )

        .replace(
            /</g,
            "&lt;"
        )

        .replace(
            />/g,
            "&gt;"
        )

        .replace(
            /"/g,
            "&quot;"
        )

        .replace(
            /'/g,
            "&#039;"
        );
}


// ============================================================
// 27. FORMATEAR NÚMEROS
// ============================================================

function formatearNumero(numero) {

    return Number(
        numero || 0
    )
        .toLocaleString(
            "es-CR",
            {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2
            }
        );
}


// ============================================================
// 28. CLASE DEL ESTADO
// ============================================================

function obtenerClaseEstado(
    estado
) {

    const texto =
        String(
            estado || ""
        )
            .toLowerCase()
            .trim();


    if (
        texto.includes("aprob")
    ) {

        return "estado-aprobadas";
    }


    if (
        texto.includes("tránsito") ||
        texto.includes("transito")
    ) {

        return "estado-transito";
    }


    if (
        texto.includes("disputa")
    ) {

        return "estado-disputa";
    }


    if (
        texto.includes("cancel")
    ) {

        return "estado-cancelado";
    }


    if (
        texto.includes("recepcion")
    ) {

        return "estado-recepcionada";
    }


    if (
        texto.includes("rechaz")
    ) {

        return "estado-rechazada";
    }


    return "";
}


// ============================================================
// 29. MENSAJES
// ============================================================

function mostrarMensaje(
    mensaje
) {

    if (salida) {

        salida.textContent =
            mensaje || "";
    }
}


// ============================================================
// 30. EVENTOS
// ============================================================

// LOGIN
if (btnLogin) {

    btnLogin.addEventListener(
        "click",
        iniciarSesion
    );
}


if (btnRecuperarClave) {
    btnRecuperarClave.addEventListener(
        "click",
        solicitarRecuperacionClave
    );
}


if (btnGuardarNuevaClave) {
    btnGuardarNuevaClave.addEventListener(
        "click",
        guardarNuevaClave
    );
}


// ENTER EN CONTRASEÑA
if (claveInput) {

    claveInput.addEventListener(
        "keydown",
        event => {

            if (
                event.key ===
                "Enter"
            ) {

                iniciarSesion();
            }
        }
    );
}


// MOSTRAR CONTRASEÑA
if (mostrarClaveInput) {

    mostrarClaveInput.addEventListener(
        "click",
        cambiarTipoClave
    );
}


// CERRAR SESIÓN
if (cerrarSesion) {

    cerrarSesion.addEventListener(
        "click",
        cerrarSesionSistema
    );
}


// AGREGAR
if (btnAgregar) {

    btnAgregar.addEventListener(
        "click",
        agregarGuia
    );
}


// MODIFICAR
if (btnModificar) {

    btnModificar.addEventListener(
        "click",
        modificarGuia
    );
}


// ELIMINAR
if (btnEliminar) {

    btnEliminar.addEventListener(
        "click",
        eliminarGuia
    );
}


// OBTENER
if (btnObtener) {

    btnObtener.addEventListener(
        "click",
        obtenerGuia
    );
}


// LIMPIAR FORMULARIO
if (btnLimpiar) {

    btnLimpiar.addEventListener(
        "click",
        limpiarFormulario
    );
}


// CALCULAR TOTAL
if (montoInput) {

    montoInput.addEventListener(
        "input",
        calcularTotal
    );
}


if (montoDeducibleInput) {

    montoDeducibleInput.addEventListener(
        "input",
        calcularTotal
    );
    montoDeducibleInput.addEventListener(
        "blur",
        () => {
            montoDeducibleInput.value =
                (Number(montoDeducibleInput.value) || 0).toFixed(2);
        }
    );
}

if (montoInput) {
    montoInput.addEventListener(
        "blur",
        () => {
            montoInput.value =
                (Number(montoInput.value) || 0).toFixed(2);
        }
    );
}


// ============================================================
// BÚSQUEDA DE FACTURA EN TIEMPO REAL
// ============================================================

if (buscarFactura) {

    buscarFactura.addEventListener(
        "input",
        mostrarGuias
    );
}


// FILTRO PESO
if (filtrarPeso) {

    filtrarPeso.addEventListener(
        "change",
        mostrarGuias
    );
}


// FILTRO RUTA
if (filtrarRuta) {

    filtrarRuta.addEventListener(
        "change",
        mostrarGuias
    );
}


// FILTRO PLACA
if (filtrarPlaca) {

    filtrarPlaca.addEventListener(
        "change",
        mostrarGuias
    );
}


// FILTRO ESTADO
if (filtrarEstado) {

    filtrarEstado.addEventListener(
        "change",
        mostrarGuias
    );
}


// ORDENAR
if (ordenar) {

    ordenar.addEventListener(
        "change",
        mostrarGuias
    );
}


// QUITAR FILTROS
if (quitarFiltros) {

    quitarFiltros.addEventListener(
        "click",
        limpiarFiltros
    );
}

btnMostrarInicio.addEventListener(
    "click",
    () => mostrarVista("modulos")
);

btnMostrarTransportes.addEventListener(
    "click",
    () => mostrarVista("transportes")
);

btnMostrarInformes.addEventListener(
    "click",
    () => mostrarVista("informes")
);

document.querySelectorAll("[data-modulo]").forEach(tarjeta => {
    tarjeta.addEventListener("click", () => {
        if (tarjeta.dataset.modulo === "compras") {
            window.location.href = "compras.html";
            return;
        }
        if (tarjeta.dataset.modulo === "inventario") {
            window.location.href = "inventario.html";
            return;
        }
        if (tarjeta.dataset.modulo === "gastos") {
            window.location.href = "gastos.html";
            return;
        }
        if (tarjeta.dataset.modulo === "activos") {
            window.location.href = "activos.html";
            return;
        }
        if (tarjeta.dataset.modulo === "recursos-humanos") {
            window.location.href = "recursos-humanos.html";
            return;
        }
        if (tarjeta.dataset.modulo === "contabilidad") {
            window.location.href = "contabilidad.html";
            return;
        }
        if (tarjeta.dataset.modulo === "costos") {
            window.location.href = "costos.html";
            return;
        }
        if (tarjeta.dataset.modulo === "facturacion") {
            window.location.href = "facturacion.html";
            return;
        }
        mostrarVista(tarjeta.dataset.modulo);
    });
});

const buscarModulo =
    document.getElementById("buscarModulo");
const contadorModulos =
    document.getElementById("contadorModulos");
const sinResultadosModulos =
    document.getElementById("sinResultadosModulos");
const tarjetasModulos =
    Array.from(document.querySelectorAll("#vistaModulos [data-modulo]"));

function filtrarModulos() {
    if (!buscarModulo) {
        return;
    }

    const consulta =
        buscarModulo.value.trim().toLowerCase();
    let visibles = 0;

    tarjetasModulos.forEach(tarjeta => {
        const contenido =
            tarjeta.textContent
                .normalize("NFD")
                .replace(/[\u0300-\u036f]/g, "")
                .toLower();
        const coincide =
            !consulta ||
            contenido.includes(consulta);

        tarjeta.classList.toggle("modulo-oculto", !coincide);
        if (coincide) {
            visibles += 1;
        }
    });

    if (contadorModulos) {
        contadorModulos.textContent =
            `${visibles} ${visibles === 1 ? "módulo disponible" : "módulos disponibles"}`;
    }
    if (sinResultadosModulos) {
        sinResultadosModulos.hidden = visibles !== 0;
    }
}

if (buscarModulo) {
    buscarModulo.addEventListener("input", filtrarModulos);
}

filtrosInforme.factura.addEventListener(
    "input",
    renderizarInforme
);

[
    filtrosInforme.fechaDesde,
    filtrosInforme.fechaHasta,
    filtrosInforme.peso,
    filtrosInforme.placa,
    filtrosInforme.estado,
    filtrosInforme.transporte,
    filtrosInforme.agrupar
].forEach(filtro => {
    filtro.addEventListener(
        "change",
        renderizarInforme
    );
});

btnLimpiarFiltrosInforme.addEventListener(
    "click",
    limpiarFiltrosInforme
);

if (btnExportarPdf) {
    btnExportarPdf.addEventListener(
        "click",
        exportarInformePDF
    );
}

async function exportarTodosLosDatos() {
    if (mensajeRespaldo) {
        mensajeRespaldo.textContent = "Preparando respaldo...";
    }

    try {
        const datos = await exportarBaseDatosCompleta();
        const almacenamientoLocal = {};

        for (let indice = 0; indice < localStorage.length; indice++) {
            const clave = localStorage.key(indice);
            if (clave) {
                almacenamientoLocal[clave] = localStorage.getItem(clave);
            }
        }

        const respaldo = {
            formato: "SIGLA360-respaldo",
            version: 1,
            fecha: new Date().toISOString(),
            datos,
            localStorage: almacenamientoLocal
        };
        const contenido =
            JSON.stringify(respaldo, null, 2);
        const url =
            URL.createObjectURL(
                new Blob([contenido], {
                    type: "application/json;charset=utf-8"
                })
            );
        const enlace = document.createElement("a");
        enlace.href = url;
        enlace.download =
            `SIGLA360-respaldo-${new Date().toISOString().slice(0, 10)}.json`;
        document.body.append(enlace);
        enlace.click();
        enlace.remove();
        URL.revokeObjectURL(url);

        if (mensajeRespaldo) {
            mensajeRespaldo.textContent =
                "Respaldo descargado correctamente.";
        }
    } catch (error) {
        if (mensajeRespaldo) {
            mensajeRespaldo.textContent =
                `No se pudo crear el respaldo: ${error.message}`;
        }
    }
}

async function recuperarTodosLosDatos(archivo) {
    if (!archivo) {
        return;
    }

    try {
        const respaldo =
            JSON.parse(await archivo.text());

        if (
            respaldo.formato !== "SIGLA360-respaldo" ||
            !respaldo.datos
        ) {
            throw new Error(
                "El archivo seleccionado no es un respaldo válido de SIGLA360."
            );
        }

        if (!window.confirm(
            "Esta acción reemplazará todos los datos actuales. ¿Desea continuar?"
        )) {
            return;
        }

        await importarBaseDatosCompleta(respaldo.datos);

        if (respaldo.localStorage && typeof respaldo.localStorage === "object") {
            const clavesActuales =
                Array.from(
                    { length: localStorage.length },
                    (_, indice) => localStorage.key(indice)
                ).filter(Boolean);

            clavesActuales.forEach(clave => localStorage.removeItem(clave));
            Object.entries(respaldo.localStorage).forEach(([clave, valor]) => {
                localStorage.setItem(clave, String(valor ?? ""));
            });
        }

        if (mensajeRespaldo) {
            mensajeRespaldo.textContent =
                "Datos recuperados correctamente.";
        }
        window.location.reload();
    } catch (error) {
        if (mensajeRespaldo) {
            mensajeRespaldo.textContent =
                `No se pudo recuperar el respaldo: ${error.message}`;
        }
    } finally {
        if (archivoRespaldo) {
            archivoRespaldo.value = "";
        }
    }
}

if (btnExportarDatos) {
    btnExportarDatos.addEventListener(
        "click",
        exportarTodosLosDatos
    );
}

if (btnImportarDatos && archivoRespaldo) {
    btnImportarDatos.addEventListener(
        "click",
        () => archivoRespaldo.click()
    );

    archivoRespaldo.addEventListener(
        "change",
        () => recuperarTodosLosDatos(archivoRespaldo.files?.[0])
    );
}


// ============================================================
// 31. INICIAR SISTEMA
// ============================================================

verificarSesion();