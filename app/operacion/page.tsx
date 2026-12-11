'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';

type CategoriaTab = 'paletas' | 'produccion' | 'insumos';

export default function PosPage() {
  const router = useRouter();

  // Referencias para manejo de Enter en inputs de inventario y cierre
  const inputsInventarioRefs = useRef<{ [key: string]: HTMLInputElement | null }>({});
  const inputsCierreRefs = useRef<{ [key: string]: HTMLInputElement | null }>({});

  // Estados de Sesión y Navegación
  const [sesion, setSesion] = useState<any>(null);
  const [cargando, setCargando] = useState(true);
  const [sedeIdActual, setSedeIdActual] = useState<number | null>(null);
  const [nombreSedeActual, setNombreSedeActual] = useState('Cargando Sede...');
  const [moduloActivo, setModuloActivo] = useState<
    'movimientos' | 'pedidos' | 'gastos' | 'ventas' | 'nomina' | 'cierre'
  >('movimientos');

  // Estados Módulo 1: Apertura e Inventario
  const [baseCaja, setBaseCaja] = useState<string>('');
  const [baseGuardada, setBaseGuardada] = useState(false);
  const [cajaIdActual, setCajaIdActual] = useState<number | null>(null);
  const [cajaDataActual, setCajaDataActual] = useState<any>(null);
  const [aperturaRealizada, setAperturaRealizada] = useState(false);
  const [tipoMovimiento, setTipoMovimiento] = useState<string>('apertura');
  const [totalPaletasInventario, setTotalPaletasInventario] = useState<number | ''>('');
  const [cantidadesInventario, setCantidadesInventario] = useState<{ [key: string]: number | '' }>({});
  const [observacionesInventario, setObservacionesInventario] = useState('');
  const [guardandoBase, setGuardandoBase] = useState(false);
  const [guardandoMovimiento, setGuardandoMovimiento] = useState(false);
  const [empaquesBD, setEmpaquesBD] = useState<any[]>([]);

  // Estados Módulo 2: Pedidos
  const [tabPedido, setTabPedido] = useState<CategoriaTab>('paletas');
  const [busquedaInsumoPedido, setBusquedaInsumoPedido] = useState('');
  const [pedidosCategorias, setPedidosCategorias] = useState<{
    paletas: { [key: string]: number };
    produccion: { [key: string]: number };
    insumos: { [key: string]: number };
  }>({
    paletas: {},
    produccion: {},
    insumos: {},
  });
  const [observacionPedido, setObservacionPedido] = useState('');
  const [enviandoPedido, setEnviandoPedido] = useState(false);
  const [historialPedidosBD, setHistorialPedidosBD] = useState<any[]>([]);
  const [eliminandoPedido, setEliminandoPedido] = useState(false);

  // Modal Nuevo Producto
  const [mostrarModalNuevoProd, setMostrarModalNuevoProd] = useState(false);
  const [nuevoProdNombre, setNuevoProdNombre] = useState('');
  const [nuevoProdCategoria, setNuevoProdCategoria] = useState('');
  const [guardandoProducto, setGuardandoProducto] = useState(false);
  const [productosInsumosBD, setProductosInsumosBD] = useState<any[]>([]);
  const [productosVentaBD, setProductosVentaBD] = useState<any[]>([]);

  // Estados Módulo 3: Gastos
  const [descripcionGasto, setDescripcionGasto] = useState('');
  const [montoGasto, setMontoGasto] = useState('');
  const [guardandoGasto, setGuardandoGasto] = useState(false);
  const [gastosDiaBD, setGastosDiaBD] = useState<any[]>([]);

  // Estados Módulo 4: Ventas
  const [modoVentas, setModoVentas] = useState<'pregunta' | 'externo' | 'pos_propio'>('pregunta');
  const [externoEfectivo, setExternoEfectivo] = useState('');
  const [externoNequi, setExternoNequi] = useState('');
  const [externoDaviplata, setExternoDaviplata] = useState('');
  const [externoRappi, setExternoRappi] = useState('');
  const [externoOtros, setExternoOtros] = useState('');
  const [guardandoExterno, setGuardandoExterno] = useState(false);
  const [guardandoCierreVentas, setGuardandoCierreVentas] = useState(false);

  const [mesasBD, setMesasBD] = useState<any[]>([]);
  const [mesaSeleccionada, setMesaSeleccionada] = useState<number | null>(null);

  // Pasillos dinámicos
  const [pasillosBD, setPasillosBD] = useState<{ id: number; nombre: string }[]>([]);
  const [pasilloSeleccionadoId, setPasilloSeleccionadoId] = useState<number | null>(null);
  const [tipoCanalSeleccionado, setTipoCanalSeleccionado] = useState<'mesa' | 'pasillo' | 'rappi'>('mesa');

  const [carritosPorMesa, setCarritosPorMesa] = useState<{ [key: number]: any[] }>({});
  const [pagadoPorMesa, setPagadoPorMesa] = useState<{ [key: number]: number }>({});

  const [carritosPorPasillo, setCarritosPorPasillo] = useState<{ [key: number]: any[] }>({});
  const [pagadoPorPasillo, setPagadoPorPasillo] = useState<{ [key: number]: number }>({});

  const [pedidosRappi, setPedidosRappi] = useState<{ id: number; codigo: string; items: any[] }[]>([]);
  const [rappiSeleccionadoId, setRappiSeleccionadoId] = useState<number | null>(null);

  const [busquedaProductoVenta, setBusquedaProductoVenta] = useState('');
  const [categoriaVentaFiltro, setCategoriaVentaFiltro] = useState('TODAS');
  const [valorAdicionInput, setValorAdicionInput] = useState('');

  const [mostrarModalPago, setMostrarModalPago] = useState(false);
  const [descuentoVenta, setDescuentoVenta] = useState('');
  const [pagoEfectivo, setPagoEfectivo] = useState('');
  const [pagoNequi, setPagoNequi] = useState('');
  const [pagoDaviplata, setPagoDaviplata] = useState('');
  const [pagoOtros, setPagoOtros] = useState('');
  const [detalleOtro, setDetalleOtro] = useState('');
  const [guardandoVenta, setGuardandoVenta] = useState(false);

  // Modal Transferencia de Consumos (Mesas / Pasillos)
  const [mostrarModalTransferir, setMostrarModalTransferir] = useState(false);
  const [tipoDestinoTransferencia, setTipoDestinoTransferencia] = useState<'mesa' | 'pasillo'>('mesa');
  const [destinoSeleccionadoId, setDestinoSeleccionadoId] = useState<number | null>(null);

  // Modal Advertencia al Liberar Mesa o Pasillo
  const [modalLiberarInfo, setModalLiberarInfo] = useState<{
    tipo: 'mesa' | 'pasillo';
    id: number;
    nombre: string;
    saldoPendiente: number;
    cantidadProductos: number;
  } | null>(null);

  const [mostrarModalResumenCaja, setMostrarModalResumenCaja] = useState(false);
  const [mostrarModalFacturasPagas, setMostrarModalFacturasPagas] = useState(false);
  const [cargandoResumenVentas, setCargandoResumenVentas] = useState(false);
  const [ventasDiaBD, setVentasDiaBD] = useState<any[]>([]);

  // Estados Módulo 5: Nómina y Cambio de Turno
  const [tipoPersonaNomina, setTipoPersonaNomina] = useState<'operador' | 'ayudante'>('operador');
  const [ayudanteSeleccionadoId, setAyudanteSeleccionadoId] = useState<string>('');
  const [horasDiaNomina, setHorasDiaNomina] = useState('');
  const [horasNocheNomina, setHorasNocheNomina] = useState('');
  const [montoTotalNomina, setMontoTotalNomina] = useState('');
  const [guardandoNomina, setGuardandoNomina] = useState(false);
  const [nominasDiaBD, setNominasDiaBD] = useState<any[]>([]);
  const [usuariosBD, setUsuariosBD] = useState<any[]>([]);

  const [plataDejaEnCaja, setPlataDejaEnCaja] = useState('');
  const [mostrarModalCambioTurno, setMostrarModalCambioTurno] = useState(false);
  const [usuarioEntranteId, setUsuarioEntranteId] = useState('');
  const [claveUsuarioEntrante, setClaveUsuarioEntrante] = useState('');
  const [verificandoCambioTurno, setVerificandoCambioTurno] = useState(false);

  // Estados Módulo 6: Cierre
  const [totalPaletasCierre, setTotalPaletasCierre] = useState<number | ''>('');
  const [cantidadesCierre, setCantidadesCierre] = useState<{ [key: string]: number | '' }>({});
  const [dineroFisicoCierre, setDineroFisicoCierre] = useState('');
  const [observacionesCierre, setObservacionesCierre] = useState('');
  const [guardandoCierre, setGuardandoCierre] = useState(false);

  // FECHAS COLOMBIA
  const obtenerFechaHoraColombia = (): string => {
    const ahora = new Date();
    const opciones: Intl.DateTimeFormatOptions = {
      timeZone: 'America/Bogota',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    };
    const partes = new Intl.DateTimeFormat('en-CA', opciones).formatToParts(ahora);
    const p: Record<string, string> = {};
    partes.forEach(({ type, value }) => { p[type] = value; });
    return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}`;
  };

  const obtenerInicioDiaColombia = (): string => {
    const ahora = new Date();
    const opciones: Intl.DateTimeFormatOptions = {
      timeZone: 'America/Bogota',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    };
    const partes = new Intl.DateTimeFormat('en-CA', opciones).formatToParts(ahora);
    const p: Record<string, string> = {};
    partes.forEach(({ type, value }) => { p[type] = value; });
    return `${p.year}-${p.month}-${p.day}T00:00:00`;
  };

  const obtenerFinDiaColombia = (): string => {
    const ahora = new Date();
    const opciones: Intl.DateTimeFormatOptions = {
      timeZone: 'America/Bogota',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    };
    const partes = new Intl.DateTimeFormat('en-CA', opciones).formatToParts(ahora);
    const p: Record<string, string> = {};
    partes.forEach(({ type, value }) => { p[type] = value; });
    return `${p.year}-${p.month}-${p.day}T23:59:59`;
  };

  const formatearMoneda = (val: number | string) => {
    const num = Number(val);
    if (isNaN(num) || val === '') return '';
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      maximumFractionDigits: 0,
    }).format(num);
  };

  const desformatearMoneda = (val: string): string => {
    return val.replace(/\D/g, '');
  };

  // CÁLCULO DE DIFERENCIA EN EFECTIVO SEGÚN REGLAS DE CAJA
  const calcularDiferenciaCaja = (efectivoCierre: number, efectivoFisico: number) => {
    if (efectivoCierre < 0) {
      return {
        fisicoFinal: 0,
        diferencia: efectivoCierre,
      };
    }

    if (efectivoCierre === efectivoFisico) {
      return {
        fisicoFinal: efectivoFisico,
        diferencia: 0,
      };
    }

    // Si efectivoCierre > efectivoFisico -> negativo (faltante)
    // Si efectivoCierre < efectivoFisico -> positivo (sobrante)
    return {
      fisicoFinal: efectivoFisico,
      diferencia: efectivoFisico - efectivoCierre,
    };
  };

  const obtenerCantidadPlana = (val: any): number => {
    if (typeof val === 'number') return val;
    if (typeof val === 'object' && val !== null && 'cantidad' in val) {
      return Number(val.cantidad || 0);
    }
    return Number(val || 0);
  };

  const obtenerEstadoEntregado = (val: any): boolean => {
    if (typeof val === 'object' && val !== null && 'entregado' in val) {
      return Boolean(val.entregado);
    }
    return false;
  };

  const obtenerEtiquetaMediosPago = (venta: any): string => {
    const medios: string[] = [];
    if (Number(venta.pago_efectivo) > 0) medios.push('Efectivo');
    if (Number(venta.pago_nequi) > 0) medios.push('Nequi');
    if (Number(venta.pago_daviplata) > 0) medios.push('Daviplata');
    if (Number(venta.rappi) > 0) medios.push('Rappi');
    if (Number(venta.otros) > 0) {
      const detalle = venta.detalle_otros ? ` (${venta.detalle_otros})` : '';
      medios.push(`Otros${detalle}`);
    }
    if (Number(venta.descuento) > 0) {
      medios.push(`Descuento (${formatearMoneda(venta.descuento)})`);
    }
    return medios.length > 0 ? medios.join(', ') : 'Descuento total (100%)';
  };

  // INICIALIZACIÓN
  useEffect(() => {
    const sessionStr = localStorage.getItem('martineto_session');
    if (!sessionStr) {
      router.replace('/login');
      return;
    }

    try {
      const parsedSession = JSON.parse(sessionStr);
      setSesion(parsedSession);
      const idSede = Number(parsedSession.sede_id || parsedSession.id_sede);
      setSedeIdActual(idSede);

      inicializarPOS(idSede);
    } catch (e) {
      console.error(e);
      router.replace('/login');
    }
  }, [router]);

  async function inicializarPOS(idSede: number) {
    setCargando(true);
    try {
      const { data: sedeData } = await supabase.from('sede').select('nombre').eq('id', idSede).single();
      if (sedeData) setNombreSedeActual(sedeData.nombre);

      const inicioDia = obtenerInicioDiaColombia();
      const { data: cajaHoy } = await supabase
        .from('caja')
        .select('*')
        .eq('sede_id', idSede)
        .gte('fecha', inicioDia)
        .order('id', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (cajaHoy) {
        setCajaIdActual(cajaHoy.id);
        setCajaDataActual(cajaHoy);
        setBaseCaja(String(cajaHoy.monto_apertura || 0));
        setBaseGuardada(true);
      }

      const { data: invApertura } = await supabase
        .from('inventario_diario')
        .select('id')
        .eq('sede_id', idSede)
        .eq('tipo_movimiento', 'apertura')
        .gte('fecha_registro', inicioDia)
        .limit(1)
        .maybeSingle();

      if (invApertura) {
        setAperturaRealizada(true);
        setTipoMovimiento('nuevas');
      }

      await cargarEmpaquesSede(idSede);
      await cargarProductosInsumos(idSede);
      await cargarProductosVenta(idSede);
      await cargarGastosDia(idSede);
      await cargarNominasDia(idSede);

      const { data: usuarios } = await supabase
        .from('usuario')
        .select('id, nombre_completo, codigo_acceso, tipo_usuario')
        .order('nombre_completo', { ascending: true });

      if (usuarios && usuarios.length > 0) {
        setUsuariosBD(usuarios);
        setAyudanteSeleccionadoId(String(usuarios[0].id));
        setUsuarioEntranteId(String(usuarios[0].id));
      }

      const { data: mesasData } = await supabase
        .from('mesa')
        .select('*')
        .eq('sede_id', idSede)
        .order('id', { ascending: true });

      if (mesasData && mesasData.length > 0) {
        setMesasBD(mesasData);
        setMesaSeleccionada(mesasData[0].id);
      } else {
        setMesasBD([
          { id: 1, nombre: 'MESA 1' },
          { id: 2, nombre: 'MESA 2' },
          { id: 3, nombre: 'MESA 3' },
          { id: 4, nombre: 'MESA 4' },
          { id: 5, nombre: 'MESA 5' },
        ]);
        setMesaSeleccionada(1);
      }

      await cargarHistorialPedidos(idSede);
      await cargarVentasDiaBD(idSede);
    } catch (err) {
      console.error('Error al inicializar POS:', err);
    } finally {
      setCargando(false);
    }
  }

  async function cargarEmpaquesSede(idSede: number) {
    const { data } = await supabase.from('inventario_empaques_sedes').select('*').eq('sede_id', idSede);
    if (data) setEmpaquesBD(data);
  }

  async function cargarProductosInsumos(idSede: number) {
    const { data } = await supabase
      .from('producto')
      .select('*')
      .or(`sede_id.eq.${idSede},sede_id.is.null`)
      .eq('activo', true);

    if (data) {
      const formateados = data.map((p) => ({
        ...p,
        nombre: p.nombre,
        categoriaLimpia: String(p.categoria || '').trim().toLowerCase(),
        donde_comprar: p.donde_comprar || '',
        precio: Number(p.precio) || 0,
      }));
      setProductosInsumosBD(
        formateados.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' }))
      );
    }
  }

  async function cargarProductosVenta(idSede: number) {
    const { data } = await supabase
      .from('productos_para_venta')
      .select('*')
      .or(`sede_id.eq.${idSede},sede_id.is.null`)
      .eq('activo', true);

    if (data) {
      const formateados = data.map((p) => ({
        ...p,
        nombre: p.nombre,
        categoria: p.categoria || 'General',
        precio: Number(p.precio) || 0,
        empaque_id: p.empaque_id ? Number(p.empaque_id) : null,
      }));
      setProductosVentaBD(
        formateados.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' }))
      );
    }
  }

  async function cargarGastosDia(idSede: number) {
    const inicioDia = obtenerInicioDiaColombia();
    const { data } = await supabase
      .from('gasto')
      .select('*')
      .eq('sede_id', idSede)
      .gte('fecha', inicioDia)
      .order('id', { ascending: false });

    if (data) setGastosDiaBD(data);
  }

  async function cargarNominasDia(idSede: number) {
    const inicioDia = obtenerInicioDiaColombia();
    const { data } = await supabase
      .from('nomina')
      .select('*')
      .eq('sede_id', idSede)
      .gte('fecha_pago', inicioDia)
      .order('id', { ascending: false });

    if (data) setNominasDiaBD(data);
  }

  async function cargarHistorialPedidos(idSede: number) {
    const inicioDia = obtenerInicioDiaColombia();
    const { data } = await supabase
      .from('pedidos_insumos')
      .select('*')
      .eq('sede_id', idSede)
      .or(`fecha.gte.${inicioDia},estado.eq.pendiente`)
      .order('id', { ascending: false });

    if (data) setHistorialPedidosBD(data);
  }

  async function cargarVentasDiaBD(idSede: number) {
    setCargandoResumenVentas(true);
    try {
      const inicioDia = obtenerInicioDiaColombia();
      const finDia = obtenerFinDiaColombia();
      const { data } = await supabase
        .from('venta')
        .select('*')
        .eq('sede_id', idSede)
        .gte('fecha_hora', inicioDia)
        .lte('fecha_hora', finDia)
        .order('id', { ascending: false });

      if (data) setVentasDiaBD(data);
    } finally {
      setCargandoResumenVentas(false);
    }
  }

  // DESCUENTO DE STOCK EN INVENTARIO_EMPAQUES_SEDES USANDO EL EMPAQUE_ID DE PRODUCTOS_PARA_VENTA
  async function descontarEmpaquesPorVenta(items: any[], idSede: number) {
    const fechaActual = obtenerFechaHoraColombia();

    const { data: empaquesFrescos, error: errorFetch } = await supabase
      .from('inventario_empaques_sedes')
      .select('*')
      .eq('sede_id', idSede);

    if (errorFetch || !empaquesFrescos) {
      console.error('Error al cargar inventario de empaques para descontar:', errorFetch);
      return;
    }

    const empaquesActualizados = [...empaquesFrescos];

    for (const item of items) {
      const prodCatalogo = productosVentaBD.find((p) => p.id === item.id);
      const empaqueId = Number(item.empaque_id || prodCatalogo?.empaque_id);

      if (!empaqueId) continue;

      const cantidadItem = Number(item.cantidad) || 1;
      const nombreItem = String(item.nombre || '').toLowerCase();
      const esCorralito = nombreItem.includes('corralito');
      const esParaLlevar = Boolean(item.esParaLlevar) || nombreItem.includes('(para llevar)');

      const empaquesADescontar = esCorralito && esParaLlevar ? cantidadItem * 2 : cantidadItem;

      const index = empaquesActualizados.findIndex((e) => Number(e.id) === empaqueId);

      if (index >= 0) {
        const empReg = empaquesActualizados[index];
        const stockActual = Number(empReg.stock || 0);
        const nuevoStock = Math.max(0, stockActual - empaquesADescontar);
        const vendidasActuales = Number(empReg.vendidas || 0) + empaquesADescontar;

        const { error: errorUpdate } = await supabase
          .from('inventario_empaques_sedes')
          .update({
            stock: nuevoStock,
            vendidas: vendidasActuales,
            fecha_actualizacion: fechaActual,
          })
          .eq('id', empReg.id);

        if (!errorUpdate) {
          empaquesActualizados[index] = {
            ...empReg,
            stock: nuevoStock,
            vendidas: vendidasActuales,
          };
        } else {
          console.error(`Error actualizando stock del empaque ID ${empReg.id}:`, errorUpdate);
        }
      }
    }

    setEmpaquesBD(empaquesActualizados);
  }

  function crearNuevoPedidoRappi() {
    const nuevoId = Date.now();
    const codigoRappi = `RAPPI-${Math.floor(100 + Math.random() * 900)}`;
    setPedidosRappi((prev) => [...prev, { id: nuevoId, codigo: codigoRappi, items: [] }]);
    setRappiSeleccionadoId(nuevoId);
    setTipoCanalSeleccionado('rappi');
  }

  function eliminarPedidoRappi(idRappi: number, e: React.MouseEvent) {
    e.stopPropagation();
    if (!confirm('¿Deseas eliminar este pedido de Rappi?')) return;
    setPedidosRappi((prev) => prev.filter((r) => r.id !== idRappi));
    if (rappiSeleccionadoId === idRappi) {
      setRappiSeleccionadoId(null);
      setTipoCanalSeleccionado('mesa');
    }
  }

  function crearNuevoPasillo() {
    const nuevoId = Date.now();
    const numeroPasillo = pasillosBD.length + 1;
    const nombrePasillo = `PASILLO 0${numeroPasillo}`;
    setPasillosBD((prev) => [...prev, { id: nuevoId, nombre: nombrePasillo }]);
    setPasilloSeleccionadoId(nuevoId);
    setTipoCanalSeleccionado('pasillo');
  }

  function agregarAdicionDirecta() {
    const valor = Number(valorAdicionInput);
    if (!valor || valor <= 0) {
      alert('⚠️ Ingresa un valor válido para la adición.');
      return;
    }
    const prodAdicion = { id: Date.now(), nombre: 'Adición Extra', precio: valor, empaque_id: null };
    agregarProductoACarrito(prodAdicion, false);
    setValorAdicionInput('');
  }

  function liberarMesaLimpia(idMesa: number) {
    const itemsMesa = carritosPorMesa[idMesa] || [];
    const totalMesa = itemsMesa.reduce((acc, i) => acc + i.precio * i.cantidad, 0);
    const abonadoMesa = pagadoPorMesa[idMesa] || 0;
    const saldoMesa = Math.max(0, totalMesa - abonadoMesa);
    const nombreMesa = mesasBD.find((m) => m.id === idMesa)?.nombre || `MESA ${idMesa}`;

    setModalLiberarInfo({
      tipo: 'mesa',
      id: idMesa,
      nombre: nombreMesa,
      saldoPendiente: saldoMesa,
      cantidadProductos: itemsMesa.reduce((acc, i) => acc + i.cantidad, 0),
    });
  }

  function liberarPasillo(idPasillo: number) {
    const itemsPasillo = carritosPorPasillo[idPasillo] || [];
    const totalPas = itemsPasillo.reduce((acc, i) => acc + i.precio * i.cantidad, 0);
    const abonadoPas = pagadoPorPasillo[idPasillo] || 0;
    const saldoPas = Math.max(0, totalPas - abonadoPas);
    const nombrePasillo = pasillosBD.find((p) => p.id === idPasillo)?.nombre || 'PASILLO';

    setModalLiberarInfo({
      tipo: 'pasillo',
      id: idPasillo,
      nombre: nombrePasillo,
      saldoPendiente: saldoPas,
      cantidadProductos: itemsPasillo.reduce((acc, i) => acc + i.cantidad, 0),
    });
  }

  function confirmarLiberarCanal() {
    if (!modalLiberarInfo) return;

    if (modalLiberarInfo.tipo === 'mesa') {
      setCarritosPorMesa((prev) => ({ ...prev, [modalLiberarInfo.id]: [] }));
      setPagadoPorMesa((prev) => ({ ...prev, [modalLiberarInfo.id]: 0 }));
    } else {
      setPasillosBD((prev) => prev.filter((p) => p.id !== modalLiberarInfo.id));
      setCarritosPorPasillo((prev) => {
        const copia = { ...prev };
        delete copia[modalLiberarInfo.id];
        return copia;
      });
      setPagadoPorPasillo((prev) => {
        const copia = { ...prev };
        delete copia[modalLiberarInfo.id];
        return copia;
      });
      setPasilloSeleccionadoId(null);
      setTipoCanalSeleccionado('mesa');
    }

    setModalLiberarInfo(null);
  }

  // FUNCIONALIDAD DE TRANSFERENCIA DE MESAS Y PASILLOS
  function abrirModalTransferir() {
    let proximoDestinoId: number | null = null;
    if (tipoCanalSeleccionado === 'mesa') {
      const proximaMesa = mesasBD.find((m) => m.id !== mesaSeleccionada);
      proximoDestinoId = proximaMesa ? proximaMesa.id : null;
      setTipoDestinoTransferencia('mesa');
    } else if (tipoCanalSeleccionado === 'pasillo') {
      if (mesasBD.length > 0) {
        proximoDestinoId = mesasBD[0].id;
        setTipoDestinoTransferencia('mesa');
      } else if (pasillosBD.length > 1) {
        const proximoPasillo = pasillosBD.find((p) => p.id !== pasilloSeleccionadoId);
        proximoDestinoId = proximoPasillo ? proximoPasillo.id : null;
        setTipoDestinoTransferencia('pasillo');
      }
    }
    setDestinoSeleccionadoId(proximoDestinoId);
    setMostrarModalTransferir(true);
  }

  function ejecutarTransferencia() {
    if (!destinoSeleccionadoId) {
      alert('⚠️ Selecciona un destino válido para la transferencia.');
      return;
    }

    if (tipoCanalSeleccionado === 'mesa' && mesaSeleccionada) {
      const origenId = mesaSeleccionada;
      const itemsOrigen = carritosPorMesa[origenId] || [];
      const abonoOrigen = pagadoPorMesa[origenId] || 0;

      if (itemsOrigen.length === 0) {
        alert('⚠️ La mesa de origen no tiene consumo para transferir.');
        return;
      }

      if (tipoDestinoTransferencia === 'mesa') {
        if (origenId === destinoSeleccionadoId) {
          alert('⚠️ La mesa de origen y destino no pueden ser la misma.');
          return;
        }

        setCarritosPorMesa((prev) => {
          const itemsDestino = prev[destinoSeleccionadoId] || [];
          const copiaDestino = [...itemsDestino];

          itemsOrigen.forEach((itemOrig) => {
            const idx = copiaDestino.findIndex((d) => d.nombre === itemOrig.nombre);
            if (idx >= 0) {
              copiaDestino[idx].cantidad += itemOrig.cantidad;
            } else {
              copiaDestino.push({ ...itemOrig });
            }
          });

          return {
            ...prev,
            [origenId]: [],
            [destinoSeleccionadoId]: copiaDestino,
          };
        });

        setPagadoPorMesa((prev) => ({
          ...prev,
          [origenId]: 0,
          [destinoSeleccionadoId]: (prev[destinoSeleccionadoId] || 0) + abonoOrigen,
        }));

        setMesaSeleccionada(destinoSeleccionadoId);
      } else if (tipoDestinoTransferencia === 'pasillo') {
        setCarritosPorPasillo((prev) => {
          const itemsDestino = prev[destinoSeleccionadoId] || [];
          const copiaDestino = [...itemsDestino];

          itemsOrigen.forEach((itemOrig) => {
            const idx = copiaDestino.findIndex((d) => d.nombre === itemOrig.nombre);
            if (idx >= 0) {
              copiaDestino[idx].cantidad += itemOrig.cantidad;
            } else {
              copiaDestino.push({ ...itemOrig });
            }
          });

          return { ...prev, [destinoSeleccionadoId]: copiaDestino };
        });

        setPagadoPorPasillo((prev) => ({
          ...prev,
          [destinoSeleccionadoId]: (prev[destinoSeleccionadoId] || 0) + abonoOrigen,
        }));

        setCarritosPorMesa((prev) => ({ ...prev, [origenId]: [] }));
        setPagadoPorMesa((prev) => ({ ...prev, [origenId]: 0 }));

        setPasilloSeleccionadoId(destinoSeleccionadoId);
        setTipoCanalSeleccionado('pasillo');
      }
    } else if (tipoCanalSeleccionado === 'pasillo' && pasilloSeleccionadoId) {
      const origenId = pasilloSeleccionadoId;
      const itemsOrigen = carritosPorPasillo[origenId] || [];
      const abonoOrigen = pagadoPorPasillo[origenId] || 0;

      if (itemsOrigen.length === 0) {
        alert('⚠️ El pasillo de origen no tiene consumo para mover.');
        return;
      }

      if (tipoDestinoTransferencia === 'mesa') {
        setCarritosPorMesa((prev) => {
          const itemsDestino = prev[destinoSeleccionadoId] || [];
          const copiaDestino = [...itemsDestino];

          itemsOrigen.forEach((itemOrig) => {
            const idx = copiaDestino.findIndex((d) => d.nombre === itemOrig.nombre);
            if (idx >= 0) {
              copiaDestino[idx].cantidad += itemOrig.cantidad;
            } else {
              copiaDestino.push({ ...itemOrig });
            }
          });

          return { ...prev, [destinoSeleccionadoId]: copiaDestino };
        });

        setPagadoPorMesa((prev) => ({
          ...prev,
          [destinoSeleccionadoId]: (prev[destinoSeleccionadoId] || 0) + abonoOrigen,
        }));

        setPasillosBD((prev) => prev.filter((p) => p.id !== origenId));
        setCarritosPorPasillo((prev) => {
          const c = { ...prev };
          delete c[origenId];
          return c;
        });
        setPagadoPorPasillo((prev) => {
          const c = { ...prev };
          delete c[origenId];
          return c;
        });

        setMesaSeleccionada(destinoSeleccionadoId);
        setTipoCanalSeleccionado('mesa');
      } else if (tipoDestinoTransferencia === 'pasillo') {
        if (origenId === destinoSeleccionadoId) {
          alert('⚠️ El pasillo de origen y destino no pueden ser el mismo.');
          return;
        }

        setCarritosPorPasillo((prev) => {
          const itemsDestino = prev[destinoSeleccionadoId] || [];
          const copiaDestino = [...itemsDestino];

          itemsOrigen.forEach((itemOrig) => {
            const idx = copiaDestino.findIndex((d) => d.nombre === itemOrig.nombre);
            if (idx >= 0) {
              copiaDestino[idx].cantidad += itemOrig.cantidad;
            } else {
              copiaDestino.push({ ...itemOrig });
            }
          });

          const c = { ...prev, [destinoSeleccionadoId]: copiaDestino };
          delete c[origenId];
          return c;
        });

        setPagadoPorPasillo((prev) => {
          const abonoDestino = (prev[destinoSeleccionadoId] || 0) + abonoOrigen;
          const c = { ...prev, [destinoSeleccionadoId]: abonoDestino };
          delete c[origenId];
          return c;
        });

        setPasillosBD((prev) => prev.filter((p) => p.id !== origenId));
        setPasilloSeleccionadoId(destinoSeleccionadoId);
      }
    }

    setMostrarModalTransferir(false);
    alert('✅ Transferencia de consumo realizada con éxito.');
  }

  async function handleEntregarPedidoRappiDirecto() {
    if (!rappiSeleccionadoId || carritoActual.length === 0) return;
    const idSede = Number(sesion?.sede_id || sedeIdActual);
    const usuarioId = sesion?.usuario_id || sesion?.id;

    setGuardandoVenta(true);
    try {
      const subtotal = carritoActual.reduce((acc, i) => acc + i.precio * i.cantidad, 0);
      const payloadVenta = {
        sede_id: idSede,
        usuario_id: Number(usuarioId),
        monto_total: subtotal,
        descuento: 0,
        pago_efectivo: 0,
        pago_nequi: 0,
        pago_daviplata: 0,
        rappi: subtotal,
        otros: 0,
        tipo_venta: 'rappi',
        items: carritoActual,
        fecha_hora: obtenerFechaHoraColombia(),
      };

      const { error } = await supabase.from('venta').insert([payloadVenta]);
      if (error) {
        alert('Error al registrar Rappi: ' + error.message);
        return;
      }

      await descontarEmpaquesPorVenta(carritoActual, idSede);

      alert('✅ Pedido Rappi registrado y entregado con éxito.');
      setPedidosRappi((prev) => prev.filter((r) => r.id !== rappiSeleccionadoId));
      setRappiSeleccionadoId(null);
      setTipoCanalSeleccionado('mesa');
      await cargarVentasDiaBD(idSede);
    } catch (e: any) {
      alert('Error: ' + e.message);
    } finally {
      setGuardandoVenta(false);
    }
  }

  const listaEmpaquesFiltrados = Array.from(
    new Set(
      empaquesBD
        .map((e) => e.nombre)
        .filter((nom) => nom && nom.toLowerCase().trim() !== 'total paletas')
    )
  ).sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));

  const insumosFiltrados = productosInsumosBD.filter((p) => {
    const cat = p.categoriaLimpia;
    const matchTab =
      (tabPedido === 'paletas' && (cat.includes('paleta') || cat.includes('helado'))) ||
      (tabPedido === 'produccion' && cat.includes('produccion')) ||
      (tabPedido === 'insumos' && (cat.includes('insumo') || cat.includes('topping')));

    const matchBusqueda = busquedaInsumoPedido
      ? p.nombre.toLowerCase().includes(busquedaInsumoPedido.toLowerCase())
      : true;

    return matchTab && matchBusqueda;
  });

  const categoriasVentaDisponibles = Array.from(
    new Set(productosVentaBD.map((p) => p.categoria || 'General'))
  ).sort();

  const productosVentaFiltrados = productosVentaBD.filter((p) => {
    const matchCat =
      categoriaVentaFiltro === 'TODAS'
        ? true
        : String(p.categoria || '').toLowerCase() === categoriaVentaFiltro.toLowerCase();
    const matchBusqueda = busquedaProductoVenta
      ? p.nombre.toLowerCase().includes(busquedaProductoVenta.toLowerCase())
      : true;
    return matchCat && matchBusqueda;
  });

  const limpiarTotalPaletasInv = () => setTotalPaletasInventario('');
  const limpiarCantidadesInv = () => setCantidadesInventario({});
  const limpiarObsInv = () => setObservacionesInventario('');
  const limpiarPedidosCat = () => setPedidosCategorias({ paletas: {}, produccion: {}, insumos: {} });
  const limpiarObsPedido = () => setObservacionPedido('');

  const bloqueadoPorApertura = !baseGuardada || !aperturaRealizada;

  // CÁLCULOS DEL CARRITO Y SALDOS DE MESA / PASILLO
  const carritoActual =
    tipoCanalSeleccionado === 'mesa' && mesaSeleccionada
      ? carritosPorMesa[mesaSeleccionada] || []
      : tipoCanalSeleccionado === 'pasillo' && pasilloSeleccionadoId
      ? carritosPorPasillo[pasilloSeleccionadoId] || []
      : tipoCanalSeleccionado === 'rappi' && rappiSeleccionadoId
      ? pedidosRappi.find((r) => r.id === rappiSeleccionadoId)?.items || []
      : [];

  const rappiActual = pedidosRappi.find((r) => r.id === rappiSeleccionadoId);
  const totalConsumidoMesa = carritoActual.reduce((acc, item) => acc + item.precio * item.cantidad, 0);

  const abonosMesaActual =
    tipoCanalSeleccionado === 'mesa' && mesaSeleccionada
      ? pagadoPorMesa[mesaSeleccionada] || 0
      : tipoCanalSeleccionado === 'pasillo' && pasilloSeleccionadoId
      ? pagadoPorPasillo[pasilloSeleccionadoId] || 0
      : 0;

  const saldoFaltanteMesa = Math.max(0, totalConsumidoMesa - abonosMesaActual);

  const numDescuento = Number(descuentoVenta) || 0;
  const totalACobrar = Math.max(0, saldoFaltanteMesa - numDescuento);

  const numEfectivo = Number(pagoEfectivo) || 0;
  const numNequi = Number(pagoNequi) || 0;
  const numDaviplata = Number(pagoDaviplata) || 0;
  const numOtros = Number(pagoOtros) || 0;

  const totalIngresado = numEfectivo + numNequi + numDaviplata + numOtros;
  const saldoPendienteModal = Math.max(0, totalACobrar - totalIngresado);

  function agregarProductoACarrito(prod: any, esParaLlevar: boolean = false) {
    const nombreFinal = esParaLlevar ? `${prod.nombre} (Para Llevar)` : prod.nombre;
    const precioFinal = Number(prod.precio) || 0;
    const empaqueId = prod.empaque_id ? Number(prod.empaque_id) : null;

    if (tipoCanalSeleccionado === 'mesa') {
      if (!mesaSeleccionada) return;
      setCarritosPorMesa((prev) => {
        const actual = prev[mesaSeleccionada] || [];
        const index = actual.findIndex((i) => i.nombre === nombreFinal);
        if (index >= 0) {
          const copia = [...actual];
          copia[index].cantidad += 1;
          return { ...prev, [mesaSeleccionada]: copia };
        } else {
          return {
            ...prev,
            [mesaSeleccionada]: [
              ...actual,
              {
                id: prod.id,
                nombre: nombreFinal,
                precio: precioFinal,
                cantidad: 1,
                empaque_id: empaqueId,
                esParaLlevar,
              },
            ],
          };
        }
      });
    } else if (tipoCanalSeleccionado === 'pasillo') {
      if (!pasilloSeleccionadoId) return;
      setCarritosPorPasillo((prev) => {
        const actual = prev[pasilloSeleccionadoId] || [];
        const index = actual.findIndex((i) => i.nombre === nombreFinal);
        if (index >= 0) {
          const copia = [...actual];
          copia[index].cantidad += 1;
          return { ...prev, [pasilloSeleccionadoId]: copia };
        } else {
          return {
            ...prev,
            [pasilloSeleccionadoId]: [
              ...actual,
              {
                id: prod.id,
                nombre: nombreFinal,
                precio: precioFinal,
                cantidad: 1,
                empaque_id: empaqueId,
                esParaLlevar,
              },
            ],
          };
        }
      });
    } else if (tipoCanalSeleccionado === 'rappi') {
      if (!rappiSeleccionadoId) return;
      setPedidosRappi((prev) =>
        prev.map((rap) => {
          if (rap.id === rappiSeleccionadoId) {
            const index = rap.items.findIndex((i) => i.nombre === nombreFinal);
            let nuevosItems = [...rap.items];
            if (index >= 0) {
              nuevosItems[index].cantidad += 1;
            } else {
              nuevosItems.push({
                id: prod.id,
                nombre: nombreFinal,
                precio: precioFinal,
                cantidad: 1,
                empaque_id: empaqueId,
                esParaLlevar,
              });
            }
            return { ...rap, items: nuevosItems };
          }
          return rap;
        })
      );
    }
  }

  function cambiarCantidadItem(idProd: number, delta: number, nombreItem?: string) {
    if (tipoCanalSeleccionado === 'mesa' && mesaSeleccionada) {
      setCarritosPorMesa((prev) => {
        const actual = prev[mesaSeleccionada] || [];
        const copia = actual
          .map((i) =>
            i.id === idProd && (!nombreItem || i.nombre === nombreItem)
              ? { ...i, cantidad: i.cantidad + delta }
              : i
          )
          .filter((i) => i.cantidad > 0);
        return { ...prev, [mesaSeleccionada]: copia };
      });
    } else if (tipoCanalSeleccionado === 'pasillo' && pasilloSeleccionadoId) {
      setCarritosPorPasillo((prev) => {
        const actual = prev[pasilloSeleccionadoId] || [];
        const copia = actual
          .map((i) =>
            i.id === idProd && (!nombreItem || i.nombre === nombreItem)
              ? { ...i, cantidad: i.cantidad + delta }
              : i
          )
          .filter((i) => i.cantidad > 0);
        return { ...prev, [pasilloSeleccionadoId]: copia };
      });
    } else if (tipoCanalSeleccionado === 'rappi' && rappiSeleccionadoId) {
      setPedidosRappi((prev) =>
        prev.map((rap) => {
          if (rap.id === rappiSeleccionadoId) {
            const nuevosItems = rap.items
              .map((i) =>
                i.id === idProd && (!nombreItem || i.nombre === nombreItem)
                  ? { ...i, cantidad: i.cantidad + delta }
                  : i
              )
              .filter((i) => i.cantidad > 0);
            return { ...rap, items: nuevosItems };
          }
          return rap;
        })
      );
    }
  }

  function autocompletarMetodoPago(metodo: 'efectivo' | 'nequi' | 'daviplata' | 'otros') {
    const yaIngresado =
      (metodo === 'efectivo' ? 0 : numEfectivo) +
      (metodo === 'nequi' ? 0 : numNequi) +
      (metodo === 'daviplata' ? 0 : numDaviplata) +
      (metodo === 'otros' ? 0 : numOtros);

    const faltante = Math.max(0, totalACobrar - yaIngresado);

    if (metodo === 'efectivo') setPagoEfectivo(String(faltante));
    if (metodo === 'nequi') setPagoNequi(String(faltante));
    if (metodo === 'daviplata') setPagoDaviplata(String(faltante));
    if (metodo === 'otros') setPagoOtros(String(faltante));
  }

  // LÓGICA DE COBRO
  async function handleFinalizarVentaBD() {
    if (guardandoVenta || saldoPendienteModal > 0) return;
    const idSede = Number(sesion?.sede_id || sedeIdActual);
    const usuarioId = sesion?.usuario_id || sesion?.id;

    setGuardandoVenta(true);
    try {
      const payloadVenta = {
        sede_id: idSede,
        usuario_id: Number(usuarioId),
        monto_total: totalACobrar,
        descuento: numDescuento,
        pago_efectivo: numEfectivo,
        pago_nequi: numNequi,
        pago_daviplata: numDaviplata,
        rappi: 0,
        otros: numOtros,
        detalle_otros: numOtros > 0 ? detalleOtro : null,
        tipo_venta: tipoCanalSeleccionado === 'pasillo' ? 'pasillo' : 'local',
        items: carritoActual,
        fecha_hora: obtenerFechaHoraColombia(),
      };

      const { error } = await supabase.from('venta').insert([payloadVenta]);

      if (error) {
        alert('Error al registrar venta: ' + error.message);
        return;
      }

      await descontarEmpaquesPorVenta(carritoActual, idSede);

      alert('✅ Pago de la mesa registrado con éxito.');

      const montoTotalCubierto = totalACobrar + numDescuento;

      if (tipoCanalSeleccionado === 'mesa' && mesaSeleccionada) {
        const nuevoAbonoAcumulado = (pagadoPorMesa[mesaSeleccionada] || 0) + montoTotalCubierto;
        setPagadoPorMesa((prev) => ({ ...prev, [mesaSeleccionada]: nuevoAbonoAcumulado }));
      } else if (tipoCanalSeleccionado === 'pasillo' && pasilloSeleccionadoId) {
        const nuevoAbonoPasillo = (pagadoPorPasillo[pasilloSeleccionadoId] || 0) + montoTotalCubierto;
        setPagadoPorPasillo((prev) => ({ ...prev, [pasilloSeleccionadoId]: nuevoAbonoPasillo }));
      }

      setMostrarModalPago(false);
      setPagoEfectivo('');
      setPagoNequi('');
      setPagoDaviplata('');
      setPagoOtros('');
      setDetalleOtro('');
      setDescuentoVenta('');

      await cargarVentasDiaBD(idSede);
    } catch (e: any) {
      alert('Error en la venta: ' + e.message);
    } finally {
      setGuardandoVenta(false);
    }
  }

  async function handleGuardarVentasExternas() {
    if (guardandoExterno) return;

    setGuardandoExterno(true);
    try {
      if (cajaIdActual) {
        const { error } = await supabase
          .from('caja')
          .update({
            efectivo_cierre: Number(externoEfectivo) || 0,
            nequi: Number(externoNequi) || 0,
            daviplata: Number(externoDaviplata) || 0,
            rappi: Number(externoRappi) || 0,
            otros: Number(externoOtros) || 0,
            monto_gasto: totalGastosHoy,
          })
          .eq('id', cajaIdActual);

        if (error) alert('Error al actualizar totales de caja: ' + error.message);
        else alert('✅ Totales guardados correctamente en la caja actual.');
      }
    } finally {
      setGuardandoExterno(false);
    }
  }

  async function handleCierreVentasPropias() {
    if (guardandoCierreVentas) return;
    const idSede = Number(sesion?.sede_id || sedeIdActual);

    setGuardandoCierreVentas(true);
    try {
      let idCajaAUsar = cajaIdActual;

      if (!idCajaAUsar) {
        const inicioDia = obtenerInicioDiaColombia();
        const { data: cajaHoy } = await supabase
          .from('caja')
          .select('id')
          .eq('sede_id', idSede)
          .gte('fecha', inicioDia)
          .order('id', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (cajaHoy) {
          idCajaAUsar = cajaHoy.id;
          setCajaIdActual(cajaHoy.id);
        } else {
          const usuarioId = sesion?.usuario_id || sesion?.id;
          const { data: nuevaCaja, error: cmError } = await supabase
            .from('caja')
            .insert([
              {
                sede_id: idSede,
                usuario_id: Number(usuarioId),
                monto_apertura: Number(baseCaja) || 0,
                diferencia: 0,
                estado: 'abierta',
                fecha: obtenerFechaHoraColombia(),
              },
            ])
            .select();

          if (cmError || !nuevaCaja || nuevaCaja.length === 0) {
            alert('❌ No se encontró ni se pudo crear una caja abierta para hoy.');
            setGuardandoCierreVentas(false);
            return;
          }
          idCajaAUsar = nuevaCaja[0].id;
          setCajaIdActual(idCajaAUsar);
          setCajaDataActual(nuevaCaja[0]);
        }
      }

      await cargarVentasDiaBD(idSede);

      const efecTot = ventasDiaBD.reduce((acc, v) => acc + (Number(v.pago_efectivo) || 0), 0);
      const neqTot = ventasDiaBD.reduce((acc, v) => acc + (Number(v.pago_nequi) || 0), 0);
      const davTot = ventasDiaBD.reduce((acc, v) => acc + (Number(v.pago_daviplata) || 0), 0);
      const rapTot = ventasDiaBD.reduce((acc, v) => acc + (Number(v.rappi) || 0), 0);
      const otrTot = ventasDiaBD.reduce((acc, v) => acc + (Number(v.otros) || 0), 0);

      const { error } = await supabase
        .from('caja')
        .update({
          efectivo_cierre: efecTot,
          nequi: neqTot,
          daviplata: davTot,
          rappi: rapTot,
          otros: otrTot,
          monto_gasto: totalGastosHoy,
        })
        .eq('id', idCajaAUsar);

      if (error) {
        alert('Error al guardar el cierre de ventas en la caja: ' + error.message);
      } else {
        alert(
          `✅ Cierre de ventas registrado en Caja con éxito.\n` +
            `• Efectivo Cierre: ${formatearMoneda(efecTot)}\n` +
            `• Nequi: ${formatearMoneda(neqTot)}\n` +
            `• Daviplata: ${formatearMoneda(davTot)}\n` +
            `• Rappi: ${formatearMoneda(rapTot)}\n` +
            `• Otros: ${formatearMoneda(otrTot)}\n` +
            `• Gastos Registrados: ${formatearMoneda(totalGastosHoy)}`
        );
      }
    } catch (e: any) {
      alert('Error al procesar cierre de ventas: ' + e.message);
    } finally {
      setGuardandoCierreVentas(false);
    }
  }

  async function handleGuardarNomina() {
    if (guardandoNomina) return;
    const idSede = Number(sesion?.sede_id || sedeIdActual);
    const montoNum = Number(montoTotalNomina);

    if (!montoNum || montoNum <= 0) {
      alert('⚠️ Ingresa un monto válido para el pago de nómina.');
      return;
    }

    setGuardandoNomina(true);
    try {
      const usuarioNominaId =
        tipoPersonaNomina === 'operador'
          ? sesion?.usuario_id || sesion?.id
          : Number(ayudanteSeleccionadoId);

      const payload = {
        sede_id: idSede,
        usuario_id: Number(usuarioNominaId),
        monto: montoNum,
        horas_dia: Number(horasDiaNomina) || 0,
        horas_noche: Number(horasNocheNomina) || 0,
        concepto: `Pago Turno ${
          tipoPersonaNomina === 'operador' ? 'Operador' : 'Ayudante'
        } (${sesion?.turno_nombre || 'General'})`,
        fecha_pago: obtenerFechaHoraColombia(),
      };

      const { error } = await supabase.from('nomina').insert([payload]);

      if (error) {
        alert('Error al guardar la nómina: ' + error.message);
      } else {
        alert('✅ Pago de nómina registrado con éxito.');
        setHorasDiaNomina('');
        setHorasNocheNomina('');
        setMontoTotalNomina('');
        await cargarNominasDia(idSede);
      }
    } finally {
      setGuardandoNomina(false);
    }
  }

  async function handleConfirmarCambioTurno() {
    if (verificandoCambioTurno) return;
    if (!claveUsuarioEntrante) {
      alert('⚠️ Digita la contraseña del operario entrante.');
      return;
    }

    setVerificandoCambioTurno(true);
    try {
      const { data: usrEntrante } = await supabase
        .from('usuario')
        .select('*')
        .eq('id', Number(usuarioEntranteId))
        .single();

      if (!usrEntrante || usrEntrante.codigo_acceso !== claveUsuarioEntrante) {
        alert('❌ Contraseña/Código de acceso incorrecto para el operario entrante.');
        return;
      }

      const nuevaSesion = {
        ...sesion,
        usuario_id: usrEntrante.id,
        nombre: usrEntrante.nombre_completo,
        usuario_nombre: usrEntrante.nombre_completo,
      };

      localStorage.setItem('martineto_session', JSON.stringify(nuevaSesion));
      setSesion(nuevaSesion);

      if (plataDejaEnCaja) {
        setBaseCaja(plataDejaEnCaja);
        setBaseGuardada(true);
      }

      alert(`✅ Cambio de turno exitoso. ¡Bienvenido/a ${usrEntrante.nombre_completo}!`);
      setMostrarModalCambioTurno(false);
      setClaveUsuarioEntrante('');
    } finally {
      setVerificandoCambioTurno(false);
    }
  }

  async function handleGuardarGasto() {
    if (guardandoGasto) return;
    const idSede = Number(sesion?.sede_id || sedeIdActual);
    const usuarioId = sesion?.usuario_id || sesion?.id;
    const montoNum = Number(montoGasto);

    if (!descripcionGasto.trim()) {
      alert('⚠️ Debes ingresar una descripción para el gasto.');
      return;
    }

    if (!montoNum || montoNum <= 0) {
      alert('⚠️ Ingresa un monto válido mayor a 0.');
      return;
    }

    setGuardandoGasto(true);
    try {
      const { error } = await supabase.from('gasto').insert([
        {
          sede_id: idSede,
          usuario_id: Number(usuarioId),
          descripcion: descripcionGasto.trim(),
          monto: montoNum,
          fecha: obtenerFechaHoraColombia(),
        },
      ]);

      if (error) {
        alert('Error al guardar el gasto: ' + error.message);
      } else {
        alert('✅ Gasto de insumos registrado.');
        setDescripcionGasto('');
        setMontoGasto('');
        await cargarGastosDia(idSede);
      }
    } finally {
      setGuardandoGasto(false);
    }
  }

  async function handleBorrarGastoBD(idGasto: number, desc: string) {
    if (!confirm(`¿Deseas eliminar el gasto "${desc}"?`)) return;

    try {
      const idSede = Number(sesion?.sede_id || sedeIdActual);
      const { error } = await supabase.from('gasto').delete().eq('id', idGasto);

      if (error) {
        alert('Error al borrar el gasto: ' + error.message);
      } else {
        alert('✅ Gasto eliminado.');
        await cargarGastosDia(idSede);
      }
    } catch (e: any) {
      alert('Error en la operación: ' + e.message);
    }
  }

  const totalGastosHoy = gastosDiaBD.reduce((acc, g) => acc + (Number(g.monto) || 0), 0);
  const totalNominasHoy = nominasDiaBD.reduce((acc, n) => acc + (Number(n.monto) || 0), 0);

  async function desactivarProductoDeSede(idProducto: number, nombreProd: string) {
    if (tabPedido === 'paletas') {
      alert('⚠️ Las paletas no se pueden eliminar del catálogo.');
      return;
    }

    if (!confirm(`¿Deseas eliminar permanentemente "${nombreProd}" del catálogo?`)) return;

    try {
      const { error } = await supabase.from('producto').update({ activo: false }).eq('id', idProducto);

      if (error) {
        alert('Error al desactivar el producto: ' + error.message);
      } else {
        setProductosInsumosBD((prev) => prev.filter((p) => p.id !== idProducto));
        alert(`✅ Producto "${nombreProd}" eliminado.`);
      }
    } catch (e: any) {
      alert('Error en la operación: ' + e.message);
    }
  }

  const obtenerStockActualBD = (nombreEmpaque: string): number => {
    const encontrado = empaquesBD.find(
      (e) => (e.nombre || '').toLowerCase().trim() === nombreEmpaque.toLowerCase().trim()
    );
    return encontrado ? Number(encontrado.stock || 0) : 0;
  };

  async function handleGuardarBase() {
    if (guardandoBase || baseGuardada) return;
    const idSede = Number(sesion?.sede_id || sedeIdActual);
    const monto = baseCaja === '' ? 0 : Number(baseCaja);
    const usuarioId = sesion?.usuario_id || sesion?.id;
    const turnoId = sesion?.turno_id ? Number(sesion.turno_id) : null;

    if (monto < 0) {
      alert('⚠️ La base de caja no puede ser negativa.');
      return;
    }

    setGuardandoBase(true);
    try {
      const { data, error } = await supabase
        .from('caja')
        .insert([
          {
            sede_id: idSede,
            usuario_id: Number(usuarioId),
            turno_id: turnoId,
            monto_apertura: monto,
            diferencia: 0,
            estado: 'abierta',
            fecha: obtenerFechaHoraColombia(),
          },
        ])
        .select();

      if (error) {
        alert('❌ Error al guardar la base en la caja: ' + error.message);
        return;
      }

      if (data && data.length > 0) {
        setCajaIdActual(data[0].id);
        setCajaDataActual(data[0]);
      }

      setBaseGuardada(true);
    } finally {
      setGuardandoBase(false);
    }
  }

  async function handleGuardarInventario() {
    if (guardandoMovimiento) return;

    if (!baseGuardada) {
      alert('⚠️ Primero guarda la Base de Caja.');
      return;
    }

    const idSede = Number(sesion?.sede_id || sedeIdActual);
    const usuarioId = sesion?.usuario_id || sesion?.id;
    const fechaRealSQL = obtenerFechaHoraColombia();
    const inicioDia = obtenerInicioDiaColombia();

    const totalPaletasNum =
      totalPaletasInventario !== ''
        ? Number(totalPaletasInventario)
        : tipoMovimiento === 'apertura'
        ? obtenerStockActualBD('Total Paletas')
        : 0;

    const detalleEmpaquesLimpio: { [key: string]: number } = {};

    Object.keys(cantidadesInventario).forEach((key) => {
      if (key !== 'Total Paletas') {
        const val = cantidadesInventario[key];
        if (val !== '' && val !== null && val !== undefined) {
          detalleEmpaquesLimpio[key] = Number(val);
        } else if (tipoMovimiento === 'apertura') {
          detalleEmpaquesLimpio[key] = obtenerStockActualBD(key);
        } else {
          detalleEmpaquesLimpio[key] = 0;
        }
      }
    });

    if (tipoMovimiento === 'apertura' && Object.keys(detalleEmpaquesLimpio).length === 0) {
      listaEmpaquesFiltrados.forEach((emp) => {
        detalleEmpaquesLimpio[emp] = obtenerStockActualBD(emp);
      });
    }

    setGuardandoMovimiento(true);

    try {
      const { error: errorInsert } = await supabase.from('inventario_diario').insert([
        {
          sede_id: idSede,
          usuario_id: Number(usuarioId),
          tipo_movimiento: tipoMovimiento,
          total_paletas: totalPaletasNum,
          detalle_paletas: {},
          detalle_empaques: detalleEmpaquesLimpio,
          observaciones: observacionesInventario || '',
          turno_id: sesion?.turno_id ? Number(sesion.turno_id) : null,
          fecha_registro: fechaRealSQL,
        },
      ]);

      if (errorInsert) {
        throw new Error(
          'Error al registrar inventario: ' + (errorInsert.message || JSON.stringify(errorInsert))
        );
      }

      const stockPaletaViejo = obtenerStockActualBD('Total Paletas');

      for (const [nombreProd, cantDigitada] of Object.entries(detalleEmpaquesLimpio)) {
        const stockActual = obtenerStockActualBD(nombreProd);
        let nuevoStockCalculado = stockActual;

        if (tipoMovimiento === 'apertura') {
          nuevoStockCalculado = cantDigitada;
        } else if (tipoMovimiento === 'nuevas' || tipoMovimiento === 'compras') {
          nuevoStockCalculado = stockActual + cantDigitada;
        } else if (tipoMovimiento === 'debaja') {
          nuevoStockCalculado = Math.max(0, stockActual - cantDigitada);
        }

        const empReg = empaquesBD.find(
          (e) => (e.nombre || '').toLowerCase().trim() === nombreProd.toLowerCase().trim()
        );

        if (empReg) {
          const diferenciaVal = cantDigitada - stockActual;

          await supabase
            .from('inventario_empaques_sedes')
            .update({
              stock: nuevoStockCalculado,
              diferencia: diferenciaVal,
              fecha_actualizacion: fechaRealSQL,
            })
            .eq('id', empReg.id);

          setEmpaquesBD((prev) =>
            prev.map((e) =>
              e.id === empReg.id
                ? { ...e, stock: nuevoStockCalculado, diferencia: diferenciaVal }
                : e
            )
          );
        }
      }

      const paletaReg = empaquesBD.find(
        (e) => (e.nombre || '').toLowerCase().trim() === 'total paletas'
      );
      if (paletaReg) {
        let nuevoStockPaletas = stockPaletaViejo;
        if (tipoMovimiento === 'apertura') {
          nuevoStockPaletas = totalPaletasNum;
        } else if (tipoMovimiento === 'nuevas' || tipoMovimiento === 'compras') {
          nuevoStockPaletas = stockPaletaViejo + totalPaletasNum;
        } else if (tipoMovimiento === 'debaja') {
          nuevoStockPaletas = Math.max(0, stockPaletaViejo - totalPaletasNum);
        }
        await supabase
          .from('inventario_empaques_sedes')
          .update({
            stock: nuevoStockPaletas,
            diferencia: totalPaletasNum - stockPaletaViejo,
            fecha_actualizacion: fechaRealSQL,
          })
          .eq('id', paletaReg.id);
      }

      if (tipoMovimiento === 'apertura') {
        const { data: empaquesSedeData } = await supabase
          .from('inventario_empaques_sedes')
          .select('nombre, diferencia')
          .eq('sede_id', idSede);

        const mapaDiferenciaEmpaques: { [key: string]: number } = {};
        let sumaDiferencias = 0;

        if (empaquesSedeData) {
          empaquesSedeData.forEach((item: any) => {
            const dif = Number(item.diferencia || 0);
            mapaDiferenciaEmpaques[item.nombre] = dif;
            sumaDiferencias += dif;
          });
        }

        const mapaDiferenciaPaletas: { [key: string]: number } = {
          'Total Paletas': totalPaletasNum - stockPaletaViejo,
        };

        const { data: registroDifExistente } = await supabase
          .from('diferencia_inventario')
          .select('id')
          .eq('sede_id', idSede)
          .gte('fecha', inicioDia)
          .maybeSingle();

        const payloadDif = {
          sede_id: idSede,
          usuario_id: Number(usuarioId),
          diferencia_paletas: mapaDiferenciaPaletas,
          diferencia_empaques: mapaDiferenciaEmpaques,
          total_diferencia: sumaDiferencias,
          fecha: fechaRealSQL,
        };

        if (registroDifExistente) {
          await supabase.from('diferencia_inventario').update(payloadDif).eq('id', registroDifExistente.id);
        } else {
          await supabase.from('diferencia_inventario').insert([payloadDif]);
        }
      }

      alert(`✅ ¡${tipoMovimiento.toUpperCase()} registrada con éxito! Stock actualizado.`);

      limpiarTotalPaletasInv();
      limpiarCantidadesInv();
      limpiarObsInv();

      if (tipoMovimiento === 'apertura') {
        setAperturaRealizada(true);
        setTipoMovimiento('nuevas');
        setModuloActivo('pedidos');
      }
    } catch (err: any) {
      console.error(err);
      alert('❌ ' + (err.message || 'Error al procesar el movimiento'));
    } finally {
      setGuardandoMovimiento(false);
    }
  }

  async function enviarPedidoBodega() {
    if (enviandoPedido) return;
    const idSede = Number(sesion?.sede_id || sedeIdActual);
    const usuarioId = sesion?.usuario_id || sesion?.id;

    const limpiarCategoriaPlana = (catObj: { [key: string]: number }) => {
      const res: { [key: string]: number } = {};
      Object.entries(catObj || {}).forEach(([nom, cant]) => {
        if (typeof cant === 'number' && cant > 0) {
          res[nom] = cant;
        }
      });
      return res;
    };

    const paletasLimpias = limpiarCategoriaPlana(pedidosCategorias.paletas);
    const produccionLimpias = limpiarCategoriaPlana(pedidosCategorias.produccion);
    const insumosLimpias = limpiarCategoriaPlana(pedidosCategorias.insumos);

    const totalItems =
      Object.keys(paletasLimpias).length +
      Object.keys(produccionLimpias).length +
      Object.keys(insumosLimpias).length;

    if (totalItems === 0) {
      alert('⚠️ Por favor ingresa al menos un producto con cantidad mayor a 0.');
      return;
    }

    setEnviandoPedido(true);
    try {
      const payload = {
        sede_id: idSede,
        usuario_id: usuarioId,
        estado: 'pendiente',
        observaciones: observacionPedido || '',
        pedidos_paletas: paletasLimpias,
        pedidos_richi: {},
        pedidos_produccion: produccionLimpias,
        pedidos_insumos: insumosLimpias,
        pedidos_aseo: {},
        fecha: obtenerFechaHoraColombia(),
      };

      const { error } = await supabase.from('pedidos_insumos').insert([payload]);

      if (!error) {
        alert('¡Pedido enviado a bodega con éxito!');
        limpiarPedidosCat();
        limpiarObsPedido();
        await cargarHistorialPedidos(idSede);
      } else {
        alert('Error al guardar en la base de datos: ' + error.message);
      }
    } finally {
      setEnviandoPedido(false);
    }
  }

  async function toggleChuloProductoPedido(pedidoId: number, columnaCategoria: string, nombreProducto: string) {
    try {
      const idSede = Number(sesion?.sede_id || sedeIdActual);
      const pedidoOriginal = historialPedidosBD.find((p) => p.id === pedidoId);
      if (!pedidoOriginal) return;

      const mapaCat = { ...(pedidoOriginal[columnaCategoria] || {}) };
      if (!mapaCat[nombreProducto]) return;

      const itemActual = mapaCat[nombreProducto];
      const cantidad = obtenerCantidadPlana(itemActual);
      const yaEntregado = obtenerEstadoEntregado(itemActual);

      mapaCat[nombreProducto] = {
        cantidad: cantidad,
        entregado: !yaEntregado,
      };

      const pedidoActualizado = { ...pedidoOriginal, [columnaCategoria]: mapaCat };

      const columnasCategorias = [
        'pedidos_paletas',
        'pedidos_produccion',
        'pedidos_insumos',
      ] as const;

      let todosEntregados = true;

      for (const col of columnasCategorias) {
        const mapa = pedidoActualizado[col];
        if (mapa && typeof mapa === 'object') {
          for (const item of Object.values(mapa)) {
            const entregado = obtenerEstadoEntregado(item);
            const cant = obtenerCantidadPlana(item);

            if (cant > 0 && !entregado) {
              todosEntregados = false;
              break;
            }
          }
        }
        if (!todosEntregados) break;
      }

      const nuevoEstado = todosEntregados ? 'entregado' : 'pendiente';

      const { error } = await supabase
        .from('pedidos_insumos')
        .update({
          [columnaCategoria]: mapaCat,
          estado: nuevoEstado,
        })
        .eq('id', pedidoId);

      if (error) {
        alert('Error al actualizar estado del producto: ' + error.message);
      } else {
        await cargarHistorialPedidos(idSede);
      }
    } catch (e: any) {
      alert('Error: ' + e.message);
    }
  }

  async function pasarFaltantesAlListadoActual() {
    const idSede = Number(sesion?.sede_id || sedeIdActual);
    let agregadosCount = 0;
    const nuevasCategorias: {
      paletas: { [key: string]: number };
      produccion: { [key: string]: number };
      insumos: { [key: string]: number };
    } = {
      paletas: {},
      produccion: {},
      insumos: {},
    };

    const mapeoColumnasATab: { [key: string]: CategoriaTab } = {
      pedidos_paletas: 'paletas',
      pedidos_produccion: 'produccion',
      pedidos_insumos: 'insumos',
    };

    for (const ped of historialPedidosBD) {
      let pedidoModificado = false;
      const actualizacionesBD: any = {};

      (['pedidos_paletas', 'pedidos_produccion', 'pedidos_insumos'] as const).forEach((colCat) => {
        const mapa = ped[colCat];
        if (mapa && typeof mapa === 'object') {
          const tabDestino = mapeoColumnasATab[colCat];
          const nuevoMapaCat = { ...mapa };
          let colModificada = false;

          Object.entries(mapa).forEach(([nomProd, val]: [string, any]) => {
            const entregado = obtenerEstadoEntregado(val);
            const cant = obtenerCantidadPlana(val);

            if (!entregado && cant > 0) {
              nuevasCategorias[tabDestino][nomProd] = (nuevasCategorias[tabDestino][nomProd] || 0) + cant;
              agregadosCount++;

              nuevoMapaCat[nomProd] = {
                cantidad: cant,
                entregado: true,
              };
              colModificada = true;
              pedidoModificado = true;
            }
          });

          if (colModificada) {
            actualizacionesBD[colCat] = nuevoMapaCat;
          }
        }
      });

      if (pedidoModificado) {
        actualizacionesBD.estado = 'entregado';

        await supabase
          .from('pedidos_insumos')
          .update(actualizacionesBD)
          .eq('id', ped.id);
      }
    }

    if (agregadosCount === 0) {
      alert('ℹ️ No hay productos faltantes en los pedidos de hoy.');
      return;
    }

    setPedidosCategorias((prev) => ({
      paletas: { ...prev.paletas, ...nuevasCategorias.paletas },
      produccion: { ...prev.produccion, ...nuevasCategorias.produccion },
      insumos: { ...prev.insumos, ...nuevasCategorias.insumos },
    }));

    await cargarHistorialPedidos(idSede);
    alert(`✅ ¡Se han cargado los ${agregadosCount} producto(s) faltantes!`);
  }

  async function handleGuardarCierreFinal() {
    if (guardandoCierre) return;

    if (resumenPedidoActual.length > 0) {
      alert('⚠️ Tienes productos en el Módulo de Pedidos sin enviar a bodega.');
      return;
    }

    // Verificar si la caja está abierta para guardar todo; si ya está cerrada, solo vuelve al login
    const idSede = Number(sesion?.sede_id || sedeIdActual);
    const inicioDia = obtenerInicioDiaColombia();
    let estadoCajaActual = cajaDataActual?.estado || null;

    if (cajaIdActual) {
      const { data: cajaEstadoBD, error: errorEstadoCaja } = await supabase
        .from('caja')
        .select('estado')
        .eq('id', cajaIdActual)
        .maybeSingle();

      if (!errorEstadoCaja && cajaEstadoBD) {
        estadoCajaActual = cajaEstadoBD.estado;
      }
    } else {
      const { data: cajaHoyBD, error: errorCajaHoy } = await supabase
        .from('caja')
        .select('id, estado')
        .eq('sede_id', idSede)
        .gte('fecha', inicioDia)
        .order('id', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!errorCajaHoy && cajaHoyBD) {
        estadoCajaActual = cajaHoyBD.estado;
      }
    }

    if (estadoCajaActual !== 'abierta') {
      localStorage.removeItem('martineto_session');
      router.replace('/login');
      return;
    }

    if (nominasDiaBD.length === 0) {
      alert('⚠️ No se puede realizar el cierre sin registrar el pago de nómina del día.');
      return;
    }

    const efectivoSistema = efectivoBaseCajaInicial + totalEfectivoJornada - totalGastosHoy - totalNominasHoy;

    // Si el efectivo en sistema es negativo, el físico es 0 automáticamente
    const fisicoIngresado =
      efectivoSistema < 0 ? 0 : dineroFisicoCierre === '' ? 0 : Number(dineroFisicoCierre);

    if (efectivoSistema >= 0 && (dineroFisicoCierre === '' || fisicoIngresado < 0)) {
      alert('⚠️ Ingresa cuánto dinero físico hay en caja para cerrar.');
      return;
    }

    const { fisicoFinal, diferencia: diferenciaCalculada } = calcularDiferenciaCaja(
      efectivoSistema,
      fisicoIngresado
    );

    const fechaRealSQL = obtenerFechaHoraColombia();

    setGuardandoCierre(true);
    try {
      const usuarioId = sesion?.usuario_id || sesion?.id;
      const totalPaletasContadas =
        totalPaletasCierre === '' ? obtenerStockActualBD('Total Paletas') : Number(totalPaletasCierre);

      const detalleEmpaquesCierre: { [key: string]: number } = {};
      const unidadesVendidas: { [key: string]: number } = {};

      listaEmpaquesFiltrados.forEach((emp) => {
        const val = cantidadesCierre[emp];
        const contado = val !== '' && val !== null && val !== undefined ? Number(val) : obtenerStockActualBD(emp);
        detalleEmpaquesCierre[emp] = contado;

        const stockViejo = obtenerStockActualBD(emp);
        const vendidas = stockViejo - contado;
        unidadesVendidas[emp] = vendidas > 0 ? vendidas : 0;
      });

      const stockPaletaViejo = obtenerStockActualBD('Total Paletas');
      const paletasVendidas = Math.max(0, stockPaletaViejo - totalPaletasContadas);

      await supabase.from('inventario_diario').insert([
        {
          sede_id: idSede,
          usuario_id: Number(usuarioId),
          tipo_movimiento: 'cierre',
          total_paletas: totalPaletasContadas,
          detalle_paletas: { vendidas: paletasVendidas },
          detalle_empaques: detalleEmpaquesCierre,
          observaciones: observacionesCierre || 'Cierre de turno',
          turno_id: sesion?.turno_id ? Number(sesion.turno_id) : null,
          fecha_registro: fechaRealSQL,
        },
      ]);

      for (const [nombreEmp, cantContada] of Object.entries(detalleEmpaquesCierre)) {
        const empReg = empaquesBD.find(
          (e) => (e.nombre || '').toLowerCase().trim() === nombreEmp.toLowerCase().trim()
        );
        if (empReg) {
          const vendidasEmp = unidadesVendidas[nombreEmp] || 0;
          await supabase
            .from('inventario_empaques_sedes')
            .update({
              stock: cantContada,
              vendidas: vendidasEmp,
              fecha_actualizacion: fechaRealSQL,
            })
            .eq('id', empReg.id);
        }
      }

      const paletaReg = empaquesBD.find((e) => (e.nombre || '').toLowerCase().trim() === 'total paletas');
      if (paletaReg) {
        await supabase
          .from('inventario_empaques_sedes')
          .update({
            stock: totalPaletasContadas,
            vendidas: paletasVendidas,
            fecha_actualizacion: fechaRealSQL,
          })
          .eq('id', paletaReg.id);
      }

      const { data: empaquesSedeData } = await supabase
        .from('inventario_empaques_sedes')
        .select('nombre, vendidas')
        .eq('sede_id', idSede);

      const mapaProductosVendidos: { [key: string]: number } = {};

      if (empaquesSedeData) {
        empaquesSedeData.forEach((item: any) => {
          mapaProductosVendidos[item.nombre] = Number(item.vendidas || 0);
        });
      }

      const { data: registroHistExistente } = await supabase
        .from('historico_ventas')
        .select('id')
        .eq('sede_id', idSede)
        .gte('fecha', inicioDia)
        .maybeSingle();

      const payloadHistorico = {
        sede_id: idSede,
        productos: mapaProductosVendidos,
        fecha: fechaRealSQL,
      };

      if (registroHistExistente) {
        await supabase.from('historico_ventas').update(payloadHistorico).eq('id', registroHistExistente.id);
      } else {
        await supabase.from('historico_ventas').insert([payloadHistorico]);
      }

      if (cajaIdActual) {
        await supabase
          .from('caja')
          .update({
            efectivo_cierre: efectivoSistema,
            efectivo_fisico: fisicoFinal,
            monto_gasto: totalGastosHoy,
            nequi: totalNequiJornada,
            daviplata: totalDaviplataJornada,
            rappi: totalRappiJornada,
            otros: totalOtrosJornada,
            diferencia: diferenciaCalculada,
            estado: 'cerrada',
          })
          .eq('id', cajaIdActual);
      }

      alert(
        `✅ Cierre registrado correctamente. ${
          diferenciaCalculada !== 0
            ? `⚠️ Diferencia en efectivo: ${diferenciaCalculada < 0 ? '-' : '+'}${formatearMoneda(
                Math.abs(diferenciaCalculada)
              )}`
            : '✓ Sin diferencias en caja.'
        }`
      );

      localStorage.removeItem('martineto_session');
      router.replace('/login');
    } catch (e: any) {
      alert('Error al guardar el cierre: ' + e.message);
    } finally {
      setGuardandoCierre(false);
    }
  }

  async function crearNuevoProductoBD() {
    if (guardandoProducto) return;
    const idSede = Number(sesion?.sede_id || sedeIdActual);
    const nombreLimpio = nuevoProdNombre.trim();

    if (!nombreLimpio) {
      alert('⚠️ El nombre del producto es obligatorio.');
      return;
    }

    if (!nuevoProdCategoria) {
      alert('⚠️ Debe seleccionar una categoría.');
      return;
    }

    setGuardandoProducto(true);

    try {
      const nuevoProductoObj = {
        nombre: nombreLimpio,
        categoria: nuevoProdCategoria,
        grupo: nuevoProdCategoria,
        donde_comprar: 'Insumos',
        sede_id: idSede,
        activo: true,
        stock: 0,
      };

      const { data, error } = await supabase.from('producto').insert([nuevoProductoObj]).select();

      if (error) {
        alert('Error guardando en la base de datos: ' + error.message);
        return;
      }

      alert(`✅ ¡Producto "${nombreLimpio}" creado con éxito!`);

      if (data && data.length > 0) {
        const prodFormateado = {
          ...data[0],
          nombre: data[0].nombre,
          categoriaLimpia: String(data[0].categoria || '').trim().toLowerCase(),
          donde_comprar: data[0].donde_comprar || 'Insumos',
          activo: true,
        };

        setProductosInsumosBD((prev) =>
          [...prev, prodFormateado].sort((a, b) =>
            (a.nombre || '').localeCompare(b.nombre || '', 'es', { sensitivity: 'base' })
          )
        );
      }

      setNuevoProdNombre('');
      setNuevoProdCategoria('');
      setMostrarModalNuevoProd(false);
    } finally {
      setGuardandoProducto(false);
    }
  }

  const obtenerResumenPedidoActual = () => {
    const listaResumen: { categoria: string; nombre: string; cantidad: number }[] = [];
    (Object.keys(pedidosCategorias) as CategoriaTab[]).forEach((cat) => {
      const itemsCat = pedidosCategorias[cat];
      Object.entries(itemsCat || {}).forEach(([nombreProd, cant]) => {
        const num = Number(cant) || 0;
        if (num > 0) {
          listaResumen.push({ categoria: cat, nombre: nombreProd, cantidad: num });
        }
      });
    });
    return listaResumen.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' }));
  };

  const resumenPedidoActual = obtenerResumenPedidoActual();

  async function borrarPedidosBD(idsABorrar: number[]) {
    if (idsABorrar.length === 0 || eliminandoPedido) return;
    if (!confirm(`¿Estás segura de eliminar permanentemente este pedido?`)) return;

    setEliminandoPedido(true);
    try {
      const idSede = Number(sesion?.sede_id || sedeIdActual);
      const { error } = await supabase
        .from('pedidos_insumos')
        .delete()
        .in('id', idsABorrar);

      if (error) {
        alert('Error al eliminar en la base de datos: ' + error.message);
      } else {
        alert('✅ Pedido eliminado correctamente.');
        await cargarHistorialPedidos(idSede);
      }
    } finally {
      setEliminandoPedido(false);
    }
  }

  const totalEfectivoVentasPos = ventasDiaBD.reduce((acc, v) => acc + (Number(v.pago_efectivo) || 0), 0);
  const totalNequiVentasPos = ventasDiaBD.reduce((acc, v) => acc + (Number(v.pago_nequi) || 0), 0);
  const totalDaviplataVentasPos = ventasDiaBD.reduce((acc, v) => acc + (Number(v.pago_daviplata) || 0), 0);
  const totalRappiVentasPos = ventasDiaBD.reduce((acc, v) => acc + (Number(v.rappi) || 0), 0);
  const totalOtrosVentasPos = ventasDiaBD.reduce((acc, v) => acc + (Number(v.otros) || 0), 0);
  const totalDescuentosVentasPos = ventasDiaBD.reduce((acc, v) => acc + (Number(v.descuento) || 0), 0);

  const efectivoBaseCajaInicial = Number(baseCaja || cajaDataActual?.monto_apertura || 0);

  const totalEfectivoJornada = totalEfectivoVentasPos + (Number(cajaDataActual?.efectivo_cierre || externoEfectivo) || 0);
  const totalNequiJornada = totalNequiVentasPos + (Number(cajaDataActual?.nequi || externoNequi) || 0);
  const totalDaviplataJornada = totalDaviplataVentasPos + (Number(cajaDataActual?.daviplata || externoDaviplata) || 0);
  const totalRappiJornada = totalRappiVentasPos + (Number(cajaDataActual?.rappi || externoRappi) || 0);
  const totalOtrosJornada = totalOtrosVentasPos + (Number(cajaDataActual?.otros || externoOtros) || 0);

  const granTotalVentasJornada = totalEfectivoJornada + totalNequiJornada + totalDaviplataJornada + totalRappiJornada + totalOtrosJornada;
  const granTotalVentasBD = totalEfectivoVentasPos + totalNequiVentasPos + totalDaviplataVentasPos + totalRappiVentasPos + totalOtrosVentasPos;

  if (cargando) {
    return (
      <main className="min-h-screen bg-[#004e8c] flex items-center justify-center text-xs font-bold font-sans text-white">
        Cargando POS...
      </main>
    );
  }

  const esTurnoMañanaApertura = (sesion?.turno_nombre || '').toLowerCase().includes('mañana') || (sesion?.turno_nombre || '').toLowerCase().includes('apertura');

  const efectivoCajaSistema = efectivoBaseCajaInicial + totalEfectivoJornada - totalGastosHoy - totalNominasHoy;
  const fisicoNumCierre = efectivoCajaSistema < 0 ? 0 : (dineroFisicoCierre === '' ? 0 : Number(dineroFisicoCierre));
  const { diferencia: diferenciaCierreVal } = calcularDiferenciaCaja(efectivoCajaSistema, fisicoNumCierre);

  return (
    <main className="min-h-screen bg-[#004e8c] text-[#f1f5f9] p-4 font-sans max-w-[1600px] mx-auto space-y-4 relative">
      <header className="bg-[#0b2b48] border border-[#0066b3] p-4 rounded-2xl flex justify-between items-center shadow-lg">
        <div>
          <h1 className="text-base md:text-lg font-black text-white flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-[#00a4ef] inline-block"></span>
            🍦 {nombreSedeActual.toUpperCase()} (POS)
          </h1>
          <p className="text-xs text-sky-200 mt-1">
            Operador en Turno: <b className="text-white">{sesion?.nombre || sesion?.usuario_nombre || 'Operador'}</b> ({sesion?.turno_nombre || 'DÍA COMPLETO'})
          </p>
        </div>
      </header>

      <nav className="sticky top-2 z-40 flex items-center gap-2 bg-[#0b2b48]/95 backdrop-blur-md p-2 rounded-2xl border border-[#0066b3] shadow-xl overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => setModuloActivo('movimientos')}
          className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase whitespace-nowrap transition-all cursor-pointer ${
            moduloActivo === 'movimientos' ? 'bg-[#00a4ef] text-white shadow-md' : 'bg-[#051829] text-sky-300 border border-[#0066b3] hover:text-white'
          }`}
        >
