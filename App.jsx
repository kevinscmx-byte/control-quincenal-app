import React, { useState, useEffect, useMemo } from 'react';
import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  onSnapshot,
  setDoc
} from 'firebase/firestore';
import {
  Wallet, Plus, CheckCircle2, Clock, Trash2, Edit3, Copy,
  Search, Download, Upload, AlertTriangle, TrendingUp,
  CreditCard, PiggyBank, CalendarClock, BarChart3, ShieldCheck,
  Sparkles, LogOut, LogIn, ChevronLeft, ChevronRight, Repeat,
  Gift, Landmark, Check, X, ArrowUpRight, ArrowDownRight, DollarSign
} from 'lucide-react';

// Configuración de Firebase conectada a tu proyecto
const firebaseConfig = {
  apiKey: "AIzaSyAYdyKXIJekc5GvJbY61GeRFiN7YAHjyzc",
  authDomain: "control-quincenal-167bb.firebaseapp.com",
  projectId: "control-quincenal-167bb",
  storageBucket: "control-quincenal-167bb.firebasestorage.app",
  messagingSenderId: "885125788061",
  appId: "1:885125788061:web:92bce1ca21872fd2d87f74"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const googleProvider = new GoogleAuthProvider();

const DEFAULT_CATEGORIES = [
  { id: 'comida', name: 'Comida', budget: 2500, color: '#10b981' },
  { id: 'transporte', name: 'Transporte', budget: 800, color: '#3b82f6' },
  { id: 'familia', name: 'Familia y pareja', budget: 1500, color: '#ec4899' },
  { id: 'suscripciones', name: 'Suscripciones', budget: 900, color: '#8b5cf6' },
  { id: 'salud', name: 'Salud y gym', budget: 600, color: '#14b8a6' },
  { id: 'celular', name: 'Celular', budget: 300, color: '#06b6d4' },
  { id: 'deudas', name: 'Deudas', budget: 1500, color: '#f59e0b' },
  { id: 'regalos', name: 'Regalos', budget: 500, color: '#f43f5e' },
  { id: 'personal', name: 'Personal', budget: 800, color: '#6366f1' },
  { id: 'otros', name: 'Otros', budget: 500, color: '#64748b' }
];

const PAYMENT_METHODS = ['Débito', 'Efectivo', 'Transferencia', 'Préstamo conocido'];

const INITIAL_SUBSCRIPTIONS = [
  { id: 'sub-gym', name: 'Gym (Smart Fit)', amount: 429, category: 'Salud y gym', dayOfMonth: 15, cycleDays: 30, nextDate: '2026-12-30', active: true },
  { id: 'sub-apple', name: 'Apple', amount: 328, category: 'Suscripciones', dayOfMonth: 15, cycleDays: 30, nextDate: '2027-01-15', active: true },
  { id: 'sub-google', name: 'Google One', amount: 99, category: 'Suscripciones', dayOfMonth: 15, cycleDays: 30, nextDate: '2027-01-15', active: true }
];

const INITIAL_FIXED_PLAN = [
  { id: 'fix-tdc', name: 'Refinanciamiento TDC (1ra mitad)', amount: 500, category: 'Deudas', schedule: 'ambas', paymentMethod: 'Transferencia' },
  { id: 'fix-gym', name: 'Gym Smart Fit', amount: 429, category: 'Salud y gym', schedule: '15', paymentMethod: 'Débito' },
  { id: 'fix-apple', name: 'Apple', amount: 328, category: 'Suscripciones', schedule: '15', paymentMethod: 'Débito' },
  { id: 'fix-google', name: 'Google One', amount: 99, category: 'Suscripciones', schedule: '15', paymentMethod: 'Débito' }
];

const INITIAL_STATE = {
  movements: [],
  categories: DEFAULT_CATEGORIES,
  fixedPlan: INITIAL_FIXED_PLAN,
  subscriptions: INITIAL_SUBSCRIPTIONS,
  debts: [
    { id: 'debt-refi', name: 'Refinanciamiento TDC', lender: 'Banco / Financiera', totalInitial: 12000, currentBalance: 10000, monthlyPayment: 1000, cutoffDay: 15, dueDay: 30, annualRate: 24 }
  ],
  goals: [
    { id: 'goal-emergency', name: 'Fondo de Emergencia', target: 21000, saved: 0, monthlyContribution: 1500 }
  ],
  sinkingFunds: [
    { id: 'sink-gifts', name: 'Regalos, fiestas y fechas especiales', target: 6000, saved: 0, targetDate: '2027-12-15' }
  ],
  assets: [
    { id: 'asset-bank', name: 'Saldo en cuenta débito y efectivo', value: 0 }
  ]
};

function formatMXN(val) {
  const num = Number(val) || 0;
  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(num);
}

function roundCents(num) {
  return Math.round((Number(num) + Number.EPSILON) * 100) / 100;
}

function getTodayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getQuincenaRange(year, month, half) {
  const mStr = String(month + 1).padStart(2, '0');
  if (half === 1) {
    return {
      start: `${year}-${mStr}-01`,
      end: `${year}-${mStr}-15`,
      label: `1 - 15 ${new Date(year, month, 1).toLocaleDateString('es-MX', { month: 'short' })} ${year}`,
      half: 1
    };
  }
  const lastDay = new Date(year, month + 1, 0).getDate();
  return {
    start: `${year}-${mStr}-16`,
    end: `${year}-${mStr}-${String(lastDay).padStart(2, '0')}`,
    label: `16 - ${lastDay} ${new Date(year, month, 1).toLocaleDateString('es-MX', { month: 'short' })} ${year}`,
    half: 2
  };
}

function getInitialPeriod() {
  const now = new Date();
  return {
    year: now.getFullYear(),
    month: now.getMonth(),
    half: now.getDate() <= 15 ? 1 : 2
  };
}

function addDaysISO(isoDate, days) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d + days);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

function addOneMonthISO(isoDate, preferredDay) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const nextMonth = m;
  const targetYear = y + Math.floor(nextMonth / 12);
  const targetMonthIdx = nextMonth % 12;
  const maxDay = new Date(targetYear, targetMonthIdx + 1, 0).getDate();
  const finalDay = Math.min(preferredDay || d, maxDay);
  return `${targetYear}-${String(targetMonthIdx + 1).padStart(2, '0')}-${String(finalDay).padStart(2, '0')}`;
}

