import {
    obtenerTodoPersonalLocal,
    registrarPersonalLocal,
    modificarPersonalLocal,
    eliminarPersonalLocal
} from "./localDatabase.js";

if (!sessionStorage.getItem("transportesUlateCespedes.sesion")) {
    window.location.replace("index.html");
}

const formulario = document.getElementById("formularioPersonal");
const formPersonal = document.getElementById("formPersonal");
const tablaPersonal = document.getElementById("tablaPersonal");
let personal = [];

const formatoMonto = new Intl.NumberFormat("es-CR", {
    style: "currency",
    currency: "CRC",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
});

function textoSeguro(valor) {
    return String(valor ?? "").trim();
}

function crearBoton(texto, accion, clase = "") {
    const boton = document.createElement("button");
    boton.type = "button";
    boton.className = `compras-boton ${clase}`;
    boton.textContent = texto;
    boton.addEventListener("click", accion);
    return boton;
}

function agregarCelda(fila, valor) {
    const celda = document.createElement("td");
    celda.textContent = textoSeguro(valor);
    fila.append(celda);
}

function descargarDocumento(contenido, nombre) {
    if (!contenido) {
        alert("El documento adjunto no está disponible.");
        return;
    }
    const url = URL.createObjectURL(contenido);
    const enlace = document.createElement("a");
    enlace.href = url;
    enlace.download = nombre || "documento";
    document.body.append(enlace);
    enlace.click();
    enlace.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function limpiarFormulario() {
    formPersonal.reset();
    document.getElementById("personalId").value = "";
    document.getElementById("personalTipoContrato").value = "Indefinido";
    document.getElementById("personalJornada").value = "Tiempo completo";
    document.getElementById("personalEstado").value = "Activo";
    document.getElementById("personalFechaIngreso").value = new Date().toISOString().slice(0, 10);
    document.getElementById("tituloFormularioPersonal").textContent = "Registrar empleado";
    document.getElementById("personalMensaje").textContent = "";
    document.getElementById("personalCedulaActual").textContent = "";
    document.getElementById("personalContratoActual").textContent = "";
}

function abrirFormulario(persona = null) {
    limpiarFormulario();
    if (persona) {
        document.getElementById("personalId").value = persona.id;
        document.getElementById("personalCodigo").value = persona.codigo || "";
        document.getElementById("personalNombre").value = persona.nombre || "";
        document.getElementById("personalIdentificacion").value = persona.identificacion || "";
        document.getElementById("personalFechaNacimiento").value = persona.fechaNacimiento || "";
        document.getElementById("personalTelefono").value = persona.telefono || "";
        document.getElementById("personalCorreo").value = persona.correo || "";
        document.getElementById("personalDepartamento").value = persona.departamento || "";
        document.getElementById("personalPuesto").value = persona.puesto || "";
        document.getElementById("personalTipoContrato").value = persona.tipoContrato || "Indefinido";
        document.getElementById("personalFechaIngreso").value = persona.fechaIngreso || "";
        document.getElementById("personalFechaFin").value = persona.fechaFin || "";
        document.getElementById("personalSalario").value = persona.salario || 0;
        document.getElementById("personalJornada").value = persona.jornada || "Tiempo completo";
        document.getElementById("personalSupervisor").value = persona.supervisor || "";
        document.getElementById("personalEstado").value = persona.estado || "Activo";
        document.getElementById("personalObservaciones").value = persona.observaciones || "";
        document.getElementById("personalCedulaActual").textContent =
            persona.cedulaNombre ? `Archivo actual: ${persona.cedulaNombre}` : "";
        document.getElementById("personalContratoActual").textContent =
            persona.contratoNombre ? `Archivo actual: ${persona.contratoNombre}` : "";
        document.getElementById("tituloFormularioPersonal").textContent = "Editar empleado";
    }
    formulario.hidden = false;
    formulario.scrollIntoView({ behavior: "smooth", block: "start" });
}

function cargarOpcionesFiltros() {
    const departamentos = [...new Set(personal.map(item => textoSeguro(item.departamento)).filter(Boolean))].sort();
    const estados = [...new Set(personal.map(item => textoSeguro(item.estado)).filter(Boolean))].sort();
    const filtroDepartamento = document.getElementById("filtroPersonalDepartamento");
    const filtroEstado = document.getElementById("filtroPersonalEstado");
    const departamentoActual = filtroDepartamento.value;
    const estadoActual = filtroEstado.value;
    filtroDepartamento.innerHTML = '<option value="">Todos</option>';
    filtroEstado.innerHTML = '<option value="">Todos</option>';
    departamentos.forEach(valor => filtroDepartamento.add(new Option(valor, valor)));
    estados.forEach(valor => filtroEstado.add(new Option(valor, valor)));
    filtroDepartamento.value = departamentoActual;
    filtroEstado.value = estadoActual;
}

function obtenerFiltrados() {
    const departamento = document.getElementById("filtroPersonalDepartamento").value;
    const estado = document.getElementById("filtroPersonalEstado").value;
    const texto = document.getElementById("filtroPersonalTexto").value.trim().toLowerCase();
    return personal.filter(persona => {
        if (departamento && persona.departamento !== departamento) return false;
        if (estado && persona.estado !== estado) return false;
        if (texto) {
            const contenido = [persona.codigo, persona.nombre, persona.identificacion, persona.puesto, persona.departamento].map(textoSeguro).join(" ").toLower();
            if (!contenido.includes(texto)) return false;
        }
        return true;
    });
}

async function cargarPersonal() {
    try {
        personal = await obtenerTodoPersonalLocal();
        cargarOpcionesFiltros();
        renderizarPersonal();
    } catch (error) {
        document.getElementById("personalResumen").textContent =
            "No se pudo cargar el personal.";
        const fila = document.createElement("tr");
        const celda = document.createElement("td");
        celda.colSpan = 10;
        celda.className = "compras-sin-registros";
        celda.textContent =
            `Error: ${error.message || "No se pudo abrir la base de datos local."}`;
        fila.append(celda);
        tablaPersonal.replaceChildren(fila);
    }
}

function renderizarPersonal() {
    const filtrados = obtenerFiltrados();
    tablaPersonal.replaceChildren();
    document.getElementById("personalResumen").textContent =
        filtrados.length === 1
            ? "1 empleado registrado"
            : `${filtrados.length} empleados registrados`;

    if (filtrados.length === 0) {
        const fila = document.createElement("tr");
        const celda = document.createElement("td");
        celda.colSpan = 10;
        celda.className = "compras-sin-registros";
        celda.textContent = "No hay personal que coincida con los filtros.";
        fila.append(celda);
        tablaPersonal.append(fila);
        return;
    }

    for (const persona of filtrados) {
        const fila = document.createElement("tr");
        agregarCelda(fila, persona.codigo);
        agregarCelda(fila, persona.nombre);
        agregarCelda(fila, persona.identificacion);
        agregarCelda(fila, persona.departamento);
        agregarCelda(fila, persona.puesto);
        agregarCelda(fila, persona.tipoContrato);
        agregarCelda(fila, persona.fechaIngreso);
        agregarCelda(fila, formatoMonto.format(Number(persona.salario) || 0));
        agregarCelda(fila, persona.estado);
        const acciones = document.createElement("td");
        acciones.className = "personal-documentos";
        acciones.append(
            crearBoton("Editar", () => abrirFormulario(persona)),
            persona.cedulaBlob
                ? crearBoton("Cédula", () => descargarDocumento(persona.cedulaBlob, persona.cedulaNombre || "cedula"))
                : document.createTextNode(""),
            persona.contratoBlob
                ? crearBoton("Contrato", () => descargarDocumento(persona.contratoBlob, persona.contratoNombre || "contrato"))
                : document.createTextNode(""),
            crearBoton("Eliminar", async () => {
                if (!window.confirm(`¿Eliminar a ${persona.nombre}?`)) return;
                await eliminarPersonalLocal(persona.id);
                await cargarPersonal();
            }, "compras-boton-eliminar")
        );
        fila.append(acciones);
        tablaPersonal.append(fila);
    }
}

formPersonal.addEventListener("submit", async event => {
    event.preventDefault();
    const id = document.getElementById("personalId").value;
    const cedulaArchivo = document.getElementById("personalCedulaArchivo").files?.[0] || null;
    const contratoArchivo = document.getElementById("personalContratoArchivo").files?.[0] || null;
    const existente = id
        ? personal.find(persona => String(persona.id) === String(id))
        : null;

    for (const archivo of [cedulaArchivo, contratoArchivo]) {
        if (archivo && archivo.size > 15 * 1024 * 1024) {
            document.getElementById("personalMensaje").textContent =
                "Cada documento debe pesar 15 MB o menos.";
            return;
        }
    }

    const persona = {
        codigo: document.getElementById("personalCodigo").value.trim(),
        nombre: document.getElementById("personalNombre").value.trim(),
        identificacion: document.getElementById("personalIdentificacion").value.trim(),
        fechaNacimiento: document.getElementById("personalFechaNacimiento").value,
        telefono: document.getElementById("personalTelefono").value.trim(),
        correo: document.getElementById("personalCorreo").value.trim(),
        departamento: document.getElementById("personalDepartamento").value,
        puesto: document.getElementById("personalPuesto").value.trim(),
        tipoContrato: document.getElementById("personalTipoContrato").value,
        fechaIngreso: document.getElementById("personalFechaIngreso").value,
        fechaFin: document.getElementById("personalFechaFin").value,
        salario: Math.round(((Number(document.getElementById("personalSalario").value) || 0) + Number.EPSILON) * 100) / 100,
        jornada: document.getElementById("personalJornada").value,
        supervisor: document.getElementById("personalSupervisor").value.trim(),
        estado: document.getElementById("personalEstado").value,
        observaciones: document.getElementById("personalObservaciones").value.trim(),
        cedulaNombre: cedulaArchivo?.name || existente?.cedulaNombre || "",
        cedulaBlob: cedulaArchivo || existente?.cedulaBlob || null,
        contratoNombre: contratoArchivo?.name || existente?.contratoNombre || "",
        contratoBlob: contratoArchivo || existente?.contratoBlob || null,
        actualizado: new Date().toISOString()
    };
    try {
        if (id) {
            await modificarPersonalLocal({ ...persona, id: Number(id) });
        } else {
            await registrarPersonalLocal(persona);
        }
        formulario.hidden = true;
        await cargarPersonal();
    } catch (error) {
        document.getElementById("personalMensaje").textContent =
            `No se pudo guardar el empleado: ${error.message}`;
    }
});

document.getElementById("btnNuevaPersona").addEventListener("click", () => abrirFormulario());
document.getElementById("btnCerrarPersonal").addEventListener("click", () => {
    formulario.hidden = true;
});
document.getElementById("filtroPersonalDepartamento").addEventListener("change", renderizarPersonal);
document.getElementById("filtroPersonalEstado").addEventListener("change", renderizarPersonal);
document.getElementById("filtroPersonalTexto").addEventListener("input", renderizarPersonal);
document.getElementById("btnLimpiarFiltrosPersonal").addEventListener("click", () => {
    document.getElementById("filtroPersonalDepartamento").value = "";
    document.getElementById("filtroPersonalEstado").value = "";
    document.getElementById("filtroPersonalTexto").value = "";
    renderizarPersonal();
});

document.getElementById("btnInformePersonal").addEventListener("click", () => {
    const filtrados = obtenerFiltrados();
    if (filtrados.length === 0) {
        alert("No hay empleados para incluir en el informe.");
        return;
    }
    const ventana = window.open("", "_blank");
    if (!ventana) {
        alert("Permita las ventanas emergentes para imprimir el informe.");
        return;
    }
    const filas = filtrados.map(persona => `
        <tr>
            <td>${persona.codigo || ""}</td>
            <td>${persona.nombre || ""}</td>
            <td>${persona.identificacion || ""}</td>
            <td>${persona.departamento || ""}</td>
            <td>${persona.puesto || ""}</td>
            <td>${persona.tipoContrato || ""}</td>
            <td>${persona.fechaIngreso || ""}</td>
            <td>${formatoMonto.format(Number(persona.salario) || 0)}</td>
            <td>${persona.estado || ""}</td>
            <td>${persona.cedulaBlob ? "Sí" : "No"} / ${persona.contratoBlob ? "Sí" : "No"}</td>
        </tr>
    `).join("");
    ventana.document.write(`<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>Informe de Recursos Humanos</title><style>
        body{font-family:Arial,sans-serif;color:#172033;padding:28px}h1{margin-bottom:4px}h2{color:#64748b;font-size:15px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #d9e1ec;padding:7px;font-size:10px}th{background:#1e3a5f;color:#fff}tfoot td{font-weight:bold}.pie{margin-top:20px;text-align:center;color:#64748b;font-size:11px}@page{size:landscape;margin:12mm}@media print{body{padding:0}}
        </style></head><body><h1>Transportes Ulate Cespedes</h1><h2>Informe de Recursos Humanos</h2><p><strong>Generado:</strong> ${new Date().toLocaleString("es-CR")} | <strong>Empleados:</strong> ${filtrados.length}</p>
        <table><thead><tr><th>Código</th><th>Empleado</th><th>Identificación</th><th>Departamento</th><th>Puesto</th><th>Tipo contrato</th><th>Ingreso</th><th>Salario</th><th>Estado</th><th>Cédula / Contrato</th></tr></thead><tbody>${filas}</tbody></table>
        <div class="pie">Diseñador: Juan Carlos Ulate Cardenal | Corporacion Ulate Cespedes y Asociados © 2026 CR</div></body></html>`);
    ventana.document.close();
    ventana.focus();
    ventana.print();
});

cargarPersonal();