1. 📦 APERTURA Y MOVIMIENTOS
        </button>
        <button
          type="button"
          onClick={() => {
            if (bloqueadoPorApertura) {
              alert('⚠️ Debes registrar primero la Base de Caja y la Apertura en el Módulo 1.');
              return;
            }
            setModuloActivo('pedidos');
          }}
          className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase whitespace-nowrap transition-all cursor-pointer ${
            moduloActivo === 'pedidos' ? 'bg-[#00a4ef] text-white shadow-md' : 'bg-[#051829] text-sky-300 border border-[#0066b3] hover:text-white'
          }`}
        >
2. 🚚 PEDIDOS
        </button>
        <button
          type="button"
          onClick={() => {
            if (bloqueadoPorApertura) {
              alert('⚠️ Debes registrar primero la Base de Caja y la Apertura en el Módulo 1.');
              return;
            }
            setModuloActivo('gastos');
          }}
          className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase whitespace-nowrap transition-all cursor-pointer ${
            moduloActivo === 'gastos' ? 'bg-amber-600 text-white shadow-md' : 'bg-[#051829] text-sky-300 border border-[#0066b3] hover:text-white'
          }`}
        >
3. 💸 GASTOS
        </button>
        <button
          type="button"
          onClick={() => {
            if (bloqueadoPorApertura) {
              alert('⚠️ Debes registrar primero la Base de Caja y la Apertura en el Módulo 1.');
              return;
            }
            setModuloActivo('ventas');
          }}
          className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase whitespace-nowrap transition-all cursor-pointer ${
            moduloActivo === 'ventas' ? 'bg-emerald-600 text-white shadow-md' : 'bg-[#051829] text-sky-300 border border-[#0066b3] hover:text-white'
          }`}
        >
4. 🛒 VENTAS
        </button>
        <button
          type="button"
          onClick={() => {
            if (bloqueadoPorApertura) {
              alert('⚠️ Debes registrar primero la Base de Caja y la Apertura en el Módulo 1.');
              return;
            }
            setModuloActivo('nomina');
          }}
          className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase whitespace-nowrap transition-all cursor-pointer ${
            moduloActivo === 'nomina' ? 'bg-purple-600 text-white shadow-md' : 'bg-[#051829] text-sky-300 border border-[#0066b3] hover:text-white'
          }`}
        >