export default function App() {
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [syncStatus, setSyncStatus] = useState('local');
  const [data, setData] = useState(() => {
    try {
      const saved = localStorage.getItem('cq_data_v1');
      return saved ? { ...INITIAL_STATE, ...JSON.parse(saved) } : INITIAL_STATE;
    } catch {
      return INITIAL_STATE;
    }
  });

  const [period, setPeriod] = useState(getInitialPeriod);
  const [activeTab, setActiveTab] = useState('inicio');
  const [showQuickModal, setShowQuickModal] = useState(false);
  const [editingMovement, setEditingMovement] = useState(null);

  // Quick Form State (<10s)
  const [formAmount, setFormAmount] = useState('');
  const [formConcept, setFormConcept] = useState('');
  const [formType, setFormType] = useState('gasto');
  const [formCategory, setFormCategory] = useState('Comida');
  const [formMethod, setFormMethod] = useState('Débito');
  const [formDate, setFormDate] = useState(getTodayISO());
  const [formStatus, setFormStatus] = useState('sucedio');

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState('todos');
  const [filterType, setFilterType] = useState('todos');
  const [filterCategory, setFilterCategory] = useState('todas');

  // Debt extra payment simulator
  const [extraPaymentSim, setExtraPaymentSim] = useState(1500);

  // Subforms for sections
  const [newFixedName, setNewFixedName] = useState('');
  const [newFixedAmount, setNewFixedAmount] = useState('');
  const [newFixedCat, setNewFixedCat] = useState('Deudas');
  const [newFixedSched, setNewFixedSched] = useState('ambas');

  const [newSubName, setNewSubName] = useState('');
  const [newSubAmount, setNewSubAmount] = useState('');
  const [newSubDate, setNewSubDate] = useState(getTodayISO());
  const [newSubCycle, setNewSubCycle] = useState(30);

  const [newDebtName, setNewDebtName] = useState('');
  const [newDebtBalance, setNewDebtBalance] = useState('');
  const [newDebtMonthly, setNewDebtMonthly] = useState('');
  const [newDebtDue, setNewDebtDue] = useState('30');

  const [newGoalName, setNewGoalName] = useState('');
  const [newGoalTarget, setNewGoalTarget] = useState('');
  const [newGoalSaved, setNewGoalSaved] = useState('');

  const [newSinkName, setNewSinkName] = useState('');
  const [newSinkTarget, setNewSinkTarget] = useState('');
  const [newSinkDate, setNewSinkDate] = useState('2027-12-15');

  const [newAssetName, setNewAssetName] = useState('');
  const [newAssetValue, setNewAssetValue] = useState('');

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Firestore real-time sync when logged in
  useEffect(() => {
    if (!user) {
      setSyncStatus('local');
      return;
    }
    setSyncStatus('syncing');
    const userDocRef = doc(db, 'users', user.uid);
    const unsub = onSnapshot(
      userDocRef,
      (snap) => {
        if (snap.exists()) {
          const remote = snap.data();
          const merged = { ...INITIAL_STATE, ...remote };
          setData(merged);
          localStorage.setItem('cq_data_v1', JSON.stringify(merged));
        } else {
          setDoc(userDocRef, data, { merge: true }).catch(() => {});
        }
        setSyncStatus('cloud');
      },
      () => {
        setSyncStatus('local');
      }
    );
    return () => unsub();
  }, [user]);

  const persistData = async (nextData) => {
    setData(nextData);
    try {
      localStorage.setItem('cq_data_v1', JSON.stringify(nextData));
    } catch {}
    if (user) {
      try {
        const userDocRef = doc(db, 'users', user.uid);
        await setDoc(userDocRef, nextData, { merge: true });
        setSyncStatus('cloud');
      } catch {
        setSyncStatus('local');
      }
    }
  };

  const handleGoogleLogin = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      alert('No se pudo abrir la ventana de Google. Verifica que tu dominio esté autorizado en Firebase Authentication.');
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
  };

  const currentRange = useMemo(
    () => getQuincenaRange(period.year, period.month, period.half),
    [period]
  );

  const shiftPeriod = (dir) => {
    setPeriod((prev) => {
      if (dir === 1) {
        if (prev.half === 1) return { ...prev, half: 2 };
        const nextMonth = prev.month === 11 ? 0 : prev.month + 1;
        const nextYear = prev.month === 11 ? prev.year + 1 : prev.year;
        return { year: nextYear, month: nextMonth, half: 1 };
      } else {
        if (prev.half === 2) return { ...prev, half: 1 };
        const prevMonth = prev.month === 0 ? 11 : prev.month - 1;
        const prevYear = prev.month === 0 ? prev.year - 1 : prev.year;
        return { year: prevYear, month: prevMonth, half: 2 };
      }
    });
  };

  // Movimientos de la quincena seleccionada (y sin fecha para alertar)
  const periodMovements = useMemo(() => {
    return data.movements.filter((m) => {
      if (!m.date) return true;
      return m.date >= currentRange.start && m.date <= currentRange.end;
    });
  }, [data.movements, currentRange]);

  // Cálculos exactos al centavo
  const stats = useMemo(() => {
    let ingresosSucedidos = 0;
    let ingresosPendientes = 0;
    let gastosSucedidos = 0;
    let gastosPendientes = 0;

    periodMovements.forEach((m) => {
      const amt = roundCents(m.amount);
      if (m.type === 'ingreso') {
        if (m.status === 'sucedio') ingresosSucedidos = roundCents(ingresosSucedidos + amt);
        else ingresosPendientes = roundCents(ingresosPendientes + amt);
      } else {
        if (m.status === 'sucedio') gastosSucedidos = roundCents(gastosSucedidos + amt);
        else gastosPendientes = roundCents(gastosPendientes + amt);
      }
    });

    const disponibleRealHoy = roundCents(ingresosSucedidos - gastosSucedidos);
    const disponibleDespuesPendientes = roundCents(
      ingresosSucedidos + ingresosPendientes - gastosSucedidos - gastosPendientes
    );

    const today = getTodayISO();
    const refStart = today > currentRange.start && today <= currentRange.end ? today : currentRange.start;
    const [sy, sm, sd] = refStart.split('-').map(Number);
    const [ey, em, ed] = currentRange.end.split('-').map(Number);
    const d1 = new Date(sy, sm - 1, sd);
    const d2 = new Date(ey, em - 1, ed);
    const daysLeft = Math.max(1, Math.round((d2 - d1) / (1000 * 60 * 60 * 24)) + 1);
    const diarioSugerido = roundCents(Math.max(0, disponibleDespuesPendientes) / daysLeft);

    const totalIngresos = roundCents(ingresosSucedidos + ingresosPendientes);
    const totalGastos = roundCents(gastosSucedidos + gastosPendientes);
    const ratioGastado = totalIngresos > 0 ? totalGastos / totalIngresos : 0;

    let semaforo = {
      status: 'verde',
      label: 'Quincena saludable',
      desc: 'Tus gastos están bajo control y tienes margen.'
    };
    if (disponibleDespuesPendientes < 0 || ratioGastado > 0.95) {
      semaforo = {
        status: 'rojo',
        label: 'Alerta: Presupuesto al límite',
        desc: 'Tus compromisos superan o casi agotan tu ingreso de la quincena.'
      };
    } else if (ratioGastado >= 0.75 || diarioSugerido < 120) {
      semaforo = {
        status: 'amarillo',
        label: 'Precaución: Cuida el ritmo',
        desc: 'Vas arriba del 75% comprometido; evita gastos impulsivos.'
      };
    }

    return {
      ingresosSucedidos,
      ingresosPendientes,
      totalIngresos,
      gastosSucedidos,
      gastosPendientes,
      totalGastos,
      disponibleRealHoy,
      disponibleDespuesPendientes,
      daysLeft,
      diarioSugerido,
      semaforo
    };
  }, [periodMovements, currentRange]);

  // Alertas de calidad: fechas raras, sin fecha, duplicados, presupuestos 80%/100%
  const alerts = useMemo(() => {
    const list = [];
    const seenKeys = new Map();

    data.movements.forEach((m) => {
      if (!m.date) {
        list.push({
          id: `nodate-${m.id}`,
          type: 'warning',
          text: `"${m.concept}" (${formatMXN(m.amount)}) no tiene fecha asignada.`
        });
      } else {
        const year = Number(m.date.split('-')[0]);
        if (year < 2025 || year > 2028) {
          list.push({
            id: `weirddate-${m.id}`,
            type: 'warning',
            text: `Fecha inusual en "${m.concept}": ${m.date}. Revisa si el año es correcto.`
          });
        }
      }

      const dupKey = `${m.concept.trim().toLowerCase()}|${roundCents(m.amount)}|${m.date}|${m.type}`;
      if (seenKeys.has(dupKey)) {
        list.push({
          id: `dup-${m.id}`,
          type: 'danger',
          text: `Posible duplicado: "${m.concept}" por ${formatMXN(m.amount)} el ${m.date}.`
        });
      } else {
        seenKeys.set(dupKey, m.id);
      }
    });

    // Presupuestos 80% y 100%
    data.categories.forEach((cat) => {
      if (!cat.budget || cat.budget <= 0) return;
      const spent = periodMovements
        .filter((m) => m.type === 'gasto' && m.category === cat.name)
        .reduce((acc, m) => roundCents(acc + roundCents(m.amount)), 0);
      const pct = (spent / cat.budget) * 100;
      if (pct >= 100) {
        list.push({
          id: `cat100-${cat.id}`,
          type: 'danger',
          text: `Categoría "${cat.name}" al ${Math.round(pct)}% (${formatMXN(spent)} de ${formatMXN(cat.budget)}).`
        });
      } else if (pct >= 80) {
        list.push({
          id: `cat80-${cat.id}`,
          type: 'warning',
          text: `Categoría "${cat.name}" alcanzó el ${Math.round(pct)}% de su presupuesto (${formatMXN(spent)} de ${formatMXN(cat.budget)}).`
        });
      }
    });

    return list;
  }, [data.movements, data.categories, periodMovements]);

  // Diagnóstico inteligente estilo Digitt
  const smartInsights = useMemo(() => {
    const tips = [];
    const antExpenses = periodMovements.filter(
      (m) => m.type === 'gasto' && m.status === 'sucedio' && m.amount <= 150
    );
    const antTotal = antExpenses.reduce((s, m) => roundCents(s + m.amount), 0);
    if (antTotal > 300) {
      tips.push({
        title: `Gastos hormiga detectados: ${formatMXN(antTotal)}`,
        body: `Llevas ${antExpenses.length} compras pequeñas (≤ $150) en esta quincena. Reducir la mitad liberaría ${formatMXN(antTotal / 2)} directo para tu deuda o ahorro.`
      });
    }

    const totalSubs = data.subscriptions
      .filter((s) => s.active)
      .reduce((sum, s) => roundCents(sum + Number(s.amount || 0)), 0);
    if (totalSubs > 0) {
      const pctBase = ((totalSubs / 14000) * 100).toFixed(1);
      tips.push({
        title: `Suscripciones fijas: ${formatMXN(totalSubs)}/mes (${pctBase}% de tu sueldo base)`,
        body: 'Recuerda que tus cargos de Gym, Apple y Google One caen los días 15; resérvalos desde la primera quincena del mes.'
      });
    }

    const totalDebt = data.debts.reduce((s, d) => roundCents(s + Number(d.currentBalance || 0)), 0);
    if (totalDebt > 0) {
      tips.push({
        title: 'Estrategia con tus comisiones ($1,500 c/u)',
        body: `Tienes ${formatMXN(totalDebt)} en deudas registradas. Si destinas 1 sola comisión ($1,500) extra al mes a tu refinanciamiento TDC, liquidas mucho antes y ahorras intereses.`
      });
    }

    if (tips.length === 0) {
      tips.push({
        title: 'Tu flujo está limpio y listo',
        body: `Puedes gastar hasta ${formatMXN(stats.diarioSugerido)} diarios de aquí al cierre de la quincena sin comprometer tus pagos pendientes.`
      });
    }
    return tips;
  }, [periodMovements, data.subscriptions, data.debts, stats.diarioSugerido]);

  // Quick Form Handlers (<10s)
  const openNewModal = (preset = {}) => {
    setEditingMovement(null);
    setFormAmount(preset.amount ? String(preset.amount) : '');
    setFormConcept(preset.concept || '');
    setFormType(preset.type || 'gasto');
    setFormCategory(preset.category || (preset.type === 'ingreso' ? 'Otros' : 'Comida'));
    setFormMethod(preset.paymentMethod || 'Débito');
    setFormDate(preset.date || getTodayISO());
    setFormStatus(preset.status || 'sucedio');
    setShowQuickModal(true);
  };

  const openEditModal = (mov) => {
    setEditingMovement(mov);
    setFormAmount(String(mov.amount));
    setFormConcept(mov.concept);
    setFormType(mov.type);
    setFormCategory(mov.category || 'Otros');
    setFormMethod(mov.paymentMethod || 'Débito');
    setFormDate(mov.date || '');
    setFormStatus(mov.status || 'sucedio');
    setShowQuickModal(true);
  };

  const saveMovement = (e) => {
    e.preventDefault();
    const cleanAmt = roundCents(parseFloat(formAmount));
    if (!cleanAmt || cleanAmt <= 0) return;
    const cleanConcept = formConcept.trim() || (formType === 'ingreso' ? 'Ingreso' : formCategory);

    if (editingMovement) {
      const updated = data.movements.map((m) =>
        m.id === editingMovement.id
          ? {
              ...m,
              amount: cleanAmt,
              concept: cleanConcept,
              type: formType,
              category: formCategory,
              paymentMethod: formMethod,
              date: formDate,
              status: formStatus
            }
          : m
      );
      persistData({ ...data, movements: updated });
    } else {
      const newMov = {
        id: `mov-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        amount: cleanAmt,
        concept: cleanConcept,
        type: formType,
        category: formCategory,
        paymentMethod: formMethod,
        date: formDate,
        status: formStatus
      };
      persistData({ ...data, movements: [newMov, ...data.movements] });
    }
    setShowQuickModal(false);
  };

  const quickAddPreset = (concept, amount, type, category = 'Otros') => {
    const newMov = {
      id: `mov-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      amount: roundCents(amount),
      concept,
      type,
      category,
      paymentMethod: 'Transferencia',
      date: getTodayISO(),
      status: 'sucedio'
    };
    persistData({ ...data, movements: [newMov, ...data.movements] });
    setShowQuickModal(false);
  };

  const toggleMovementStatus = (id) => {
    const updated = data.movements.map((m) =>
      m.id === id ? { ...m, status: m.status === 'sucedio' ? 'pendiente' : 'sucedio' } : m
    );
    persistData({ ...data, movements: updated });
  };

  const deleteMovement = (id) => {
    persistData({ ...data, movements: data.movements.filter((m) => m.id !== id) });
  };

  const duplicateMovement = (mov) => {
    const copy = {
      ...mov,
      id: `mov-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      date: getTodayISO()
    };
    persistData({ ...data, movements: [copy, ...data.movements] });
  };

  // Plan de Quincena: cargar pagos fijos sin duplicar
  const loadFixedIntoQuincena = () => {
    const targetHalf = String(period.half === 1 ? '15' : '30');
    const applicable = data.fixedPlan.filter(
      (f) => f.schedule === 'ambas' || f.schedule === targetHalf
    );
    const toAdd = [];
    applicable.forEach((item) => {
      const exists = periodMovements.some(
        (m) => m.concept.toLowerCase() === item.name.toLowerCase() && roundCents(m.amount) === roundCents(item.amount)
      );
      if (!exists) {
        toAdd.push({
          id: `mov-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          concept: item.name,
          amount: roundCents(item.amount),
          type: 'gasto',
          category: item.category,
          paymentMethod: item.paymentMethod || 'Débito',
          date: currentRange.end,
          status: 'pendiente'
        });
      }
    });
    if (toAdd.length === 0) {
      alert('Todos los pagos fijos de esta quincena ya están cargados.');
      return;
    }
    persistData({ ...data, movements: [...toAdd, ...data.movements] });
  };

  // Etapa 6: Marcar suscripción pagada y avanzar fecha
  const paySubscriptionAndAdvance = (sub) => {
    const mov = {
      id: `mov-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      concept: sub.name,
      amount: roundCents(sub.amount),
      type: 'gasto',
      category: sub.category || 'Suscripciones',
      paymentMethod: 'Débito',
      date: getTodayISO(),
      status: 'sucedio'
    };
    const nextDate =
      sub.cycleDays === 30
        ? addOneMonthISO(sub.nextDate || getTodayISO(), sub.dayOfMonth || 15)
        : addDaysISO(sub.nextDate || getTodayISO(), Number(sub.cycleDays) || 30);

    const updatedSubs = data.subscriptions.map((s) =>
      s.id === sub.id ? { ...s, nextDate } : s
    );
    persistData({
      ...data,
      movements: [mov, ...data.movements],
      subscriptions: updatedSubs
    });
  };

  // Exportar e Importar CSV
  const exportCSV = () => {
    const headers = ['Concepto', 'Monto', 'Tipo', 'Fecha', 'Categoria', 'MetodoPago', 'Estado'];
    const rows = data.movements.map((m) => [
      `"${(m.concept || '').replace(/"/g, '""')}"`,
      roundCents(m.amount).toFixed(2),
      m.type,
      m.date || '',
      `"${(m.category || 'Otros').replace(/"/g, '""')}"`,
      `"${(m.paymentMethod || 'Débito').replace(/"/g, '""')}"`,
      m.status
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('
');
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `respaldo-control-quincenal-${getTodayISO()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const importCSV = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = String(ev.target?.result || '');
      const lines = text.split(/?
/).filter((l) => l.trim());
      if (lines.length < 2) return;
      const imported = [];
      for (let i = 1; i < lines.length; i++) {
        const cols = lines[i].match(/(".*?"|[^",\s]+)(?=\s*,|\s*$)/g);
        if (!cols || cols.length < 3) continue;
        const clean = (s) => (s || '').replace(/^"|"$/g, '').replace(/""/g, '"').trim();
        const amt = roundCents(parseFloat(clean(cols[1])));
        if (!amt || amt <= 0) continue;
        imported.push({
          id: `imp-${Date.now()}-${i}`,
          concept: clean(cols[0]) || 'Movimiento importado',
          amount: amt,
          type: clean(cols[2]) === 'ingreso' ? 'ingreso' : 'gasto',
          date: clean(cols[3]) || getTodayISO(),
          category: clean(cols[4]) || 'Otros',
          paymentMethod: clean(cols[5]) || 'Débito',
          status: clean(cols[6]) === 'pendiente' ? 'pendiente' : 'sucedio'
        });
      }
      if (imported.length > 0) {
        persistData({ ...data, movements: [...imported, ...data.movements] });
        alert(`Se importaron ${imported.length} movimientos correctamente.`);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // Filtered movements
  const filteredMovements = useMemo(() => {
    return periodMovements.filter((m) => {
      if (filterStatus !== 'todos' && m.status !== filterStatus) return false;
      if (filterType !== 'todos' && m.type !== filterType) return false;
      if (filterCategory !== 'todas' && m.category !== filterCategory) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const match =
          (m.concept || '').toLowerCase().includes(q) ||
          (m.category || '').toLowerCase().includes(q) ||
          (m.paymentMethod || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [periodMovements, filterStatus, filterType, filterCategory, searchQuery]);

  // Reportes & Patrimonio (Etapas 10 y 11)
  const reportsData = useMemo(() => {
    const byCat = {};
    let antSum = 0;
    let totalYearIn = 0;
    let totalYearOut = 0;
    const currentYearStr = String(period.year);

    data.movements.forEach((m) => {
      const amt = roundCents(m.amount);
      if ((m.date || '').startsWith(currentYearStr)) {
        if (m.type === 'ingreso') totalYearIn = roundCents(totalYearIn + amt);
        else totalYearOut = roundCents(totalYearOut + amt);
      }
      if (m.type === 'gasto') {
        byCat[m.category] = roundCents((byCat[m.category] || 0) + amt);
        if (amt <= 150) antSum = roundCents(antSum + amt);
      }
    });

    const sortedCats = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
    return { sortedCats, antSum, totalYearIn, totalYearOut };
  }, [data.movements, period.year]);

  const netWorth = useMemo(() => {
    const totalAssets = roundCents(
      data.assets.reduce((s, a) => s + Number(a.value || 0), 0) +
      data.goals.reduce((s, g) => s + Number(g.saved || 0), 0) +
      data.sinkingFunds.reduce((s, f) => s + Number(f.saved || 0), 0)
    );
    const totalLiabilities = roundCents(
      data.debts.reduce((s, d) => s + Number(d.currentBalance || 0), 0)
    );
    return {
      totalAssets,
      totalLiabilities,
      net: roundCents(totalAssets - totalLiabilities)
    };
  }, [data.assets, data.goals, data.sinkingFunds, data.debts]);

  const NAV_ITEMS = [
    { id: 'inicio', label: 'Inicio', icon: Wallet },
    { id: 'movimientos', label: 'Movimientos', icon: Repeat },
    { id: 'plan', label: 'Plan Quincena', icon: CalendarClock },
    { id: 'presupuestos', label: 'Presupuestos', icon: PiggyBank },
    { id: 'suscripciones', label: 'Suscripciones', icon: Clock },
    { id: 'deudas', label: 'Deudas', icon: CreditCard },
    { id: 'metas', label: 'Metas y Apartados', icon: Gift },
    { id: 'reportes', label: 'Reportes y Patrimonio', icon: BarChart3 }
  ];

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-100 pb-24 md:pb-10">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-[#0d1322]/95 backdrop-blur border-b border-slate-800/80 px-4 py-3">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-bold text-base leading-tight text-white">Control Quincenal</h1>
              <span className="text-xs text-slate-400 flex items-center gap-1.5">
                <span className={`w-2 h-2 rounded-full ${syncStatus === 'cloud' ? 'bg-emerald-400' : 'bg-amber-400'}`} />
                {syncStatus === 'cloud' ? 'Sincronizado en la nube' : 'Guardado local activo'}
              </span>
            </div>
          </div>

          {/* Selector de Quincena */}
          <div className="flex items-center gap-1 bg-slate-900 border border-slate-800 rounded-xl px-2 py-1">
            <button onClick={() => shiftPeriod(-1)} className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-300" aria-label="Quincena anterior">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs sm:text-sm font-semibold px-2 text-slate-100 min-w-[130px] text-center">
              {currentRange.label}
            </span>
            <button onClick={() => shiftPeriod(1)} className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-300" aria-label="Quincena siguiente">
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Auth Button */}
          <div>
            {authReady && (
              user ? (
                <button
                  onClick={handleLogout}
                  className="flex items-center gap-2 text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 px-3 py-2 rounded-xl border border-slate-700"
                >
                  <span className="hidden sm:inline truncate max-w-[120px]">{user.displayName || user.email}</span>
                  <LogOut className="w-3.5 h-3.5 text-rose-400" />
                </button>
              ) : (
                <button
                  onClick={handleGoogleLogin}
                  className="flex items-center gap-1.5 text-xs font-medium bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-2 rounded-xl"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Conectar Google</span>
                </button>
              )
            )}
          </div>
        </div>

        {/* Navigation Pills */}
        <nav className="max-w-5xl mx-auto mt-3 flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium whitespace-nowrap transition ${
                  active
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'bg-slate-900/70 text-slate-400 hover:text-slate-200 border border-slate-800/80'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      <main className="max-w-5xl mx-auto px-4 pt-5 space-y-5">
        {/* ================= TAB 1: INICIO ================= */}
        {activeTab === 'inicio' && (
          <>
            {/* Semáforo de la Quincena */}
            <div
              className={`rounded-2xl p-4 border flex items-center justify-between gap-3 ${
                stats.semaforo.status === 'verde'
                  ? 'bg-emerald-950/30 border-emerald-500/30 text-emerald-200'
                  : stats.semaforo.status === 'amarillo'
                  ? 'bg-amber-950/30 border-amber-500/30 text-amber-200'
                  : 'bg-rose-950/30 border-rose-500/30 text-rose-200'
              }`}
            >
              <div className="flex items-center gap-3">
                <span
                  className={`w-4 h-4 rounded-full shrink-0 ${
                    stats.semaforo.status === 'verde'
                      ? 'bg-emerald-400 shadow-[0_0_12px_#34d399]'
                      : stats.semaforo.status === 'amarillo'
                      ? 'bg-amber-400 shadow-[0_0_12px_#fbbf24]'
                      : 'bg-rose-500 shadow-[0_0_12px_#f43f5e]'
                  }`}
                />
                <div>
                  <p className="font-semibold text-sm">{stats.semaforo.label}</p>
                  <p className="text-xs opacity-80">{stats.semaforo.desc}</p>
                </div>
              </div>
              <span className="text-xs font-medium px-2.5 py-1 rounded-lg bg-black/30 whitespace-nowrap">
                Quedan {stats.daysLeft} días
              </span>
            </div>

            {/* Tarjetas Principales */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4">
                <p className="text-xs text-slate-400">Disponible real hoy (en mano/débito)</p>
                <p className={`text-2xl font-bold mt-1 ${stats.disponibleRealHoy >= 0 ? 'text-white' : 'text-rose-400'}`}>
                  {formatMXN(stats.disponibleRealHoy)}
                </p>
                <p className="text-[11px] text-slate-500 mt-1">
                  Cobrado {formatMXN(stats.ingresosSucedidos)} − Pagado {formatMXN(stats.gastosSucedidos)}
                </p>
              </div>

              <div className="bg-gradient-to-br from-emerald-950/60 to-slate-900 border border-emerald-500/30 rounded-2xl p-4">
                <p className="text-xs text-emerald-300 font-medium">Libre después de pendientes</p>
                <p className={`text-2xl font-bold mt-1 ${stats.disponibleDespuesPendientes >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {formatMXN(stats.disponibleDespuesPendientes)}
                </p>
                <p className="text-[11px] text-slate-400 mt-1">
                  Faltan {formatMXN(stats.gastosPendientes)} por pagar
                </p>
              </div>

              <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4">
                <p className="text-xs text-slate-400">Puedes gastar por día</p>
                <p className="text-2xl font-bold mt-1 text-sky-400">
                  {formatMXN(stats.diarioSugerido)}
                </p>
                <p className="text-[11px] text-slate-500 mt-1">
                  Dividido entre {stats.daysLeft} días restantes
                </p>
              </div>
            </div>

            {/* Atajos de 1 toque */}
            <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-400">Atajos rápidos de 1 toque:</span>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => quickAddPreset('Quincena', 7000, 'ingreso', 'Otros')}
                  className="text-xs font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 px-3 py-2 rounded-xl"
                >
                  + Quincena ($7,000)
                </button>
                <button
                  onClick={() => quickAddPreset('Comisión venta', 1500, 'ingreso', 'Otros')}
                  className="text-xs font-semibold bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 border border-sky-500/30 px-3 py-2 rounded-xl"
                >
                  + Comisión ($1,500)
                </button>
                <button
                  onClick={loadFixedIntoQuincena}
                  className="text-xs font-semibold bg-violet-500/15 hover:bg-violet-500/25 text-violet-300 border border-violet-500/30 px-3 py-2 rounded-xl"
                >
                  Cargar pagos fijos
                </button>
              </div>
            </div>

            {/* Alertas Inteligentes de Calidad */}
            {alerts.length > 0 && (
              <div className="bg-slate-900/90 border border-amber-500/30 rounded-2xl p-4 space-y-2">
                <h2 className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4" />
                  Avisos y revisión automática ({alerts.length})
                </h2>
                <ul className="space-y-1.5">
                  {alerts.map((a) => (
                    <li
                      key={a.id}
                      className={`text-xs px-3 py-2 rounded-xl border ${
                        a.type === 'danger'
                          ? 'bg-rose-950/30 border-rose-500/30 text-rose-200'
                          : 'bg-amber-950/20 border-amber-500/20 text-amber-200'
                      }`}
                    >
                      {a.text}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Coach Financiero Inteligente (estilo Digitt) */}
            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-3">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-emerald-400" />
                Asistente Financiero Inteligente
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {smartInsights.map((tip, idx) => (
                  <div key={idx} className="bg-slate-950/70 border border-slate-800/90 rounded-xl p-3.5">
                    <p className="text-xs font-semibold text-emerald-300">{tip.title}</p>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed">{tip.body}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Últimos movimientos */}
            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-bold text-white">Movimientos recientes de la quincena</h2>
                <button
                  onClick={() => setActiveTab('movimientos')}
                  className="text-xs text-emerald-400 hover:underline"
                >
                  Ver todos ({periodMovements.length})
                </button>
              </div>
              {periodMovements.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">
                  Aún no tienes movimientos en esta quincena. Toca el botón verde <strong className="text-slate-300">+</strong> para registrar el primero en menos de 10 segundos.
                </p>
              ) : (
                <div className="divide-y divide-slate-800/80">
                  {periodMovements.slice(0, 6).map((m) => (
                    <div key={m.id} className="py-2.5 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <button
                          onClick={() => toggleMovementStatus(m.id)}
                          title="Toca para marcar como ya sucedió o pendiente"
                          className={`w-6 h-6 rounded-lg flex items-center justify-center border shrink-0 transition ${
                            m.status === 'sucedio'
                              ? 'bg-emerald-500 border-emerald-400 text-slate-950'
                              : 'bg-slate-800 border-slate-700 text-slate-500'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                        </button>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-100 truncate">{m.concept}</p>
                          <p className="text-[11px] text-slate-400">
                            {m.date || 'Sin fecha'} · {m.category} · {m.paymentMethod}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`text-sm font-bold whitespace-nowrap ${
                          m.type === 'ingreso' ? 'text-emerald-400' : 'text-slate-200'
                        }`}
                      >
                        {m.type === 'ingreso' ? '+' : '-'}{formatMXN(m.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

        {/* ================= TAB 2: MOVIMIENTOS ================= */}
        {activeTab === 'movimientos' && (
          <div className="space-y-4">
            {/* Barra búsqueda, filtros y CSV */}
            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar concepto, categoría o método..."
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={exportCSV}
                    className="flex items-center gap-1.5 text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 px-3 py-2 rounded-xl border border-slate-700"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Exportar CSV
                  </button>
                  <label className="flex items-center gap-1.5 text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 px-3 py-2 rounded-xl border border-slate-700 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    Importar CSV
                    <input type="file" accept=".csv" onChange={importCSV} className="hidden" />
                  </label>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-300"
                >
                  <option value="todos">Estado: Todos</option>
                  <option value="sucedio">Ya sucedió (Verde)</option>
                  <option value="pendiente">Pendiente</option>
                </select>
                <select
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value)}
                  className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-300"
                >
                  <option value="todos">Tipo: Todos</option>
                  <option value="gasto">Solo Gastos</option>
                  <option value="ingreso">Solo Ingresos</option>
                </select>
                <select
                  value={filterCategory}
                  onChange={(e) => setFilterCategory(e.target.value)}
                  className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-300"
                >
                  <option value="todas">Categoría: Todas</option>
                  {data.categories.map((c) => (
                    <option key={c.id} value={c.name}>{c.name}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Lista de Movimientos */}
            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl divide-y divide-slate-800/80">
              {filteredMovements.length === 0 ? (
                <p className="text-xs text-slate-500 py-8 text-center">No hay movimientos que coincidan con este filtro.</p>
              ) : (
                filteredMovements.map((m) => (
                  <div key={m.id} className="p-3.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <button
                        onClick={() => toggleMovementStatus(m.id)}
                        className={`w-7 h-7 rounded-xl flex items-center justify-center border shrink-0 transition ${
                          m.status === 'sucedio'
                            ? 'bg-emerald-500 border-emerald-400 text-slate-950'
                            : 'bg-slate-800 border-slate-700 text-slate-500'
                        }`}
                        title="Cambiar estado"
                      >
                        <Check className="w-4 h-4 stroke-[3]" />
                      </button>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-semibold text-white truncate">{m.concept}</p>
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                              m.status === 'sucedio'
                                ? 'bg-emerald-500/15 text-emerald-300'
                                : 'bg-amber-500/15 text-amber-300'
                            }`}
                          >
                            {m.status === 'sucedio' ? 'Ya sucedió' : 'Pendiente'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 mt-0.5">
                          {m.date || 'Sin fecha'} · {m.category} · {m.paymentMethod}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 ml-auto">
                      <span
                        className={`text-sm font-bold mr-2 ${
                          m.type === 'ingreso' ? 'text-emerald-400' : 'text-slate-100'
                        }`}
                      >
                        {m.type === 'ingreso' ? '+' : '-'}{formatMXN(m.amount)}
                      </span>
                      <button onClick={() => openEditModal(m)} className="p-2 hover:bg-slate-800 rounded-lg text-slate-400" title="Editar">
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button onClick={() => duplicateMovement(m)} className="p-2 hover:bg-slate-800 rounded-lg text-slate-400" title="Duplicar">
                        <Copy className="w-4 h-4" />
                      </button>
                      <button onClick={() => deleteMovement(m.id)} className="p-2 hover:bg-rose-950/60 rounded-lg text-rose-400" title="Borrar">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* ================= TAB 3: PLAN DE QUINCENA ================= */}
        {activeTab === 'plan' && (
          <div className="space-y-4">
            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-white">Plan fijo de quincena</h2>
                <p className="text-xs text-slate-400">Carga tus gastos fijos en 1 toque como pendientes y márcalos en verde al pagarlos.</p>
              </div>
              <button
                onClick={loadFixedIntoQuincena}
                className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold px-4 py-2.5 rounded-xl flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                Cargar fijos de esta quincena
              </button>
            </div>

            {/* Agregar pago fijo */}
            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-5 gap-2.5">
              <input
                type="text"
                placeholder="Nombre (ej. Renta / Abono)"
                value={newFixedName}
                onChange={(e) => setNewFixedName(e.target.value)}
                className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white sm:col-span-2"
              />
              <input
                type="number"
                placeholder="Monto ($)"
                value={newFixedAmount}
                onChange={(e) => setNewFixedAmount(e.target.value)}
                className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
              />
              <select
                value={newFixedSched}
                onChange={(e) => setNewFixedSched(e.target.value)}
                className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200"
              >
                <option value="ambas">Cada quincena (15 y 30)</option>
                <option value="15">Solo día 15</option>
                <option value="30">Solo día 30</option>
              </select>
              <button
                onClick={() => {
                  const amt = roundCents(parseFloat(newFixedAmount));
                  if (!newFixedName.trim() || !amt) return;
                  const item = {
                    id: `fix-${Date.now()}`,
                    name: newFixedName.trim(),
                    amount: amt,
                    category: newFixedCat,
                    schedule: newFixedSched,
                    paymentMethod: 'Débito'
                  };
                  persistData({ ...data, fixedPlan: [...data.fixedPlan, item] });
                  setNewFixedName('');
                  setNewFixedAmount('');
                }}
                className="bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold rounded-xl py-2"
              >
                Agregar fijo
              </button>
            </div>

            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl divide-y divide-slate-800">
              {data.fixedPlan.map((f) => (
                <div key={f.id} className="p-3.5 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-white">{f.name}</p>
                    <p className="text-xs text-slate-400">
                      {f.schedule === 'ambas' ? 'Cada quincena (15 y 30)' : `Solo día ${f.schedule}`} · {f.category}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-bold text-slate-200">{formatMXN(f.amount)}</span>
                    <button
                      onClick={() => persistData({ ...data, fixedPlan: data.fixedPlan.filter((x) => x.id !== f.id) })}
                      className="text-rose-400 hover:bg-rose-950/50 p-1.5 rounded-lg"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ================= TAB 4: PRESUPUESTOS ================= */}
        {activeTab === 'presupuestos' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {data.categories.map((cat) => {
              const spent = periodMovements
                .filter((m) => m.type === 'gasto' && m.category === cat.name)
                .reduce((s, m) => roundCents(s + roundCents(m.amount)), 0);
              const pct = cat.budget > 0 ? Math.min(100, (spent / cat.budget) * 100) : 0;
              const rawPct = cat.budget > 0 ? (spent / cat.budget) * 100 : 0;

              return (
                <div key={cat.id} className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-white">{cat.name}</span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs text-slate-400">Tope: $</span>
                      <input
                        type="number"
                        value={cat.budget}
                        onChange={(e) => {
                          const val = Math.max(0, Number(e.target.value));
                          const nextCats = data.categories.map((c) =>
                            c.id === cat.id ? { ...c, budget: val } : c
                          );
                          persistData({ ...data, categories: nextCats });
                        }}
                        className="w-20 bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-xs text-right text-white"
                      />
                    </div>
                  </div>
                  <div className="w-full h-2.5 bg-slate-950 rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all ${
                        rawPct >= 100 ? 'bg-rose-500' : rawPct >= 80 ? 'bg-amber-400' : 'bg-emerald-500'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-xs text-slate-400">
                    <span>Gastado: <strong className="text-slate-200">{formatMXN(spent)}</strong></span>
                    <span>{Math.round(rawPct)}%</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* ================= TAB 5: SUSCRIPCIONES (ETAPA 6) ================= */}
        {activeTab === 'suscripciones' && (
          <div className="space-y-4">
            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-5 gap-2.5">
              <input
                type="text"
                placeholder="Servicio o recarga (ej. Recarga Telcel)"
                value={newSubName}
                onChange={(e) => setNewSubName(e.target.value)}
                className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white sm:col-span-2"
              />
              <input
                type="number"
                placeholder="Monto ($)"
                value={newSubAmount}
                onChange={(e) => setNewSubAmount(e.target.value)}
                className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
              />
              <input
                type="date"
                value={newSubDate}
                onChange={(e) => setNewSubDate(e.target.value)}
                className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
              />
              <button
                onClick={() => {
                  const amt = roundCents(parseFloat(newSubAmount));
                  if (!newSubName.trim() || !amt) return;
                  const sub = {
                    id: `sub-${Date.now()}`,
                    name: newSubName.trim(),
                    amount: amt,
                    category: 'Suscripciones',
                    dayOfMonth: Number(newSubDate.split('-')[2]) || 15,
                    cycleDays: Number(newSubCycle) || 30,
                    nextDate: newSubDate,
                    active: true
                  };
                  persistData({ ...data, subscriptions: [...data.subscriptions, sub] });
                  setNewSubName('');
                  setNewSubAmount('');
                }}
                className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-xl py-2"
              >
                + Agregar cobro
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {data.subscriptions.map((sub) => (
                <div key={sub.id} className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-white">{sub.name}</p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Próximo cobro: <strong className="text-sky-300">{sub.nextDate}</strong> · {formatMXN(sub.amount)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => paySubscriptionAndAdvance(sub)}
                      className="bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 text-xs font-semibold px-3 py-2 rounded-xl"
                    >
                      Pagar y avanzar
                    </button>
                    <button
                      onClick={() => persistData({ ...data, subscriptions: data.subscriptions.filter((s) => s.id !== sub.id) })}
                      className="text-rose-400 p-2 hover:bg-rose-950/50 rounded-lg"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ================= TAB 6: DEUDAS Y SIMULADOR (ETAPA 7) ================= */}
        {activeTab === 'deudas' && (
          <div className="space-y-4">
            {/* Agregar deuda o préstamo */}
            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-5 gap-2.5">
              <input
                type="text"
                placeholder="Deuda / Préstamo (ej. Préstamo Erick)"
                value={newDebtName}
                onChange={(e) => setNewDebtName(e.target.value)}
                className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white sm:col-span-2"
              />
              <input
                type="number"
                placeholder="Saldo actual ($)"
                value={newDebtBalance}
                onChange={(e) => setNewDebtBalance(e.target.value)}
                className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
              />
              <input
                type="number"
                placeholder="Pago mensual ($)"
                value={newDebtMonthly}
                onChange={(e) => setNewDebtMonthly(e.target.value)}
                className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
              />
              <button
                onClick={() => {
                  const bal = roundCents(parseFloat(newDebtBalance));
                  const mon = roundCents(parseFloat(newDebtMonthly)) || 500;
                  if (!newDebtName.trim() || !bal) return;
                  const debt = {
                    id: `debt-${Date.now()}`,
                    name: newDebtName.trim(),
                    lender: 'Personal / Institución',
                    totalInitial: bal,
                    currentBalance: bal,
                    monthlyPayment: mon,
                    cutoffDay: 15,
                    dueDay: Number(newDebtDue) || 30,
                    annualRate: 0
                  };
                  persistData({ ...data, debts: [...data.debts, debt] });
                  setNewDebtName('');
                  setNewDebtBalance('');
                  setNewDebtMonthly('');
                }}
                className="bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold rounded-xl py-2"
              >
                + Agregar deuda
              </button>
            </div>

            {/* Lista de deudas */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {data.debts.map((d) => {
                const paid = Math.max(0, d.totalInitial - d.currentBalance);
                const progress = d.totalInitial > 0 ? Math.min(100, (paid / d.totalInitial) * 100) : 0;
                const baseMonths = d.monthlyPayment > 0 ? Math.ceil(d.currentBalance / d.monthlyPayment) : 0;
                const simMonths =
                  d.monthlyPayment + extraPaymentSim > 0
                    ? Math.ceil(d.currentBalance / (d.monthlyPayment + extraPaymentSim))
                    : 0;

                return (
                  <div key={d.id} className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-3">
                    <div className="flex justify-between items-start">
                      <div>
                        <h3 className="text-sm font-bold text-white">{d.name}</h3>
                        <p className="text-xs text-slate-400">
                          Pago mensual: {formatMXN(d.monthlyPayment)} · Día límite: {d.dueDay}
                        </p>
                      </div>
                      <button
                        onClick={() => persistData({ ...data, debts: data.debts.filter((x) => x.id !== d.id) })}
                        className="text-rose-400 p-1 hover:bg-rose-950/50 rounded-lg"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex justify-between items-baseline">
                      <span className="text-xs text-slate-400">Saldo pendiente:</span>
                      <span className="text-lg font-bold text-amber-400">{formatMXN(d.currentBalance)}</span>
                    </div>

                    <div className="w-full h-2 bg-slate-950 rounded-full overflow-hidden">
                      <div className="h-full bg-emerald-500" style={{ width: `${progress}%` }} />
                    </div>

                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        onClick={() => {
                          const abono = Math.min(d.currentBalance, d.monthlyPayment);
                          if (abono <= 0) return;
                          const nextDebts = data.debts.map((x) =>
                            x.id === d.id ? { ...x, currentBalance: roundCents(x.currentBalance - abono) } : x
                          );
                          const mov = {
                            id: `mov-${Date.now()}`,
                            concept: `Abono ${d.name}`,
                            amount: abono,
                            type: 'gasto',
                            category: 'Deudas',
                            paymentMethod: 'Transferencia',
                            date: getTodayISO(),
                            status: 'sucedio'
                          };
                          persistData({ ...data, debts: nextDebts, movements: [mov, ...data.movements] });
                        }}
                        className="text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-1.5 rounded-xl"
                      >
                        Registrar abono ({formatMXN(d.monthlyPayment)})
                      </button>
                    </div>

                    {/* Simulador de abonos extra */}
                    <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3 space-y-2">
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-400">Simulador abono extra/mes:</span>
                        <span className="font-bold text-emerald-300">+{formatMXN(extraPaymentSim)}</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="6000"
                        step="500"
                        value={extraPaymentSim}
                        onChange={(e) => setExtraPaymentSim(Number(e.target.value))}
                        className="w-full accent-emerald-500"
                      />
                      <p className="text-[11px] text-slate-300">
                        Sin extra: <strong>{baseMonths} meses</strong> → Con extra: <strong className="text-emerald-400">{simMonths} meses</strong> (ahorras {Math.max(0, baseMonths - simMonths)} meses).
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ================= TAB 7: METAS Y APARTADOS (ETAPAS 8 Y 9) ================= */}
        {activeTab === 'metas' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Metas de ahorro y fondo de emergencia */}
            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-3">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                Metas y Fondo de Emergencia
              </h2>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Meta (ej. Fondo emergencia)"
                  value={newGoalName}
                  onChange={(e) => setNewGoalName(e.target.value)}
                  className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white flex-1"
                />
                <input
                  type="number"
                  placeholder="Objetivo ($)"
                  value={newGoalTarget}
                  onChange={(e) => setNewGoalTarget(e.target.value)}
                  className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white w-28"
                />
                <button
                  onClick={() => {
                    const tgt = roundCents(parseFloat(newGoalTarget));
                    if (!newGoalName.trim() || !tgt) return;
                    persistData({
                      ...data,
                      goals: [...data.goals, { id: `goal-${Date.now()}`, name: newGoalName.trim(), target: tgt, saved: Number(newGoalSaved) || 0, monthlyContribution: 1000 }]
                    });
                    setNewGoalName('');
                    setNewGoalTarget('');
                  }}
                  className="bg-emerald-600 text-white text-xs font-semibold px-3 rounded-xl"
                >
                  +
                </button>
              </div>
              <div className="space-y-2.5">
                {data.goals.map((g) => {
                  const pct = g.target > 0 ? Math.min(100, (g.saved / g.target) * 100) : 0;
                  return (
                    <div key={g.id} className="bg-slate-950/70 border border-slate-800 rounded-xl p-3 space-y-2">
                      <div className="flex justify-between text-xs">
                        <span className="font-semibold text-white">{g.name}</span>
                        <span className="text-emerald-400 font-bold">{formatMXN(g.saved)} / {formatMXN(g.target)}</span>
                      </div>
                      <div className="w-full h-2 bg-slate-900 rounded-full overflow-hidden">
                        <div className="h-full bg-emerald-500" style={{ width: `${pct}%` }} />
                      </div>
                      <div className="flex justify-between items-center">
                        <button
                          onClick={() => {
                            const nextGoals = data.goals.map((x) =>
                              x.id === g.id ? { ...x, saved: roundCents(x.saved + 500) } : x
                            );
                            persistData({ ...data, goals: nextGoals });
                          }}
                          className="text-[11px] bg-emerald-500/15 text-emerald-300 px-2.5 py-1 rounded-lg border border-emerald-500/30"
                        >
                          + Abonar $500
                        </button>
                        <button
                          onClick={() => persistData({ ...data, goals: data.goals.filter((x) => x.id !== g.id) })}
                          className="text-rose-400 text-xs"
                        >
                          Eliminar
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Apartados para regalos y gastos anuales */}
            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-3">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <Gift className="w-4 h-4 text-pink-400" />
                Apartados (Regalos, fiestas y anuales)
              </h2>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Apartado (ej. Navidad / Cumple)"
                  value={newSinkName}
                  onChange={(e) => setNewSinkName(e.target.value)}
                  className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white flex-1"
                />
                <input
                  type="number"
                  placeholder="Meta ($)"
                  value={newSinkTarget}
                  onChange={(e) => setNewSinkTarget(e.target.value)}
                  className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white w-28"
                />
                <button
                  onClick={() => {
                    const tgt = roundCents(parseFloat(newSinkTarget));
                    if (!newSinkName.trim() || !tgt) return;
                    persistData({
                      ...data,
                      sinkingFunds: [...data.sinkingFunds, { id: `sink-${Date.now()}`, name: newSinkName.trim(), target: tgt, saved: 0, targetDate: newSinkDate }]
                    });
                    setNewSinkName('');
                    setNewSinkTarget('');
                  }}
                  className="bg-pink-600 text-white text-xs font-semibold px-3 rounded-xl"
                >
                  +
                </button>
              </div>
              <div className="space-y-2.5">
                {data.sinkingFunds.map((s) => {
                  const pct = s.target > 0 ? Math.min(100, (s.saved / s.target) * 100) : 0;
                  return (
                    <div key={s.id} className="bg-slate-950/70 border border-slate-800 rounded-xl p-3 space-y-2">
                      <div className="flex justify-between text-xs">
                        <span className="font-semibold text-white">{s.name}</span>
                        <span className="text-pink-300 font-bold">{formatMXN(s.saved)} / {formatMXN(s.target)}</span>
                      </div>
                      <div className="w-full h-2 bg-slate-900 rounded-full overflow-hidden">
                        <div className="h-full bg-pink-500" style={{ width: `${pct}%` }} />
                      </div>
                      <div className="flex justify-between items-center">
                        <button
                          onClick={() => {
                            const next = data.sinkingFunds.map((x) =>
                              x.id === s.id ? { ...x, saved: roundCents(x.saved + 250) } : x
                            );
                            persistData({ ...data, sinkingFunds: next });
                          }}
                          className="text-[11px] bg-pink-500/15 text-pink-300 px-2.5 py-1 rounded-lg border border-pink-500/30"
                        >
                          + Apartar $250
                        </button>
                        <button
                          onClick={() => persistData({ ...data, sinkingFunds: data.sinkingFunds.filter((x) => x.id !== s.id) })}
                          className="text-rose-400 text-xs"
                        >
                          Eliminar
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 8: REPORTES Y PATRIMONIO (ETAPAS 10 Y 11) ================= */}
        {activeTab === 'reportes' && (
          <div className="space-y-4">
            {/* Patrimonio */}
            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-3">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <Landmark className="w-4 h-4 text-sky-400" />
                Patrimonio Neto (Lo que tienes menos lo que debes)
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3">
                  <p className="text-xs text-slate-400">Total Activos y Ahorros</p>
                  <p className="text-lg font-bold text-emerald-400">{formatMXN(netWorth.totalAssets)}</p>
                </div>
                <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3">
                  <p className="text-xs text-slate-400">Total Deudas</p>
                  <p className="text-lg font-bold text-rose-400">{formatMXN(netWorth.totalLiabilities)}</p>
                </div>
                <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3">
                  <p className="text-xs text-slate-400">Patrimonio Neto</p>
                  <p className={`text-lg font-bold ${netWorth.net >= 0 ? 'text-sky-400' : 'text-amber-400'}`}>
                    {formatMXN(netWorth.net)}
                  </p>
                </div>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Activo (ej. Cuenta Débito / Ahorro)"
                  value={newAssetName}
                  onChange={(e) => setNewAssetName(e.target.value)}
                  className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white flex-1"
                />
                <input
                  type="number"
                  placeholder="Valor ($)"
                  value={newAssetValue}
                  onChange={(e) => setNewAssetValue(e.target.value)}
                  className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white w-32"
                />
                <button
                  onClick={() => {
                    const val = roundCents(parseFloat(newAssetValue));
                    if (!newAssetName.trim() || isNaN(val)) return;
                    persistData({ ...data, assets: [...data.assets, { id: `asset-${Date.now()}`, name: newAssetName.trim(), value: val }] });
                    setNewAssetName('');
                    setNewAssetValue('');
                  }}
                  className="bg-sky-600 text-white text-xs font-semibold px-3 rounded-xl"
                >
                  Agregar
                </button>
              </div>

              <div className="divide-y divide-slate-800">
                {data.assets.map((a) => (
                  <div key={a.id} className="py-2 flex justify-between items-center text-xs">
                    <span className="text-slate-200">{a.name}</span>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        value={a.value}
                        onChange={(e) => {
                          const val = Number(e.target.value) || 0;
                          persistData({
                            ...data,
                            assets: data.assets.map((x) => (x.id === a.id ? { ...x, value: val } : x))
                          });
                        }}
                        className="w-28 bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-right text-emerald-300 font-semibold"
                      />
                      <button
                        onClick={() => persistData({ ...data, assets: data.assets.filter((x) => x.id !== a.id) })}
                        className="text-rose-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Reportes anuales y gastos hormiga */}
            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-3">
              <h2 className="text-sm font-bold text-white">Resumen Anual ({period.year}) y Gastos Hormiga</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3">
                  <p className="text-xs text-slate-400">Ingresos acumulados {period.year}</p>
                  <p className="text-base font-bold text-emerald-400">{formatMXN(reportsData.totalYearIn)}</p>
                </div>
                <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3">
                  <p className="text-xs text-slate-400">Gastos acumulados {period.year}</p>
                  <p className="text-base font-bold text-slate-200">{formatMXN(reportsData.totalYearOut)}</p>
                </div>
                <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3">
                  <p className="text-xs text-slate-400">Gastos hormiga históricos (≤ $150)</p>
                  <p className="text-base font-bold text-amber-400">{formatMXN(reportsData.antSum)}</p>
                </div>
              </div>

              <div className="space-y-2 pt-2">
                <p className="text-xs font-semibold text-slate-300">Distribución histórica por categoría:</p>
                {reportsData.sortedCats.map(([catName, total]) => (
                  <div key={catName} className="flex items-center justify-between text-xs bg-slate-950/60 px-3 py-2 rounded-xl">
                    <span className="text-slate-300">{catName}</span>
                    <span className="font-bold text-white">{formatMXN(total)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Botón Flotante "+" (<10 segundos) */}
      <button
        onClick={() => openNewModal()}
        aria-label="Registrar movimiento rápido"
        className="fixed bottom-6 right-6 z-40 w-14 h-14 rounded-2xl bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 shadow-[0_8px_30px_rgba(16,185,129,0.45)] flex items-center justify-center transition"
      >
        <Plus className="w-7 h-7 stroke-[2.5]" />
      </button>

      {/* Modal de Registro Rápido (<10s) */}
      {showQuickModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={saveMovement}
            className="bg-[#0f1626] border border-slate-800 w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">
                {editingMovement ? 'Editar movimiento' : 'Registro rápido (<10s)'}
              </h3>
              <button
                type="button"
                onClick={() => setShowQuickModal(false)}
                className="p-1.5 rounded-xl bg-slate-800 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Tipo: Gasto / Ingreso */}
            <div className="grid grid-cols-2 gap-2 bg-slate-950 p-1 rounded-2xl border border-slate-800">
              <button
                type="button"
                onClick={() => setFormType('gasto')}
                className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                  formType === 'gasto' ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40' : 'text-slate-400'
                }`}
              >
                <ArrowDownRight className="w-4 h-4" /> Gasto
              </button>
              <button
                type="button"
                onClick={() => setFormType('ingreso')}
                className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                  formType === 'ingreso' ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' : 'text-slate-400'
                }`}
              >
                <ArrowUpRight className="w-4 h-4" /> Ingreso
              </button>
            </div>

            {/* 1. Monto grande */}
            <div>
              <label className="text-[11px] text-slate-400 block mb-1">1. Monto (MXN)</label>
              <div className="relative">
                <DollarSign className="w-5 h-5 text-emerald-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="number"
                  step="0.01"
                  required
                  autoFocus
                  placeholder="0.00"
                  value={formAmount}
                  onChange={(e) => setFormAmount(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 focus:border-emerald-500 rounded-2xl pl-10 pr-4 py-3 text-2xl font-bold text-white focus:outline-none"
                />
              </div>
              {formType === 'ingreso' && (
                <div className="flex gap-2 mt-2">
                  <button
                    type="button"
                    onClick={() => { setFormAmount('7000'); setFormConcept('Quincena'); }}
                    className="text-[11px] bg-emerald-500/15 text-emerald-300 px-2.5 py-1 rounded-lg border border-emerald-500/30"
                  >
                    Quincena $7,000
                  </button>
                  <button
                    type="button"
                    onClick={() => { setFormAmount('1500'); setFormConcept('Comisión venta'); }}
                    className="text-[11px] bg-sky-500/15 text-sky-300 px-2.5 py-1 rounded-lg border border-sky-500/30"
                  >
                    Comisión $1,500
                  </button>
                </div>
              )}
            </div>

            {/* 2. Concepto */}
            <div>
              <label className="text-[11px] text-slate-400 block mb-1">2. Concepto</label>
              <input
                type="text"
                placeholder={formType === 'ingreso' ? 'Ej. Quincena, Comisión, Aguinaldo' : 'Ej. Desayuno, Transporte, Abono'}
                value={formConcept}
                onChange={(e) => setFormConcept(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 focus:border-emerald-500 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none"
              />
            </div>

            {/* 3. Categoría táctil */}
            {formType === 'gasto' && (
              <div>
                <label className="text-[11px] text-slate-400 block mb-1.5">3. Categoría</label>
                <div className="flex flex-wrap gap-1.5">
                  {data.categories.map((c) => (
                    <button
                      type="button"
                      key={c.id}
                      onClick={() => setFormCategory(c.name)}
                      className={`text-xs px-2.5 py-1.5 rounded-xl border transition ${
                        formCategory === c.name
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200 font-semibold'
                          : 'bg-slate-950 border-slate-800 text-slate-400'
                      }`}
                    >
                      {c.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* 4. Método, Fecha y Estado */}
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Método de pago</label>
                <select
                  value={formMethod}
                  onChange={(e) => setFormMethod(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                >
                  {PAYMENT_METHODS.map((pm) => (
                    <option key={pm} value={pm}>{pm}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Fecha</label>
                <input
                  type="date"
                  value={formDate}
                  onChange={(e) => setFormDate(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>
            </div>

            <div className="flex items-center justify-between bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5">
              <span className="text-xs text-slate-300">Estado del movimiento:</span>
              <button
                type="button"
                onClick={() => setFormStatus(formStatus === 'sucedio' ? 'pendiente' : 'sucedio')}
                className={`text-xs font-bold px-3 py-1 rounded-lg ${
                  formStatus === 'sucedio'
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                }`}
              >
                {formStatus === 'sucedio' ? '✓ Ya sucedió (Verde)' : '⏳ Pendiente'}
              </button>
            </div>

            <button
              type="submit"
              className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm py-3.5 rounded-2xl shadow-lg transition"
            >
              Guardar movimiento
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
