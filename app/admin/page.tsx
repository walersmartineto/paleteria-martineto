'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { useSede } from '@/context/SedeContext';

// 1. OBTENER FECHA LOCAL (YYYY-MM-DD)
const obtenerFechaLocalStr = (fechaRaw: any): string => {
  if (!fechaRaw) return '';
  const str = String(fechaRaw).trim();
  if (str.includes(' ') || str.includes('T')) {
    const separador = str.includes('T') ? 'T' : ' ';
    return str.split(separador)[0];
  }
  return str;
};

// RESTAR UN DÍA A UNA FECHA YYYY-MM-DD
const restarUnDia = (fechaStr: string): string => {
  if (!fechaStr) return '';
  const [anio, mes, dia] = fechaStr.split('-').map(Number);
  if (!anio || !mes || !dia) return fechaStr;
  const d = new Date(anio, mes - 1, dia - 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

// 2. OBTENER HORA TAL CUAL DE LA COLUMNA FECHA DE LA TABLA CAJA
const obtenerHoraLocalStr = (fechaRaw: any): string => {
  if (!fechaRaw) return '--:--';

  const str = String(fechaRaw).trim();

  if (str.includes(' ') || str.includes('T')) {
    const separador = str.includes('T') ? 'T' : ' ';
    const parteHora = str.split(separador)[1];

    if (parteHora) {
      const partes = parteHora.split(':');
      let h = parseInt(partes[0], 10);
      const m = partes[1];
      if (!isNaN(h) && m) {
        const ampm = h >= 12 ? 'p. m.' : 'a. m.';
        h = h % 12 || 12;
        return `${String(h).padStart(2, '0')}:${m} ${ampm}`;
      }
    }
  }

  return '--:--';
};

// HELPER PARA PARSEAR JSON DE FORMA SEGURA
const parsearJsonSeguro = (val: any): any => {
  if (!val) return null;
  if (typeof val === 'object') return val;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      try {
        return JSON.parse(trimmed);
      } catch {
        return null;
      }
    }
  }
  return null;
};