5. 💼 NÓMINA / TURNO
        </button>
        <button
          type="button"
          onClick={() => {
            if (bloqueadoPorApertura) {
              alert('⚠️ Debes registrar primero la Base de Caja y la Apertura en el Módulo 1.');
              return;
            }
            setModuloActivo('cierre');
          }}
          className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase whitespace-nowrap transition-all cursor-pointer ${
            moduloActivo === 'cierre' ? 'bg-rose-600 text-white shadow-md' : 'bg-[#051829] text-sky-300 border border-[#0066b3] hover:text-white'
          }`}
        >
6. 🔒 CIERRE
        </button>
      </nav>

      {bloqueadoPorApertura && (
        <div className="bg-amber-950/80 border border-amber-400/60 p-3 rounded-xl text-center text-xs text-amber-200 font-bold">
          ⚠️ ATENCIÓN: Debes registrar la Base de Caja y el <b>Conteo Físico de Apertura (Módulo 1)</b> para habilitar las funciones.
        </div>
      )}

      {/* MÓDULO 1: APERTURA Y MOVIMIENTOS */}
      {moduloActivo === 'movimientos' && (
        <div className="bg-[#0b2b48] border border-[#0066b3] p-5 rounded-2xl space-y-4 shadow-md max-w-2xl mx-auto">
          <div className="bg-[#051829] border-2 border-emerald-400/70 p-4 rounded-xl space-y-3 shadow-inner">
            <span className="text-xs font-black text-emerald-300 block uppercase border-b border-emerald-400/30 pb-1">
              💵 1. Base Inicial de Caja (Efectivo en Caja al Abrir)
            </span>
            <div className="flex gap-3">
              <input
                type="text"
                placeholder="Monto en efectivo $"
                value={formatearMoneda(baseCaja)}
                onChange={(e) => setBaseCaja(desformatearMoneda(e.target.value))}
                disabled={baseGuardada || guardandoBase}
                className="w-full bg-[#0e385e] border border-[#0066b3] text-emerald-300 font-black text-sm rounded-xl p-2.5 outline-none"
              />
              <button
                type="button"
                onClick={handleGuardarBase}
                disabled={baseGuardada || guardandoBase}
                className={`font-bold px-6 rounded-xl text-xs transition-all ${
                  baseGuardada
                    ? 'bg-emerald-950 text-emerald-300 border border-emerald-500 cursor-default'
                    : guardandoBase
                    ? 'bg-emerald-800 text-white cursor-not-allowed opacity-75'
                    : 'bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer'
                }`}
              >
                {baseGuardada ? '✓ Base Guardada' : guardandoBase ? '⏳ Guardando...' : 'Guardar Base'}
              </button>
            </div>
          </div>

          <div className="flex justify-between items-center border-b border-[#0066b3]/50 pb-2 pt-2">
            <h2 className="text-sm font-black text-white flex items-center gap-1.5">
              📦 Conteo Físico de Productos y Movimientos de Inventario
            </h2>
            <span className="bg-[#0078d4] text-white font-black text-[10px] px-3 py-1 rounded-full uppercase">
              {tipoMovimiento}
            </span>
          </div>

          <div className="space-y-1">
            <span className="text-xs text-sky-300 font-bold block uppercase">Acción a registrar:</span>
            <select
              value={tipoMovimiento}
              onChange={(e) => {
                const nuevoTipo = e.target.value;
                setTipoMovimiento(nuevoTipo);
                limpiarTotalPaletasInv();
                limpiarCantidadesInv();
              }}
              disabled={(!aperturaRealizada && baseGuardada) || guardandoMovimiento}
              className="w-full bg-[#051829] border border-[#0066b3] text-white font-black text-xs rounded-xl p-3 outline-none cursor-pointer"
            >
              {!aperturaRealizada && <option value="apertura" className="bg-[#051829] text-white">👤 Conteo Físico de Apertura (Obligatorio al iniciar día)</option>}
              <option value="nuevas" className="bg-[#051829] text-white">📦 Paletas Nuevas (Ingreso)</option>
              <option value="compras" className="bg-[#051829] text-white">🛒 Compras Directas</option>
              <option value="debaja" className="bg-[#051829] text-white">⚠️ De Baja / Mermas</option>
            </select>
          </div>

          <div className="bg-[#051829] border border-[#0066b3] p-3 rounded-xl space-y-1">
            <span className="text-xs text-sky-200 font-bold block">CANTIDAD TOTAL PARA [{tipoMovimiento.toUpperCase()}]:</span>
            <div className="flex justify-between items-center pt-1">
              <span className="text-xs text-white font-black flex items-center gap-1">🍦 Total Paletas:</span>
              <input
                type="text"
                inputMode="numeric"
                placeholder={tipoMovimiento === 'apertura' ? String(obtenerStockActualBD('Total Paletas')) : '0'}
                value={totalPaletasInventario}
                onChange={(e) => setTotalPaletasInventario(e.target.value === '' ? '' : Number(e.target.value.replace(/\D/g, '')))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    const primerEmpaque = listaEmpaquesFiltrados[0];
                    if (primerEmpaque) inputsInventarioRefs.current[primerEmpaque]?.focus();
                  }
                }}
                disabled={guardandoMovimiento}
                className="w-28 bg-[#0e385e] text-sky-200 placeholder-sky-300/40 font-black text-center text-sm rounded-lg p-2 outline-none border border-[#0066b3]"
              />
            </div>
          </div>

          <div className="space-y-1.5 max-h-[300px] overflow-y-auto pr-1">
            <span className="text-xs text-sky-300 font-bold block uppercase">
              {tipoMovimiento === 'apertura' ? 'CONTEO DE EMPAQUES (ORDEN ALFABÉTICO):' : `CANTIDADES DE EMPAQUES A REGISTRAR (${tipoMovimiento.toUpperCase()}):`}
            </span>
            {listaEmpaquesFiltrados.map((item, index) => {
              const stockItem = obtenerStockActualBD(item);

              return (
                <div key={item} className="flex justify-between items-center bg-[#051829] p-2.5 rounded-lg border border-[#0066b3]">
                  <span className="text-xs text-white font-bold flex items-center gap-1.5">📦 {item}:</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    ref={(el) => { inputsInventarioRefs.current[item] = el; }}
                    placeholder={tipoMovimiento === 'apertura' ? String(stockItem) : '0'}
                    value={cantidadesInventario[item] ?? ''}
                    onChange={(e) =>
                      setCantidadesInventario({
                        ...cantidadesInventario,
                        [item]: e.target.value === '' ? '' : Number(e.target.value.replace(/\D/g, '')),
                      })
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const siguienteItem = listaEmpaquesFiltrados[index + 1];
                        if (siguienteItem) {
                          inputsInventarioRefs.current[siguienteItem]?.focus();
                        }
                      }
                    }}
                    disabled={guardandoMovimiento}
                    className="w-28 bg-[#0e385e] text-sky-200 placeholder-sky-300/40 font-black text-center text-xs rounded p-2 outline-none border border-[#0066b3]"
                  />
                </div>
              );
            })}
          </div>

          <textarea
            placeholder="Observaciones de inventario..."
            value={observacionesInventario}
            onChange={(e) => setObservacionesInventario(e.target.value)}
            disabled={guardandoMovimiento}
            className="w-full bg-[#051829] border border-[#0066b3] text-white text-xs p-2.5 rounded-xl outline-none resize-none h-16"
          />

          <button
            type="button"
            onClick={handleGuardarInventario}
            disabled={!baseGuardada || guardandoMovimiento}
            className={`w-full text-white font-black py-3 rounded-xl text-xs uppercase shadow-md transition-all ${
              guardandoMovimiento
                ? 'bg-sky-900 cursor-not-allowed opacity-75'
                : 'bg-[#0078d4] hover:bg-[#0086e6] cursor-pointer disabled:opacity-50'
            }`}
          >
            {guardandoMovimiento ? '⏳ Guardando y Actualizando Stock...' : `💾 Guardar Movimiento (${tipoMovimiento})`}
          </button>
        </div>
      )}

      {/* MÓDULO 2: PEDIDOS */}
      {moduloActivo === 'pedidos' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-7 bg-[#0b2b48] border border-[#0066b3] p-5 rounded-2xl space-y-4 shadow-md">
            <div className="flex justify-between items-center border-b border-[#0066b3]/50 pb-2">
              <h2 className="text-sm font-black text-white flex items-center gap-1.5">2. 🚚 Seleccionar Pedido a Bodega</h2>
              <button
                type="button"
                onClick={() => setMostrarModalNuevoProd(true)}
                disabled={enviandoPedido || guardandoProducto}
                className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs px-3 py-1.5 rounded-xl cursor-pointer shadow disabled:opacity-50 flex items-center gap-1"
              >
                <span>➕</span> Crear Nuevo Producto
              </button>
            </div>

            <div className="sticky top-16 z-30 bg-[#0b2b48] pt-2 pb-2 space-y-2 border-b border-[#0066b3]/40">
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'paletas', label: 'PALETAS' },
                    { id: 'produccion', label: 'PRODUCCIÓN' },
                    { id: 'insumos', label: 'INSUMOS' },
                  ] as const
                ).map((tab) => (
                  <button
                    type="button"
                    key={tab.id}
                    onClick={() => setTabPedido(tab.id)}
                    disabled={enviandoPedido}
                    className={`py-2 rounded-xl text-xs font-black uppercase cursor-pointer transition-all ${
                      tabPedido === tab.id ? 'bg-[#00a4ef] text-white shadow-md' : 'bg-[#051829] text-sky-300 border border-[#0066b3]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="relative">
                <input
                  type="text"
                  placeholder="🔍 Buscar producto..."
                  value={busquedaInsumoPedido}
                  onChange={(e) => setBusquedaInsumoPedido(e.target.value)}
                  className="w-full bg-[#051829] border border-[#0066b3] text-white text-xs font-bold rounded-xl p-2.5 pr-8 outline-none shadow-inner"
                />
                {busquedaInsumoPedido && (
                  <button
                    type="button"
                    onClick={() => setBusquedaInsumoPedido('')}
                    className="absolute right-3 top-3 text-sky-300 hover:text-white font-black text-xs cursor-pointer"
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>

            <div className="max-h-[350px] overflow-y-auto space-y-2 pr-1">
              {insumosFiltrados.length === 0 ? (
                <p className="text-xs text-sky-400 italic text-center py-8">No hay productos disponibles.</p>
              ) : (
                insumosFiltrados.map((prod) => (
                  <div key={prod.id || prod.nombre} className="flex justify-between items-center bg-[#051829] p-3 rounded-xl border border-[#0066b3]">
                    <div className="flex items-center gap-2">
                      {tabPedido !== 'paletas' && (
                        <button
                          type="button"
                          onClick={() => desactivarProductoDeSede(prod.id, prod.nombre)}
                          className="text-sky-400 hover:text-rose-400 font-black text-xs px-1 cursor-pointer transition-colors"
                        >
                          🗑️
                        </button>
                      )}
                      <p className="text-xs text-white font-bold">{prod.nombre}</p>
                    </div>
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="0"
                      value={pedidosCategorias[tabPedido]?.[prod.nombre] || ''}
                      onChange={(e) => {
                        const val = e.target.value.replace(/\D/g, '');
                        setPedidosCategorias({
                          ...pedidosCategorias,
                          [tabPedido]: { ...pedidosCategorias[tabPedido], [prod.nombre]: val === '' ? 0 : Number(val) },
                        });
                      }}
                      disabled={enviandoPedido}
                      className="w-24 bg-[#0e385e] text-sky-200 font-black text-center text-xs rounded-lg p-2 outline-none border border-[#0066b3]"
                    />
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="lg:col-span-5 bg-[#0b2b48] border border-[#0066b3] p-5 rounded-2xl space-y-4 shadow-md">
            <div className="flex justify-between items-center border-b border-[#0066b3]/50 pb-2">
              <h3 className="text-xs font-black text-sky-200 uppercase flex items-center gap-1.5">
                🛒 LISTADO EN CURSO ({resumenPedidoActual.length} ÍTEMS)
              </h3>
            </div>

            <div className="max-h-[260px] overflow-y-auto space-y-2 pr-1 bg-[#051829] p-3 rounded-xl border border-[#0066b3]">
              {resumenPedidoActual.length === 0 ? (
                <p className="text-xs text-sky-400 italic text-center py-6">
                  Sin productos seleccionados.
                </p>
              ) : (
                resumenPedidoActual.map((item, idx) => (
                  <div key={`${item.categoria}_${item.nombre}_${idx}`} className="bg-[#0e385e] border border-[#0066b3] p-2.5 rounded-lg flex justify-between items-center text-xs">
                    <div>
                      <span className="font-bold text-white block">{item.nombre}</span>
                      <span className="text-[10px] text-sky-300 uppercase">CAT: {item.categoria}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="bg-emerald-600 text-white font-black text-[11px] px-2 py-0.5 rounded-md">
                        {item.cantidad} un.
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setPedidosCategorias((prev) => {
                            const catActual = { ...prev[item.categoria as CategoriaTab] };
                            delete catActual[item.nombre];
                            return { ...prev, [item.categoria]: catActual };
                          });
                        }}
                        disabled={enviandoPedido}
                        className="text-sky-300 hover:text-rose-400 font-black text-sm px-1 cursor-pointer"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <textarea
              placeholder="Observaciones para el pedido a bodega..."
              value={observacionPedido}
              onChange={(e) => setObservacionPedido(e.target.value)}
              disabled={enviandoPedido}
              className="w-full bg-[#051829] border border-[#0066b3] text-white text-xs p-2.5 rounded-xl outline-none resize-none h-16"
            />

            <button
              type="button"
              onClick={enviarPedidoBodega}
              disabled={enviandoPedido}
              className={`w-full font-black py-3 rounded-xl text-xs uppercase shadow-md transition-all flex items-center justify-center gap-2 ${
                enviandoPedido
                  ? 'bg-emerald-800 text-white cursor-not-allowed opacity-75'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer'
              }`}
            >
              <span>🚀</span> {enviandoPedido ? 'ENVIANDO...' : `ENVIAR PEDIDO (${resumenPedidoActual.length} PRODUCTOS)`}
            </button>
          </div>

          <div className="lg:col-span-12 bg-[#0b2b48] border border-[#0066b3] p-5 rounded-2xl space-y-3 shadow-md mt-2">
            <div className="flex flex-wrap justify-between items-center border-b border-[#0066b3]/50 pb-2">
              <h3 className="text-xs font-black text-sky-200 uppercase">
                📋 CONTROL DE PEDIDOS SOLICITADOS HOY
              </h3>
              <button
                type="button"
                onClick={pasarFaltantesAlListadoActual}
                className="bg-amber-600 hover:bg-amber-500 text-white font-black text-xs px-3 py-1.5 rounded-xl cursor-pointer shadow transition-all flex items-center gap-1.5"
              >
                <span>🔄</span> Pasar Faltantes al Listado
              </button>
            </div>

            <div className="max-h-96 overflow-y-auto space-y-3 pr-1">
              {historialPedidosBD.length === 0 ? (
                <p className="text-xs text-sky-400 italic text-center py-6">
                  No hay pedidos solicitados hoy.
                </p>
              ) : (
                historialPedidosBD.map((ped) => {
                  const horaPed = new Date(ped.fecha).toLocaleTimeString('es-CO', {
                    timeZone: 'America/Bogota',
                    hour: '2-digit',
                    minute: '2-digit',
                  });

                  const itemsPendientes: { colCat: string; nom: string; cant: number }[] = [];

                  (['pedidos_paletas', 'pedidos_produccion', 'pedidos_insumos'] as const).forEach((colCat) => {
                    const mapa = ped[colCat];
                    if (mapa && typeof mapa === 'object') {
                      Object.entries(mapa).forEach(([nom, val]: [string, any]) => {
                        const cant = obtenerCantidadPlana(val);
                        const entregado = obtenerEstadoEntregado(val);
                        if (!entregado && cant > 0) {
                          itemsPendientes.push({ colCat, nom, cant });
                        }
                      });
                    }
                  });

                  if (itemsPendientes.length === 0) return null;

                  return (
                    <div key={ped.id} className="bg-[#051829] border border-[#0066b3] p-3.5 rounded-xl space-y-2.5">
                      <div className="flex justify-between items-center border-b border-[#0066b3]/50 pb-2">
                        <div className="flex items-center gap-2">
                          <span className="font-black text-white text-xs">
                            Pedido #{ped.id} ({horaPed}) - PENDIENTES ({itemsPendientes.length}):
                          </span>
                          <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-amber-900 text-amber-300 border border-amber-500">
                            PENDIENTE
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => borrarPedidosBD([ped.id])}
                          className="bg-rose-600 hover:bg-rose-500 text-white font-bold text-[10px] px-2 py-1 rounded cursor-pointer"
                        >
                          🗑️ Eliminar
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-1">
                        {itemsPendientes.map(({ colCat, nom, cant }) => (
                          <div key={`${ped.id}_${nom}`} className="bg-[#0e385e] border border-[#0066b3] p-2 rounded-lg flex justify-between items-center text-xs">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => toggleChuloProductoPedido(ped.id, colCat, nom)}
                                className="w-5 h-5 rounded font-black text-xs flex items-center justify-center cursor-pointer bg-[#051829] border border-sky-400 text-transparent hover:text-sky-300"
                              >
                                ✓
                              </button>
                              <span className="font-bold truncate max-w-[130px] text-white">
                                {nom}
                              </span>
                            </div>
                            <span className="bg-emerald-600 text-white font-black text-[11px] px-2 py-0.5 rounded-md">
                              {cant} un.
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* MÓDULO 3: GASTOS */}
      {moduloActivo === 'gastos' && (
        <div className="bg-[#0b2b48] border border-[#0066b3] p-5 rounded-2xl space-y-4 shadow-md max-w-2xl mx-auto">
          <div className="flex justify-between items-center border-b border-[#0066b3]/50 pb-2">
            <h2 className="text-sm font-black text-white flex items-center gap-1.5">
3. 💸 Registro de Gastos Directos de Insumos
            </h2>
            <span className="text-xs font-black text-amber-300 bg-[#051829] px-3 py-1 rounded-full border border-amber-500/40">
              Total Gastos Insumos: {formatearMoneda(totalGastosHoy) || '$ 0'}
            </span>
          </div>

          <div className="bg-[#051829] border border-[#0066b3] p-4 rounded-xl space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-2">
              <input
                type="text"
                placeholder="Concepto (ej. fresas, bolsas...)"
                value={descripcionGasto}
                onChange={(e) => setDescripcionGasto(e.target.value)}
                disabled={guardandoGasto}
                className="md:col-span-7 bg-[#0e385e] border border-[#0066b3] text-white font-bold text-xs rounded-xl p-2.5 outline-none placeholder-sky-300/40"
              />
              <input
                type="text"
                placeholder="Monto $"
                value={formatearMoneda(montoGasto)}
                onChange={(e) => setMontoGasto(desformatearMoneda(e.target.value))}
                disabled={guardandoGasto}
                className="md:col-span-3 bg-[#0e385e] border border-[#0066b3] text-amber-300 font-black text-xs rounded-xl p-2.5 outline-none"
              />
              <button
                type="button"
                onClick={handleGuardarGasto}
                disabled={guardandoGasto}
                className="md:col-span-2 bg-amber-600 hover:bg-amber-500 text-white font-black text-xs rounded-xl py-2.5 transition-all cursor-pointer shadow disabled:opacity-50"
              >
                {guardandoGasto ? '⏳...' : '+ GASTO'}
              </button>
            </div>
          </div>

          <div className="space-y-2 pt-2">
            <h3 className="text-xs font-black text-sky-200 uppercase">
              HISTORIAL DE SALIDAS DE CAJA HOY:
            </h3>

            <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
              {gastosDiaBD.length === 0 ? (
                <p className="text-xs text-sky-400 italic text-center py-6">
                  No hay gastos de insumos registrados hoy.
                </p>
              ) : (
                gastosDiaBD.map((gasto) => (
                  <div
                    key={gasto.id}
                    className="bg-[#051829] border border-[#0066b3] p-3 rounded-xl flex justify-between items-center text-xs"
                  >
                    <div>
                      <p className="font-bold text-white">{gasto.descripcion}</p>
                      <p className="text-[10px] text-sky-300">
                        Hora:{' '}
                        {new Date(gasto.fecha).toLocaleTimeString('es-CO', {
                          timeZone: 'America/Bogota',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="font-black text-amber-300 text-sm">
                        {formatearMoneda(gasto.monto)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleBorrarGastoBD(gasto.id, gasto.descripcion)}
                        className="text-sky-400 hover:text-rose-400 font-black text-xs px-1 cursor-pointer"
                      >
                        🗑️
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* MÓDULO 4: VENTAS */}
      {moduloActivo === 'ventas' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-3 bg-[#0b2b48] border border-[#0066b3] p-3 rounded-2xl shadow-md items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-xs font-black text-white uppercase flex items-center gap-1.5">
                📊 Accesos Rápidos:
              </span>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={async () => {
                  if (sedeIdActual) await cargarVentasDiaBD(sedeIdActual);
                  setMostrarModalResumenCaja(true);
                }}
                className="bg-[#0078d4] hover:bg-[#0086e6] text-white font-black text-xs px-4 py-2 rounded-xl shadow cursor-pointer transition-all flex items-center gap-1.5"
              >
                <span>📊</span> Resumen de Caja
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (sedeIdActual) await cargarVentasDiaBD(sedeIdActual);
                  setMostrarModalFacturasPagas(true);
                }}
                className="bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs px-4 py-2 rounded-xl shadow cursor-pointer transition-all flex items-center gap-1.5"
              >
                <span>📋</span> Resumen Facturas Pagas ({ventasDiaBD.length})
              </button>
            </div>
          </div>

          {modoVentas === 'pregunta' && (
            <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
              <div className="bg-[#0b2b48] border-2 border-[#0066b3] w-full max-w-md rounded-2xl p-6 space-y-5 text-center shadow-2xl">
                <div className="text-3xl">🛒</div>
                <h3 className="text-base font-black text-white">
                  ¿Deseas realizar las ventas directamente en este sistema?
                </h3>
                <p className="text-xs text-sky-200">
                  Selecciona <b>SÍ</b> para vender directamente desde mesas/pasillos o <b>NO</b> para registrar totales de otro POS.
                </p>

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setModoVentas('externo')}
                    className="w-1/2 bg-[#051829] border border-amber-500/50 hover:bg-[#08223a] text-amber-300 font-black py-3 rounded-xl text-xs uppercase cursor-pointer"
                  >
                    NO (OTRO SISTEMA)
                  </button>
                  <button
                    type="button"
                    onClick={() => setModoVentas('pos_propio')}
                    className="w-1/2 bg-emerald-600 hover:bg-emerald-500 text-white font-black py-3 rounded-xl text-xs uppercase shadow cursor-pointer"
                  >
                    SÍ (USAR ESTE SISTEMA)
                  </button>
                </div>
              </div>
            </div>
          )}

          {modoVentas === 'externo' && (
            <div className="bg-[#0b2b48] border border-[#0066b3] p-5 rounded-2xl space-y-4 shadow-md max-w-xl mx-auto">
              <div className="flex justify-between items-center border-b border-[#0066b3]/50 pb-2">
                <h2 className="text-sm font-black text-white flex items-center gap-1.5">
                  📲 Registro de Totales (Sistema Externo)
                </h2>
                <button
                  type="button"
                  onClick={() => setModoVentas('pregunta')}
                  className="text-xs text-sky-300 hover:text-white underline font-bold cursor-pointer"
                >
                  Cambiar opción
                </button>
              </div>

              <div className="bg-[#051829] border border-[#0066b3] p-4 rounded-xl space-y-3">
                <div>
                  <label className="text-xs font-bold text-sky-200 block mb-1">Total Efectivo:</label>
                  <input
                    type="text"
                    placeholder="$ 0"
                    value={formatearMoneda(externoEfectivo)}
                    onChange={(e) => setExternoEfectivo(desformatearMoneda(e.target.value))}
                    disabled={guardandoExterno}
                    className="w-full bg-[#0e385e] border border-[#0066b3] text-emerald-300 font-black text-sm rounded-xl p-2.5 outline-none"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-sky-200 block mb-1">Total Nequi:</label>
                  <input
                    type="text"
                    placeholder="$ 0"
                    value={formatearMoneda(externoNequi)}
                    onChange={(e) => setExternoNequi(desformatearMoneda(e.target.value))}
                    disabled={guardandoExterno}
                    className="w-full bg-[#0e385e] border border-[#0066b3] text-purple-300 font-black text-sm rounded-xl p-2.5 outline-none"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-sky-200 block mb-1">Total Daviplata:</label>
                  <input
                    type="text"
                    placeholder="$ 0"
                    value={formatearMoneda(externoDaviplata)}
                    onChange={(e) => setExternoDaviplata(desformatearMoneda(e.target.value))}
                    disabled={guardandoExterno}
                    className="w-full bg-[#0e385e] border border-[#0066b3] text-rose-300 font-black text-sm rounded-xl p-2.5 outline-none"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-sky-200 block mb-1">Total Rappi:</label>
                  <input
                    type="text"
                    placeholder="$ 0"
                    value={formatearMoneda(externoRappi)}
                    onChange={(e) => setExternoRappi(desformatearMoneda(e.target.value))}
                    disabled={guardandoExterno}
                    className="w-full bg-[#0e385e] border border-[#0066b3] text-orange-400 font-black text-sm rounded-xl p-2.5 outline-none"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-sky-200 block mb-1">Total Otros:</label>
                  <input
                    type="text"
                    placeholder="$ 0"
                    value={formatearMoneda(externoOtros)}
                    onChange={(e) => setExternoOtros(desformatearMoneda(e.target.value))}
                    disabled={guardandoExterno}
                    className="w-full bg-[#0e385e] border border-[#0066b3] text-sky-300 font-black text-sm rounded-xl p-2.5 outline-none"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleGuardarVentasExternas}
                  disabled={guardandoExterno}
                  className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs py-3 rounded-xl uppercase shadow transition-all cursor-pointer disabled:opacity-50 mt-2"
                >
                  {guardandoExterno ? '⏳ Guardando...' : '💾 Guardar Totales en Caja'}
                </button>
              </div>
            </div>
          )}

          {modoVentas === 'pos_propio' && (
            <div className="space-y-4">
              <div className="bg-[#0b2b48] border border-[#0066b3] p-4 rounded-2xl flex flex-wrap justify-between items-center shadow-md">
                <div>
                  <h3 className="text-xs font-black text-white uppercase flex items-center gap-1.5">
                    🛒 Consolidar y Guardar Ventas en Caja
                  </h3>
                  <p className="text-[11px] text-sky-200 mt-0.5">
                    Actualiza el registro contable diario en la base de datos de la caja.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCierreVentasPropias}
                  disabled={guardandoCierreVentas}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs px-5 py-2.5 rounded-xl shadow cursor-pointer transition-all disabled:opacity-50 uppercase flex items-center gap-2 mt-2 sm:mt-0"
                >
                  <span>💾</span> {guardandoCierreVentas ? '⏳ Guardando...' : 'Guardar Cierre de Ventas en Caja'}
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                <div className="lg:col-span-3 bg-[#0b2b48] border border-[#0066b3] p-4 rounded-2xl space-y-4 shadow-md">
                  <div className="space-y-2">
                    <div className="flex justify-between items-center border-b border-[#0066b3]/50 pb-2">
                      <span className="text-xs font-black text-white flex items-center gap-1.5 uppercase">
                        🪑 Mesas / Pasillos
                      </span>
                    </div>

                    <div className="space-y-2">
                      {mesasBD.slice(0, 5).map((mesa) => {
                        const esActiva = tipoCanalSeleccionado === 'mesa' && mesaSeleccionada === mesa.id;
                        const itemsMesa = carritosPorMesa[mesa.id] || [];
                        const totalMesa = itemsMesa.reduce((acc, i) => acc + i.precio * i.cantidad, 0);
                        const abonadoMesa = pagadoPorMesa[mesa.id] || 0;
                        const saldoMesa = Math.max(0, totalMesa - abonadoMesa);

                        const estaOcupada = itemsMesa.length > 0;
                        const estaPagadaTotal = totalMesa > 0 && saldoMesa === 0;

                        return (
                          <div
                            key={mesa.id}
                            onClick={() => {
                              setMesaSeleccionada(mesa.id);
                              setTipoCanalSeleccionado('mesa');
                            }}
                            className={`p-2.5 rounded-xl border cursor-pointer transition-all ${
                              esActiva
                                ? 'bg-[#0078d4] border-white text-white shadow-lg'
                                : estaOcupada
                                ? 'bg-rose-700/80 border-rose-400 text-white font-black shadow-md'
                                : 'bg-[#051829] border-[#0066b3] text-sky-200 hover:border-sky-400'
                            }`}
                          >
                            <div className="flex justify-between items-center font-black text-xs">
                              <div className="flex items-center gap-1.5">
                                <span>{estaOcupada ? '🔴' : '🟢'}</span>
                                <span>{mesa.nombre || `MESA ${mesa.id}`}</span>
                              </div>
                              <span className={saldoMesa > 0 ? 'text-amber-300' : 'text-emerald-300'}>
                                {saldoMesa > 0
                                  ? `Falta: ${formatearMoneda(saldoMesa)}`
                                  : estaPagadaTotal
                                  ? `Pagado`
                                  : formatearMoneda(totalMesa) || '$ 0'}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-2 border-t border-[#0066b3]/50 pt-3">
                    <div className="flex justify-between items-center border-b border-[#0066b3]/50 pb-2">
                      <span className="text-xs font-black text-sky-300 flex items-center gap-1.5 uppercase">
                        🚶 Pasillos
                      </span>
                      <button
                        type="button"
                        onClick={crearNuevoPasillo}
                        className="bg-sky-600 hover:bg-sky-500 text-white font-bold text-[10px] px-2 py-1 rounded-lg cursor-pointer flex items-center gap-1"
                      >
                        <span>➕</span> Nuevo Pasillo
                      </button>
                    </div>

                    <div className="space-y-1.5 max-h-[140px] overflow-y-auto pr-1">
                      {pasillosBD.length === 0 ? (
                        <p className="text-[11px] text-sky-400 italic py-2 text-center">
                          No hay pasillos activos.
                        </p>
                      ) : (
                        pasillosBD.map((pas) => {
                          const esActivo = tipoCanalSeleccionado === 'pasillo' && pasilloSeleccionadoId === pas.id;
                          const itemsPasillo = carritosPorPasillo[pas.id] || [];
                          const totalPas = itemsPasillo.reduce((acc, i) => acc + i.precio * i.cantidad, 0);
                          const abonadoPas = pagadoPorPasillo[pas.id] || 0;
                          const saldoPas = Math.max(0, totalPas - abonadoPas);

                          return (
                            <div
                              key={pas.id}
                              onClick={() => {
                                setPasilloSeleccionadoId(pas.id);
                                setTipoCanalSeleccionado('pasillo');
                              }}
                              className={`p-2.5 rounded-xl border cursor-pointer transition-all ${
                                esActivo
                                  ? 'bg-sky-600 border-white text-white shadow-lg'
                                  : 'bg-[#051829] border-sky-500/40 text-sky-200 hover:border-sky-400'
                              }`}
                            >
                              <div className="flex justify-between items-center font-black text-xs">
                                <span>{pas.nombre}</span>
                                <span className={saldoPas > 0 ? 'text-amber-300' : 'text-emerald-300'}>
                                  {saldoPas > 0 ? `Falta: ${formatearMoneda(saldoPas)}` : formatearMoneda(totalPas) || '$ 0'}
                                </span>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>

                  <div className="space-y-2 border-t border-[#0066b3]/50 pt-3">
                    <div className="flex justify-between items-center border-b border-[#0066b3]/50 pb-2">
                      <span className="text-xs font-black text-orange-400 flex items-center gap-1.5 uppercase">
                        🟠 Pedidos Rappi
                      </span>
                      <button
                        type="button"
                        onClick={crearNuevoPedidoRappi}
                        className="bg-orange-600 hover:bg-orange-500 text-white font-bold text-[10px] px-2 py-1 rounded-lg cursor-pointer flex items-center gap-1"
                      >
                        <span>➕</span> Nuevo Rappi
                      </button>
                    </div>

                    <div className="space-y-1.5 max-h-[140px] overflow-y-auto pr-1">
                      {pedidosRappi.length === 0 ? (
                        <p className="text-[11px] text-sky-400 italic py-2 text-center">
                          No hay pedidos activos.
                        </p>
                      ) : (
                        pedidosRappi.map((rap) => {
                          const esActivo = tipoCanalSeleccionado === 'rappi' && rappiSeleccionadoId === rap.id;
                          const subtotalRappi = rap.items.reduce((acc, i) => acc + i.precio * i.cantidad, 0);

                          return (
                            <div
                              key={rap.id}
                              onClick={() => {
                                setRappiSeleccionadoId(rap.id);
                                setTipoCanalSeleccionado('rappi');
                              }}
                              className={`p-2.5 rounded-xl border cursor-pointer transition-all flex justify-between items-center ${
                                esActivo
                                  ? 'bg-orange-600 border-white text-white shadow-lg'
                                  : 'bg-[#051829] border-orange-500/40 text-orange-200 hover:border-orange-400'
                              }`}
                            >
                              <div className="font-black text-xs flex items-center gap-2 truncate">
                                <span>🛵 {rap.codigo}</span>
                                <span className="text-white font-normal">{formatearMoneda(subtotalRappi) || '$ 0'}</span>
                              </div>
                              <button
                                type="button"
                                onClick={(e) => eliminarPedidoRappi(rap.id, e)}
                                className="text-white/80 hover:text-rose-200 font-bold text-xs p-1 rounded transition-colors cursor-pointer"
                              >
                                🗑️
                              </button>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-6 bg-[#0b2b48] border border-[#0066b3] p-4 rounded-2xl space-y-3 shadow-md">
                  <div className="flex justify-between items-center border-b border-[#0066b3]/50 pb-2">
                    <span className="text-xs font-black uppercase text-white">
                      📁 Catálogo de Productos para Venta
                    </span>
                    <button
                      type="button"
                      onClick={() => setModoVentas('pregunta')}
                      className="text-[10px] text-sky-300 hover:text-white underline font-bold cursor-pointer"
                    >
                      Cambiar Opción
                    </button>
                  </div>

                  <div className="space-y-2">
                    <input
                      type="text"
                      placeholder="🔍 Buscar producto por nombre..."
                      value={busquedaProductoVenta}
                      onChange={(e) => setBusquedaProductoVenta(e.target.value)}
                      className="w-full bg-[#051829] border border-[#0066b3] text-white text-xs font-bold rounded-xl p-2.5 outline-none"
                    />

                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                      <button
                        type="button"
                        onClick={() => setCategoriaVentaFiltro('TODAS')}
                        className={`px-3 py-1 rounded-lg text-[11px] font-black uppercase cursor-pointer whitespace-nowrap ${
                          categoriaVentaFiltro === 'TODAS'
                            ? 'bg-[#00a4ef] text-white'
                            : 'bg-[#051829] text-sky-300 border border-[#0066b3]'
                        }`}
                      >
                        ⭐ TODAS
                      </button>
                      {categoriasVentaDisponibles.map((cat) => (
                        <button
                          type="button"
                          key={cat}
                          onClick={() => setCategoriaVentaFiltro(cat)}
                          className={`px-3 py-1 rounded-lg text-[11px] font-black uppercase cursor-pointer whitespace-nowrap ${
                            categoriaVentaFiltro.toLowerCase() === cat.toLowerCase()
                              ? 'bg-[#00a4ef] text-white'
                              : 'bg-[#051829] text-sky-300 border border-[#0066b3]'
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="max-h-[380px] overflow-y-auto pr-1">
                    {productosVentaFiltrados.length === 0 ? (
                      <p className="text-xs text-sky-400 italic text-center py-10">
                        No hay productos disponibles.
                      </p>
                    ) : (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {productosVentaFiltrados.map((prod) => {
                          const esCorralito = (prod.nombre || '').toLowerCase().includes('corralito');

                          return (
                            <div
                              key={prod.id}
                              className="bg-[#051829] border border-[#0066b3] p-2.5 rounded-xl flex flex-col justify-between text-left space-y-2 shadow"
                            >
                              <div>
                                <p className="text-xs font-bold text-white line-clamp-2">{prod.nombre}</p>
                                <p className="text-[10px] text-sky-300 uppercase mt-0.5">{prod.categoria || 'General'}</p>
                                <p className="text-xs font-black text-emerald-300 mt-1">
                                  {formatearMoneda(prod.precio)}
                                </p>
                              </div>

                              {esCorralito ? (
                                <div className="grid grid-cols-2 gap-1.5 pt-1">
                                  <button
                                    type="button"
                                    onClick={() => agregarProductoACarrito(prod, false)}
                                    className="bg-[#0078d4] hover:bg-[#0086e6] text-white font-bold text-[10px] py-1.5 rounded-lg cursor-pointer transition-all uppercase text-center"
                                  >
                                    Local
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => agregarProductoACarrito(prod, true)}
                                    className="bg-amber-600 hover:bg-amber-500 text-white font-bold text-[10px] py-1.5 rounded-lg cursor-pointer transition-all uppercase text-center"
                                  >
                                    Llevar
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => agregarProductoACarrito(prod, false)}
                                  className="w-full bg-[#0078d4] hover:bg-[#0086e6] text-white font-bold text-[11px] py-1.5 rounded-lg cursor-pointer transition-all uppercase text-center mt-1"
                                >
                                  + Agregar
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                <div className="lg:col-span-3 bg-[#0b2b48] border border-[#0066b3] p-4 rounded-2xl space-y-3 shadow-md">
                  <div className="flex justify-between items-center border-b border-[#0066b3]/50 pb-2">
                    <span className="text-xs font-black uppercase text-white">
                      {tipoCanalSeleccionado === 'mesa'
                        ? `🛒 ${mesasBD.find((m) => m.id === mesaSeleccionada)?.nombre || 'MESA'}`
                        : tipoCanalSeleccionado === 'pasillo'
                        ? `🚶 ${pasillosBD.find((p) => p.id === pasilloSeleccionadoId)?.nombre || 'PASILLO'}`
                        : `🛵 RAPPI: ${rappiActual ? rappiActual.codigo : 'NINGUNO'}`}
                    </span>

                    <div className="flex items-center gap-1">
                      {(tipoCanalSeleccionado === 'mesa' || tipoCanalSeleccionado === 'pasillo') && carritoActual.length > 0 && (
                        <button
                          type="button"
                          onClick={abrirModalTransferir}
                          className="bg-amber-600 hover:bg-amber-500 text-white font-bold text-[10px] px-2 py-1 rounded-lg transition-all flex items-center gap-1"
                          title="Transferir consumo a otra mesa o pasillo"
                        >
                          🔄 TRANSFERIR
                        </button>
                      )}

                      {tipoCanalSeleccionado === 'mesa' && mesaSeleccionada && (carritosPorMesa[mesaSeleccionada]?.length || 0) > 0 && (
                        <button
                          type="button"
                          onClick={() => liberarMesaLimpia(mesaSeleccionada)}
                          className="bg-rose-700 hover:bg-rose-600 text-white font-bold text-[10px] px-2 py-1 rounded-lg transition-all"
                        >
                          🚪 LIBERAR
                        </button>
                      )}

                      {tipoCanalSeleccionado === 'pasillo' && pasilloSeleccionadoId && (
                        <button
                          type="button"
                          onClick={() => liberarPasillo(pasilloSeleccionadoId)}
                          className="bg-rose-700 hover:bg-rose-600 text-white font-bold text-[10px] px-2 py-1 rounded-lg transition-all"
                        >
                          🚪 LIBERAR
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="max-h-[220px] overflow-y-auto space-y-2 pr-1 bg-[#051829] p-2.5 rounded-xl border border-[#0066b3]">
                    {carritoActual.length === 0 ? (
                      <p className="text-xs text-sky-400 italic text-center py-8">
                        Mesa/Canal libre.
                      </p>
                    ) : (
                      carritoActual.map((item, idx) => (
                        <div key={`${item.id}_${item.nombre}_${idx}`} className="bg-[#0e385e] border border-[#0066b3] p-2 rounded-lg flex justify-between items-center text-xs">
                          <div className="max-w-[110px]">
                            <p className="font-bold text-white truncate">{item.nombre}</p>
                            <p className="text-[10px] text-emerald-300 font-bold">{formatearMoneda(item.precio * item.cantidad)}</p>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => cambiarCantidadItem(item.id, -1, item.nombre)}
                              className="bg-[#051829] border border-[#0066b3] text-white font-black text-xs px-2 py-0.5 rounded cursor-pointer"
                            >
                              -
                            </button>
                            <span className="font-black text-white text-xs">{item.cantidad}</span>
                            <button
                              type="button"
                              onClick={() => cambiarCantidadItem(item.id, 1, item.nombre)}
                              className="bg-[#051829] border border-[#0066b3] text-white font-black text-xs px-2 py-0.5 rounded cursor-pointer"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="bg-[#051829] border border-[#0066b3] p-2.5 rounded-xl space-y-1.5">
                    <span className="text-[11px] text-purple-300 font-black block uppercase">➕ ADICIÓN ($)</span>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="$ Monto"
                        value={formatearMoneda(valorAdicionInput)}
                        onChange={(e) => setValorAdicionInput(desformatearMoneda(e.target.value))}
                        className="w-full bg-[#0e385e] border border-[#0066b3] text-purple-300 font-bold text-xs p-1.5 rounded-lg outline-none"
                      />
                      <button
                        type="button"
                        onClick={agregarAdicionDirecta}
                        className="bg-purple-600 hover:bg-purple-500 text-white font-black text-xs px-3 py-1.5 rounded-lg cursor-pointer"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <div className="bg-[#051829] border border-[#0066b3] p-3 rounded-xl space-y-1 text-xs">
                    <div className="flex justify-between items-center text-sky-200">
                      <span>Consumo Total:</span>
                      <span className="font-bold text-white">{formatearMoneda(totalConsumidoMesa) || '$ 0'}</span>
                    </div>
                    {abonosMesaActual > 0 && (
                      <div className="flex justify-between items-center text-sky-300">
                        <span>Abonado / Pagado:</span>
                        <span className="font-bold text-sky-200">{formatearMoneda(abonosMesaActual)}</span>
                      </div>
                    )}
                    <div className="flex justify-between items-center text-emerald-300 font-black text-sm pt-1 border-t border-[#0066b3]/50">
                      <span>Saldo Pendiente:</span>
                      <span>{formatearMoneda(saldoFaltanteMesa) || '$ 0'}</span>
                    </div>
                  </div>

                  {tipoCanalSeleccionado === 'mesa' || tipoCanalSeleccionado === 'pasillo' ? (
                    <button
                      type="button"
                      onClick={() => {
                        if (saldoFaltanteMesa <= 0) {
                          alert('ℹ️ Sin saldo pendiente por cobrar.');
                          return;
                        }
                        setMostrarModalPago(true);
                      }}
                      disabled={saldoFaltanteMesa <= 0}
                      className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs py-3 rounded-xl uppercase shadow cursor-pointer disabled:opacity-50"
                    >
                      💳 COBRAR SALDO ({formatearMoneda(saldoFaltanteMesa) || '$ 0'})
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleEntregarPedidoRappiDirecto}
                      disabled={carritoActual.length === 0 || guardandoVenta}
                      className="w-full bg-orange-600 hover:bg-orange-500 text-white font-black text-xs py-3 rounded-xl uppercase shadow cursor-pointer disabled:opacity-50"
                    >
                      🚀 ENTREGAR Y REGISTRAR RAPPI
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* MÓDULO 5: NÓMINA Y CAMBIO DE TURNO */}
      {moduloActivo === 'nomina' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-6 bg-[#0b2b48] border border-[#0066b3] p-5 rounded-2xl space-y-4 shadow-md">
            <div className="flex justify-between items-center border-b border-[#0066b3]/50 pb-2">
              <h2 className="text-sm font-black text-white flex items-center gap-1.5">
5. 💼 Registro de Nómina
              </h2>
              <span className="bg-purple-900/60 border border-purple-500/50 text-purple-200 text-[10px] font-black px-2.5 py-1 rounded-full uppercase">
                Turno: {sesion?.turno_nombre || 'General'}
              </span>
            </div>

            <div className="bg-[#051829] border border-[#0066b3] p-4 rounded-xl space-y-3">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setTipoPersonaNomina('operador')}
                  className={`w-1/2 py-2 rounded-lg text-xs font-black uppercase cursor-pointer ${
                    tipoPersonaNomina === 'operador'
                      ? 'bg-purple-600 text-white'
                      : 'bg-[#0e385e] text-sky-300 border border-[#0066b3]'
                  }`}
                >
                  👤 Operador ({sesion?.nombre || sesion?.usuario_nombre || 'Actual'})
                </button>
                <button
                  type="button"
                  onClick={() => setTipoPersonaNomina('ayudante')}
                  className={`w-1/2 py-2 rounded-lg text-xs font-black uppercase cursor-pointer ${
                    tipoPersonaNomina === 'ayudante'
                      ? 'bg-purple-600 text-white'
                      : 'bg-[#0e385e] text-sky-300 border border-[#0066b3]'
                  }`}
                >
                  🤝 Ayudante
                </button>
              </div>

              {tipoPersonaNomina === 'ayudante' && (
                <div>
                  <label className="text-xs text-sky-200 font-bold block mb-1">Seleccionar Ayudante:</label>
                  <select
                    value={ayudanteSeleccionadoId}
                    onChange={(e) => setAyudanteSeleccionadoId(e.target.value)}
                    className="w-full bg-[#0e385e] border border-[#0066b3] text-white p-2.5 rounded-xl outline-none font-bold cursor-pointer text-xs"
                  >
                    {usuariosBD.length === 0 ? (
                      <option value="" disabled className="bg-[#0e385e] text-sky-300">
                        -- Sin usuarios registrados --
                      </option>
                    ) : (
                      usuariosBD.map((u) => (
                        <option key={u.id} value={u.id} className="bg-[#0e385e] text-white font-bold py-1">
                          {u.nombre_completo}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs text-sky-200 font-bold block mb-1">Horas Día:</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="0.0"
                    value={horasDiaNomina}
                    onChange={(e) => {
                      const val = e.target.value.replace(',', '.');
                      if (val === '' || /^\d*\.?\d*$/.test(val)) {
                        setHorasDiaNomina(val);
                      }
                    }}
                    className="w-full bg-[#0e385e] border border-[#0066b3] text-white font-bold text-xs p-2.5 rounded-xl outline-none"
                  />
                </div>

                <div>
                  <label className="text-xs text-sky-200 font-bold block mb-1">Horas Noche:</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="0.0"
                    value={horasNocheNomina}
                    onChange={(e) => {
                      const val = e.target.value.replace(',', '.');
                      if (val === '' || /^\d*\.?\d*$/.test(val)) {
                        setHorasNocheNomina(val);
                      }
                    }}
                    className="w-full bg-[#0e385e] border border-[#0066b3] text-white font-bold text-xs p-2.5 rounded-xl outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs text-sky-200 font-bold block mb-1">Total a Pagar ($):</label>
                <input
                  type="text"
                  placeholder="$ 0"
                  value={formatearMoneda(montoTotalNomina)}
                  onChange={(e) => setMontoTotalNomina(desformatearMoneda(e.target.value))}
                  className="w-full bg-[#0e385e] border border-[#0066b3] text-purple-300 font-black text-sm p-2.5 rounded-xl outline-none"
                />
              </div>

              <button
                type="button"
                onClick={handleGuardarNomina}
                disabled={guardandoNomina}
                className="w-full bg-purple-600 hover:bg-purple-500 text-white font-black text-xs py-3 rounded-xl uppercase shadow cursor-pointer disabled:opacity-50"
              >
                {guardandoNomina ? '⏳ Guardando...' : '💾 Registrar Pago de Nómina'}
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 bg-[#0b2b48] border border-[#0066b3] p-5 rounded-2xl space-y-4 shadow-md">
            <div className="flex justify-between items-center border-b border-[#0066b3]/50 pb-2">
              <h2 className="text-sm font-black text-white flex items-center gap-1.5">
                🔄 Control y Cambio de Turno
              </h2>
            </div>

            <div className="bg-[#051829] border border-[#0066b3] p-4 rounded-xl space-y-3 text-xs">
              <p className="text-sky-200">
                Operador en Turno actual: <b className="text-white">{sesion?.nombre || sesion?.usuario_nombre}</b>
              </p>
              <p className="text-sky-200">
                Modalidad de Turno: <b className="text-amber-300">{sesion?.turno_nombre || 'DÍA COMPLETO'}</b>
              </p>

              {esTurnoMañanaApertura ? (
                <div className="space-y-3 border-t border-[#0066b3]/50 pt-3">
                  <p className="text-amber-200 font-bold">
                    ⚠️ Turno de Mañana/Apertura detectado.
                  </p>

                  <div>
                    <label className="text-sky-200 font-bold block mb-1">
                      💵 Plata física entregada al operario entrante:
                    </label>
                    <input
                      type="text"
                      placeholder="$ 0"
                      value={formatearMoneda(plataDejaEnCaja)}
                      onChange={(e) => setPlataDejaEnCaja(desformatearMoneda(e.target.value))}
                      className="w-full bg-[#0e385e] border border-[#0066b3] text-emerald-300 font-black text-sm p-2.5 rounded-xl outline-none"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => setMostrarModalCambioTurno(true)}
                    className="w-full bg-amber-600 hover:bg-amber-500 text-white font-black text-xs py-3 rounded-xl uppercase shadow cursor-pointer"
                  >
                    🔐 Entregar Turno
                  </button>
                </div>
              ) : (
                <div className="bg-[#0e385e] p-3 rounded-xl border border-[#0066b3] text-sky-200 font-bold">
                  ✓ El turno actual es <b>DÍA COMPLETO</b>.
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-12 bg-[#0b2b48] border border-[#0066b3] p-5 rounded-2xl space-y-3 shadow-md mt-2">
            <h3 className="text-xs font-black text-sky-200 uppercase flex items-center justify-between">
              <span>📋 HISTORIAL DE NÓMINAS PAGADAS HOY ({nominasDiaBD.length})</span>
            </h3>

            <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
              {nominasDiaBD.length === 0 ? (
                <p className="text-xs text-rose-300 italic text-center py-6 font-bold">
                  ⚠️ No hay pagos de nómina registrados hoy.
                </p>
              ) : (
                nominasDiaBD.map((nom) => (
                  <div key={nom.id} className="bg-[#051829] border border-[#0066b3] p-3 rounded-xl flex justify-between items-center text-xs">
                    <div>
                      <p className="font-bold text-white">{nom.concepto || 'Pago de turno'}</p>
                      <p className="text-[10px] text-sky-300">
                        Fecha Pago: {nom.fecha_pago || 'Hoy'}
                      </p>
                    </div>

                    <div className="text-right">
                      <span className="font-black text-purple-300 text-sm block">
                        {formatearMoneda(nom.monto)}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* MÓDULO 6: CIERRE */}
      {moduloActivo === 'cierre' && (
        <div className="bg-[#0b2b48] border border-[#0066b3] p-5 rounded-2xl space-y-5 shadow-md max-w-4xl mx-auto">
          <div className="flex justify-between items-center border-b border-[#0066b3]/50 pb-3">
            <h2 className="text-base font-black text-white flex items-center gap-2">
              🔒 6. MÓDULO DE CIERRE DE TURNO / DÍA
            </h2>
            <span className="bg-rose-900/60 border border-rose-500/50 text-rose-200 text-xs font-black px-3 py-1 rounded-full uppercase">
              Cierre Sede
            </span>
          </div>

          <div className="space-y-3 bg-[#051829] border border-[#0066b3] p-4 rounded-xl">
            <h3 className="text-xs font-black text-sky-300 uppercase">
              📦 Conteo Físico de Empaques y Paletas (Cierre)
            </h3>

            <div className="flex justify-between items-center bg-[#0e385e] p-3 rounded-xl border border-[#0066b3]">
              <span className="text-xs text-white font-black flex items-center gap-1.5">
                🍦 Total Paletas (Stock actual: {obtenerStockActualBD('Total Paletas')}):
              </span>
              <input
                type="text"
                inputMode="numeric"
                placeholder={String(obtenerStockActualBD('Total Paletas'))}
                value={totalPaletasCierre}
                onChange={(e) =>
                  setTotalPaletasCierre(e.target.value === '' ? '' : Number(e.target.value.replace(/\D/g, '')))
                }
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    const primerEmpaqueCierre = listaEmpaquesFiltrados[0];
                    if (primerEmpaqueCierre) inputsCierreRefs.current[primerEmpaqueCierre]?.focus();
                  }
                }}
                className="w-32 bg-[#051829] text-sky-200 placeholder-sky-300/40 font-black text-center text-sm rounded-lg p-2 outline-none border border-[#0066b3]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-60 overflow-y-auto pr-1">
              {listaEmpaquesFiltrados.map((item, index) => {
                const stockItem = obtenerStockActualBD(item);
                return (
                  <div key={item} className="flex justify-between items-center bg-[#0e385e] p-2.5 rounded-lg border border-[#0066b3]">
                    <span className="text-xs text-white font-bold truncate max-w-[160px]" title={item}>
                      📦 {item} <span className="text-[10px] text-sky-300 font-normal">({stockItem})</span>:
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      ref={(el) => { inputsCierreRefs.current[item] = el; }}
                      placeholder={String(stockItem)}
                      value={cantidadesCierre[item] ?? ''}
                      onChange={(e) =>
                        setCantidadesCierre({
                          ...cantidadesCierre,
                          [item]: e.target.value === '' ? '' : Number(e.target.value.replace(/\D/g, '')),
                        })
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          const siguienteItemCierre = listaEmpaquesFiltrados[index + 1];
                          if (siguienteItemCierre) {
                            inputsCierreRefs.current[siguienteItemCierre]?.focus();
                          }
                        }
                      }}
                      className="w-28 bg-[#051829] text-sky-200 placeholder-sky-300/40 font-black text-center text-xs rounded p-2 outline-none border border-[#0066b3]"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-3 bg-[#051829] border border-[#0066b3] p-4 rounded-xl text-xs">
            <h3 className="text-xs font-black text-sky-300 uppercase border-b border-[#0066b3]/50 pb-2">
              📊 Resumen Contable y Totales de Hoy
            </h3>

            <div className="bg-[#0e385e] border border-emerald-500/60 p-3 rounded-xl flex justify-between items-center mb-2">
              <span className="text-emerald-300 font-black">💵 Base Inicial de Caja (Apertura Módulo 1):</span>
              <span className="font-black text-white">{formatearMoneda(efectivoBaseCajaInicial) || '$ 0'}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="bg-[#0e385e] p-3 rounded-xl border border-[#0066b3] flex justify-between items-center">
                <span className="text-amber-300 font-bold">💸 Total Gastos:</span>
                <span className="font-black text-white">{formatearMoneda(totalGastosHoy) || '$ 0'}</span>
              </div>
              <div className="bg-[#0e385e] p-3 rounded-xl border border-[#0066b3] flex justify-between items-center">
                <span className="text-purple-300 font-bold">💼 Total Nóminas:</span>
                <span className="font-black text-white">{formatearMoneda(totalNominasHoy) || '$ 0'}</span>
              </div>
              <div className="bg-[#0e385e] p-3 rounded-xl border border-[#0066b3] flex justify-between items-center">
                <span className="text-emerald-300 font-bold">💵 Total Efectivo Ventas:</span>
                <span className="font-black text-white">{formatearMoneda(totalEfectivoJornada) || '$ 0'}</span>
              </div>
              <div className="bg-[#0e385e] p-3 rounded-xl border border-[#0066b3] flex justify-between items-center">
                <span className="text-purple-300 font-bold">🟣 Total Nequi:</span>
                <span className="font-black text-white">{formatearMoneda(totalNequiJornada) || '$ 0'}</span>
              </div>
              <div className="bg-[#0e385e] p-3 rounded-xl border border-[#0066b3] flex justify-between items-center">
                <span className="text-rose-300 font-bold">🔴 Total Daviplata:</span>
                <span className="font-black text-white">{formatearMoneda(totalDaviplataJornada) || '$ 0'}</span>
              </div>
              <div className="bg-[#0e385e] p-3 rounded-xl border border-[#0066b3] flex justify-between items-center">
                <span className="text-orange-300 font-bold">🟠 Total Rappi:</span>
                <span className="font-black text-white">{formatearMoneda(totalRappiJornada) || '$ 0'}</span>
              </div>
              <div className="bg-[#0e385e] p-3 rounded-xl border border-[#0066b3] flex justify-between items-center sm:col-span-2">
                <span className="text-sky-300 font-bold">💳 Total Otros:</span>
                <span className="font-black text-white">{formatearMoneda(totalOtrosJornada) || '$ 0'}</span>
              </div>
            </div>

            <div className="bg-[#0e385e] border-2 border-emerald-400 p-3.5 rounded-xl flex justify-between items-center text-sm mt-2">
              <span className="font-black text-emerald-300 uppercase">📈 Gran Total Ventas:</span>
              <span className="font-black text-white">{formatearMoneda(granTotalVentasJornada) || '$ 0'}</span>
            </div>

            <div className="bg-[#0e385e] border-2 border-sky-400 p-3.5 rounded-xl flex justify-between items-center text-sm mt-2">
              <span className="font-black text-sky-300 uppercase">
                💵 Efectivo Esperado en Caja Sistema:
              </span>
              <span className="font-black text-white">{formatearMoneda(efectivoCajaSistema) || '$ 0'}</span>
            </div>

            <div className="bg-[#0e385e] border-2 border-rose-500/60 p-4 rounded-xl space-y-3 mt-2">
              <label className="text-white font-black block uppercase">
                💵 ¿Cuánto dinero físico hay en caja? *
              </label>
              <input
                type="text"
                placeholder="$ 0"
                disabled={efectivoCajaSistema < 0}
                value={
                  efectivoCajaSistema < 0
                    ? '$ 0'
                    : dineroFisicoCierre === ''
                    ? ''
                    : formatearMoneda(dineroFisicoCierre)
                }
                onChange={(e) => setDineroFisicoCierre(desformatearMoneda(e.target.value))}
                className="w-full bg-[#051829] border border-[#0066b3] text-emerald-300 font-black text-sm p-3 rounded-xl outline-none disabled:opacity-60"
              />

              {(dineroFisicoCierre !== '' || efectivoCajaSistema < 0) && (
                <div
                  className={`p-3 rounded-lg font-black text-xs flex justify-between items-center ${
                    diferenciaCierreVal === 0
                      ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-500'
                      : 'bg-rose-950/80 text-rose-300 border border-rose-500'
                  }`}
                >
                  <span>
                    {diferenciaCierreVal === 0
                      ? '✓ Cuadre perfecto'
                      : '⚠️ Diferencia en efectivo:'}
                  </span>
                  <span className="text-sm">
                    {diferenciaCierreVal === 0
                      ? '$ 0'
                      : `${diferenciaCierreVal < 0 ? '-' : '+'}${formatearMoneda(Math.abs(diferenciaCierreVal))} ${
                          diferenciaCierreVal < 0 ? '(Faltante)' : '(Sobrante)'
                        }`}
                  </span>
                </div>
              )}
            </div>

            <textarea
              placeholder="Observaciones de cierre..."
              value={observacionesCierre}
              onChange={(e) => setObservacionesCierre(e.target.value)}
              className="w-full bg-[#0e385e] border border-[#0066b3] text-white text-xs p-3 rounded-xl outline-none resize-none h-16"
            />

            <button
              type="button"
              onClick={handleGuardarCierreFinal}
              disabled={guardandoCierre}
              className="w-full bg-rose-600 hover:bg-rose-500 text-white font-black py-3.5 rounded-xl text-xs uppercase shadow-lg transition-all cursor-pointer disabled:opacity-50"
            >
              {guardandoCierre ? '⏳ Guardando...' : '🔒 FINALIZAR CIERRE'}
            </button>
          </div>
        </div>
      )}

      {/* MODAL TRANSFERENCIA DE CONSUMO DE MESA O PASILLO */}
      {mostrarModalTransferir && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#0b2b48] border-2 border-[#0066b3] w-full max-w-md rounded-2xl p-5 space-y-4 shadow-2xl">
            <div className="flex justify-between items-center border-b border-[#0066b3]/50 pb-2">
              <h3 className="text-sm font-black text-white flex items-center gap-1.5">
                🔄 TRANSFERIR CONSUMO
              </h3>
              <button
                type="button"
                onClick={() => setMostrarModalTransferir(false)}
                className="text-sky-300 hover:text-white font-black text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="bg-[#051829] border border-[#0066b3] p-3 rounded-xl space-y-1">
                <span className="text-sky-200 font-bold block">Origen actual:</span>
                <p className="text-white font-black text-sm">
                  {tipoCanalSeleccionado === 'mesa'
                    ? `🪑 ${mesasBD.find((m) => m.id === mesaSeleccionada)?.nombre || 'Mesa'}`
                    : `🚶 ${pasillosBD.find((p) => p.id === pasilloSeleccionadoId)?.nombre || 'Pasillo'}`}
                </p>
                <p className="text-emerald-300 font-bold">
                  Consumo a mover: {formatearMoneda(totalConsumidoMesa)} (Abonos: {formatearMoneda(abonosMesaActual)})
                </p>
              </div>

              <div>
                <label className="text-sky-200 font-bold block mb-1">Tipo de Destino:</label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setTipoDestinoTransferencia('mesa');
                      const mDispo = mesasBD.find((m) => m.id !== mesaSeleccionada);
                      setDestinoSeleccionadoId(mDispo ? mDispo.id : null);
                    }}
                    className={`w-1/2 py-2 rounded-lg text-xs font-black uppercase cursor-pointer ${
                      tipoDestinoTransferencia === 'mesa'
                        ? 'bg-[#0078d4] text-white'
                        : 'bg-[#051829] text-sky-300 border border-[#0066b3]'
                    }`}
                  >
                    🪑 Hacia Mesa
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTipoDestinoTransferencia('pasillo');
                      const pDispo = pasillosBD.find((p) => p.id !== pasilloSeleccionadoId);
                      setDestinoSeleccionadoId(pDispo ? pDispo.id : null);
                    }}
                    className={`w-1/2 py-2 rounded-lg text-xs font-black uppercase cursor-pointer ${
                      tipoDestinoTransferencia === 'pasillo'
                        ? 'bg-sky-600 text-white'
                        : 'bg-[#051829] text-sky-300 border border-[#0066b3]'
                    }`}
                  >
                    🚶 Hacia Pasillo
                  </button>
                </div>
              </div>

              <div>
                <label className="text-sky-200 font-bold block mb-1">Seleccionar Destino:</label>
                {tipoDestinoTransferencia === 'mesa' ? (
                  <select
                    value={destinoSeleccionadoId || ''}
                    onChange={(e) => setDestinoSeleccionadoId(Number(e.target.value))}
                    className="w-full bg-[#051829] border border-[#0066b3] text-white p-2.5 rounded-xl outline-none font-bold cursor-pointer"
                  >
                    {mesasBD
                      .filter((m) => tipoCanalSeleccionado !== 'mesa' || m.id !== mesaSeleccionada)
                      .map((m) => (
                        <option key={m.id} value={m.id} className="bg-[#051829] text-white font-bold">
                          {m.nombre || `MESA ${m.id}`}
                        </option>
                      ))}
                  </select>
                ) : (
                  <select
                    value={destinoSeleccionadoId || ''}
                    onChange={(e) => setDestinoSeleccionadoId(Number(e.target.value))}
                    className="w-full bg-[#051829] border border-[#0066b3] text-white p-2.5 rounded-xl outline-none font-bold cursor-pointer"
                  >
                    {pasillosBD.length === 0 ? (
                      <option value="" disabled className="bg-[#051829] text-sky-300">
                        -- No hay pasillos activos --
                      </option>
                    ) : (
                      pasillosBD
                        .filter((p) => tipoCanalSeleccionado !== 'pasillo' || p.id !== pasilloSeleccionadoId)
                        .map((p) => (
                          <option key={p.id} value={p.id} className="bg-[#051829] text-white font-bold">
                            {p.nombre}
                          </option>
                        ))
                    )}
                  </select>
                )}
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setMostrarModalTransferir(false)}
                className="w-1/2 bg-[#051829] border border-[#0066b3] hover:bg-[#08223a] text-sky-200 font-bold py-2.5 rounded-xl text-xs uppercase cursor-pointer"
              >
                CANCELAR
              </button>
              <button
                type="button"
                onClick={ejecutarTransferencia}
                className="w-1/2 bg-amber-600 hover:bg-amber-500 text-white font-black py-2.5 rounded-xl text-xs uppercase shadow cursor-pointer"
              >
                CONFIRMAR
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL RESUMEN DE CAJA */}
      {mostrarModalResumenCaja && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#0b2b48] border-2 border-[#0066b3] w-full max-w-md rounded-2xl p-5 space-y-4 shadow-2xl">
            <div className="flex justify-between items-center border-b border-[#0066b3]/50 pb-2">
              <h3 className="text-sm font-black text-white flex items-center gap-1.5">
                📊 RESUMEN DE CAJA Y MEDIOS DE PAGO
              </h3>
              <button
                type="button"
                onClick={() => setMostrarModalResumenCaja(false)}
                className="text-sky-300 hover:text-white font-black text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            {cargandoResumenVentas ? (
              <p className="text-xs text-sky-300 text-center py-6">Cargando...</p>
            ) : (
              <div className="space-y-2.5 text-xs">
                <div className="bg-[#051829] border border-[#0066b3] p-3 rounded-xl space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-emerald-300 font-bold">💵 Base Inicial:</span>
                    <span className="font-black text-white">{formatearMoneda(efectivoBaseCajaInicial) || '$ 0'}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sky-200 font-bold">💵 Ventas en Efectivo:</span>
                    <span className="font-black text-white">{formatearMoneda(totalEfectivoVentasPos) || '$ 0'}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-amber-300 font-bold">💸 Gastos de Insumos:</span>
                    <span className="font-black text-white">-{formatearMoneda(totalGastosHoy) || '$ 0'}</span>
                  </div>
                  <div className="flex justify-between items-center pt-1 border-t border-[#0066b3]/50">
                    <span className="text-emerald-400 font-black uppercase">💵 Total Esperado Efectivo:</span>
                    <span className="font-black text-emerald-300 text-sm">
                      {formatearMoneda(efectivoBaseCajaInicial + totalEfectivoVentasPos - totalGastosHoy) || '$ 0'}
                    </span>
                  </div>
                </div>

                <div className="bg-[#051829] border border-[#0066b3] p-3 rounded-xl space-y-2">
                  <span className="text-[10px] text-sky-300 font-bold uppercase block border-b border-[#0066b3]/40 pb-1">
                    💳 Medios de Pago
                  </span>
                  <div className="flex justify-between items-center">
                    <span className="text-purple-300 font-bold">🟣 Nequi:</span>
                    <span className="font-black text-white">{formatearMoneda(totalNequiVentasPos) || '$ 0'}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-rose-300 font-bold">🔴 Daviplata:</span>
                    <span className="font-black text-white">{formatearMoneda(totalDaviplataVentasPos) || '$ 0'}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-orange-300 font-bold">🟠 Rappi:</span>
                    <span className="font-black text-white">{formatearMoneda(totalRappiVentasPos) || '$ 0'}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sky-300 font-bold">💳 Otros / Tarjetas:</span>
                    <span className="font-black text-white">{formatearMoneda(totalOtrosVentasPos) || '$ 0'}</span>
                  </div>
                  <div className="flex justify-between items-center border-t border-[#0066b3]/40 pt-1">
                    <span className="text-amber-300 font-bold">🎟️ Total Descuentos:</span>
                    <span className="font-black text-amber-300">{formatearMoneda(totalDescuentosVentasPos) || '$ 0'}</span>
                  </div>
                </div>

                <div className="bg-[#0e385e] border-2 border-emerald-400 p-3.5 rounded-xl flex justify-between items-center text-sm">
                  <span className="font-black text-emerald-300 uppercase">Gran Total Ventas:</span>
                  <span className="font-black text-white">{formatearMoneda(granTotalVentasBD) || '$ 0'}</span>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setMostrarModalResumenCaja(false)}
              className="w-full bg-[#0078d4] hover:bg-[#0086e6] text-white font-black py-2.5 rounded-xl text-xs uppercase cursor-pointer mt-2"
            >
              CERRAR
            </button>
          </div>
        </div>
      )}

      {/* MODAL FACTURAS PAGAS */}
      {mostrarModalFacturasPagas && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#0b2b48] border-2 border-[#0066b3] w-full max-w-2xl rounded-2xl p-5 space-y-4 shadow-2xl">
            <div className="flex justify-between items-center border-b border-[#0066b3]/50 pb-2">
              <h3 className="text-sm font-black text-white flex items-center gap-1.5">
                📋 FACTURAS PAGAS DE HOY ({ventasDiaBD.length})
              </h3>
              <button
                type="button"
                onClick={() => setMostrarModalFacturasPagas(false)}
                className="text-sky-300 hover:text-white font-black text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            {cargandoResumenVentas ? (
              <p className="text-xs text-sky-300 text-center py-8">Cargando...</p>
            ) : ventasDiaBD.length === 0 ? (
              <p className="text-xs text-sky-400 italic text-center py-8">No hay facturas pagas registradas hoy.</p>
            ) : (
              <div className="max-h-[380px] overflow-y-auto space-y-2.5 pr-1">
                {ventasDiaBD.map((venta) => {
                  const horaVenta = new Date(venta.fecha_hora || venta.created_at).toLocaleTimeString('es-CO', {
                    timeZone: 'America/Bogota',
                    hour: '2-digit',
                    minute: '2-digit',
                  });
                  const itemsVenta = Array.isArray(venta.items) ? venta.items : [];
                  const valDescuento = Number(venta.descuento) || 0;

                  return (
                    <div key={venta.id} className="bg-[#051829] border border-[#0066b3] p-3 rounded-xl space-y-2 text-xs">
                      <div className="flex justify-between items-center border-b border-[#0066b3]/50 pb-1.5">
                        <span className="font-black text-white">Factura #{venta.id} ({venta.tipo_venta || 'local'})</span>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] text-sky-300">Hora: {horaVenta}</span>
                          {valDescuento > 0 && (
                            <span className="bg-amber-700/80 text-amber-200 font-bold px-2 py-0.5 rounded text-[10px] border border-amber-500/50">
                              Desc: {formatearMoneda(valDescuento)}
                            </span>
                          )}
                          <span className="bg-emerald-600 text-white font-black px-2 py-0.5 rounded text-[11px]">
                            {formatearMoneda(venta.monto_total)}
                          </span>
                        </div>
                      </div>

                      <div className="bg-[#0e385e]/80 border border-[#0066b3]/40 p-2 rounded flex justify-between items-center">
                        <span className="text-[10px] text-sky-300 font-bold uppercase">💳 Medio de Pago:</span>
                        <span className="text-xs font-black text-amber-300">
                          {obtenerEtiquetaMediosPago(venta)}
                        </span>
                      </div>

                      <div className="space-y-1">
                        <span className="text-[10px] text-sky-300 font-bold block">Ítems comprados:</span>
                        {itemsVenta.map((it: any, idx: number) => (
                          <div key={idx} className="flex justify-between items-center bg-[#0e385e] px-2.5 py-1 rounded">
                            <span className="text-white font-bold">{it.nombre} (x{it.cantidad})</span>
                            <span className="text-emerald-300">{formatearMoneda(it.precio * it.cantidad)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              onClick={() => setMostrarModalFacturasPagas(false)}
              className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-black py-2.5 rounded-xl text-xs uppercase cursor-pointer mt-2"
            >
              CERRAR
            </button>
          </div>
        </div>
      )}

      {/* MODAL CAMBIO DE TURNO */}
      {mostrarModalCambioTurno && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#0b2b48] border-2 border-[#0066b3] w-full max-w-md rounded-2xl p-5 space-y-4 shadow-2xl">
            <div className="flex justify-between items-center border-b border-[#0066b3]/50 pb-2">
              <h3 className="text-sm font-black text-white flex items-center gap-1.5">
                🔐 CAMBIO DE TURNO Y ENTREGA DE CAJA
              </h3>
              <button
                type="button"
                onClick={() => setMostrarModalCambioTurno(false)}
                className="text-sky-300 hover:text-white font-black text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="text-sky-200 font-bold block mb-1">Operario Entrante:</label>
                <select
                  value={usuarioEntranteId}
                  onChange={(e) => setUsuarioEntranteId(e.target.value)}
                  className="w-full bg-[#051829] border border-[#0066b3] text-white p-2.5 rounded-xl outline-none font-bold cursor-pointer"
                >
                  {usuariosBD.length === 0 ? (
                    <option value="" disabled className="bg-[#051829] text-sky-300">
                      -- Sin usuarios --
                    </option>
                  ) : (
                    usuariosBD.map((u) => (
                      <option key={u.id} value={u.id} className="bg-[#051829] text-white font-bold py-1">
                        {u.nombre_completo}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label className="text-sky-200 font-bold block mb-1">Código de Acceso / Clave:</label>
                <input
                  type="password"
                  placeholder="Escribe la clave..."
                  value={claveUsuarioEntrante}
                  onChange={(e) => setClaveUsuarioEntrante(e.target.value)}
                  className="w-full bg-[#051829] border border-[#0066b3] text-white p-2.5 rounded-xl outline-none font-bold"
                />
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setMostrarModalCambioTurno(false)}
                className="w-1/2 bg-[#051829] border border-[#0066b3] hover:bg-[#08223a] text-sky-200 font-bold py-2.5 rounded-xl text-xs uppercase cursor-pointer"
              >
                CANCELAR
              </button>
              <button
                type="button"
                onClick={handleConfirmarCambioTurno}
                disabled={verificandoCambioTurno || usuariosBD.length === 0}
                className="w-1/2 bg-amber-600 hover:bg-amber-500 text-white font-black py-2.5 rounded-xl text-xs uppercase shadow cursor-pointer disabled:opacity-50"
              >
                {verificandoCambioTurno ? 'PROCESANDO...' : 'CONFIRMAR'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL COBRAR SALDO */}
      {mostrarModalPago && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#0b2b48] border-2 border-[#0066b3] w-full max-w-lg rounded-2xl p-5 space-y-4 shadow-2xl">
            <div className="flex justify-between items-center border-b border-[#0066b3]/50 pb-2">
              <h3 className="text-sm font-black text-white flex items-center gap-1.5">
                💳 COBRAR SALDO ({formatearMoneda(totalACobrar)})
              </h3>
              <button
                type="button"
                onClick={() => setMostrarModalPago(false)}
                className="text-sky-300 hover:text-white font-black text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="bg-[#051829] border border-[#0066b3] p-3 rounded-xl space-y-1">
                <div className="flex justify-between items-center text-sky-200">
                  <span>Consumo Total:</span>
                  <span className="font-bold text-white">{formatearMoneda(totalConsumidoMesa)}</span>
                </div>
                {abonosMesaActual > 0 && (
                  <div className="flex justify-between items-center text-sky-300">
                    <span>Abonado Previamente:</span>
                    <span className="font-bold text-sky-200">{formatearMoneda(abonosMesaActual)}</span>
                  </div>
                )}
                <div className="flex justify-between items-center text-emerald-300 font-black text-sm pt-1 border-t border-[#0066b3]/50">
                  <span>Saldo a Cobrar Hoy:</span>
                  <span>{formatearMoneda(saldoFaltanteMesa)}</span>
                </div>
              </div>

              <div>
                <label className="text-sky-200 font-bold block mb-1">🎟️ Descuento ($):</label>
                <input
                  type="text"
                  placeholder="$ 0"
                  value={formatearMoneda(descuentoVenta)}
                  onChange={(e) => setDescuentoVenta(desformatearMoneda(e.target.value))}
                  className="w-full bg-[#051829] border border-[#0066b3] text-amber-300 font-bold p-2.5 rounded-xl outline-none"
                />
              </div>

              <div className="space-y-2 border-t border-[#0066b3]/50 pt-2">
                <span className="font-black text-sky-200 block">MÉTODOS DE PAGO:</span>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <button
                      type="button"
                      onClick={() => autocompletarMetodoPago('efectivo')}
                      className="text-emerald-300 text-[11px] font-bold block mb-1 hover:underline cursor-pointer text-left"
                    >
                      💵 Efectivo (clic auto)
                    </button>
                    <input
                      type="text"
                      placeholder="$ 0"
                      value={formatearMoneda(pagoEfectivo)}
                      onChange={(e) => setPagoEfectivo(desformatearMoneda(e.target.value))}
                      className="w-full bg-[#051829] border border-[#0066b3] text-emerald-300 font-bold p-2 rounded-lg outline-none"
                    />
                  </div>

                  <div>
                    <button
                      type="button"
                      onClick={() => autocompletarMetodoPago('nequi')}
                      className="text-purple-300 text-[11px] font-bold block mb-1 hover:underline cursor-pointer text-left"
                    >
                      🟣 Nequi (clic auto)
                    </button>
                    <input
                      type="text"
                      placeholder="$ 0"
                      value={formatearMoneda(pagoNequi)}
                      onChange={(e) => setPagoNequi(desformatearMoneda(e.target.value))}
                      className="w-full bg-[#051829] border border-[#0066b3] text-purple-300 font-bold p-2 rounded-lg outline-none"
                    />
                  </div>

                  <div>
                    <button
                      type="button"
                      onClick={() => autocompletarMetodoPago('daviplata')}
                      className="text-rose-300 text-[11px] font-bold block mb-1 hover:underline cursor-pointer text-left"
                    >
                      🔴 Daviplata (clic auto)
                    </button>
                    <input
                      type="text"
                      placeholder="$ 0"
                      value={formatearMoneda(pagoDaviplata)}
                      onChange={(e) => setPagoDaviplata(desformatearMoneda(e.target.value))}
                      className="w-full bg-[#051829] border border-[#0066b3] text-rose-300 font-bold p-2 rounded-lg outline-none"
                    />
                  </div>

                  <div>
                    <button
                      type="button"
                      onClick={() => autocompletarMetodoPago('otros')}
                      className="text-sky-200 text-[11px] font-bold block mb-1 hover:underline cursor-pointer text-left"
                    >
                      💳 Otros (clic auto)
                    </button>
                    <input
                      type="text"
                      placeholder="$ 0"
                      value={formatearMoneda(pagoOtros)}
                      onChange={(e) => setPagoOtros(desformatearMoneda(e.target.value))}
                      className="w-full bg-[#051829] border border-[#0066b3] text-sky-200 font-bold p-2 rounded-lg outline-none"
                    />
                  </div>
                </div>

                {numOtros > 0 && (
                  <input
                    type="text"
                    placeholder="Detalle del otro método..."
                    value={detalleOtro}
                    onChange={(e) => setDetalleOtro(e.target.value)}
                    className="w-full bg-[#051829] border border-sky-400 text-white font-bold p-2 rounded-lg outline-none"
                  />
                )}
              </div>

              <div className="bg-[#051829] border border-[#0066b3] p-3 rounded-xl space-y-1">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-sky-300">Total Ingresado:</span>
                  <span className="font-bold text-white">{formatearMoneda(totalIngresado) || '$ 0'}</span>
                </div>
                <div className="flex justify-between items-center text-xs font-black">
                  <span className={saldoPendienteModal > 0 ? 'text-amber-400' : 'text-emerald-400'}>
                    {saldoPendienteModal > 0 ? 'Falta por Cubrir:' : '✓ Cubierto:'}
                  </span>
                  <span className={saldoPendienteModal > 0 ? 'text-amber-400' : 'text-emerald-400'}>
                    {formatearMoneda(saldoPendienteModal) || '$ 0'}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setMostrarModalPago(false)}
                className="w-1/2 bg-[#051829] border border-[#0066b3] hover:bg-[#08223a] text-sky-200 font-bold py-2.5 rounded-xl text-xs uppercase cursor-pointer"
              >
                CANCELAR
              </button>
              <button
                type="button"
                onClick={handleFinalizarVentaBD}
                disabled={guardandoVenta || saldoPendienteModal > 0}
                className="w-1/2 bg-emerald-600 hover:bg-emerald-500 text-white font-black py-2.5 rounded-xl text-xs uppercase shadow cursor-pointer disabled:opacity-50"
              >
                {guardandoVenta ? 'REGISTRANDO...' : 'REGISTRAR PAGO'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL CREAR NUEVO PRODUCTO */}
      {mostrarModalNuevoProd && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#0b2b48] border-2 border-[#0066b3] w-full max-w-md rounded-2xl p-5 space-y-4 shadow-2xl">
            <div className="flex justify-between items-center border-b border-[#0066b3]/50 pb-2">
              <h3 className="text-sm font-black text-white flex items-center gap-1.5">
                <span>➕</span> CREAR NUEVO PRODUCTO
              </h3>
              <button
                type="button"
                onClick={() => setMostrarModalNuevoProd(false)}
                className="text-sky-300 hover:text-white font-black text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="text-sky-200 font-bold block mb-1">Nombre del Producto:</label>
                <input
                  type="text"
                  placeholder="Ej. Vasos de cartón 8oz..."
                  value={nuevoProdNombre}
                  onChange={(e) => setNuevoProdNombre(e.target.value)}
                  className="w-full bg-[#051829] border border-[#0066b3] text-white p-2.5 rounded-xl outline-none font-bold placeholder-sky-300/40"
                />
              </div>

              <div>
                <label className="text-sky-200 font-bold block mb-1">Categoría:</label>
                <select
                  value={nuevoProdCategoria}
                  onChange={(e) => setNuevoProdCategoria(e.target.value)}
                  className="w-full bg-[#051829] border border-[#0066b3] text-white p-2.5 rounded-xl outline-none font-bold cursor-pointer"
                >
                  <option value="" disabled className="bg-[#051829] text-sky-300">-- Seleccionar --</option>
                  <option value="Paleta" className="bg-[#051829] text-white">Paleta</option>
                  <option value="Producción" className="bg-[#051829] text-white">Producción</option>
                  <option value="Insumos" className="bg-[#051829] text-white">Insumo / Topping</option>
                </select>
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setMostrarModalNuevoProd(false)}
                className="w-1/2 bg-[#051829] border border-[#0066b3] hover:bg-[#08223a] text-sky-200 font-bold py-2.5 rounded-xl text-xs uppercase cursor-pointer"
              >
                CANCELAR
              </button>
              <button
                type="button"
                onClick={crearNuevoProductoBD}
                disabled={guardandoProducto}
                className="w-1/2 bg-emerald-600 hover:bg-emerald-500 text-white font-black py-2.5 rounded-xl text-xs uppercase shadow cursor-pointer disabled:opacity-50"
              >
                {guardandoProducto ? 'CREANDO...' : 'CREAR PRODUCTO'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL ADVERTENCIA AL LIBERAR MESA O PASILLO */}
      {modalLiberarInfo && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div
            className={`w-full max-w-md rounded-2xl p-5 space-y-4 shadow-2xl border-2 ${
              modalLiberarInfo.saldoPendiente > 0
                ? 'bg-[#2a0a12] border-rose-500'
                : 'bg-[#0b2b48] border-[#0066b3]'
            }`}
          >
            <div className="flex justify-between items-center border-b border-white/15 pb-2">
              <h3
                className={`text-sm font-black flex items-center gap-2 uppercase ${
                  modalLiberarInfo.saldoPendiente > 0 ? 'text-rose-300' : 'text-white'
                }`}
              >
                {modalLiberarInfo.saldoPendiente > 0
                  ? `⚠️ ¡ADVERTENCIA! ${modalLiberarInfo.nombre} SIN PAGAR`
                  : `🚪 LIBERAR ${modalLiberarInfo.nombre}`}
              </h3>
              <button
                type="button"
                onClick={() => setModalLiberarInfo(null)}
                className="text-sky-300 hover:text-white font-black text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            {modalLiberarInfo.saldoPendiente > 0 ? (
              <div className="bg-amber-950/80 border-2 border-amber-400 p-3.5 rounded-xl space-y-2 text-xs">
                <p className="font-black text-amber-300 text-sm uppercase">
                  🚨 Tienes {modalLiberarInfo.cantidadProductos} producto(s) sin pagar por{' '}
                  {formatearMoneda(modalLiberarInfo.saldoPendiente)}
                </p>
                <p className="text-white font-bold leading-relaxed">
                  Si aceptas liberar esta {modalLiberarInfo.tipo === 'mesa' ? 'mesa' : 'pasillo'} ahora,{' '}
                  <span className="text-rose-300 underline font-black">
                    PERDERÁS todos los productos que están sin pagar
                  </span>{' '}
                  y NO quedarán registrados en las ventas ni en la caja.
                </p>
              </div>
            ) : (
              <div className="bg-[#051829] border border-emerald-500/50 p-3.5 rounded-xl text-xs text-emerald-300 font-bold">
                ✓ Todos los consumos de {modalLiberarInfo.nombre} ya están pagados ($ 0 pendientes). ¿Deseas dejarla libre?
              </div>
            )}

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setModalLiberarInfo(null)}
                className="w-1/2 bg-[#051829] border border-sky-400 hover:bg-[#08223a] text-white font-black py-3 rounded-xl text-xs uppercase cursor-pointer"
              >
                NO, CANCELAR
              </button>
              <button
                type="button"
                onClick={confirmarLiberarCanal}
                className={`w-1/2 font-black py-3 rounded-xl text-xs uppercase shadow cursor-pointer text-white ${
                  modalLiberarInfo.saldoPendiente > 0
                    ? 'bg-rose-600 hover:bg-rose-500'
                    : 'bg-emerald-600 hover:bg-emerald-500'
                }`}
              >
                {modalLiberarInfo.saldoPendiente > 0
                  ? 'SÍ, LIBERAR Y PERDER'
                  : 'SÍ, LIBERAR'}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}