// EXCLUIR SEDES INACTIVAS Y REGISTROS GLOBALES / ADMINISTRATIVOS / PLANTA / BODEGA
const esSedeOperativa = (sede: any): boolean => {
  if (sede?.activo === false) return false;
  const n = String(sede?.nombre || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
  if (!n) return false;
  if (n.includes('global') || n.includes('administracion')) return false;
  if (n.includes('planta') || n.includes('produccion') || n.includes('bodega')) return false;
  return true;
};

export default function AdminPage() {
  const router = useRouter();
  const { sedeData } = useSede();

  const fechaHoy = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Bogota' });

  const [fechaInicio, setFechaInicio] = useState<string>(fechaHoy);
  const [fechaFin, setFechaFin] = useState<string>(fechaHoy);

  // ACORDEONES PRINCIPALES Y SUB-ACORDEONES
  const [acordeonAperturaAbierto, setAcordeonAperturaAbierto] = useState<boolean>(false);
  const [moduloAbierto, setModuloAbierto] = useState<string | null>(null);

  // SUBPESTAÑAS
  const [subPestanaLogistica, setSubPestanaLogistica] = useState<'por_sede' | 'por_proveedor' | 'entregados'>('por_sede');
  const [subPestanaCierres, setSubPestanaCierres] = useState<'caja' | 'descuadres' | 'gastos'>('caja');

  // SUB-ACORDEONES INTERNOS
  const [subAcordeonesSedesLogistica, setSubAcordeonesSedesLogistica] = useState<{ [key: string]: boolean }>({});
  const [subAcordeonesProvLogistica, setSubAcordeonesProvLogistica] = useState<{ [key: string]: boolean }>({});
  const [subAcordeonesEntregadosLogistica, setSubAcordeonesEntregadosLogistica] = useState<{ [key: string]: boolean }>({});
  const [subAcordeonesDescuadres, setSubAcordeonesDescuadres] = useState<{ [key: string]: boolean }>({});
  const [subAcordeonesGastos, setSubAcordeonesGastos] = useState<{ [key: string]: boolean }>({});
  const [acordeonesCierres, setAcordeonesCierres] = useState<{ [key: string]: boolean }>({});
  const [subAcordeonesStock, setSubAcordeonesStock] = useState<{ [key: string]: boolean }>({});
  const [acordeonesVentasAbanico, setAcordeonesVentasAbanico] = useState<{ [key: string]: boolean }>({});
  const [subAcordeonesBISedes, setSubAcordeonesBISedes] = useState<{ [key: string]: boolean }>({});

  const [resumenNominaOperarios, setResumenNominaOperarios] = useState<any[]>([]);
  const [sedesBD, setSedesBD] = useState<any[]>([]);
  const [mapaSedes, setMapaSedes] = useState<{ [id: number]: string }>({});
  const [usuariosBD, setUsuariosBD] = useState<{ [id: number]: string }>({});
  const [pedidos, setPedidos] = useState<any[]>([]);
  const [pedidosRaw, setPedidosRaw] = useState<any[]>([]);
  const [productosBD, setProductosBD] = useState<any[]>([]);
  const [registrosCaja, setRegistrosCaja] = useState<any[]>([]);
  const [registrosGastos, setRegistrosGastos] = useState<any[]>([]);
  const [registrosNomina, setRegistrosNomina] = useState<any[]>([]);
  const [inventarioMovimientos, setInventarioMovimientos] = useState<any[]>([]);
  const [inventarioMovsDia, setInventarioMovsDia] = useState<any[]>([]);
  const [inventarioEmpaquesSedesBD, setInventarioEmpaquesSedesBD] = useState<any[]>([]);
  const [historicoVentasBD, setHistoricoVentasBD] = useState<any[]>([]);
  const [historicoVentas30DiasBD, setHistoricoVentas30DiasBD] = useState<any[]>([]);
  const [cargando, setCargando] = useState<boolean>(true);

  // ESTADOS MÓDULO 10: GESTIÓN DEL SISTEMA
  const [subPestanaGestion, setSubPestanaGestion] = useState<'productos_venta' | 'usuarios' | 'sedes'>('productos_venta');
  const [sedeSeleccionadaId, setSedeSeleccionadaId] = useState<number | null>(null);
  const [listaProductosVenta, setListaProductosVenta] = useState<any[]>([]);
  const [categoriasProductosVenta, setCategoriasProductosVenta] = useState<string[]>([]);
  const [todosProductosVentaGlobal, setTodosProductosVentaGlobal] = useState<any[]>([]);
  const [listaUsuariosGestion, setListaUsuariosGestion] = useState<any[]>([]);
  const [cargandoModulo10, setCargandoModulo10] = useState<boolean>(false);
  const [preciosEditados, setPreciosEditados] = useState<{ [id: number]: string }>({});
  const [pinesEditados, setPinesEditados] = useState<{ [id: number]: string }>({});
  const [mostrarModalNuevoUsuario, setMostrarModalNuevoUsuario] = useState<boolean>(false);
  const [nuevoUsuarioNombre, setNuevoUsuarioNombre] = useState<string>('');
  const [nuevoUsuarioCodigo, setNuevoUsuarioCodigo] = useState<string>('');
  const [nuevoUsuarioRol, setNuevoUsuarioRol] = useState<string>('operador');

  // ESTADOS CREAR PRODUCTO
  const [mostrarModalNuevoProdVenta, setMostrarModalNuevoProdVenta] = useState<boolean>(false);
  const [modoCreacionProducto, setModoCreacionProducto] = useState<'existente' | 'nuevo'>('existente');
  const [productoExistenteSeleccionado, setProductoExistenteSeleccionado] = useState<any | null>(null);
  const [busquedaProductoExistente, setBusquedaProductoExistente] = useState<string>('');
  const [filtroCatProductoExistente, setFiltroCatProductoExistente] = useState<string>('TODAS');
  const [nuevoProdVentaNombre, setNuevoProdVentaNombre] = useState<string>('');
  const [nuevoProdVentaPrecio, setNuevoProdVentaPrecio] = useState<number | ''>('');
  const [nuevoProdVentaCategoria, setNuevoProdVentaCategoria] = useState<string>('');
  const [usarNuevaCategoria, setUsarNuevaCategoria] = useState<boolean>(false);
  const [nuevaCategoriaTexto, setNuevaCategoriaTexto] = useState<string>('');
  const [nuevoProdCuentaInventario, setNuevoProdCuentaInventario] = useState<boolean>(false);
  const [nuevoProdTipoInventario, setNuevoProdTipoInventario] = useState<'empaque' | 'paleta'>('empaque');
  const [nuevoProdNombreInventario, setNuevoProdNombreInventario] = useState<string>('');
  const [nuevoProdInventarioEditadoManual, setNuevoProdInventarioEditadoManual] = useState<boolean>(false);
  const [nuevoProdStockInicial, setNuevoProdStockInicial] = useState<string>('0');
  const [guardandoNuevoProd, setGuardandoNuevoProd] = useState<boolean>(false);

  // ESTADOS SEDES
  const [listaSedesCompleta, setListaSedesCompleta] = useState<any[]>([]);
  const [mostrarModalNuevaSede, setMostrarModalNuevaSede] = useState<boolean>(false);
  const [nuevaSedeNombre, setNuevaSedeNombre] = useState<string>('');
  const [guardandoNuevaSede, setGuardandoNuevaSede] = useState<boolean>(false);

  // CATEGORÍAS DE LA TABLA PRODUCTOS_PARA_VENTA
  const categoriasDisponibles = (() => {
    if (categoriasProductosVenta.length > 0) return categoriasProductosVenta;
    const mapaCats = new Map<string, string>();
    todosProductosVentaGlobal.forEach((item: any) => {
      const catRaw = String(item?.categoria || '').trim();
      if (!catRaw) return;
      const clave = catRaw.toLowerCase();
      if (!mapaCats.has(clave)) {
        mapaCats.set(clave, catRaw);
      }
    });
    const ordenadas = Array.from(mapaCats.values()).sort((a, b) =>
      a.localeCompare(b, 'es', { sensitivity: 'base' })
    );
    return ordenadas.length > 0 ? ordenadas : ['bebidas', 'malteadas', 'obleas', 'paletas', 'soft', 'yogurnetos'];
  })();

  // PRODUCTOS EXISTENTES EXCLUSIVAMENTE DE LA TABLA PRODUCTOS_PARA_VENTA
  const productosExistentesUnificados = (() => {
    const mapa = new Map<
      string,
      {
        id: number;
        sede_id: number;
        nombre: string;
        precio: number;
        categoria: string;
        activo: boolean;
        stock: number;
        empaque_id: number | null;
        yaEnSedeActual: boolean;
      }
    >();

    const nombresEnSedeActual = new Set(
      listaProductosVenta.map((item) =>
        String(item.nombre || item.producto || '').trim().toLowerCase()
      )
    );

    todosProductosVentaGlobal.forEach((pv: any) => {
      const nombreLimpio = String(pv?.nombre || pv?.producto || '').trim();
      if (!nombreLimpio) return;
      const clave = nombreLimpio.toLowerCase();
      const existente = mapa.get(clave);

      const candidato = {
        id: Number(pv.id),
        sede_id: Number(pv.sede_id),
        nombre: nombreLimpio,
        precio: Number(pv.precio ?? pv.precio_venta ?? 0),
        categoria: String(pv.categoria || '').trim() || 'general',
        activo: pv.activo !== false,
        stock: Number(pv.stock ?? 0),
        empaque_id: pv.empaque_id !== undefined && pv.empaque_id !== null ? Number(pv.empaque_id) : null,
        yaEnSedeActual: nombresEnSedeActual.has(clave)
      };

      if (!existente) {
        mapa.set(clave, candidato);
      } else {
        const nuevoTieneMasDatos =
          (existente.empaque_id === null && candidato.empaque_id !== null) ||
          (existente.precio <= 0 && candidato.precio > 0);
        if (nuevoTieneMasDatos) {
          mapa.set(clave, candidato);
        }
      }
    });

    return Array.from(mapa.values()).sort((a, b) =>
      a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' })
    );
  })();

  const productosExistentesFiltrados = productosExistentesUnificados.filter((item) => {
    const coincideCat =
      filtroCatProductoExistente === 'TODAS' ||
      item.categoria.toLowerCase() === filtroCatProductoExistente.toLowerCase();
    const q = busquedaProductoExistente
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
    if (!q) return coincideCat;
    const nombreNorm = item.nombre
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
    return coincideCat && nombreNorm.includes(q);
  });

  useEffect(() => {
    cargarDatosAdmin();
  }, [fechaInicio, fechaFin]);

  useEffect(() => {
    if (moduloAbierto === 'gestion_sistema') {
      cargarGestionSistema();
    }
  }, [moduloAbierto, subPestanaGestion, sedeSeleccionadaId]);

  async function cargarGestionSistema() {
    setCargandoModulo10(true);
    try {
      if (subPestanaGestion === 'productos_venta') {
        let query = supabase.from('productos_para_venta').select('*');
        if (sedeSeleccionadaId !== null) {
          query = query.eq('sede_id', sedeSeleccionadaId);
        }
        const [
          { data, error },
          { data: todosProductosVentaData }
        ] = await Promise.all([
          query,
          supabase.from('productos_para_venta').select('*')
        ]);

        if (error) {
          console.error('Error consultando productos_para_venta:', error.message);
          setListaProductosVenta([]);
        } else {
          setListaProductosVenta(data || []);
        }

        if (todosProductosVentaData) {
          setTodosProductosVentaGlobal(todosProductosVentaData);

          const mapaCats = new Map<string, string>();
          todosProductosVentaData.forEach((item: any) => {
            const catRaw = String(item?.categoria || '').trim();
            if (catRaw) {
              const clave = catRaw.toLowerCase();
              if (!mapaCats.has(clave)) {
                mapaCats.set(clave, catRaw);
              }
            }
          });

          const ordenadas = Array.from(mapaCats.values()).sort((a, b) =>
            a.localeCompare(b, 'es', { sensitivity: 'base' })
          );
          setCategoriasProductosVenta(ordenadas);
        }
      } else if (subPestanaGestion === 'usuarios') {
        const { data, error } = await supabase.from('usuario').select('*');
        if (error) {
          console.error('Error consultando usuario:', error.message);
          setListaUsuariosGestion([]);
        } else {
          setListaUsuariosGestion(data || []);
        }
      } else if (subPestanaGestion === 'sedes') {
        const { data, error } = await supabase.from('sede').select('*').order('id', { ascending: true });
        if (error) {
          console.error('Error consultando sede:', error.message);
          setListaSedesCompleta([]);
        } else {
          setListaSedesCompleta(data || []);
        }
      }
    } catch (err) {
      console.error('Error procesando gestión del sistema:', err);
      setListaProductosVenta([]);
    } finally {
      setCargandoModulo10(false);
    }
  }

  async function cargarDatosAdmin() {
    setCargando(true);
    try {
      const { data: sedesData } = await supabase.from('sede').select('*').order('id', { ascending: true });
      let sedesReales: any[] = [];
      if (sedesData) {
        setListaSedesCompleta(sedesData);
        sedesReales = sedesData.filter(esSedeOperativa);

        setSedesBD(sedesReales);
        const mapa: { [id: number]: string } = {};
        sedesReales.forEach((s) => { mapa[s.id] = s.nombre; });
        setMapaSedes(mapa);

        if (sedesReales.length > 0 && sedeSeleccionadaId === null) {
          setSedeSeleccionadaId(sedesReales[0].id);
        }
      }

      const { data: usuariosData } = await supabase.from('usuario').select('id, nombre_completo');
      const mapaU: { [id: number]: string } = {};
      if (usuariosData) {
        usuariosData.forEach((u) => { mapaU[u.id] = u.nombre_completo; });
        setUsuariosBD(mapaU);
      }

      const fechaHoyObj = new Date();
      const hace30DiasObj = new Date();
      hace30DiasObj.setDate(fechaHoyObj.getDate() - 30);
      const fechaHace30DiasStr = hace30DiasObj.toISOString().split('T')[0];

      const { data: pedidosDataRaw } = await supabase.from('pedidos_insumos').select('*');
      setPedidosRaw(pedidosDataRaw || []);

      const pedidosData = (pedidosDataRaw || []).filter(row => {
        if (!row.fecha) return false;
        const fRow = obtenerFechaLocalStr(row.fecha);
        return fRow >= fechaInicio && fRow <= fechaFin;
      });

      const { data: prodData } = await supabase.from('producto').select('id, nombre, donde_comprar, categoria');

      const { data: cajaDataRaw } = await supabase.from('caja').select('*');
      const registrosCajaFinales = (cajaDataRaw || [])
        .filter(row => {
          if (!row.fecha) return false;
          const fRow = obtenerFechaLocalStr(row.fecha);
          return fRow >= fechaInicio && fRow <= fechaFin;
        })
        .map(row => ({
          ...row,
          apertura: row.monto_apertura ?? row.base_inicial ?? 0
        }));

      const { data: gastoDataRaw } = await supabase.from('gasto').select('*');
      const gastosFiltrados = (gastoDataRaw || []).filter(row => {
        const fechaRef = row.fecha || row.fecha_registro || row.created_at;
        if (!fechaRef) return false;
        const fRow = obtenerFechaLocalStr(fechaRef);
        return fRow >= fechaInicio && fRow <= fechaFin;
      });
      setRegistrosGastos(gastosFiltrados);

      const { data: nominaDataRaw } = await supabase.from('nomina').select('*');
      const nominaData = (nominaDataRaw || []).filter(row => {
        if (!row.fecha_pago) return false;
        const fRow = String(row.fecha_pago).split('T')[0];
        return fRow >= fechaInicio && fRow <= fechaFin;
      });

      const { data: historicoVentasRaw } = await supabase.from('historico_ventas').select('*');
      const historicoVentasFiltrado = (historicoVentasRaw || []).filter(row => {
        if (!row.fecha) return false;
        const fRow = obtenerFechaLocalStr(row.fecha);
        return fRow >= fechaInicio && fRow <= fechaFin;
      });

      const historicoVentas30DiasFiltrado = (historicoVentasRaw || []).filter(row => {
        if (!row.fecha) return false;
        const fRow = obtenerFechaLocalStr(row.fecha);
        return fRow >= fechaHace30DiasStr;
      });

      const acumulado: { [usuarioId: number]: {
        nombre: string;
        horasDia: number;
        horasNoche: number;
        totalPagado: number;
        turnosCount: number;
      }} = {};

      nominaData.forEach(row => {
        const uId = row.usuario_id;
        const nombre = mapaU[uId] || `Operario #${uId}`;
        const hDia = Number(row.horas_dia || 0);
        const hNoche = Number(row.horas_noche || 0);
        const total = Number(row.monto || 0);

        if (!acumulado[uId]) {
          acumulado[uId] = {
            nombre,
            horasDia: 0,
            horasNoche: 0,
            totalPagado: 0,
            turnosCount: 0
          };
        }

        acumulado[uId].horasDia += hDia;
        acumulado[uId].horasNoche += hNoche;
        acumulado[uId].totalPagado += total;
        acumulado[uId].turnosCount += 1;
      });

      setResumenNominaOperarios(Object.values(acumulado));

      const { data: diffDataRaw } = await supabase.from('diferencia_inventario').select('*');
      const diffDataFiltrado = (diffDataRaw || []).filter(row => {
        if (!row.fecha_registro) return false;
        const fRow = obtenerFechaLocalStr(row.fecha_registro);
        return fRow >= fechaInicio && fRow <= fechaFin;
      });

      const { data: invDiarioRaw } = await supabase.from('inventario_diario').select('*');
      setInventarioMovsDia(invDiarioRaw || []);

      const { data: empaquesSedesData } = await supabase.from('inventario_empaques_sedes').select('*');

      setPedidos(pedidosData);
      setProductosBD(prodData || []);
      setRegistrosCaja(registrosCajaFinales);
      setRegistrosNomina(nominaData);
      setInventarioMovimientos(diffDataFiltrado);
      setInventarioEmpaquesSedesBD(empaquesSedesData || []);
      setHistoricoVentasBD(historicoVentasFiltrado);
      setHistoricoVentas30DiasBD(historicoVentas30DiasFiltrado);
    } catch (err) {
      console.error('Error cargando datos:', err);
    } finally {
      setCargando(false);
    }
  }

  const getNombreSede = (id: number) => mapaSedes[id] || `Sede ${id}`;
  const getNombreUsuario = (id: number) => usuariosBD[id] || `Empleado #${id}`;

  const controlAperturaSedes = (() => {
    return sedesBD.map(s => {
      const idSede = s.id;
      const nombreSede = getNombreSede(idSede);

      const registrosCajaSede = registrosCaja
        .filter(c => {
          if (Number(c.sede_id) !== idSede) return false;
          if (!c.fecha) return false;
          return obtenerFechaLocalStr(c.fecha) === fechaInicio;
        })
        .sort((a, b) => (b.id || 0) - (a.id || 0));

      const regInvApertura = inventarioMovsDia
        .filter(m => {
          if (Number(m.sede_id) !== idSede) return false;
          const fechaRef = m.fecha_registro || m.created_at || m.fecha;
          if (!fechaRef) return false;
          return obtenerFechaLocalStr(fechaRef) === fechaInicio;
        })
        .sort((a, b) => (b.id || 0) - (a.id || 0))[0];

      const regCajaActual = registrosCajaSede[0];

      const estaAbierta = regCajaActual
        ? (regCajaActual.estado === 'abierta' || regCajaActual.tipo === 'apertura')
        : false;

      const estadoCaja = estaAbierta ? '🟢 Abierta' : '🔒 Cerrada';
      const horaApertura = regCajaActual?.fecha ? obtenerHoraLocalStr(regCajaActual.fecha) : '--:--';

      const paletasContadas = (estaAbierta || regInvApertura) && regInvApertura?.total_paletas !== undefined && regInvApertura?.total_paletas !== null
        ? `✅ ${regInvApertura.total_paletas} unids`
        : '⚠️ Pendiente';

      const tieneEmpaques = regInvApertura?.detalle_empaques && Object.keys(regInvApertura.detalle_empaques).length > 0;
      const insumosContados = (estaAbierta || regInvApertura) && tieneEmpaques ? '✅ Registrados' : '⚠️ Pendiente';

      const idUsuarioOp = regCajaActual?.usuario_id || (regInvApertura ? regInvApertura.usuario_id : null);
      const operario = idUsuarioOp ? getNombreUsuario(idUsuarioOp) : '--';

      return {
        idSede,
        nombreSede,
        horaApertura,
        estadoCaja,
        paletasContadas,
        insumosContados,
        operario
      };
    });
  })();

  const fechaInicioMenosUno = restarUnDia(fechaInicio);
  const fechaFinMenosUno = restarUnDia(fechaFin);

  const pedidosPendientesCompra = pedidosRaw.filter(row => {
    if (String(row.estado || '').trim().toLowerCase() !== 'pendiente') return false;
    if (!row.fecha) return false;
    const fRow = obtenerFechaLocalStr(row.fecha);
    return fRow >= fechaInicioMenosUno && fRow <= fechaFinMenosUno;
  });

  const resumenEntregadosPorSede = (() => {
    const mapa: { [nombreSede: string]: { [prod: string]: number } } = {};

    sedesBD.forEach(s => {
      mapa[s.nombre] = {};
    });

    const pedidosEntregadosFiltrados = pedidosRaw.filter(row => {
      const est = String(row.estado || '').trim().toLowerCase();
      const esEntregado =
        est === 'entregado' ||
        est === 'entregada' ||
        est === 'completado' ||
        est === 'despachado' ||
        row.entregado === true;
      if (!esEntregado) return false;

      const fPedido = row.fecha ? obtenerFechaLocalStr(row.fecha) : '';
      return fPedido !== '' && fPedido >= fechaInicioMenosUno && fPedido <= fechaFinMenosUno;
    });

    const extraerItemsDeValor = (nombreSede: string, origen: any) => {
      const parsed = parsearJsonSeguro(origen);
      if (!parsed) return;

      if (Array.isArray(parsed)) {
        parsed.forEach(item => {
          if (item && typeof item === 'object') {
            const nombreProd = String(item.nombre || item.producto || item.item || '').trim();
            const cant =
              Number(
                item.entregado ??
                  item.cantidad_entregada ??
                  item.despachado ??
                  item.cantidad ??
                  item.cant ??
                  item.total ??
                  0
              ) || 0;
            if (nombreProd && cant > 0) {
              mapa[nombreSede][nombreProd] = (mapa[nombreSede][nombreProd] || 0) + cant;
            }
          }
        });
        return;
      }

      if (typeof parsed === 'object') {
        Object.entries(parsed).forEach(([k, v]) => {
          if (v === null || v === undefined) return;
          if (typeof v === 'number' || typeof v === 'string') {
            const cant = Number(v) || 0;
            if (cant > 0) {
              mapa[nombreSede][k] = (mapa[nombreSede][k] || 0) + cant;
            }
          } else if (typeof v === 'object') {
            const obj = v as any;
            const cant =
              Number(
                obj.entregado ??
                  obj.cantidad_entregada ??
                  obj.despachado ??
                  obj.cantidad ??
                  obj.cant ??
                  obj.pedido ??
                  obj.total ??
                  0
              ) || 0;
            if (cant > 0) {
              mapa[nombreSede][k] = (mapa[nombreSede][k] || 0) + cant;
            }
          }
        });
      }
    };

    pedidosEntregadosFiltrados.forEach(p => {
      if (!mapaSedes[p.sede_id]) return;
      const nombreSede = getNombreSede(p.sede_id);
      if (!mapa[nombreSede]) mapa[nombreSede] = {};

      const columnasEntrega = Object.keys(p).filter(col => {
        const c = col.toLowerCase();
        return (
          (c.includes('entregad') || c.includes('despach') || c.includes('recibid')) &&
          c !== 'estado' &&
          !c.startsWith('fecha') &&
          !c.endsWith('_id')
        );
      });

      const itemsAntes = Object.keys(mapa[nombreSede]).length;
      columnasEntrega.forEach(col => extraerItemsDeValor(nombreSede, p[col]));

      if (Object.keys(mapa[nombreSede]).length === itemsAntes) {
        extraerItemsDeValor(nombreSede, p.pedidos_paletas);
        extraerItemsDeValor(nombreSede, p.pedidos_richi);
        extraerItemsDeValor(nombreSede, p.pedidos_produccion);
        extraerItemsDeValor(nombreSede, p.pedidos_insumos);
        extraerItemsDeValor(nombreSede, p.pedidos_aseo);
      }
    });

    return mapa;
  })();

  const resumenComprasPorSede = (() => {
    const mapa: { [nombreSede: string]: { [prod: string]: number } } = {};
    pedidosPendientesCompra.forEach(p => {
      if (!mapaSedes[p.sede_id]) return;
      const nombreSede = getNombreSede(p.sede_id);

      if (!mapa[nombreSede]) mapa[nombreSede] = {};
      const jsonItems = {
        ...(p.pedidos_paletas || {}),
        ...(p.pedidos_richi || {}),
        ...(p.pedidos_produccion || {}),
        ...(p.pedidos_insumos || {}),
        ...(p.pedidos_aseo || {})
      };

      Object.entries(jsonItems).forEach(([k, v]) => {
        const cant = Number(v) || 0;
        if (cant > 0) {
          mapa[nombreSede][k] = (mapa[nombreSede][k] || 0) + cant;
        }
      });
    });
    return mapa;
  })();

  const resumenComprasPorProveedor = (() => {
    const mapa: { [lugar: string]: { [nombreSede: string]: { [prod: string]: number } } } = {};

    Object.entries(resumenComprasPorSede).forEach(([nombreSede, prodsSede]) => {
      Object.entries(prodsSede).forEach(([nombreProd, cant]) => {
        const prodEnBD = productosBD.find(item => String(item.nombre).trim().toLowerCase() === String(nombreProd).trim().toLowerCase());
        const lugar = prodEnBD?.donde_comprar && prodEnBD.donde_comprar.trim() !== '' ? prodEnBD.donde_comprar : '⚠️ Dónde Comprar No Asignado';

        if (!mapa[lugar]) mapa[lugar] = {};
        if (!mapa[lugar][nombreSede]) mapa[lugar][nombreSede] = {};

        mapa[lugar][nombreSede][nombreProd] = (mapa[lugar][nombreSede][nombreProd] || 0) + cant;
      });
    });

    return mapa;
  })();

  const CierreGlobal = (() => {
    const totalCaja = registrosCaja.reduce((acc, row) => {
      if (!mapaSedes[row.sede_id]) return acc;
      const efec = Number(row.efectivo_recibido !== undefined && row.efectivo_recibido !== null ? row.efectivo_recibido : (row.efectivo_cierre !== undefined && row.efectivo_cierre !== null ? row.efectivo_cierre : row.efectivo)) || 0;
      const neq = Number(row.nequi) || 0;
      const dav = Number(row.daviplata) || 0;
      const rap = Number(row.rappi) || 0;
      const gas = Number(row.monto_gasto) || 0;
      return {
        efectivo: acc.efectivo + efec,
        nequi: acc.nequi + neq,
        daviplata: acc.daviplata + dav,
        rappi: acc.rappi + rap,
        gastos: acc.gastos + gas
      };
    }, { efectivo: 0, nequi: 0, daviplata: 0, rappi: 0, gastos: 0 });

    const totalNominaBD = registrosNomina.reduce((acc, n) => {
      if (!mapaSedes[n.sede_id]) return acc;
      return acc + (Number(n.monto) || 0);
    }, 0);

    const totalVentaTotal = totalCaja.efectivo + totalCaja.nequi + totalCaja.daviplata + totalCaja.rappi + totalCaja.gastos + totalNominaBD;

    return {
      ...totalCaja,
      nomina: totalNominaBD,
      totalVenta: totalVentaTotal
    };
  })();

  const comparativoMetodosPago = (() => {
    let efectivoTotal = 0;
    let nequiTotal = 0;
    let daviplataTotal = 0;
    let totalGeneralPagos = 0;

    const porSede: { [nombreSede: string]: { efectivo: number; nequi: number; daviplata: number; total: number } } = {};

    registrosCaja.forEach(row => {
      if (!mapaSedes[row.sede_id]) return;
      const nombreSede = getNombreSede(row.sede_id);

      const efec = Number(row.efectivo_recibido !== undefined && row.efectivo_recibido !== null ? row.efectivo_recibido : (row.efectivo_cierre !== undefined && row.efectivo_cierre !== null ? row.efectivo_cierre : row.efectivo)) || 0;
      const neq = Number(row.nequi) || 0;
      const dav = Number(row.daviplata) || 0;
      const sumaFila = efec + neq + dav;

      efectivoTotal += efec;
      nequiTotal += neq;
      daviplataTotal += dav;
      totalGeneralPagos += sumaFila;

      if (!porSede[nombreSede]) {
        porSede[nombreSede] = { efectivo: 0, nequi: 0, daviplata: 0, total: 0 };
      }
      porSede[nombreSede].efectivo += efec;
      porSede[nombreSede].nequi += neq;
      porSede[nombreSede].daviplata += dav;
      porSede[nombreSede].total += sumaFila;
    });

    return {
      efectivoTotal,
      nequiTotal,
      daviplataTotal,
      totalGeneralPagos,
      porSede
    };
  })();

  const cierresPorSede = (() => {
    const mapa: { [sede: string]: any } = {};

    const registrosOrdenados = [...registrosCaja].sort((a, b) => (a.id || 0) - (b.id || 0));

    registrosOrdenados.forEach(row => {
      if (!mapaSedes[row.sede_id]) return;
      const nombreSede = getNombreSede(row.sede_id);

      const aperturaVal = Number(row.apertura || 0);
      const efecRecibido = Number(row.efectivo_recibido !== undefined && row.efectivo_recibido !== null ? row.efectivo_recibido : (row.efectivo_cierre !== undefined && row.efectivo_cierre !== null ? row.efectivo_cierre : row.efectivo)) || 0;
      const neq = Number(row.nequi) || 0;
      const dav = Number(row.daviplata) || 0;
      const gas = Number(row.monto_gasto) || 0;
      const rappiVal = Number(row.rappi) || 0;
      const descuentoVal = Number(row.descuento) || 0;
      const difCaja = Number(row.diferencia || 0);

      if (!mapa[nombreSede]) {
        mapa[nombreSede] = {
          apertura: aperturaVal,
          efectivoRecibido: 0,
          efectivoTotal: 0,
          nequi: 0,
          daviplata: 0,
          gastos: 0,
          nomina: 0,
          rappi: 0,
          descuentos: 0,
          totalVenta: 0,
          efectivoFisicoContado: 0,
          descuadreCaja: 0,
          diferenciaTablaCaja: 0,
          motivoDescuadre: [],
          motivosGastos: [],
          notasNomina: [],
          estadoCaja: 'cerrada'
        };
      } else {
        if (row.apertura !== undefined && row.apertura !== null) {
          mapa[nombreSede].apertura = aperturaVal;
        }
      }

      mapa[nombreSede].efectivoRecibido += efecRecibido;
      mapa[nombreSede].nequi += neq;
      mapa[nombreSede].daviplata += dav;
      mapa[nombreSede].gastos += gas;
      mapa[nombreSede].rappi += rappiVal;
      mapa[nombreSede].descuentos += descuentoVal;
      mapa[nombreSede].diferenciaTablaCaja += difCaja;

      if (row.motivo_gasto) mapa[nombreSede].motivosGastos.push(row.motivo_gasto);
      if (row.motivo_descuadre) mapa[nombreSede].motivoDescuadre.push(row.motivo_descuadre);

      if (row.efectivo_fisico !== undefined && row.efectivo_fisico !== null) {
        mapa[nombreSede].efectivoFisicoContado = Number(row.efectivo_fisico);
      } else if (row.efectivo_cierre !== undefined && row.efectivo_cierre !== null) {
        mapa[nombreSede].efectivoFisicoContado = Number(row.efectivo_cierre);
      } else {
        mapa[nombreSede].efectivoFisicoContado = efecRecibido;
      }

      if (row.estado) {
        mapa[nombreSede].estadoCaja = row.estado;
      }
    });

    registrosNomina.forEach(n => {
      const idSede = Number(n.sede_id);
      if (!mapaSedes[idSede]) return;
      const nombreSede = mapaSedes[idSede] || getNombreSede(idSede);

      const montoPago = Number(n.monto || 0);

      if (!mapa[nombreSede]) {
        mapa[nombreSede] = {
          apertura: 0,
          efectivoRecibido: 0,
          efectivoTotal: 0,
          nequi: 0,
          daviplata: 0,
          gastos: 0,
          nomina: 0,
          rappi: 0,
          descuentos: 0,
          totalVenta: 0,
          efectivoFisicoContado: 0,
          descuadreCaja: 0,
          diferenciaTablaCaja: 0,
          motivoDescuadre: [],
          motivosGastos: [],
          notasNomina: [],
          estadoCaja: 'cerrada'
        };
      }

      mapa[nombreSede].nomina += montoPago;
      const empleadoNombre = usuariosBD[n.usuario_id] || getNombreUsuario(n.usuario_id) || `Operario #${n.usuario_id}`;
      mapa[nombreSede].notasNomina.push(`${empleadoNombre} : $${montoPago.toLocaleString()}`);
    });

    Object.keys(mapa).forEach(sKey => {
      const item = mapa[sKey];
      item.efectivoTotal = item.efectivoRecibido;
      item.descuadreCaja = Number(item.diferenciaTablaCaja || 0);
      item.totalVenta = item.efectivoRecibido + item.nequi + item.daviplata + item.rappi + item.gastos + item.nomina;
    });

    return mapa;
  })();

  const descuadresTablaCajaPorSede = (() => {
    const mapa: { [nombreSede: string]: { registros: any[]; totalDiferencia: number } } = {};

    sedesBD.forEach(s => {
      const nombreSede = s.nombre;
      mapa[nombreSede] = { registros: [], totalDiferencia: 0 };
    });

    registrosCaja.forEach(row => {
      if (!mapaSedes[row.sede_id]) return;
      const nombreSede = getNombreSede(row.sede_id);
      const dif = Number(row.diferencia || 0);

      if (!mapa[nombreSede]) {
        mapa[nombreSede] = { registros: [], totalDiferencia: 0 };
      }

      mapa[nombreSede].registros.push(row);
      mapa[nombreSede].totalDiferencia += dif;
    });

    return mapa;
  })();

  const gastosPorSede = (() => {
    const mapa: { [nombreSede: string]: { lista: any[]; totalSede: number } } = {};
    let totalGeneral = 0;

    sedesBD.forEach(s => {
      mapa[s.nombre] = { lista: [], totalSede: 0 };
    });

    registrosGastos.forEach(row => {
      const idSede = Number(row.sede_id);
      if (!mapaSedes[idSede]) return;
      const nombreSede = getNombreSede(idSede);
      const montoVal = Number(row.monto || row.valor || row.precio || 0);

      if (!mapa[nombreSede]) {
        mapa[nombreSede] = { lista: [], totalSede: 0 };
      }

      mapa[nombreSede].lista.push({
        ...row,
        descripcion: row.descripcion || row.motivo || row.concepto || 'Sin descripción',
        monto: montoVal
      });
      mapa[nombreSede].totalSede += montoVal;
      totalGeneral += montoVal;
    });

    return { mapa, totalGeneral };
  })();

  const rappiYDescuentosData = (() => {
    let totalRappiGlobal = 0;
    let totalDescuentosGlobal = 0;
    const porSede: {
      [nombreSede: string]: {
        totalRappi: number;
        totalDescuentos: number;
        registros: any[]
      }
    } = {};

    registrosCaja.forEach(row => {
      if (!mapaSedes[row.sede_id]) return;
      const nombreSede = getNombreSede(row.sede_id);

      const valRappi = Number(row.rappi) || 0;
      const valDescuento = Number(row.descuento) || 0;

      if (valRappi > 0 || valDescuento > 0) {
        totalRappiGlobal += valRappi;
        totalDescuentosGlobal += valDescuento;

        if (!porSede[nombreSede]) {
          porSede[nombreSede] = { totalRappi: 0, totalDescuentos: 0, registros: [] };
        }
        porSede[nombreSede].totalRappi += valRappi;
        porSede[nombreSede].totalDescuentos += valDescuento;
        porSede[nombreSede].registros.push(row);
      }
    });

    return { totalRappiGlobal, totalDescuentosGlobal, porSede };
  })();

  const auditoriaDescuadres = (() => {
    const mapaSedDescuadres: {
      [sedeName: string]: {
        sedeId: number;
        diferencias: { producto: string; dif: number }[];
        totalDiferencia: number;
      }
    } = {};

    sedesBD.forEach(s => {
      const idSede = s.id;
      const nombreSede = getNombreSede(idSede);

      const registrosEmpaquesSede = inventarioEmpaquesSedesBD.filter(item => Number(item.sede_id) === idSede);

      const diferenciasLista: { producto: string; dif: number }[] = [];
      let sumaTotalDif = 0;

      registrosEmpaquesSede.forEach(item => {
        const difVal = Number(item.diferencia ?? 0);
        const prodNombre = String(item.nombre || item.producto || `Item #${item.id}`).trim();

        if (difVal !== 0) {
          diferenciasLista.push({
            producto: prodNombre,
            dif: difVal
          });
          sumaTotalDif += difVal;
        }
      });

      if (diferenciasLista.length > 0) {
        mapaSedDescuadres[nombreSede] = {
          sedeId: idSede,
          diferencias: diferenciasLista,
          totalDiferencia: sumaTotalDif
        };
      }
    });

    return mapaSedDescuadres;
  })();

  const inventarioStockGeneralPorSede = (() => {
    const mapa: {
      [sedeName: string]: {
        detalleEmpaques: { [k: string]: number };
      }
    } = {};

    sedesBD.forEach(s => {
      const idSede = s.id;
      const nombreSede = getNombreSede(idSede);

      const detalleEmpaques: { [k: string]: number } = {};
      const registrosSedeEmpaques = inventarioEmpaquesSedesBD.filter(item => Number(item.sede_id) === idSede);

      registrosSedeEmpaques.forEach(item => {
        const nombreItem = String(item.nombre || item.producto || '').trim();
        const stockVal = Number(item.stok ?? item.stock ?? 0);

        if (nombreItem) {
          detalleEmpaques[nombreItem] = stockVal;
        }
      });

      mapa[nombreSede] = { detalleEmpaques };
    });

    return mapa;
  })();

  const ventasAbanicoPorSede = (() => {
    const mapa: { [nombreSede: string]: { [producto: string]: number } } = {};

    historicoVentasBD.forEach(row => {
      const idSede = row.sede_id;
      if (!mapaSedes[idSede]) return;
      const nombreSede = getNombreSede(idSede);

      const productosJson = row.productos || {};
      if (!mapa[nombreSede]) mapa[nombreSede] = {};

      Object.entries(productosJson).forEach(([prod, cant]) => {
        const cantidadNum = Number(cant) || 0;
        if (cantidadNum > 0) {
          mapa[nombreSede][prod] = (mapa[nombreSede][prod] || 0) + cantidadNum;
        }
      });
    });

    return mapa;
  })();

  const datosBIAmpliados = (() => {
    const totalProductos: { [prod: string]: number } = {};
    const totalCategorias: { [cat: string]: number } = {};
    const ventasPorFechaGlobal: { [fecha: string]: number } = {};

    const analiticaPorSede: {
      [nombreSede: string]: {
        totalUnidades: number;
        productos: { [p: string]: number };
        categorias: { [c: string]: number };
      }
    } = {};

    let totalUnidades30Dias = 0;

    historicoVentas30DiasBD.forEach(row => {
      const idSede = row.sede_id;
      if (!mapaSedes[idSede]) return;
      const nombreSede = getNombreSede(idSede);

      const fStr = obtenerFechaLocalStr(row.fecha);
      const prods = row.productos || {};

      if (!analiticaPorSede[nombreSede]) {
        analiticaPorSede[nombreSede] = { totalUnidades: 0, productos: {}, categorias: {} };
      }

      let totalFila = 0;
      Object.entries(prods).forEach(([prodName, cant]) => {
        const c = Number(cant) || 0;
        if (c > 0) {
          totalProductos[prodName] = (totalProductos[prodName] || 0) + c;
          totalFila += c;
          totalUnidades30Dias += c;

          const prodEnBD = productosBD.find(p => String(p.nombre).trim().toLowerCase() === String(prodName).trim().toLowerCase());
          const cat = prodEnBD?.categoria && prodEnBD.categoria.trim() !== '' ? prodEnBD.categoria : 'General';

          totalCategorias[cat] = (totalCategorias[cat] || 0) + c;

          analiticaPorSede[nombreSede].totalUnidades += c;
          analiticaPorSede[nombreSede].productos[prodName] = (analiticaPorSede[nombreSede].productos[prodName] || 0) + c;
          analiticaPorSede[nombreSede].categorias[cat] = (analiticaPorSede[nombreSede].categorias[cat] || 0) + c;
        }
      });

      if (fStr) {
        ventasPorFechaGlobal[fStr] = (ventasPorFechaGlobal[fStr] || 0) + totalFila;
      }
    });

    const productosArray = Object.entries(totalProductos).sort((a, b) => b[1] - a[1]);
    const top5MasVendidos = productosArray.slice(0, 5);
    const top5MenosVendidos = [...productosArray].reverse().slice(0, 5);

    const categoriasArray = Object.entries(totalCategorias).sort((a, b) => b[1] - a[1]);
    const categoriaMasPopular = categoriasArray.length > 0 ? categoriasArray[0] : ['N/A', 0];

    const fechasArray = Object.entries(ventasPorFechaGlobal).sort((a, b) => b[1] - a[1]);
    const mejorDia = fechasArray.length > 0 ? fechasArray[0] : ['N/A', 0];
    const diasConVentasCount = Object.keys(ventasPorFechaGlobal).length || 1;
    const promedioDiarioUnidades = Math.round(totalUnidades30Dias / diasConVentasCount);

    const comparativoSedes = Object.entries(analiticaPorSede).map(([sNombre, sData]) => {
      const prodsOrdenados = Object.entries(sData.productos).sort((a, b) => b[1] - a[1]);
      const masVendido = prodsOrdenados.length > 0 ? prodsOrdenados[0] : ['N/A', 0];
      const menosVendido = prodsOrdenados.length > 0 ? prodsOrdenados[prodsOrdenados.length - 1] : ['N/A', 0];

      const catsOrdenadas = Object.entries(sData.categorias).sort((a, b) => b[1] - a[1]);
      const catLider = catsOrdenadas.length > 0 ? catsOrdenadas[0] : ['N/A', 0];

      const porcentajeParticipacion = totalUnidades30Dias > 0
        ? Math.round((sData.totalUnidades / totalUnidades30Dias) * 100)
        : 0;

      return {
        nombreSede: sNombre,
        totalUnidades: sData.totalUnidades,
        porcentajeParticipacion,
        masVendido,
        menosVendido,
        catLider
      };
    }).sort((a, b) => b.totalUnidades - a.totalUnidades);

    return {
      top5MasVendidos,
      top5MenosVendidos,
      categoriaMasPopular,
      mejorDia,
      promedioDiarioUnidades,
      totalUnidades30Dias,
      diasConVentasCount,
      comparativoSedes
    };
  })();

  async function toggleEstadoProducto(id: number, activoActual: boolean) {
    const nuevoEstado = !activoActual;
    try {
      const { error } = await supabase
        .from('productos_para_venta')
        .update({ activo: nuevoEstado })
        .eq('id', id);

      if (error) {
        alert('⚠️ No se pudo cambiar el estado del producto');
        return;
      }

      await cargarGestionSistema();
    } catch (e) {
      console.error(e);
    }
  }

  async function guardarPrecioProducto(id: number) {
    const valRaw = preciosEditados[id];
    if (valRaw === undefined || valRaw.trim() === '') return;
    const nuevoPrecio = Number(valRaw);
    if (isNaN(nuevoPrecio)) return;
    try {
      const { error } = await supabase
        .from('productos_para_venta')
        .update({ precio: nuevoPrecio })
        .eq('id', id);

      if (error) {
        alert('⚠️ Error actualizando el precio');
        return;
      }

      setPreciosEditados(prev => {
        const copy = { ...prev };
        delete copy[id];
        return copy;
      });
      alert('✅ Precio actualizado correctamente');
      await cargarGestionSistema();
    } catch (e) {
      console.error(e);
    }
  }

  async function guardarPinUsuario(id: number) {
    const nuevoPin = pinesEditados[id];
    if (!nuevoPin || !nuevoPin.trim()) return;
    try {
      const { error } = await supabase
        .from('usuario')
        .update({ codigo_acceso: nuevoPin.trim() })
        .eq('id', id);

      if (error) {
        alert('⚠️ Error actualizando clave');
        return;
      }

      setPinesEditados(prev => {
        const copy = { ...prev };
        delete copy[id];
        return copy;
      });
      alert('✅ PIN / Clave actualizada correctamente');
      await cargarGestionSistema();
    } catch (e) {
      console.error(e);
    }
  }

  async function toggleEstadoUsuario(id: number, activoActual: boolean) {
    const nuevoEstado = !activoActual;
    try {
      const { error } = await supabase
        .from('usuario')
        .update({ activo: nuevoEstado })
        .eq('id', id);

      if (error) {
        alert('⚠️ No se pudo cambiar el estado del usuario');
        return;
      }

      await cargarGestionSistema();
    } catch (e) {
      console.error(e);
    }
  }

  async function toggleEstadoSede(id: number, activaActual: boolean) {
    const nuevoEstado = !activaActual;
    try {
      const { error } = await supabase
        .from('sede')
        .update({ activo: nuevoEstado })
        .eq('id', id);

      if (error) {
        alert(`⚠️ No se pudo cambiar el estado de la sede: ${error.message}`);
        return;
      }

      if (!nuevoEstado && sedeSeleccionadaId === id) {
        const restantes = sedesBD.filter((s) => Number(s.id) !== Number(id));
        setSedeSeleccionadaId(restantes.length > 0 ? restantes[0].id : null);
      }

      await cargarDatosAdmin();
      await cargarGestionSistema();
    } catch (e) {
      console.error(e);
    }
  }

  async function crearUsuarioBD() {
    if (!nuevoUsuarioNombre.trim() || !nuevoUsuarioCodigo.trim()) {
      alert('⚠️ Diligencie el nombre y código PIN.');
      return;
    }
    try {
      const { error } = await supabase.from('usuario').insert([{
        nombre_completo: nuevoUsuarioNombre.trim(),
        codigo_acceso: nuevoUsuarioCodigo.trim(),
        tipo_usuario: nuevoUsuarioRol,
        activo: true
      }]);

      if (error) {
        alert('⚠️ No se pudo crear el usuario');
        return;
      }

      alert('✅ Usuario creado exitosamente');
      setMostrarModalNuevoUsuario(false);
      setNuevoUsuarioNombre('');
      setNuevoUsuarioCodigo('');
      await cargarGestionSistema();
    } catch (e) {
      console.error(e);
    }
  }

  async function crearProductoVentaBD() {
    if (!nuevoProdVentaNombre.trim() || nuevoProdVentaPrecio === '') {
      alert('⚠️ Seleccione o ingrese el nombre y el precio del producto.');
      return;
    }

    const yaExisteEnSede = listaProductosVenta.some(
      (item) =>
        String(item.nombre || item.producto || '').trim().toLowerCase() ===
        nuevoProdVentaNombre.trim().toLowerCase()
    );
    if (yaExisteEnSede) {
      alert('⚠️ Este producto ya está registrado en esta sede.');
      return;
    }

    const categoriaElegida = usarNuevaCategoria
      ? nuevaCategoriaTexto.trim()
      : (nuevoProdVentaCategoria.trim() || categoriasDisponibles[0] || 'general');

    if (!categoriaElegida) {
      alert('⚠️ Seleccione o escriba una categoría.');
      return;
    }

    const nombreItemInventario = nuevoProdNombreInventario.trim() || nuevoProdVentaNombre.trim();
    if (nuevoProdCuentaInventario && !nombreItemInventario) {
      alert('⚠️ Ingrese el nombre del ítem para el inventario diario.');
      return;
    }

    setGuardandoNuevoProd(true);

    try {
      let empaqueIdFinal: number | null =
        modoCreacionProducto === 'existente' &&
        productoExistenteSeleccionado?.empaque_id !== undefined &&
        productoExistenteSeleccionado?.empaque_id !== null
          ? Number(productoExistenteSeleccionado.empaque_id)
          : null;

      let mensajeInventario = '';

      if (empaqueIdFinal !== null && sedeSeleccionadaId !== null) {
        const empaqueOrigen = inventarioEmpaquesSedesBD.find(
          (e) => Number(e.id) === Number(empaqueIdFinal)
        );
        if (empaqueOrigen && Number(empaqueOrigen.sede_id) !== Number(sedeSeleccionadaId)) {
          const empaqueEnSedeDestino = inventarioEmpaquesSedesBD.find(
            (e) =>
              Number(e.sede_id) === Number(sedeSeleccionadaId) &&
              String(e.nombre || '').trim().toLowerCase() ===
                String(empaqueOrigen.nombre || '').trim().toLowerCase()
          );

          if (empaqueEnSedeDestino) {
            empaqueIdFinal = Number(empaqueEnSedeDestino.id);
          } else {
            const payloadEmpaqueAuto = {
              sede_id: sedeSeleccionadaId,
              tipo: empaqueOrigen.tipo || 'empaque',
              nombre: empaqueOrigen.nombre,
              stock: 0,
              diferencia: 0,
              fecha_actualizacion: new Date().toISOString(),
              vendidas: 0
            };

            const { data: nuevoEmpAuto } = await supabase
              .from('inventario_empaques_sedes')
              .insert([payloadEmpaqueAuto])
              .select('id')
              .single();

            if (nuevoEmpAuto?.id) {
              empaqueIdFinal = Number(nuevoEmpAuto.id);
              mensajeInventario += `\n📦 Empaque "${empaqueOrigen.nombre}" creado automáticamente en esta sede.`;
            }
          }
        }
      }

      if (nuevoProdCuentaInventario && sedeSeleccionadaId !== null) {
        const existenteEnInv = inventarioEmpaquesSedesBD.find(
          (item) =>
            Number(item.sede_id) === Number(sedeSeleccionadaId) &&
            String(item.nombre || '').trim().toLowerCase() === nombreItemInventario.toLowerCase()
        );

        if (existenteEnInv) {
          if (empaqueIdFinal === null && existenteEnInv.id) {
            empaqueIdFinal = Number(existenteEnInv.id);
          }
          mensajeInventario += `\nℹ️ "${nombreItemInventario}" ya existía en el inventario diario de esta sede.`;
        } else {
          const payloadInventario = {
            sede_id: sedeSeleccionadaId,
            tipo: nuevoProdTipoInventario,
            nombre: nombreItemInventario,
            stock: Number(nuevoProdStockInicial || 0),
            diferencia: 0,
            fecha_actualizacion: new Date().toISOString(),
            vendidas: 0
          };

          let { data: invCreado, error: errorInv } = await supabase
            .from('inventario_empaques_sedes')
            .insert([payloadInventario])
            .select('id')
            .single();

          if (
            errorInv &&
            (errorInv.message.includes('id') || errorInv.message.includes('duplicate key'))
          ) {
            const maxId = inventarioEmpaquesSedesBD.reduce(
              (max, row) => Math.max(max, Number(row.id) || 0),
              0
            );
            const retryInv = await supabase
              .from('inventario_empaques_sedes')
              .insert([{ ...payloadInventario, id: maxId + 1 }])
              .select('id')
              .single();
            invCreado = retryInv.data;
            errorInv = retryInv.error;
          }

          if (errorInv) {
            console.error('Error registrando en inventario_empaques_sedes:', errorInv);
            mensajeInventario += `\n⚠️ Hubo un error agregándolo al inventario diario: ${errorInv.message}`;
          } else {
            if (empaqueIdFinal === null && invCreado?.id) {
              empaqueIdFinal = Number(invCreado.id);
            }
            mensajeInventario += `\n📦 Agregado al conteo diario como "${nombreItemInventario}" (${nuevoProdTipoInventario}).`;
          }
        }
      }

      const payloadProductoVenta = {
        nombre: nuevoProdVentaNombre.trim(),
        precio: Number(nuevoProdVentaPrecio),
        categoria: categoriaElegida,
        sede_id: sedeSeleccionadaId,
        activo: true,
        stock: Number(productoExistenteSeleccionado?.stock ?? 0),
        empaque_id: empaqueIdFinal
      };

      let { error } = await supabase
        .from('productos_para_venta')
        .insert([payloadProductoVenta]);

      if (error && error.message.includes('empaque_id')) {
        const retrySinEmpaque = await supabase
          .from('productos_para_venta')
          .insert([{ ...payloadProductoVenta, empaque_id: null }]);
        error = retrySinEmpaque.error;
      }

      if (error) {
        alert(`⚠️ No se pudo registrar el producto: ${error.message}`);
        return;
      }

      alert(`✅ Producto registrado correctamente en la sede${mensajeInventario}`);
      setMostrarModalNuevoProdVenta(false);
      setProductoExistenteSeleccionado(null);
      setNuevoProdVentaNombre('');
      setNuevoProdVentaPrecio('');
      setNuevoProdVentaCategoria('');
      setUsarNuevaCategoria(false);
      setNuevaCategoriaTexto('');
      setNuevoProdCuentaInventario(false);
      setNuevoProdTipoInventario('empaque');
      setNuevoProdNombreInventario('');
      setNuevoProdInventarioEditadoManual(false);
      setNuevoProdStockInicial('0');

      await cargarDatosAdmin();
      await cargarGestionSistema();
    } catch (e) {
      console.error(e);
    } finally {
      setGuardandoNuevoProd(false);
    }
  }

  async function crearSedeBD() {
    if (!nuevaSedeNombre.trim()) {
      alert('⚠️ Ingrese el nombre de la sede.');
      return;
    }
    setGuardandoNuevaSede(true);
    try {
      const nombreLimpio = nuevaSedeNombre.trim();
      const codigoSlug =
        nombreLimpio
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '_')
          .replace(/^_+|_+$/g, '') || `sede_${Date.now()}`;

      const payloadBase = {
        nombre: nombreLimpio,
        codigo: codigoSlug,
        descripcion: `Sede ${nombreLimpio}`,
        activo: true
      };

      let { error } = await supabase.from('sede').insert([payloadBase]);

      if (
        error &&
        (error.message.includes('id') || error.message.includes('duplicate key'))
      ) {
        const maxId = listaSedesCompleta.reduce(
          (max, s) => Math.max(max, Number(s.id) || 0),
          0
        );
        const retry = await supabase
          .from('sede')
          .insert([{ ...payloadBase, id: maxId + 1 }]);
        error = retry.error;
      }

      if (error) {
        console.error('Error creando sede:', error);
        alert(`⚠️ No se pudo crear la sede: ${error.message}`);
        return;
      }

      alert('✅ Sede creada exitosamente');
      setMostrarModalNuevaSede(false);
      setNuevaSedeNombre('');
      await cargarDatosAdmin();
      await cargarGestionSistema();
    } catch (e: any) {
      console.error(e);
      alert(`⚠️ Error inesperado: ${e?.message || 'Desconocido'}`);
    } finally {
      setGuardandoNuevaSede(false);
    }
  }

  const toggleModulo = (id: string) => {
    setModuloAbierto(prev => prev === id ? null : id);
  };

  return (
    <main className="min-h-screen bg-[#004e8c] text-white p-3 font-sans max-w-md mx-auto space-y-4 pb-20">

      {/* HEADER PRINCIPAL */}
      <header className="bg-[#0b2b48] border border-[#0066b3] p-4 rounded-2xl flex justify-between items-center shadow-lg">
        <div>
          <h1 className="text-sm font-black text-white">🛡️ ADMIN CENTRAL</h1>
          <p className="text-[10px] text-sky-200">Panel de Control General</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => window.location.reload()}
            className="bg-emerald-700 hover:bg-emerald-600 px-2.5 py-1.5 rounded-xl text-xs font-bold border border-emerald-400 cursor-pointer flex items-center gap-1"
          >
            🔄 Recargar
          </button>
          <button
            onClick={() => router.push('/')}
            className="bg-[#031d35] hover:bg-[#003d6d] px-3 py-1.5 rounded-xl text-xs font-bold border border-[#0066b3] cursor-pointer"
          >
            Volver
          </button>
        </div>
      </header>

      {/* 1. RANGO DE FECHAS */}
      <div className="bg-[#0b2b48] border border-[#0066b3] p-3 rounded-2xl shadow-md space-y-2">
        <label className="text-[10px] font-extrabold text-sky-300 uppercase block">📅 Rango de Fechas de Consulta:</label>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <span className="text-[9px] text-sky-300 font-bold block mb-1">Desde (Inicio):</span>
            <input
              type="date"
              value={fechaInicio}
              onChange={(e) => {
                const nuevaFecha = e.target.value;
                setFechaInicio(nuevaFecha);
                setFechaFin(nuevaFecha);
              }}
              className="w-full bg-[#031d35] border border-[#0066b3] text-white p-2 rounded-xl text-xs outline-none"
            />
          </div>
          <div>
            <span className="text-[9px] text-sky-300 font-bold block mb-1">Hasta (Final):</span>
            <input
              type="date"
              value={fechaFin}
              onChange={(e) => setFechaFin(e.target.value)}
              className="w-full bg-[#031d35] border border-[#0066b3] text-white p-2 rounded-xl text-xs outline-none"
            />
          </div>
        </div>
      </div>

      {/* 2. CONTROL DE APERTURAS Y OPERARIOS */}
      <div className="bg-[#0b2b48] border border-amber-500/60 rounded-2xl overflow-hidden shadow-lg">
        <button
          onClick={() => setAcordeonAperturaAbierto(prev => !prev)}
          className="w-full p-3 flex justify-between items-center text-xs font-black text-amber-300 uppercase bg-[#0b2b48] cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <span>{acordeonAperturaAbierto ? '👁️‍🗨️' : '👁️'}</span> 🟢 CONTROL DE APERTURAS Y OPERARIOS (HOY)
          </span>
          <span className="text-[9px] bg-amber-950 text-amber-300 px-2 py-0.5 rounded font-bold border border-amber-500/40">
            {controlAperturaSedes.filter(s => s.horaApertura !== '--:--').length} / {controlAperturaSedes.length} Abiertas
          </span>
        </button>

        {acordeonAperturaAbierto && (
          <div className="p-3 pt-0 border-t border-amber-500/30 bg-[#031d35]/60">
            <div className="overflow-x-auto pt-2">
              <table className="w-full text-left text-[10px]">
                <thead>
                  <tr className="border-b border-[#0066b3]/50 text-sky-300 uppercase">
                    <th className="py-1">Sede</th>
                    <th className="py-1 text-center">Hora</th>
                    <th className="py-1 text-center">Estado</th>
                    <th className="py-1 text-center">Paletas</th>
                    <th className="py-1 text-center">Insumos</th>
                    <th className="py-1 text-right">Operario</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#0066b3]/20 text-white font-medium">
                  {controlAperturaSedes.map((item) => (
                    <tr key={item.idSede} className="hover:bg-[#031d35]/40">
                      <td className="py-1.5 font-bold uppercase text-amber-300">{item.nombreSede}</td>
                      <td className="py-1.5 text-center font-black text-emerald-300">{item.horaApertura}</td>
                      <td className="py-1.5 text-center">{item.estadoCaja}</td>
                      <td className="py-1.5 text-center text-[9px]">{item.paletasContadas}</td>
                      <td className="py-1.5 text-center text-[9px]">{item.insumosContados}</td>
                      <td className="py-1.5 text-right font-bold text-sky-200 truncate max-w-[80px]">{item.operario}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {cargando ? <div className="text-center py-10 text-xs font-bold text-sky-200">Cargando datos...</div> : (
        <div className="space-y-3">

          {/* MÓDULO 1: GESTIÓN LOGÍSTICA EN COMPRAS */}
          <div className="border border-[#0066b3] bg-[#0b2b48] rounded-2xl overflow-hidden shadow-lg">
            <button
              onClick={() => toggleModulo('logistica')}
              className="w-full p-4 flex justify-between items-center text-xs font-black uppercase text-amber-300 bg-[#0b2b48] cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <span>{moduloAbierto === 'logistica' ? '👁️‍🗨️' : '👁️'}</span> 🚚 1. GESTIÓN LOGÍSTICA EN COMPRAS
              </span>
              <span className="bg-[#031d35] text-sky-200 text-[10px] px-2 py-0.5 rounded border border-[#0066b3]">
                {pedidosPendientesCompra.length} pedidos
              </span>
            </button>

            {moduloAbierto === 'logistica' && (
              <div className="p-3 space-y-3 border-t border-[#0066b3]/30 bg-[#031d35]/60">

                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    onClick={() => setSubPestanaLogistica('por_sede')}
                    className={`py-2 px-1 rounded-xl font-extrabold text-[10px] uppercase border transition-all cursor-pointer ${subPestanaLogistica === 'por_sede' ? 'bg-amber-600 border-amber-400 text-white shadow-md' : 'bg-[#0b2b48] border-[#0066b3] text-sky-300'}`}
                  >
                    📍 Por Sede
                  </button>
                  <button
                    onClick={() => setSubPestanaLogistica('por_proveedor')}
                    className={`py-2 px-1 rounded-xl font-extrabold text-[10px] uppercase border transition-all cursor-pointer ${subPestanaLogistica === 'por_proveedor' ? 'bg-amber-600 border-amber-400 text-white shadow-md' : 'bg-[#0b2b48] border-[#0066b3] text-sky-300'}`}
                  >
                    🏪 Proveedor
                  </button>
                  <button
                    onClick={() => setSubPestanaLogistica('entregados')}
                    className={`py-2 px-1 rounded-xl font-extrabold text-[10px] uppercase border transition-all cursor-pointer ${subPestanaLogistica === 'entregados' ? 'bg-emerald-600 border-emerald-400 text-white shadow-md' : 'bg-[#0b2b48] border-[#0066b3] text-emerald-300'}`}
                  >
                    ✅ Entregados
                  </button>
                </div>

                {subPestanaLogistica === 'por_sede' && (
                  <div className="space-y-3 pt-1">
                    {Object.keys(resumenComprasPorSede).length === 0 ? (
                      <p className="text-center text-xs text-sky-300 py-4 font-semibold">No hay compras pendientes para el rango seleccionado.</p>
                    ) : (
                      Object.entries(resumenComprasPorSede).map(([nombreSede, productosSede]) => {
                        const estaAbierto = !!subAcordeonesSedesLogistica[nombreSede];

                        return (
                          <div key={nombreSede} className="border border-[#0066b3] bg-[#0b2b48] rounded-xl overflow-hidden shadow-sm">
                            <button
                              onClick={() => setSubAcordeonesSedesLogistica(prev => ({ ...prev, [nombreSede]: !estaAbierto }))}
                              className="w-full p-3 flex justify-between items-center text-xs font-black text-amber-300 uppercase bg-[#0b2b48] cursor-pointer border-b border-[#0066b3]/30"
                            >
                              <span className="flex items-center gap-2">
                                <span>{estaAbierto ? '👁️‍🗨️' : '👁️'}</span> 📍 SEDE: {nombreSede}
                              </span>
                              <span className="text-[10px] text-sky-300 font-bold">
                                {Object.keys(productosSede).length} Ítems
                              </span>
                            </button>

                            {estaAbierto && (
                              <div className="p-3 space-y-2 bg-[#031d35]/80">
                                {(() => {
                                  const comprasPorLugar: { [lugar: string]: { [prod: string]: number } } = {};

                                  Object.entries(productosSede).forEach(([nombreProd, cant]) => {
                                    const prodEnBD = productosBD.find(item => String(item.nombre).trim().toLowerCase() === String(nombreProd).trim().toLowerCase());
                                    const lugar = prodEnBD?.donde_comprar && prodEnBD.donde_comprar.trim() !== '' ? prodEnBD.donde_comprar : '⚠️ Dónde Comprar No Asignado';

                                    if (!comprasPorLugar[lugar]) comprasPorLugar[lugar] = {};
                                    comprasPorLugar[lugar][nombreProd] = cant;
                                  });

                                  return Object.entries(comprasPorLugar).map(([lugar, items]) => (
                                    <div key={lugar} className="bg-[#0b2b48] p-2.5 rounded-lg border border-[#0066b3]/50 space-y-1">
                                      <span className="text-[11px] font-bold text-sky-300 uppercase block border-b border-[#0066b3]/30 pb-1">🏪 {lugar}</span>
                                      <div className="divide-y divide-[#0066b3]/20">
                                        {Object.entries(items).map(([pNombre, pCant]) => (
                                          <div key={pNombre} className="flex justify-between items-center py-1 text-xs text-white">
                                            <span>• {pNombre}</span>
                                            <span className="font-black text-emerald-400">x{pCant}</span>
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  ));
                                })()}
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                )}

                {subPestanaLogistica === 'por_proveedor' && (
                  <div className="space-y-3 pt-1">
                    {Object.keys(resumenComprasPorProveedor).length === 0 ? (
                      <p className="text-center text-xs text-sky-300 py-4 font-semibold">No hay compras pendientes para el rango seleccionado.</p>
                    ) : (
                      Object.entries(resumenComprasPorProveedor).map(([proveedor, sedesMap]) => {
                        const estaAbierto = !!subAcordeonesProvLogistica[proveedor];

                        return (
                          <div key={proveedor} className="border border-amber-500/60 bg-[#0b2b48] rounded-xl overflow-hidden shadow-sm">
                            <button
                              onClick={() => setSubAcordeonesProvLogistica(prev => ({ ...prev, [proveedor]: !estaAbierto }))}
                              className="w-full p-3 flex justify-between items-center text-xs font-black text-amber-300 uppercase bg-[#0b2b48] cursor-pointer border-b border-amber-500/30"
                            >
                              <span className="flex items-center gap-2 truncate">
                                <span>{estaAbierto ? '👁️‍🗨️' : '👁️'}</span> 🏪 {proveedor}
                              </span>
                              <span className="text-[10px] text-sky-300 font-bold">
                                {Object.keys(sedesMap).length} Sedes
                              </span>
                            </button>

                            {estaAbierto && (
                              <div className="p-3 space-y-2 bg-[#031d35]/80">
                                {Object.entries(sedesMap).map(([nombreSede, items]) => (
                                  <div key={nombreSede} className="bg-[#0b2b48] p-2.5 rounded-lg border border-[#0066b3]/50 space-y-1">
                                    <span className="text-[11px] font-bold text-sky-300 uppercase block border-b border-[#0066b3]/30 pb-1">📍 SEDE: {nombreSede}</span>
                                    <div className="divide-y divide-[#0066b3]/20">
                                      {Object.entries(items).map(([pNombre, pCant]) => (
                                        <div key={pNombre} className="flex justify-between items-center py-1 text-xs text-white">
                                          <span>• {pNombre}</span>
                                          <span className="font-black text-emerald-400">x{pCant}</span>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                )}

                {subPestanaLogistica === 'entregados' && (
                  <div className="space-y-3 pt-1">
                    {Object.entries(resumenEntregadosPorSede).map(([nombreSede, productosSede]) => {
                      const estaAbierto = !!subAcordeonesEntregadosLogistica[nombreSede];
                      const listaProds = Object.entries(productosSede).sort((a, b) =>
                        a[0].localeCompare(b[0], 'es', { sensitivity: 'base' })
                      );
                      const totalUnidsSede = listaProds.reduce((acc, [_, val]) => acc + (Number(val) || 0), 0);

                      return (
                        <div key={nombreSede} className="border border-emerald-500/60 bg-[#0b2b48] rounded-xl overflow-hidden shadow-sm">
                          <button
                            onClick={() => setSubAcordeonesEntregadosLogistica(prev => ({ ...prev, [nombreSede]: !estaAbierto }))}
                            className="w-full p-3 flex justify-between items-center text-xs font-black text-emerald-300 uppercase bg-[#0b2b48] cursor-pointer border-b border-emerald-500/30"
                          >
                            <span className="flex items-center gap-2">
                              <span>{estaAbierto ? '👁️‍🗨️' : '👁️'}</span> ✅ SEDE: {nombreSede}
                            </span>
                            <span className="text-[10px] bg-emerald-950 text-emerald-300 px-2 py-0.5 rounded border border-emerald-500/40 font-bold">
                              {listaProds.length} Ítems ({totalUnidsSede} unids)
                            </span>
                          </button>

                          {estaAbierto && (
                            <div className="p-3 bg-[#031d35]/80">
                              <div className="bg-[#0b2b48] p-2.5 rounded-lg border border-emerald-500/40 space-y-1">
                                <span className="text-[10px] font-bold text-emerald-300 uppercase block border-b border-[#0066b3]/30 pb-1">
                                  📦 Productos Entregados ({fechaInicio === fechaFin ? fechaInicio : `${fechaInicio} a ${fechaFin}`})
                                </span>
                                {listaProds.length === 0 ? (
                                  <p className="text-center text-[11px] text-sky-300 py-2">
                                    Sin productos entregados en este rango de fechas.
                                  </p>
                                ) : (
                                  <div className="divide-y divide-[#0066b3]/20">
                                    {listaProds.map(([pNombre, pCant]) => (
                                      <div key={pNombre} className="flex justify-between items-center py-1 text-xs text-white">
                                        <span>• {pNombre}</span>
                                        <span className="font-black text-emerald-400">x{pCant}</span>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

              </div>
            )}
          </div>

          {/* MÓDULO 2: DESCUADRES DE PRODUCTOS POR SEDE */}
          <div className="border border-[#0066b3] bg-[#0b2b48] rounded-2xl overflow-hidden shadow-lg">
            <button
              onClick={() => toggleModulo('descuadres_productos')}
              className="w-full p-4 flex justify-between items-center text-xs font-black uppercase text-rose-300 bg-[#0b2b48] cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <span>{moduloAbierto === 'descuadres_productos' ? '👁️‍🗨️' : '👁️'}</span> 🔍 2. DESCUADRES DE PRODUCTOS (hoy)
              </span>
              <span className="bg-[#031d35] text-rose-300 font-bold text-[10px] px-2 py-0.5 rounded border border-[#0066b3]">
                {Object.keys(auditoriaDescuadres).length} Sedes
              </span>
            </button>

            {moduloAbierto === 'descuadres_productos' && (
              <div className="p-3 space-y-3 bg-[#031d35]/60 text-xs border-t border-[#0066b3]/30">
                {Object.keys(auditoriaDescuadres).length === 0 ? (
                  <p className="text-center text-xs text-sky-300 py-4 font-semibold">No se encontraron diferencias registradas en inventario_empaques_sedes.</p>
                ) : (
                  Object.entries(auditoriaDescuadres).map(([nombreSede, infoSede]) => {
                    const estaAbierto = !!subAcordeonesDescuadres[nombreSede];

                    return (
                      <div key={nombreSede} className="bg-[#0b2b48] border border-[#0066b3] rounded-xl overflow-hidden space-y-1">
                        <button
                          onClick={() => setSubAcordeonesDescuadres(prev => ({ ...prev, [nombreSede]: !estaAbierto }))}
                          className="w-full p-3 flex justify-between items-center text-xs font-black text-amber-300 uppercase bg-[#0b2b48] cursor-pointer border-b border-[#0066b3]/30"
                        >
                          <span className="flex items-center gap-2">
                            <span>{estaAbierto ? '👁️‍🗨️' : '👁️'}</span> 📍 {nombreSede}
                          </span>
                          <span className="text-[10px] bg-rose-950 text-rose-300 font-bold px-2 py-0.5 rounded border border-rose-500/40">
                            Dif Total: {infoSede.totalDiferencia}
                          </span>
                        </button>

                        {estaAbierto && (
                          <div className="p-3 space-y-1 divide-y divide-[#0066b3]/20 bg-[#031d35]">
                            {infoSede.diferencias.map((item, idx) => (
                              <div key={idx} className="flex justify-between items-center py-1 text-white text-[11px]">
                                <span>{item.producto}</span>
                                <span className={`font-bold ${item.dif < 0 ? 'text-rose-400' : 'text-amber-300'}`}>
                                  {item.dif > 0 ? `+${item.dif}` : item.dif}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>

          {/* MÓDULO 3: CIERRE DE CAJA */}
          <div className="border border-[#0066b3] bg-[#0b2b48] rounded-2xl overflow-hidden shadow-lg">
            <button
              onClick={() => toggleModulo('cierres')}
              className="w-full p-4 flex justify-between items-center text-xs font-black uppercase text-emerald-300 bg-[#0b2b48] cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <span>{moduloAbierto === 'cierres' ? '👁️‍🗨️' : '👁️'}</span> 💰 3. CIERRE DE CAJA
              </span>
              <span className="bg-[#031d35] text-emerald-300 font-bold text-[10px] px-2 py-0.5 rounded border border-[#0066b3]">
                ${CierreGlobal.totalVenta.toLocaleString()}
              </span>
            </button>

            {moduloAbierto === 'cierres' && (
              <div className="p-3 pt-0 space-y-3 border-t border-[#0066b3]/30 bg-[#031d35]/60">

                <div className="grid grid-cols-3 gap-1.5 pt-3">
                  <button onClick={() => setSubPestanaCierres('caja')} className={`py-2 rounded-xl font-extrabold text-[10px] uppercase border cursor-pointer ${subPestanaCierres === 'caja' ? 'bg-emerald-700 border-emerald-400 text-white shadow-md' : 'bg-[#0b2b48] border-[#0066b3] text-sky-300'}`}>💵 Cierres</button>
                  <button onClick={() => setSubPestanaCierres('descuadres')} className={`py-2 rounded-xl font-extrabold text-[10px] uppercase border cursor-pointer ${subPestanaCierres === 'descuadres' ? 'bg-emerald-700 border-emerald-400 text-white shadow-md' : 'bg-[#0b2b48] border-[#0066b3] text-sky-300'}`}>🔍 Descuadres</button>
                  <button onClick={() => setSubPestanaCierres('gastos')} className={`py-2 rounded-xl font-extrabold text-[10px] uppercase border cursor-pointer ${subPestanaCierres === 'gastos' ? 'bg-emerald-700 border-emerald-400 text-white shadow-md' : 'bg-[#0b2b48] border-[#0066b3] text-sky-300'}`}>📉 Gastos</button>
                </div>

                {subPestanaCierres === 'caja' && (
                  <div className="space-y-3">
                    <div className="border border-emerald-500/50 bg-[#0b2b48] rounded-xl overflow-hidden">
                      <button onClick={() => setAcordeonesCierres(prev => ({ ...prev, global: !prev.global }))} className="w-full p-3 flex justify-between items-center text-xs font-black uppercase text-emerald-300 bg-emerald-950/40 cursor-pointer">
                        <span className="flex items-center gap-1.5">
                          <span>{acordeonesCierres.global ? '👁️‍🗨️' : '👁️'}</span> CONSOLIDADO GLOBAL
                        </span>
                        <span className="text-emerald-300 font-bold">${CierreGlobal.totalVenta.toLocaleString()}</span>
                      </button>
                      {acordeonesCierres.global && (
                        <div className="p-3 space-y-1.5 bg-[#031d35] text-xs border-t border-emerald-500/30">
                          <div className="flex justify-between border-b border-[#0066b3]/30 py-1"><span>💵 Efectivo:</span><span className="font-bold text-emerald-400">${CierreGlobal.efectivo.toLocaleString()}</span></div>
                          <div className="flex justify-between border-b border-[#0066b3]/30 py-1"><span>📲 Nequi:</span><span className="font-bold text-sky-300">${CierreGlobal.nequi.toLocaleString()}</span></div>
                          <div className="flex justify-between border-b border-[#0066b3]/30 py-1"><span>💳 Daviplata:</span><span className="font-bold text-rose-300">${CierreGlobal.daviplata.toLocaleString()}</span></div>
                          <div className="flex justify-between border-b border-[#0066b3]/30 py-1"><span>🛵 Rappi:</span><span className="font-bold text-orange-300">${CierreGlobal.rappi.toLocaleString()}</span></div>
                          <div className="flex justify-between border-b border-[#0066b3]/30 py-1"><span>📉 Gastos Registrados:</span><span className="font-bold text-amber-400">${CierreGlobal.gastos.toLocaleString()}</span></div>
                          <div className="flex justify-between border-b border-[#0066b3]/30 py-1"><span>👥 Nómina Turnos:</span><span className="font-bold text-fuchsia-300">${CierreGlobal.nomina.toLocaleString()}</span></div>
                          <div className="flex justify-between py-1.5 text-xs font-black border-t border-emerald-400 mt-1 text-white"><span>💰 TOTAL RECAUDADO (ENTRADAS):</span><span className="text-emerald-300">${CierreGlobal.totalVenta.toLocaleString()}</span></div>
                        </div>
                      )}
                    </div>

                    {Object.keys(cierresPorSede).length === 0 ? (
                      <p className="text-center text-xs text-sky-300 py-6 font-semibold">No se encontraron cierres de caja en este rango.</p>
                    ) : (
                      Object.entries(cierresPorSede).map(([nombreSede, dataSede]) => {
                        const abierto = !!acordeonesCierres[nombreSede];

                        return (
                          <div key={nombreSede} className="border border-[#0066b3] bg-[#0b2b48] rounded-xl overflow-hidden shadow-sm">
                            <button onClick={() => setAcordeonesCierres(prev => ({ ...prev, [nombreSede]: !abierto }))} className="w-full p-3 flex justify-between items-center text-xs font-bold text-white uppercase cursor-pointer">
                              <span className="flex items-center gap-2">
                                <span>{abierto ? '👁️‍🗨️' : '👁️'}</span> {nombreSede}
                                <span className={`text-[9px] px-2 py-0.5 rounded-full font-extrabold ${dataSede.estadoCaja === 'abierta' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40' : 'bg-rose-500/20 text-rose-400 border border-rose-500/40'}`}>
                                  {dataSede.estadoCaja === 'abierta' ? '🟢 Abierta' : '🔒 Cerrada'}
                                </span>
                              </span>
                              <span className="text-emerald-300 font-bold">${dataSede.totalVenta.toLocaleString()}</span>
                            </button>
                            {abierto && (
                              <div className="p-3 space-y-2 bg-[#031d35] text-xs border-t border-[#0066b3]/30">
                                <div className="flex justify-between border-b border-[#0066b3]/20 py-1"><span>💵 Apertura:</span><span className="font-bold text-sky-200">${dataSede.apertura.toLocaleString()}</span></div>
                                <div className="flex justify-between border-b border-[#0066b3]/20 py-1"><span>📥 Total Efectivo Recibido:</span><span className="font-bold text-emerald-400">${dataSede.efectivoRecibido.toLocaleString()}</span></div>
                                <div className="flex justify-between border-b border-[#0066b3]/20 py-1"><span>📲 Total Nequi:</span><span className="font-bold text-sky-300">${dataSede.nequi.toLocaleString()}</span></div>
                                <div className="flex justify-between border-b border-[#0066b3]/20 py-1"><span>💳 Total Daviplata:</span><span className="font-bold text-rose-300">${dataSede.daviplata.toLocaleString()}</span></div>
                                <div className="flex justify-between border-b border-[#0066b3]/20 py-1"><span>🛵 Total Rappi:</span><span className="font-bold text-orange-300">${dataSede.rappi.toLocaleString()}</span></div>
                                <div className="flex justify-between border-b border-[#0066b3]/20 py-1"><span>📉 Gastos de Insumos:</span><span className="font-bold text-amber-400">${dataSede.gastos.toLocaleString()}</span></div>
                                <div className="flex justify-between border-b border-[#0066b3]/20 py-1"><span>👥 Nómina Pagada:</span><span className="font-bold text-fuchsia-300">${dataSede.nomina.toLocaleString()}</span></div>

                                <div className="flex justify-between border-b border-[#0066b3]/20 py-1">
                                  <span>💵 Efectivo Físico Contado:</span>
                                  <span className="font-bold text-white">${dataSede.efectivoFisicoContado.toLocaleString()}</span>
                                </div>

                                <div className="flex justify-between border-b border-[#0066b3]/20 py-1 text-amber-300 font-bold">
                                  <span>⚠️ Diferencia Tabla Caja:</span>
                                  <span>${dataSede.diferenciaTablaCaja.toLocaleString()}</span>
                                </div>

                                {dataSede.motivoDescuadre.length > 0 && (
                                  <div className="bg-[#0b2b48] p-2 rounded text-[10px] border border-amber-500/30">
                                    <span className="text-amber-300 font-bold block">Motivo del Descuadre:</span>
                                    {dataSede.motivoDescuadre.map((m: string, idx: number) => <p key={idx} className="text-sky-200">• {m}</p>)}
                                  </div>
                                )}

                                {dataSede.notasNomina.length > 0 && (
                                  <div className="bg-[#0b2b48] p-2 rounded text-[10px] border border-fuchsia-500/30">
                                    <span className="text-fuchsia-300 font-bold block">Nómina Pagada Hoy:</span>
                                    {dataSede.notasNomina.map((n: string, idx: number) => <p key={idx} className="text-sky-200">• {n}</p>)}
                                  </div>
                                )}

                                <div className="flex justify-between py-1.5 font-black border-t border-sky-500/40 text-white mt-1">
                                  <span>💰 TOTAL VENDIDO (ENTRADAS):</span>
                                  <span className="text-emerald-300">${dataSede.totalVenta.toLocaleString()}</span>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                )}

                {subPestanaCierres === 'descuadres' && (
                  <div className="space-y-3 pt-1">
                    {Object.keys(descuadresTablaCajaPorSede).length === 0 ? (
                      <p className="text-center text-xs text-sky-300 py-4 font-semibold">No se encontraron registros de caja en el rango seleccionado.</p>
                    ) : (
                      Object.entries(descuadresTablaCajaPorSede).map(([nombreSede, dataSede]) => {
                        const estaAbierto = !!subAcordeonesDescuadres[nombreSede];

                        return (
                          <div key={nombreSede} className="border border-[#0066b3] bg-[#0b2b48] rounded-xl overflow-hidden shadow-sm">
                            <button
                              onClick={() => setSubAcordeonesDescuadres(prev => ({ ...prev, [nombreSede]: !estaAbierto }))}
                              className="w-full p-3 flex justify-between items-center text-xs font-bold text-white uppercase cursor-pointer border-b border-[#0066b3]/30"
                            >
                              <span className="flex items-center gap-2">
                                <span>{estaAbierto ? '👁️‍🗨️' : '👁️'}</span> 📍 {nombreSede}
                              </span>
                              <span className={`text-[10px] px-2 py-0.5 rounded font-black border ${dataSede.totalDiferencia < 0 ? 'bg-rose-950 text-rose-300 border-rose-500/40' : 'bg-emerald-950 text-emerald-300 border-emerald-500/40'}`}>
                                Total Dif: ${dataSede.totalDiferencia.toLocaleString()}
                              </span>
                            </button>

                            {estaAbierto && (
                              <div className="p-3 bg-[#031d35] text-xs space-y-2">
                                {dataSede.registros.length === 0 ? (
                                  <p className="text-center text-[11px] text-sky-300 py-2">Sin descuadres registrados para esta sede.</p>
                                ) : (
                                  dataSede.registros.map((row, idx) => {
                                    const difVal = Number(row.diferencia || 0);
                                    const fStr = row.fecha ? obtenerFechaLocalStr(row.fecha) : '---';
                                    const hStr = row.fecha ? obtenerHoraLocalStr(row.fecha) : '';

                                    return (
                                      <div key={row.id || idx} className="bg-[#0b2b48] p-2 rounded-lg border border-[#0066b3]/40 space-y-1">
                                        <div className="flex justify-between items-center text-[10px] text-sky-300">
                                          <span>📅 {fStr} {hStr && `| 🕒 ${hStr}`}</span>
                                          <span className="text-white font-bold">ID Caja: #{row.id}</span>
                                        </div>
                                        <div className="flex justify-between items-center font-bold text-xs">
                                          <span className="text-white">Diferencia:</span>
                                          <span className={difVal < 0 ? 'text-rose-400' : difVal > 0 ? 'text-amber-300' : 'text-emerald-400'}>
                                            ${difVal.toLocaleString()}
                                          </span>
                                        </div>
                                        {row.motivo_descuadre && (
                                          <p className="text-[10px] text-sky-200 italic pt-0.5">
                                            💬 Motivo: {row.motivo_descuadre}
                                          </p>
                                        )}
                                      </div>
                                    );
                                  })
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                )}

                {subPestanaCierres === 'gastos' && (
                  <div className="space-y-3 pt-1">
                    <div className="bg-[#0b2b48] border border-amber-500/50 p-3 rounded-xl flex justify-between items-center">
                      <span className="text-xs font-black text-amber-300 uppercase">📉 TOTAL GASTOS REGISTRADOS:</span>
                      <span className="text-sm font-black text-amber-400">${gastosPorSede.totalGeneral.toLocaleString()}</span>
                    </div>

                    {Object.keys(gastosPorSede.mapa).length === 0 ? (
                      <p className="text-center text-xs text-sky-300 py-4 font-semibold">No se encontraron gastos registrados en el rango seleccionado.</p>
                    ) : (
                      Object.entries(gastosPorSede.mapa)
                        .filter(([_, dataSede]) => dataSede.totalSede > 0 && dataSede.lista.length > 0)
                        .map(([nombreSede, dataSede]) => {
                          const estaAbierto = !!subAcordeonesGastos[nombreSede];

                          return (
                            <div key={nombreSede} className="border border-[#0066b3] bg-[#0b2b48] rounded-xl overflow-hidden shadow-sm">
                              <button
                                onClick={() => setSubAcordeonesGastos(prev => ({ ...prev, [nombreSede]: !estaAbierto }))}
                                className="w-full p-3 flex justify-between items-center text-xs font-bold text-white uppercase cursor-pointer border-b border-[#0066b3]/30"
                              >
                                <span className="flex items-center gap-2">
                                  <span>{estaAbierto ? '👁️‍🗨️' : '👁️'}</span> 📍 {nombreSede}
                                </span>
                                <span className="text-amber-300 font-extrabold text-[11px]">
                                  Total: ${dataSede.totalSede.toLocaleString()}
                                </span>
                              </button>

                              {estaAbierto && (
                                <div className="p-3 bg-[#031d35] text-xs space-y-2">
                                  <div className="space-y-1.5">
                                    {dataSede.lista.map((gastoItem, idx) => (
                                      <div key={gastoItem.id || idx} className="bg-[#0b2b48] p-2.5 rounded-lg border border-[#0066b3]/40 flex justify-between items-center text-white">
                                        <div className="space-y-0.5 max-w-[70%]">
                                          <span className="font-bold block text-xs truncate">• {gastoItem.descripcion}</span>
                                        </div>
                                        <span className="font-black text-amber-400 text-xs">
                                          ${Number(gastoItem.monto).toLocaleString()}
                                        </span>
                                      </div>
                                    ))}
                                    <div className="flex justify-between items-center pt-2 border-t border-amber-500/40 text-xs font-black text-white">
                                      <span>SUMA TOTAL {nombreSede.toUpperCase()}:</span>
                                      <span className="text-amber-300">${dataSede.totalSede.toLocaleString()}</span>
                                    </div>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })
                    )}
                  </div>
                )}

              </div>
            )}
          </div>

          {/* MÓDULO 4: INVENTARIO DIARIO Y STOCK POR SEDE */}
          <div className="border border-[#0066b3] bg-[#0b2b48] rounded-2xl overflow-hidden shadow-lg">
            <button
              onClick={() => toggleModulo('inventarios')}
              className="w-full p-4 flex justify-between items-center text-xs font-black uppercase text-sky-300 bg-[#0b2b48] cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <span>{moduloAbierto === 'inventarios' ? '👁️‍🗨️' : '👁️'}</span> 📦 4. INVENTARIO DIARIO Y STOCK
              </span>
              <span className="bg-[#031d35] text-sky-200 text-[10px] px-2 py-0.5 rounded border border-[#0066b3]">
                {Object.keys(inventarioStockGeneralPorSede).length} Sedes
              </span>
            </button>

            {moduloAbierto === 'inventarios' && (
              <div className="p-3 space-y-3 border-t border-[#0066b3]/30 bg-[#031d35]/60">
                {Object.keys(inventarioStockGeneralPorSede).length === 0 ? (
                  <p className="text-center text-xs text-sky-300 py-6 font-semibold">No hay movimientos de inventario registrados para este rango.</p>
                ) : (
                  Object.entries(inventarioStockGeneralPorSede).map(([nombreSede, infoSede]) => {
                    const estaAbierto = !!subAcordeonesStock[nombreSede];

                    return (
                      <div key={nombreSede} className="bg-[#0b2b48] rounded-xl border border-[#0066b3] overflow-hidden space-y-1">
                        <button
                          onClick={() => setSubAcordeonesStock(prev => ({ ...prev, [nombreSede]: !estaAbierto }))}
                          className="w-full p-3 flex justify-between items-center text-xs font-bold text-sky-200 uppercase bg-[#0b2b48] cursor-pointer border-b border-[#0066b3]/30"
                        >
                          <span className="flex items-center gap-2">
                            <span>{estaAbierto ? '👁️‍🗨️' : '👁️'}</span> 📍 {nombreSede}
                          </span>
                          <span className="text-[10px] text-emerald-400 font-bold">
                            {Object.keys(infoSede.detalleEmpaques).length} Ítems
                          </span>
                        </button>

                        {estaAbierto && (
                          <div className="p-3 divide-y divide-[#0066b3]/20 bg-[#031d35]">
                            {Object.entries(infoSede.detalleEmpaques).map(([prod, cant]) => (
                              <div key={prod} className="flex justify-between py-1 text-xs text-white">
                                <span>{prod}</span>
                                <span className="font-bold text-emerald-300">{cant}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>

          {/* MÓDULO 5: NÓMINA POR OPERARIO Y VALOR */}
          <div className="border border-[#0066b3] bg-[#0b2b48] rounded-2xl overflow-hidden shadow-lg">
            <button
              onClick={() => toggleModulo('modulo_nomina')}
              className="w-full p-4 flex justify-between items-center text-xs font-black uppercase text-fuchsia-300 bg-[#0b2b48] cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <span>{moduloAbierto === 'modulo_nomina' ? '👁️‍🗨️' : '👁️'}</span> 👥 5. NÓMINA POR OPERARIO Y VALOR
              </span>
              <span className="bg-[#031d35] text-fuchsia-300 font-bold text-[10px] px-2 py-0.5 rounded border border-[#0066b3]">
                {resumenNominaOperarios.length} Operarios
              </span>
            </button>

            {moduloAbierto === 'modulo_nomina' && (
              <div className="p-3 space-y-3 border-t border-[#0066b3]/30 bg-[#031d35]/60">
                <div className="space-y-2 pt-2">
                  {resumenNominaOperarios.length === 0 ? (
                    <p className="text-center text-xs text-sky-300 py-6 font-semibold">
                      No se encontraron registros de nómina para este rango.
                    </p>
                  ) : (
                    resumenNominaOperarios.map((op, idx) => (
                      <div key={idx} className="bg-[#0b2b48] border border-[#0066b3] p-3 rounded-xl space-y-2 text-xs">
                        <div className="flex justify-between items-center border-b border-[#0066b3]/40 pb-1.5">
                          <span className="font-black text-amber-300 uppercase">👤 {op.nombre}</span>
                          <span className="bg-[#031d35] text-sky-200 text-[10px] px-2 py-0.5 rounded border border-[#0066b3]">
                            {op.turnosCount} Turnos
                          </span>
                        </div>

                        <div className="flex justify-between items-center pt-1 font-black text-xs">
                          <span className="text-white">💰 VALOR PAGO NÓMINA:</span>
                          <span className="text-fuchsia-300 text-sm">${op.totalPagado.toLocaleString()}</span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* MÓDULO 6: VENTAS E HISTÓRICO */}
          <div className="border border-[#0066b3] bg-[#0b2b48] rounded-2xl overflow-hidden shadow-lg">
            <button
              onClick={() => toggleModulo('ventas_abanico')}
              className="w-full p-4 flex justify-between items-center text-xs font-black uppercase text-cyan-300 bg-[#0b2b48] cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <span>{moduloAbierto === 'ventas_abanico' ? '👁️‍🗨️' : '👁️'}</span> 📊 6. VENTAS (HISTÓRICO VENTAS)
              </span>
              <span className="bg-[#031d35] text-cyan-300 font-bold text-[10px] px-2 py-0.5 rounded border border-[#0066b3]">
                {Object.keys(ventasAbanicoPorSede).length} Sedes
              </span>
            </button>

            {moduloAbierto === 'ventas_abanico' && (
              <div className="p-3 space-y-3 border-t border-[#0066b3]/30 bg-[#031d35]/60">
                {Object.keys(ventasAbanicoPorSede).length === 0 ? (
                  <p className="text-center text-xs text-sky-300 py-6 font-semibold">No hay registros en el histórico de ventas para este rango.</p>
                ) : (
                  Object.entries(ventasAbanicoPorSede).map(([nombreSede, productosObj]) => {
                    const abierto = !!acordeonesVentasAbanico[nombreSede];
                    const totalUnidadesSede = Object.values(productosObj).reduce((acc: number, val: any) => acc + (Number(val) || 0), 0);

                    return (
                      <div key={nombreSede} className="border border-[#0066b3] bg-[#0b2b48] rounded-xl overflow-hidden shadow-sm">
                        <button
                          onClick={() => setAcordeonesVentasAbanico(prev => ({ ...prev, [nombreSede]: !abierto }))}
                          className="w-full p-3 flex justify-between items-center text-xs font-bold text-white uppercase cursor-pointer"
                        >
                          <span className="flex items-center gap-2">
                            <span>{abierto ? '👁️‍🗨️' : '👁️'}</span> 📍 {nombreSede}
                          </span>
                          <span className="text-[10px] bg-cyan-950 text-cyan-300 px-2.5 py-0.5 rounded-full border border-cyan-500/50">
                            Total Unidades: {totalUnidadesSede}
                          </span>
                        </button>

                        {abierto && (
                          <div className="p-3 pt-0 bg-[#031d35] text-xs space-y-1.5 border-t border-[#0066b3]/30">
                            <div className="grid grid-cols-2 font-black text-[10px] text-cyan-300 border-b border-[#0066b3]/40 pb-1 mt-2">
                              <span>PRODUCTO</span>
                              <span className="text-right">CANTIDAD VENDIDA</span>
                            </div>
                            <div className="space-y-1 pt-1 max-h-48 overflow-y-auto pr-1">
                              {Object.entries(productosObj).map(([prod, cant]: [string, any], idx) => (
                                <div key={idx} className="grid grid-cols-2 items-center text-[11px] border-b border-[#0066b3]/20 py-1 text-white">
                                  <span className="truncate pr-1">{prod}</span>
                                  <span className="text-right font-bold text-emerald-300">x{cant}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>

          {/* MÓDULO 7: INTELIGENCIA DE NEGOCIO AMPLIADA (30 DÍAS) Y COMPARATIVO POR SEDE */}
          <div className="border border-[#0066b3] bg-[#0b2b48] rounded-2xl overflow-hidden shadow-lg">
            <button
              onClick={() => toggleModulo('bi')}
              className="w-full p-4 flex justify-between items-center text-xs font-black uppercase text-amber-300 bg-[#0b2b48] cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <span>{moduloAbierto === 'bi' ? '👁️‍🗨️' : '👁️'}</span> 🧠 7. INTELIGENCIA DE NEGOCIO (30 DÍAS)
              </span>
              <span className="bg-[#031d35] text-amber-300 font-bold text-[10px] px-2 py-0.5 rounded border border-[#0066b3]">
                Analítica
              </span>
            </button>

            {moduloAbierto === 'bi' && (
              <div className="p-3 space-y-3 border-t border-[#0066b3]/30 bg-[#031d35]/60 text-xs">

                <div className="grid grid-cols-2 gap-2">
                  <div className="bg-[#0b2b48] border border-[#0066b3] p-2.5 rounded-xl space-y-1">
                    <span className="text-[9px] text-sky-300 font-extrabold uppercase block">📦 Unidades Vendidas</span>
                    <p className="text-sm font-black text-emerald-400">{datosBIAmpliados.totalUnidades30Dias} unids</p>
                    <span className="text-[9px] text-sky-200 block">En {datosBIAmpliados.diasConVentasCount} días con ventas</span>
                  </div>

                  <div className="bg-[#0b2b48] border border-[#0066b3] p-2.5 rounded-xl space-y-1">
                    <span className="text-[9px] text-sky-300 font-extrabold uppercase block">📈 Promedio Diario</span>
                    <p className="text-sm font-black text-amber-300">~{datosBIAmpliados.promedioDiarioUnidades} unids/día</p>
                    <span className="text-[9px] text-sky-200 block">Rendimiento constante</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="bg-[#0b2b48] border border-emerald-500/40 p-2.5 rounded-xl space-y-1">
                    <span className="text-[9px] text-emerald-300 font-extrabold uppercase block">📅 Mejor Día de Ventas</span>
                    <p className="text-xs font-black text-white">{datosBIAmpliados.mejorDia[0]}</p>
                    <span className="text-[9px] bg-emerald-950 text-emerald-300 px-1.5 py-0.5 rounded font-bold">
                      {datosBIAmpliados.mejorDia[1]} unids
                    </span>
                  </div>

                  <div className="bg-[#0b2b48] border border-fuchsia-500/40 p-2.5 rounded-xl space-y-1">
                    <span className="text-[9px] text-fuchsia-300 font-extrabold uppercase block">🏷️ Categoría Más Vendida</span>
                    <p className="text-xs font-black text-white">{datosBIAmpliados.categoriaMasPopular[0]}</p>
                    <span className="text-[9px] bg-fuchsia-950 text-fuchsia-300 px-1.5 py-0.5 rounded font-bold">
                      {datosBIAmpliados.categoriaMasPopular[1]} unids
                    </span>
                  </div>
                </div>

                <div className="bg-[#0b2b48] border border-amber-500/50 p-3 rounded-xl space-y-2">
                  <span className="text-[10px] font-black text-amber-300 uppercase block border-b border-amber-500/30 pb-1">
                    🏢 COMPARATIVO DE RENDIMIENTO POR SEDE
                  </span>

                  <div className="space-y-2 pt-1">
                    {datosBIAmpliados.comparativoSedes.length === 0 ? (
                      <p className="text-center text-xs text-sky-300 py-2">Sin datos suficientes para comparar sedes.</p>
                    ) : (
                      datosBIAmpliados.comparativoSedes.map((item) => {
                        const estaAbierto = !!subAcordeonesBISedes[item.nombreSede];

                        return (
                          <div key={item.nombreSede} className="border border-[#0066b3] bg-[#031d35] rounded-xl overflow-hidden">
                            <button
                              onClick={() => setSubAcordeonesBISedes(prev => ({ ...prev, [item.nombreSede]: !estaAbierto }))}
                              className="w-full p-2.5 flex justify-between items-center text-xs font-black uppercase text-white bg-[#031d35] cursor-pointer"
                            >
                              <span className="flex items-center gap-2">
                                <span>{estaAbierto ? '👁️‍🗨️' : '👁️'}</span> 📍 {item.nombreSede}
                              </span>
                              <div className="flex items-center gap-1.5">
                                <span className="text-emerald-400 font-bold">{item.totalUnidades} unids</span>
                                <span className="text-[9px] bg-amber-950 text-amber-300 px-1.5 py-0.5 rounded border border-amber-500/30 font-bold">
                                  {item.porcentajeParticipacion}%
                                </span>
                              </div>
                            </button>

                            {estaAbierto && (
                              <div className="p-2.5 bg-[#0b2b48] border-t border-[#0066b3]/30 space-y-1.5 text-[11px]">
                                <div className="flex justify-between items-center">
                                  <span className="text-sky-300 font-bold">🔥 Más Vendido:</span>
                                  <span className="text-white font-bold">{String(item.masVendido[0])} <b className="text-emerald-400">(x{String(item.masVendido[1])})</b></span>
                                </div>
                                <div className="flex justify-between items-center">
                                  <span className="text-sky-300 font-bold">❄️ Menos Vendido:</span>
                                  <span className="text-white font-bold">{String(item.menosVendido[0])} <b className="text-rose-300">(x{String(item.menosVendido[1])})</b></span>
                                </div>
                                <div className="flex justify-between items-center">
                                  <span className="text-sky-300 font-bold">🏷️ Categoría Fuerte:</span>
                                  <span className="text-fuchsia-300 font-bold">{String(item.catLider[0])}</span>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                <div className="bg-[#0b2b48] border border-emerald-500/50 p-3 rounded-xl space-y-2">
                  <span className="text-[10px] font-black text-emerald-300 uppercase block border-b border-emerald-500/30 pb-1">
                    🔥 TOP 5 PRODUCTOS MÁS VENDIDOS (GLOBAL)
                  </span>
                  <div className="space-y-1 divide-y divide-[#0066b3]/20">
                    {datosBIAmpliados.top5MasVendidos.map(([pNombre, pCant], idx) => (
                      <div key={idx} className="flex justify-between items-center py-1 text-[11px] text-white">
                        <span>{idx + 1}. {pNombre}</span>
                        <span className="font-black text-emerald-400">x{pCant}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-[#0b2b48] border border-rose-500/50 p-3 rounded-xl space-y-2">
                  <span className="text-[10px] font-black text-rose-300 uppercase block border-b border-rose-500/30 pb-1">
                    ❄️ TOP 5 PRODUCTOS MENOS VENDIDOS (GLOBAL)
                  </span>
                  <div className="space-y-1 divide-y divide-[#0066b3]/20">
                    {datosBIAmpliados.top5MenosVendidos.map(([pNombre, pCant], idx) => (
                      <div key={idx} className="flex justify-between items-center py-1 text-[11px] text-white">
                        <span>• {pNombre}</span>
                        <span className="font-black text-rose-300">x{pCant}</span>
                      </div>
                    ))}
                  </div>
                </div>

              </div>
            )}
          </div>

          {/* MÓDULO 8: RAPPI (TABLA CAJA) */}
          <div className="border border-[#0066b3] bg-[#0b2b48] rounded-2xl overflow-hidden shadow-lg">
            <button
              onClick={() => toggleModulo('rappi')}
              className="w-full p-4 flex justify-between items-center text-xs font-black uppercase text-orange-300 bg-[#0b2b48] cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <span>{moduloAbierto === 'rappi' ? '👁️‍🗨️' : '👁️'}</span> 🛵 8. RAPPI (COLUMNA RAPPI - TABLA CAJA)
              </span>
              <span className="bg-[#031d35] text-orange-300 font-bold text-[10px] px-2 py-0.5 rounded border border-[#0066b3]">
                Total: ${rappiYDescuentosData.totalRappiGlobal.toLocaleString()}
              </span>
            </button>

            {moduloAbierto === 'rappi' && (
              <div className="p-3 space-y-3 border-t border-[#0066b3]/30 bg-[#031d35]/60">
                <div className="bg-[#0b2b48] border border-orange-500/50 p-3 rounded-xl space-y-1">
                  <span className="text-[10px] text-orange-300 font-black uppercase block">🛵 Total Rappi Recaudado</span>
                  <p className="text-sm font-black text-white">${rappiYDescuentosData.totalRappiGlobal.toLocaleString()}</p>
                </div>
              </div>
            )}
          </div>

          {/* MÓDULO 9: COMPARATIVO MÉTODOS DE PAGO */}
          <div className="border border-[#0066b3] bg-[#0b2b48] rounded-2xl overflow-hidden shadow-lg">
            <button
              onClick={() => toggleModulo('pagos')}
              className="w-full p-4 flex justify-between items-center text-xs font-black uppercase text-emerald-300 bg-[#0b2b48] cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <span>{moduloAbierto === 'pagos' ? '👁️‍🗨️' : '👁️'}</span> 💳 9. COMPARATIVO DE MÉTODOS DE PAGO
              </span>
              <span className="bg-[#031d35] text-emerald-300 font-bold text-[10px] px-2 py-0.5 rounded border border-[#0066b3]">
                Total: ${comparativoMetodosPago.totalGeneralPagos.toLocaleString()}
              </span>
            </button>

            {moduloAbierto === 'pagos' && (
              <div className="p-3 space-y-3 border-t border-[#0066b3]/30 bg-[#031d35]/60 text-xs">
                <div className="bg-[#0b2b48] border border-emerald-500/50 p-3 rounded-xl space-y-3">
                  <div className="grid grid-cols-3 gap-1.5 text-center">
                    <div className="bg-[#031d35] p-2 rounded-xl border border-emerald-500/30">
                      <span className="block text-[9px] text-emerald-400 font-bold uppercase">💵 Efectivo</span>
                      <span className="text-xs font-black text-white">${comparativoMetodosPago.efectivoTotal.toLocaleString()}</span>
                    </div>

                    <div className="bg-[#031d35] p-2 rounded-xl border border-sky-500/30">
                      <span className="block text-[9px] text-sky-300 font-bold uppercase">📲 Nequi</span>
                      <span className="text-xs font-black text-white">${comparativoMetodosPago.nequiTotal.toLocaleString()}</span>
                    </div>

                    <div className="bg-[#031d35] p-2 rounded-xl border border-rose-500/30">
                      <span className="block text-[9px] text-rose-300 font-bold uppercase">💳 Daviplata</span>
                      <span className="text-xs font-black text-white">${comparativoMetodosPago.daviplataTotal.toLocaleString()}</span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* MÓDULO 10: GESTIÓN DEL SISTEMA */}
          <div className="border-2 border-fuchsia-500/80 bg-[#0b2b48] rounded-2xl overflow-hidden shadow-xl">
            <button onClick={() => toggleModulo('gestion_sistema')} className="w-full p-4 flex justify-between items-center text-xs font-black uppercase text-fuchsia-300 bg-[#0b2b48] cursor-pointer">
              <span className="flex items-center gap-2">
                <span>{moduloAbierto === 'gestion_sistema' ? '👁️‍🗨️' : '👁️'}</span> ⚙️ 10. GESTIÓN DEL SISTEMA
              </span>
              <span className="bg-fuchsia-950/80 text-fuchsia-300 font-bold text-[10px] px-2 py-0.5 rounded border border-fuchsia-500/50">Sedes, Usuarios y Precios</span>
            </button>

            {moduloAbierto === 'gestion_sistema' && (
              <div className="p-3 pt-0 space-y-3 border-t border-fuchsia-500/30 bg-[#031d35]/70">
                <div className="grid grid-cols-3 gap-1.5 pt-3">
                  <button onClick={() => setSubPestanaGestion('productos_venta')} className={`py-2 px-1 rounded-xl font-extrabold text-[10px] uppercase border cursor-pointer ${subPestanaGestion === 'productos_venta' ? 'bg-fuchsia-700 border-fuchsia-400 text-white' : 'bg-[#0b2b48] border-[#0066b3] text-sky-300'}`}>🏷️ Productos</button>
                  <button onClick={() => setSubPestanaGestion('usuarios')} className={`py-2 px-1 rounded-xl font-extrabold text-[10px] uppercase border cursor-pointer ${subPestanaGestion === 'usuarios' ? 'bg-fuchsia-700 border-fuchsia-400 text-white' : 'bg-[#0b2b48] border-[#0066b3] text-sky-300'}`}>👤 Usuarios</button>
                  <button onClick={() => setSubPestanaGestion('sedes')} className={`py-2 px-1 rounded-xl font-extrabold text-[10px] uppercase border cursor-pointer ${subPestanaGestion === 'sedes' ? 'bg-fuchsia-700 border-fuchsia-400 text-white' : 'bg-[#0b2b48] border-[#0066b3] text-sky-300'}`}>🏢 Sedes</button>
                </div>

                {subPestanaGestion === 'productos_venta' && (
                  <div className="space-y-3 pt-1">
                    <div className="flex flex-wrap gap-1 bg-[#0b2b48] p-2 rounded-xl border border-[#0066b3] justify-between items-center">
                      <div className="flex gap-1 overflow-x-auto">
                        {sedesBD.map(s => (
                          <button
                            key={s.id}
                            onClick={() => setSedeSeleccionadaId(s.id)}
                            className={`px-2.5 py-1 rounded text-[10px] font-bold cursor-pointer transition-all ${
                              sedeSeleccionadaId === s.id ? 'bg-[#0078d4] text-white shadow' : 'bg-[#031d35] text-sky-300'
                            }`}
                          >
                            {s.nombre}
                          </button>
                        ))}
                      </div>
                      <button
                        onClick={() => {
                          setModoCreacionProducto('existente');
                          setProductoExistenteSeleccionado(null);
                          setBusquedaProductoExistente('');
                          setFiltroCatProductoExistente('TODAS');
                          setNuevoProdVentaNombre('');
                          setNuevoProdVentaPrecio('');
                          setNuevoProdVentaCategoria(categoriasDisponibles[0] || 'bebidas');
                          setUsarNuevaCategoria(false);
                          setNuevaCategoriaTexto('');
                          setNuevoProdCuentaInventario(false);
                          setNuevoProdTipoInventario('empaque');
                          setNuevoProdNombreInventario('');
                          setNuevoProdInventarioEditadoManual(false);
                          setNuevoProdStockInicial('0');
                          setMostrarModalNuevoProdVenta(true);
                        }}
                        className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[9px] px-2 py-1 rounded uppercase cursor-pointer"
                      >
                        ➕ Crear
                      </button>
                    </div>

                    {cargandoModulo10 ? (
                      <div className="text-center py-6 text-xs text-sky-200 font-bold">Cargando productos de la sede...</div>
                    ) : listaProductosVenta.length === 0 ? (
                      <div className="text-center py-6 text-xs text-amber-300 font-semibold bg-[#0b2b48] rounded-xl border border-[#0066b3]">
                        No se encontraron productos registrados en la tabla 'productos_para_venta' para esta sede.
                      </div>
                    ) : (
                      <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                        {[...listaProductosVenta]
                          .sort((a, b) => String(a.nombre || a.producto || '').localeCompare(String(b.nombre || b.producto || ''), 'es', { sensitivity: 'base' }))
                          .map((p) => {
                            const idProd = p.id;
                            const nombreProd = p.nombre || p.producto || `Producto #${idProd}`;
                            const precioActual = p.precio !== undefined && p.precio !== null ? p.precio : (p.precio_venta ?? 0);
                            const estadoActivo = p.activo !== false;
                            const estaEditado = preciosEditados[idProd] !== undefined;

                            return (
                              <div key={idProd} className="bg-[#0b2b48] p-2.5 rounded-xl border border-[#0066b3] space-y-2 text-xs">
                                <div className="flex justify-between items-center">
                                  <div>
                                    <span className="font-bold text-white block">{nombreProd}</span>
                                    <span className="text-[10px] text-sky-300 uppercase font-semibold">
                                      Cat: {p.categoria || 'general'}
                                      {p.empaque_id ? ` • Empaque #${p.empaque_id}` : ''}
                                    </span>
                                  </div>
                                  <button
                                    onClick={() => toggleEstadoProducto(idProd, estadoActivo)}
                                    className={`text-[9px] px-2.5 py-1 rounded-lg font-black uppercase border cursor-pointer transition-colors ${
                                      estadoActivo
                                        ? 'bg-emerald-950 text-emerald-300 border-emerald-500/60 hover:bg-emerald-900'
                                        : 'bg-rose-950 text-rose-300 border-rose-500/60 hover:bg-rose-900'
                                    }`}
                                  >
                                    {estadoActivo ? '✓ Activo' : '✕ Inactivo (False)'}
                                  </button>
                                </div>
                                <div className="flex gap-2 items-center bg-[#031d35] p-2 rounded-lg border border-[#0066b3]/50">
                                  <span className="text-[11px] text-sky-300 font-bold">Precio ($):</span>
                                  <input
                                    type="text"
                                    inputMode="numeric"
                                    value={preciosEditados[idProd] !== undefined ? preciosEditados[idProd] : String(precioActual)}
                                    onChange={(e) => {
                                      const soloNumeros = e.target.value.replace(/\D/g, '');
                                      setPreciosEditados({ ...preciosEditados, [idProd]: soloNumeros });
                                    }}
                                    className="w-28 bg-[#0b2b48] border border-[#00a4ef] text-emerald-300 font-black text-center rounded p-1 text-xs outline-none"
                                  />
                                  {estaEditado && (
                                    <button onClick={() => guardarPrecioProducto(idProd)} className="bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-black px-2 py-1 rounded cursor-pointer">
                                      💾 Guardar
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                      </div>
                    )}
                  </div>
                )}

                {subPestanaGestion === 'usuarios' && (
                  <div className="space-y-3 pt-1">
                    <div className="flex justify-between items-center bg-[#0b2b48] p-2 rounded-xl border border-[#0066b3]">
                      <span className="text-xs font-bold text-sky-200 uppercase">Usuarios del Sistema</span>
                      <button onClick={() => setMostrarModalNuevoUsuario(true)} className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[10px] px-2.5 py-1 rounded-lg uppercase cursor-pointer">➕ Crear Usuario</button>
                    </div>

                    {cargandoModulo10 ? (
                      <div className="text-center py-6 text-xs text-sky-200 font-bold">Cargando usuarios...</div>
                    ) : (
                      <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                        {[...listaUsuariosGestion]
                          .sort((a, b) => String(a.nombre_completo || '').localeCompare(String(b.nombre_completo || ''), 'es', { sensitivity: 'base' }))
                          .map((u) => {
                            const pinEditado = pinesEditados[u.id] !== undefined;
                            const estadoUsuarioActivo = u.activo !== false;

                            return (
                              <div key={u.id} className="bg-[#0b2b48] p-2.5 rounded-xl border border-[#0066b3] space-y-2 text-xs">
                                <div className="flex justify-between items-center">
                                  <div>
                                    <span className="font-bold text-white block">{u.nombre_completo}</span>
                                    <span className="text-[10px] text-sky-300">Rol: <b className="text-amber-300 uppercase">{u.tipo_usuario || 'operador'}</b></span>
                                  </div>
                                  <button
                                    onClick={() => toggleEstadoUsuario(u.id, estadoUsuarioActivo)}
                                    className={`text-[9px] px-2.5 py-1 rounded-lg font-black uppercase border cursor-pointer transition-colors ${
                                      estadoUsuarioActivo
                                        ? 'bg-emerald-950 text-emerald-300 border-emerald-500/60 hover:bg-emerald-900'
                                        : 'bg-rose-950 text-rose-300 border-rose-500/60 hover:bg-rose-900'
                                    }`}
                                  >
                                    {estadoUsuarioActivo ? '✓ Activo' : '✕ Inactivo (False)'}
                                  </button>
                                </div>

                                <div className="flex gap-2 items-center bg-[#031d35] p-2 rounded-lg border border-[#0066b3]/50">
                                  <span className="text-[11px] text-sky-300 font-bold">PIN / Clave:</span>
                                  <input
                                    type="text"
                                    value={pinesEditados[u.id] !== undefined ? pinesEditados[u.id] : u.codigo_acceso}
                                    onChange={(e) => setPinesEditados({ ...pinesEditados, [u.id]: e.target.value })}
                                    className="w-24 bg-[#0b2b48] border border-[#00a4ef] text-emerald-300 font-black text-center rounded p-1 text-xs outline-none"
                                  />
                                  {pinEditado && (
                                    <button onClick={() => guardarPinUsuario(u.id)} className="bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-black px-2 py-1 rounded cursor-pointer">
                                      🔑 Asignar Clave
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                      </div>
                    )}
                  </div>
                )}

                {subPestanaGestion === 'sedes' && (
                  <div className="space-y-3 pt-1">
                    <div className="flex justify-between items-center bg-[#0b2b48] p-2.5 rounded-xl border border-[#0066b3]">
                      <div>
                        <span className="text-xs font-bold text-sky-200 uppercase block">Sedes del Sistema</span>
                        <span className="text-[10px] text-sky-300">Crea o activa/inactiva sedes</span>
                      </div>
                      <button
                        onClick={() => {
                          setNuevaSedeNombre('');
                          setMostrarModalNuevaSede(true);
                        }}
                        className="bg-emerald-600 hover:bg-emerald-500 text-white font-black text-[10px] px-2.5 py-1.5 rounded-lg uppercase cursor-pointer shadow"
                      >
                        ➕ Crear Sede
                      </button>
                    </div>

                    {cargandoModulo10 ? (
                      <div className="text-center py-6 text-xs text-sky-200 font-bold">Cargando sedes...</div>
                    ) : (
                      <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                        {sedesBD.map((s) => {
                          const sedeActiva = s.activo !== false;

                          return (
                            <div
                              key={s.id}
                              className="bg-[#0b2b48] p-2.5 rounded-xl border border-[#0066b3] flex justify-between items-center gap-2 text-xs"
                            >
                              <div className="min-w-0">
                                <span className="font-black text-amber-300 uppercase block truncate">📍 {s.nombre}</span>
                                <span className="text-[10px] text-emerald-300 font-semibold">
                                  ID Sede: #{s.id} • Código: {s.codigo || '---'}
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  onClick={() => {
                                    setSedeSeleccionadaId(s.id);
                                    setSubPestanaGestion('productos_venta');
                                  }}
                                  className="bg-[#0078d4] hover:bg-[#0066b3] text-white font-bold text-[10px] px-2 py-1.5 rounded-lg uppercase cursor-pointer"
                                >
                                  🏷️ Productos
                                </button>
                                <button
                                  onClick={() => toggleEstadoSede(s.id, sedeActiva)}
                                  className={`text-[9px] px-2.5 py-1.5 rounded-lg font-black uppercase border cursor-pointer transition-colors ${
                                    sedeActiva
                                      ? 'bg-emerald-950 text-emerald-300 border-emerald-500/60 hover:bg-emerald-900'
                                      : 'bg-rose-950 text-rose-300 border-rose-500/60 hover:bg-rose-900'
                                  }`}
                                >
                                  {sedeActiva ? '✓ Activo' : '✕ Inactivo (False)'}
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

        </div>
      )}

      {/* MODAL CREAR USUARIO */}
      {mostrarModalNuevoUsuario && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50 font-sans">
          <div className="bg-[#0b2b48] border-2 border-fuchsia-400 rounded-2xl p-5 max-w-sm w-full space-y-4 shadow-2xl">
            <div className="flex justify-between items-center border-b border-[#0066b3] pb-2"><h3 className="text-xs font-black text-white uppercase">👤 Nuevo Usuario</h3><button onClick={() => setMostrarModalNuevoUsuario(false)} className="text-sky-300 font-bold">✕</button></div>
            <div className="space-y-3 text-xs">
              <div><label className="text-[11px] text-sky-200 font-bold block mb-1">Nombre Completo *:</label><input type="text" placeholder="Ej. Carlos Pérez" value={nuevoUsuarioNombre} onChange={(e) => setNuevoUsuarioNombre(e.target.value)} className="w-full bg-[#031d35] border border-[#0066b3] text-white p-2 rounded-xl outline-none" /></div>
              <div><label className="text-[11px] text-sky-200 font-bold block mb-1">Código / PIN *:</label><input type="text" placeholder="Ej. 1234" value={nuevoUsuarioCodigo} onChange={(e) => setNuevoUsuarioCodigo(e.target.value)} className="w-full bg-[#031d35] border border-[#0066b3] text-white p-2 rounded-xl outline-none" /></div>
              <div><label className="text-[11px] text-sky-200 font-bold block mb-1">Rol *:</label><select value={nuevoUsuarioRol} onChange={(e) => setNuevoUsuarioRol(e.target.value)} className="w-full bg-[#031d35] border border-[#0066b3] text-white p-2 rounded-xl outline-none uppercase font-bold"><option value="operador">Operador</option><option value="productor">Productor</option><option value="ingeniera">Ingeniera</option><option value="administrador">Administrador</option></select></div>
            </div>
            <div className="flex gap-2 pt-2"><button onClick={() => setMostrarModalNuevoUsuario(false)} className="w-1/2 bg-[#031d35] text-sky-200 font-bold py-2 rounded-xl text-xs uppercase border border-[#0066b3]">Cancelar</button><button onClick={crearUsuarioBD} className="w-1/2 bg-emerald-600 hover:bg-emerald-500 text-white font-black py-2 rounded-xl text-xs uppercase shadow">Guardar</button></div>
          </div>
        </div>
      )}

      {/* MODAL CREAR PRODUCTO */}
      {mostrarModalNuevoProdVenta && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50 font-sans">
          <div className="bg-[#0b2b48] border-2 border-fuchsia-400 rounded-2xl p-5 max-w-sm w-full space-y-4 shadow-2xl max-h-[92vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-[#0066b3] pb-2">
              <h3 className="text-xs font-black text-white uppercase">
                ➕ Agregar Producto a {sedeSeleccionadaId !== null ? getNombreSede(sedeSeleccionadaId) : 'Sede'}
              </h3>
              <button onClick={() => setMostrarModalNuevoProdVenta(false)} className="text-sky-300 font-bold cursor-pointer">✕</button>
            </div>

            {/* SELECTOR DE ORIGEN: EXISTENTE VS NUEVO */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setModoCreacionProducto('existente');
                  setProductoExistenteSeleccionado(null);
                  setNuevoProdVentaNombre('');
                  setNuevoProdVentaPrecio('');
                  setUsarNuevaCategoria(false);
                }}
                className={`py-2.5 px-2 rounded-xl font-black text-[11px] uppercase border cursor-pointer transition-all ${
                  modoCreacionProducto === 'existente'
                    ? 'bg-[#0078d4] border-sky-300 text-white shadow'
                    : 'bg-[#031d35] border-[#0066b3] text-sky-300'
                }`}
              >
                📋 Producto Existente
              </button>
              <button
                type="button"
                onClick={() => {
                  setModoCreacionProducto('nuevo');
                  setProductoExistenteSeleccionado(null);
                  setNuevoProdVentaNombre('');
                  setNuevoProdVentaPrecio('');
                }}
                className={`py-2.5 px-2 rounded-xl font-black text-[11px] uppercase border cursor-pointer transition-all ${
                  modoCreacionProducto === 'nuevo'
                    ? 'bg-fuchsia-700 border-fuchsia-300 text-white shadow'
                    : 'bg-[#031d35] border-[#0066b3] text-sky-300'
                }`}
              >
                ✨ Producto Nuevo
              </button>
            </div>

            <div className="space-y-3 text-xs">
              {modoCreacionProducto === 'existente' ? (
                <div className="space-y-2 bg-[#031d35] border border-[#0066b3] p-2.5 rounded-xl">
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] text-sky-300 font-extrabold uppercase">
                      Productos de Venta ({productosExistentesFiltrados.length}):
                    </span>
                    {nuevoProdVentaNombre && (
                      <span className="text-[10px] text-emerald-300 font-black truncate max-w-[140px]">
                        ✓ {nuevoProdVentaNombre}
                      </span>
                    )}
                  </div>

                  {/* FILTRO RÁPIDO POR CATEGORÍA DE PRODUCTOS_PARA_VENTA */}
                  <div className="flex gap-1 overflow-x-auto pb-1">
                    <button
                      type="button"
                      onClick={() => setFiltroCatProductoExistente('TODAS')}
                      className={`px-2 py-1 rounded text-[9px] font-black uppercase cursor-pointer shrink-0 ${
                        filtroCatProductoExistente === 'TODAS'
                          ? 'bg-amber-600 text-white'
                          : 'bg-[#0b2b48] text-sky-300 border border-[#0066b3]'
                      }`}
                    >
                      Todos
                    </button>
                    {categoriasDisponibles.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setFiltroCatProductoExistente(cat)}
                        className={`px-2 py-1 rounded text-[9px] font-black uppercase cursor-pointer shrink-0 ${
                          filtroCatProductoExistente.toLowerCase() === cat.toLowerCase()
                            ? 'bg-amber-600 text-white'
                            : 'bg-[#0b2b48] text-sky-300 border border-[#0066b3]'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>

                  {/* BUSCADOR DE PRODUCTOS EXISTENTES */}
                  <input
                    type="text"
                    placeholder="🔍 Buscar en productos para venta..."
                    value={busquedaProductoExistente}
                    onChange={(e) => setBusquedaProductoExistente(e.target.value)}
                    className="w-full bg-[#0b2b48] border border-[#0066b3] text-white px-2.5 py-1.5 rounded-lg outline-none text-xs"
                  />

                  {/* LISTA TÁCTIL DE PRODUCTOS_PARA_VENTA */}
                  <div className="max-h-44 overflow-y-auto space-y-1 pr-1">
                    {productosExistentesFiltrados.length === 0 ? (
                      <p className="text-center text-[11px] text-sky-300 py-3">
                        No hay coincidencias en productos para venta.
                      </p>
                    ) : (
                      productosExistentesFiltrados.map((item) => {
                        const seleccionado =
                          nuevoProdVentaNombre.trim().toLowerCase() === item.nombre.toLowerCase();

                        return (
                          <button
                            key={item.nombre}
                            type="button"
                            disabled={item.yaEnSedeActual}
                            onClick={() => {
                              setProductoExistenteSeleccionado(item);
                              setNuevoProdVentaNombre(item.nombre);
                              setNuevoProdVentaPrecio(item.precio);
                              setNuevoProdVentaCategoria(item.categoria);
                              setUsarNuevaCategoria(false);
                              if (!nuevoProdInventarioEditadoManual) {
                                setNuevoProdNombreInventario(item.nombre);
                              }
                            }}
                            className={`w-full text-left px-2.5 py-2 rounded-lg border flex justify-between items-center gap-2 transition-all ${
                              item.yaEnSedeActual
                                ? 'bg-[#0b2b48]/40 border-[#0066b3]/30 text-sky-400/50 cursor-not-allowed'
                                : seleccionado
                                ? 'bg-emerald-700/80 border-emerald-300 text-white font-black shadow cursor-pointer'
                                : 'bg-[#0b2b48] hover:bg-[#003d6d] border-[#0066b3] text-white cursor-pointer'
                            }`}
                          >
                            <div className="min-w-0">
                              <span className="block truncate text-xs font-bold">{item.nombre}</span>
                              <span className="text-[9px] uppercase text-sky-300">
                                {item.categoria}
                                {item.empaque_id !== null ? ` • 📦 Empaque #${item.empaque_id}` : ''}
                              </span>
                            </div>
                            <div className="shrink-0 text-right">
                              {item.yaEnSedeActual ? (
                                <span className="text-[9px] bg-sky-950 text-sky-300 px-1.5 py-0.5 rounded font-bold">
                                  ✓ Ya en sede
                                </span>
                              ) : (
                                <span className="text-[11px] text-emerald-300 font-black">
                                  ${Number(item.precio).toLocaleString()}
                                </span>
                              )}
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>

                  {productoExistenteSeleccionado && (
                    <div className="bg-emerald-950/70 border border-emerald-500/50 rounded-lg p-2 text-[10px] text-emerald-200 space-y-0.5">
                      <span className="font-black uppercase block text-emerald-300">
                        🔗 Características conservadas:
                      </span>
                      <span>
                        • Categoría: <b>{productoExistenteSeleccionado.categoria}</b> | Precio: <b>${Number(productoExistenteSeleccionado.precio).toLocaleString()}</b>
                      </span>
                      {productoExistenteSeleccionado.empaque_id !== null && (
                        <span className="block">
                          • Empaque vinculado: <b>#{productoExistenteSeleccionado.empaque_id}</b>
                        </span>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div>
                  <label className="text-[11px] text-sky-200 font-bold block mb-1">Nombre del Producto Nuevo *:</label>
                  <input
                    type="text"
                    placeholder="Ej. Malteada de Fresa"
                    value={nuevoProdVentaNombre}
                    onChange={(e) => {
                      const val = e.target.value;
                      setNuevoProdVentaNombre(val);
                      if (!nuevoProdInventarioEditadoManual) {
                        setNuevoProdNombreInventario(val);
                      }
                    }}
                    className="w-full bg-[#031d35] border border-[#0066b3] text-white p-2 rounded-xl outline-none"
                  />
                </div>
              )}

              <div>
                <label className="text-[11px] text-sky-200 font-bold block mb-1">Precio ($) *:</label>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="12000"
                  value={nuevoProdVentaPrecio}
                  onChange={(e) => {
                    const soloNumeros = e.target.value.replace(/\D/g, '');
                    setNuevoProdVentaPrecio(soloNumeros === '' ? '' : Number(soloNumeros));
                  }}
                  className="w-full bg-[#031d35] border border-[#0066b3] text-white p-2 rounded-xl outline-none font-bold text-emerald-300"
                />
              </div>

              <div>
                <label className="text-[11px] text-sky-200 font-bold block mb-1">Categoría *:</label>
                {!usarNuevaCategoria ? (
                  <select
                    value={nuevoProdVentaCategoria || categoriasDisponibles[0] || 'bebidas'}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === '__NUEVA__') {
                        setUsarNuevaCategoria(true);
                        setNuevaCategoriaTexto('');
                      } else {
                        setNuevoProdVentaCategoria(val);
                        if (val.toLowerCase().includes('paleta')) {
                          setNuevoProdTipoInventario('paleta');
                        } else {
                          setNuevoProdTipoInventario('empaque');
                        }
                      }
                    }}
                    className="w-full bg-[#031d35] border border-[#0066b3] text-white p-2 rounded-xl outline-none font-bold"
                  >
                    {categoriasDisponibles.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                    {modoCreacionProducto === 'nuevo' && (
                      <option value="__NUEVA__">+ Nueva categoría...</option>
                    )}
                  </select>
                ) : (
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      placeholder="Ej. granizados"
                      value={nuevaCategoriaTexto}
                      onChange={(e) => setNuevaCategoriaTexto(e.target.value)}
                      className="w-full bg-[#031d35] border border-[#0066b3] text-white p-2 rounded-xl outline-none font-bold"
                    />
                    <button
                      type="button"
                      onClick={() => setUsarNuevaCategoria(false)}
                      className="bg-[#031d35] border border-[#0066b3] px-2.5 rounded-xl text-sky-300 font-bold cursor-pointer"
                    >
                      Lista
                    </button>
                  </div>
                )}
              </div>

              {/* PREGUNTA INVENTARIO DIARIO */}
              <div className="pt-1 space-y-2">
                <label className="text-[11px] text-amber-300 font-extrabold block">
                  📋 ¿Se cuenta en el inventario diario? *:
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setNuevoProdCuentaInventario(false)}
                    className={`py-2.5 rounded-xl font-black text-[11px] uppercase border cursor-pointer transition-all ${
                      !nuevoProdCuentaInventario
                        ? 'bg-rose-700 border-rose-400 text-white shadow'
                        : 'bg-[#031d35] border-[#0066b3] text-sky-300'
                    }`}
                  >
                    ✕ No
                  </button>
                  <button
                    type="button"
                    onClick={() => setNuevoProdCuentaInventario(true)}
                    className={`py-2.5 rounded-xl font-black text-[11px] uppercase border cursor-pointer transition-all ${
                      nuevoProdCuentaInventario
                        ? 'bg-emerald-600 border-emerald-300 text-white shadow'
                        : 'bg-[#031d35] border-[#0066b3] text-sky-300'
                    }`}
                  >
                    ✓ Sí, Contar Diario
                  </button>
                </div>

                {nuevoProdCuentaInventario && (
                  <div className="bg-[#031d35] border border-emerald-500/60 rounded-xl p-3 space-y-2.5 mt-2">
                    <div>
                      <span className="text-[10px] text-sky-300 font-bold uppercase block mb-1">
                        Tipo en inventario:
                      </span>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => setNuevoProdTipoInventario('empaque')}
                          className={`py-2 rounded-lg font-extrabold text-[10px] uppercase border cursor-pointer ${
                            nuevoProdTipoInventario === 'empaque'
                              ? 'bg-[#0078d4] border-sky-300 text-white'
                              : 'bg-[#0b2b48] border-[#0066b3] text-sky-300'
                          }`}
                        >
                          📦 Empaque / Insumo
                        </button>
                        <button
                          type="button"
                          onClick={() => setNuevoProdTipoInventario('paleta')}
                          className={`py-2 rounded-lg font-extrabold text-[10px] uppercase border cursor-pointer ${
                            nuevoProdTipoInventario === 'paleta'
                              ? 'bg-[#0078d4] border-sky-300 text-white'
                              : 'bg-[#0b2b48] border-[#0066b3] text-sky-300'
                          }`}
                        >
                          🍦 Paleta
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="text-[10px] text-sky-300 font-bold uppercase block mb-1">
                        Nombre en conteo diario (ej. Vaso Malteada):
                      </label>
                      <input
                        type="text"
                        placeholder="Ej. Vaso Malteada"
                        value={nuevoProdNombreInventario}
                        onChange={(e) => {
                          setNuevoProdInventarioEditadoManual(true);
                          setNuevoProdNombreInventario(e.target.value);
                        }}
                        className="w-full bg-[#0b2b48] border border-[#0066b3] text-white p-2 rounded-lg outline-none text-xs font-bold"
                      />
                    </div>

                    <div>
                      <label className="text-[10px] text-sky-300 font-bold uppercase block mb-1">
                        Stock inicial en esta sede:
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        placeholder="0"
                        value={nuevoProdStockInicial}
                        onChange={(e) => {
                          const soloNumeros = e.target.value.replace(/\D/g, '');
                          setNuevoProdStockInicial(soloNumeros);
                        }}
                        className="w-full bg-[#0b2b48] border border-[#0066b3] text-emerald-300 p-2 rounded-lg outline-none text-xs font-black"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                onClick={() => setMostrarModalNuevoProdVenta(false)}
                disabled={guardandoNuevoProd}
                className="w-1/2 bg-[#031d35] text-sky-200 font-bold py-2 rounded-xl text-xs uppercase border border-[#0066b3] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                onClick={crearProductoVentaBD}
                disabled={guardandoNuevoProd}
                className="w-1/2 bg-emerald-600 hover:bg-emerald-500 text-white font-black py-2 rounded-xl text-xs uppercase shadow cursor-pointer disabled:opacity-50"
              >
                {guardandoNuevoProd ? 'Guardando...' : 'Guardar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL CREAR SEDE */}
      {mostrarModalNuevaSede && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50 font-sans">
          <div className="bg-[#0b2b48] border-2 border-fuchsia-400 rounded-2xl p-5 max-w-sm w-full space-y-4 shadow-2xl">
            <div className="flex justify-between items-center border-b border-[#0066b3] pb-2">
              <h3 className="text-xs font-black text-white uppercase">🏢 Crear Sede</h3>
              <button onClick={() => setMostrarModalNuevaSede(false)} className="text-sky-300 font-bold cursor-pointer">✕</button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="text-[11px] text-sky-200 font-bold block mb-1">Nombre *:</label>
                <input
                  type="text"
                  placeholder="Ej. Unicentro"
                  value={nuevaSedeNombre}
                  onChange={(e) => setNuevaSedeNombre(e.target.value)}
                  className="w-full bg-[#031d35] border border-[#0066b3] text-white p-2 rounded-xl outline-none"
                />
              </div>
            </div>
            <div className="flex gap-2 pt-2">
              <button
                onClick={() => setMostrarModalNuevaSede(false)}
                disabled={guardandoNuevaSede}
                className="w-1/2 bg-[#031d35] text-sky-200 font-bold py-2 rounded-xl text-xs uppercase border border-[#0066b3] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                onClick={crearSedeBD}
                disabled={guardandoNuevaSede}
                className="w-1/2 bg-emerald-600 hover:bg-emerald-500 text-white font-black py-2 rounded-xl text-xs uppercase shadow cursor-pointer disabled:opacity-50"
              >
                {guardandoNuevaSede ? 'Guardando...' : 'Guardar'}
              </button>
            </div>
          </div>
        </div>
      )}

    </main>
  );
}