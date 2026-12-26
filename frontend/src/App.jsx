
import React, { useEffect, useMemo, useState } from 'react';
import {
    LayoutDashboard,
    ArrowDownLeft,
    ArrowUpRight,
    Users,
    ChartNoAxesCombined,
    Plus,
    Search,
    Languages,
    Wallet,
    RefreshCw,
    Scissors,
    X,
    IndianRupee,
    History,
    Pencil,
    Trash2,
    CalendarDays,
    TrendingUp
} from 'lucide-react';

import './style.css';

const API = import.meta.env.VITE_API_URL || 'http://localhost:8082/api';

const money = (n) =>
    '₹' + Number(n || 0).toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });

export default function App() {
    const [lang, setLang] = useState('en');
    const [tab, setTab] = useState('overview');
    const [entries, setEntries] = useState([]);
    const [summary, setSummary] = useState({});
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [search, setSearch] = useState('');
    const [show, setShow] = useState(false);
    const [type, setType] = useState('INCOME');
    const [paymentTarget, setPaymentTarget] = useState(null);
    const [paymentMode, setPaymentMode] = useState('receive');
    const [paymentHistory, setPaymentHistory] = useState([]);
    const [paymentBusy, setPaymentBusy] = useState(false);
    const [editingEntry, setEditingEntry] = useState(null);
    const [analytics, setAnalytics] = useState({});

    const t = (en, te) => lang === 'en' ? en : te;

    async function load() {
        try {
            setError('');

            const [a, b, c] = await Promise.all([
                fetch(API + '/entries'),
                fetch(API + '/summary'),
                fetch(API + '/analytics')
            ]);

            if (!a.ok || !b.ok || !c.ok) {
                throw new Error('Could not load records. Check your backend and database.');
            }

            const entryData = await a.json();
            const summaryData = await b.json();
            const analyticsData = await c.json();

            setEntries(Array.isArray(entryData) ? entryData : []);
            setSummary(summaryData || {});
            setAnalytics(analyticsData || {});

        } catch (e) {
            setError(e.message);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        load();
    }, []);

    const filtered = useMemo(() => {
        return entries.filter(x =>
            [
                x.customer_name,
                x.service_name,
                x.category,
                x.notes
            ].join(' ').toLowerCase().includes(search.toLowerCase())
        );
    }, [entries, search]);

    async function save(e) {
        e.preventDefault();

        const f = new FormData(e.currentTarget);

        const payload = {
            entryType: type,
            customerName: f.get('customer'),
            serviceName: f.get('service'),
            category: f.get('category'),
            amount: f.get('amount'),
            paidAmount: type === 'EXPENSE'
                ? f.get('amount')
                : f.get('paid'),
            paymentMethod: f.get('method'),
            notes: f.get('notes'),
            entryDate: f.get('date')
        };

        try {
            const r = await fetch(editingEntry ? `${API}/entries/${editingEntry.id}` : API + '/entries', {
                method: editingEntry ? 'PUT' : 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(payload)
            });

            if (!r.ok) {
                throw new Error(await r.text());
            }

            setShow(false);
            setEditingEntry(null);
            await load();

        } catch (err) {
            alert('Could not save transaction: ' + err.message);
        }
    }

    function openEdit(entry) {
        setEditingEntry(entry);
        setType(entry.type);
        setShow(true);
    }

    async function deleteEntry(entry) {
        const label = entry.customer_name || entry.service_name || entry.category || 'this transaction';
        if (!window.confirm(`Delete ${label}? The record will be hidden from active totals, but its payment history will be retained for audit purposes.`)) return;
        try {
            const response = await fetch(`${API}/entries/${entry.id}`, { method: 'DELETE' });
            if (!response.ok) throw new Error(await response.text());
            await load();
        } catch (err) {
            alert('Could not delete transaction: ' + err.message);
        }
    }

    async function openReceivePayment(entry) {
        setPaymentTarget(entry);
        setPaymentMode('receive');
        setPaymentHistory([]);
    }

    async function openPaymentHistory(entry) {
        setPaymentTarget(entry);
        setPaymentMode('history');
        setPaymentHistory([]);
        try {
            const response = await fetch(`${API}/entries/${entry.id}/payments`);
            if (!response.ok) throw new Error('Could not load payment history.');
            setPaymentHistory(await response.json());
        } catch (err) {
            alert(err.message);
        }
    }

    async function savePayment(e) {
        e.preventDefault();
        if (!paymentTarget || paymentBusy) return;
        const form = new FormData(e.currentTarget);
        const payload = {
            amount: form.get('paymentAmount'),
            paymentMethod: form.get('paymentMethod'),
            paymentDate: form.get('paymentDate')
        };
        setPaymentBusy(true);
        try {
            const response = await fetch(`${API}/entries/${paymentTarget.id}/payments`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            if (!response.ok) {
                const body = await response.text();
                throw new Error(body || 'Could not save payment.');
            }
            setPaymentTarget(null);
            await load();
        } catch (err) {
            alert('Payment was not saved: ' + err.message);
        } finally {
            setPaymentBusy(false);
        }
    }

    const nav = [
        ['overview', LayoutDashboard, t('Overview', 'సారాంశం')],
        ['entries', Wallet, t('Transactions', 'లావాదేవీలు')],
        ['customers', Users, t('Customer Khata', 'కస్టమర్ ఖాతా')],
        ['reports', ChartNoAxesCombined, t('Reports', 'నివేదికలు')]
    ];

    return (
        <div className="app">

            <aside className="sidebar">

                <div className="brand">
                    <div className="brandmark">
                        <img
                            src="/logo.webp"
                            alt="Sujatha Spa & Saloon"
                        />
                    </div>

                    <div>
                        <b>Sujatha</b>
                        <small>SPA & SALOON</small>
                    </div>
                </div>

                <div className="side-label">
                    {t('WORKSPACE', 'పని ప్రదేశం')}
                </div>

                {nav.map(([id, Icon, label]) => (
                    <button
                        key={id}
                        className={'nav ' + (tab === id ? 'active' : '')}
                        onClick={() => setTab(id)}
                    >
                        <Icon size={18} />
                        {label}
                    </button>
                ))}

                <div className="side-foot">
                    <div className="avatar">SS</div>
                    <div>
                        <b>Sujatha Spa & Saloon</b>
                        <small>{t('Business ledger', 'వ్యాపార ఖాతా')}</small>
                    </div>
                </div>

            </aside>

            <main className="main">

                <header>
                    <div>
                        <div className="eyebrow">
                            {t('BUSINESS MANAGER', 'వ్యాపార నిర్వహణ')}
                        </div>

                        <h1>
                            {nav.find(n => n[0] === tab)?.[2]}
                        </h1>
                    </div>

                    <div className="head-actions">

                        <button
                            className="lang"
                            onClick={() => setLang(lang === 'en' ? 'te' : 'en')}
                        >
                            <Languages size={17} />
                            {lang === 'en' ? 'తెలుగు' : 'English'}
                        </button>

                        <button
                            className="primary"
                            onClick={() => {
                                setEditingEntry(null);
                                setType('INCOME');
                                setShow(true);
                            }}
                        >
                            <Plus size={18} />
                            {t('Add entry', 'కొత్త నమోదు')}
                        </button>

                    </div>
                </header>

                {error && (
                    <div className="error">
                        <b>Connection issue</b>
                        <span>{error}</span>
                        <button onClick={load}>
                            <RefreshCw size={15} /> Retry
                        </button>
                    </div>
                )}

                {loading && (
                    <div className="empty">
                        <RefreshCw size={24} />
                        <p>Loading your business records...</p>
                    </div>
                )}

                {!loading && tab === 'overview' && (
                    <>
                        <div className="welcome">
                            <div>
                                <span>{t('WELCOME BACK', 'స్వాగతం')}</span>
                                <h2>
                                    {t(
                                        'A clearer view of your business.',
                                        'మీ వ్యాపార లావాదేవీలు సులభంగా.'
                                    )}
                                </h2>
                                <p>
                                    {t(
                                        'Track every service, payment and expense in one place.',
                                        'ప్రతి సేవ, చెల్లింపు మరియు ఖర్చును ఒకేచోట నమోదు చేయండి.'
                                    )}
                                </p>
                            </div>

                            <div className="welcome-icon">
                                <Scissors size={42} />
                            </div>
                        </div>

                        <div className="stats">
                            <Stat
                                icon={Wallet}
                                label={t('Total billed', 'మొత్తం బిల్లు')}
                                value={money(summary.billed)}
                            />

                            <Stat
                                icon={ArrowDownLeft}
                                label={t('Amount received', 'వచ్చిన మొత్తం')}
                                value={money(summary.received)}
                                green
                            />

                            <Stat
                                icon={Users}
                                label={t('Customer pending', 'కస్టమర్ బాకీ')}
                                value={money(summary.pending)}
                                gold
                            />

                            <Stat
                                icon={ArrowUpRight}
                                label={t('Total expenses', 'మొత్తం ఖర్చులు')}
                                value={money(summary.expenses)}
                                rose
                            />
                        </div>

                        <section className="panel analytics-panel">
                            <div className="panel-head">
                                <div>
                                    <h3><CalendarDays size={18}/> Customer visits</h3>
                                    <p>One visit is counted for each income service transaction with a customer name.</p>
                                </div>
                            </div>
                            <div className="analytics-grid">
                                <div className="analytics-card"><small>Today</small><strong>{analytics.visitsToday ?? 0}</strong><span>service visits</span></div>
                                <div className="analytics-card"><small>This week</small><strong>{analytics.visitsWeek ?? 0}</strong><span>service visits</span></div>
                                <div className="analytics-card"><small>This month</small><strong>{analytics.visitsMonth ?? 0}</strong><span>service visits</span></div>
                                <div className="analytics-card"><small>Unique customers today</small><strong>{analytics.uniqueCustomersToday ?? 0}</strong><span>different names</span></div>
                            </div>
                            <div className="analytics-subtitle"><TrendingUp size={17}/> Payments actually received</div>
                            <div className="analytics-grid payment-analytics">
                                <div className="analytics-card"><small>Today</small><strong>{money(analytics.receivedToday)}</strong></div>
                                <div className="analytics-card"><small>This week</small><strong>{money(analytics.receivedWeek)}</strong></div>
                                <div className="analytics-card"><small>This month</small><strong>{money(analytics.receivedMonth)}</strong></div>
                            </div>
                            <div className="analytics-subtitle">Expenses recorded</div>
                            <div className="analytics-grid payment-analytics">
                                <div className="analytics-card"><small>Today</small><strong>{money(analytics.expensesToday)}</strong></div>
                                <div className="analytics-card"><small>This week</small><strong>{money(analytics.expensesWeek)}</strong></div>
                                <div className="analytics-card"><small>This month</small><strong>{money(analytics.expensesMonth)}</strong></div>
                            </div>
                            <div className="analytics-subtitle">Customer visits by weekday (all recorded history)</div>
                            <div className="weekday-chart">
                                {['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'].map((day, index) => {
                                    const row = (analytics.weekdayVisits || []).find(x => Number(x.weekday) === index + 1);
                                    const value = Number(row?.visits || 0);
                                    const max = Math.max(1, ...(analytics.weekdayVisits || []).map(x => Number(x.visits || 0)));
                                    return <div className="weekday-row" key={day}>
                                        <span>{day.slice(0,3)}</span>
                                        <div className="weekday-track"><i style={{width: `${value / max * 100}%`}} /></div>
                                        <b>{value}</b>
                                    </div>;
                                })}
                            </div>
                            <p className="analytics-note">Week runs Monday to Sunday. Later instalment payments count toward the payment date, not as another customer visit.</p>
                        </section>

                        <section className="panel">
                            <div className="panel-head">
                                <div>
                                    <h3>
                                        {t('Recent transactions', 'ఇటీవలి లావాదేవీలు')}
                                    </h3>
                                    <p>
                                        {t(
                                            'Your latest business activity',
                                            'మీ తాజా వ్యాపార కార్యకలాపాలు'
                                        )}
                                    </p>
                                </div>

                                <button
                                    className="text-btn"
                                    onClick={() => setTab('entries')}
                                >
                                    {t('View all', 'అన్నీ చూడండి')} →
                                </button>
                            </div>

                            <Entries rows={entries.slice(0, 6)} onEdit={openEdit} onDelete={deleteEntry} />
                        </section>
                    </>
                )}

                {!loading && tab === 'entries' && (
                    <section className="panel">

                        <div className="panel-head">
                            <div>
                                <h3>{t('All transactions', 'అన్ని లావాదేవీలు')}</h3>
                                <p>
                                    {t(
                                        'Income and expense records',
                                        'ఆదాయం మరియు ఖర్చుల వివరాలు'
                                    )}
                                </p>
                            </div>

                            <button
                                className="primary"
                                onClick={() => {
                                    setEditingEntry(null);
                                    setType('INCOME');
                                    setShow(true);
                                }}
                            >
                                <Plus size={17} />
                                {t('Add entry', 'కొత్త నమోదు')}
                            </button>
                        </div>

                        <div className="search">
                            <Search size={17} />
                            <input
                                placeholder={t(
                                    'Search customer, service or category...',
                                    'కస్టమర్ లేదా సేవ కోసం వెతకండి'
                                )}
                                value={search}
                                onChange={e => setSearch(e.target.value)}
                            />
                        </div>

                        <Entries rows={filtered} onEdit={openEdit} onDelete={deleteEntry} />

                    </section>
                )}

                {!loading && tab === 'customers' && (
                    <section className="panel">
                        <div className="panel-head">
                            <div>
                                <h3>
                                    {t('Customer balances', 'కస్టమర్ బాకీలు')}
                                </h3>
                                <p>
                                    {t(
                                        'Customers with unpaid amounts',
                                        'చెల్లించాల్సిన మొత్తం ఉన్న కస్టమర్లు'
                                    )}
                                </p>
                            </div>
                        </div>

                        <CustomerRows rows={entries} onReceive={openReceivePayment} onHistory={openPaymentHistory} />
                    </section>
                )}

                {!loading && tab === 'reports' && (
                    <section className="panel">

                        <h3>{t('Business summary', 'వ్యాపార సారాంశం')}</h3>

                        <div className="report-grid">
                            <Stat
                                label={t('Billed', 'బిల్లు')}
                                value={money(summary.billed)}
                            />

                            <Stat
                                label={t('Received', 'వసూలు')}
                                value={money(summary.received)}
                            />

                            <Stat
                                label={t('Pending', 'బాకీ')}
                                value={money(summary.pending)}
                            />

                            <Stat
                                label={t('Expenses', 'ఖర్చులు')}
                                value={money(summary.expenses)}
                            />

                            <Stat
                                label={t('Net recorded flow', 'నికర నగదు ప్రవాహం')}
                                value={money(
                                    Number(summary.received || 0) -
                                    Number(summary.expenses || 0)
                                )}
                            />
                        </div>

                        <p className="hint">
                            {t(
                                'Net recorded flow = actual payments received minus recorded expenses. No opening balance is included.',
                                'నికర ప్రవాహం = వచ్చిన చెల్లింపులు - నమోదు చేసిన ఖర్చులు. ప్రారంభ నగదు నిల్వ లేదు.'
                            )}
                        </p>

                    </section>
                )}

                <footer>
                    SUJATHA SPA & SALOON <span>•</span> DIGITAL KHATA
                </footer>

            </main>

            {paymentTarget && (
                <div className="overlay" onMouseDown={e => e.target === e.currentTarget && setPaymentTarget(null)}>
                    <section className="modal payment-modal">
                        <div className="modal-head">
                            <div>
                                <span className="eyebrow">CUSTOMER PAYMENT</span>
                                <h2>{paymentMode === 'receive' ? 'Receive payment' : 'Payment history'}</h2>
                                <p className="payment-customer-name">{paymentTarget.customer_name} · {paymentTarget.service_name || 'Service'}</p>
                            </div>
                            <button type="button" className="close" onClick={() => setPaymentTarget(null)}><X size={19} /></button>
                        </div>
                        <div className="payment-balance-grid">
                            <div><small>Bill amount</small><b>{money(paymentTarget.amount)}</b></div>
                            <div><small>Already paid</small><b>{money(paymentTarget.paid_amount)}</b></div>
                            <div><small>Pending now</small><b className="expense">{money(Number(paymentTarget.amount) - Number(paymentTarget.paid_amount))}</b></div>
                        </div>
                        {paymentMode === 'receive' ? (
                            <form onSubmit={savePayment}>
                                <label>Amount received (₹)
                                    <input name="paymentAmount" type="number" min="0.01" max={(Number(paymentTarget.amount) - Number(paymentTarget.paid_amount)).toFixed(2)} step="0.01" defaultValue={(Number(paymentTarget.amount) - Number(paymentTarget.paid_amount)).toFixed(2)} required />
                                </label>
                                <div className="two">
                                    <label>Payment method
                                        <select name="paymentMethod"><option value="CASH">Cash</option><option value="UPI">UPI</option></select>
                                    </label>
                                    <label>Payment date
                                        <input name="paymentDate" type="date" defaultValue={new Date().toLocaleDateString('en-CA')} required />
                                    </label>
                                </div>
                                <button className="primary submit" type="submit" disabled={paymentBusy}>{paymentBusy ? 'Saving...' : 'Save payment'}</button>
                                <button className="text-btn history-switch" type="button" onClick={() => openPaymentHistory(paymentTarget)}>View payment history</button>
                            </form>
                        ) : (
                            <>
                                {paymentHistory.length ? <div className="payment-history-list">{paymentHistory.map(item => (
                                    <div className="payment-history-row" key={item.id}>
                                        <div><b>{money(item.amount)}</b><small>{item.payment_date}</small></div>
                                        <span className="pill">{item.payment_method}</span>
                                    </div>
                                ))}</div> : <div className="empty payment-empty"><b>No separate payment records yet</b><p>Payments made before this feature was added remain included in the bill's paid amount.</p></div>}
                                <button className="primary submit" type="button" onClick={() => setPaymentMode('receive')}>Receive another payment</button>
                            </>
                        )}
                    </section>
                </div>
            )}

            {show && (
                <div
                    className="overlay"
                    onMouseDown={e =>
                        e.target === e.currentTarget && (setShow(false), setEditingEntry(null))
                    }
                >
                    <form className="modal" onSubmit={save}>

                        <div className="modal-head">
                            <div>
                                <span className="eyebrow">NEW RECORD</span>
                                <h2>{editingEntry ? t('Edit transaction', 'లావాదేవీ సవరించండి') : t('Add transaction', 'లావాదేవీ నమోదు')}</h2>
                            </div>

                            <button
                                type="button"
                                className="close"
                                onClick={() => { setShow(false); setEditingEntry(null); }}
                            >
                                <X size={19} />
                            </button>
                        </div>

                        <div className="switch">
                            <button
                                type="button"
                                className={type === 'INCOME' ? 'chosen' : ''}
                                onClick={() => setType('INCOME')}
                            >
                                {t('Income', 'ఆదాయం')}
                            </button>

                            <button
                                type="button"
                                className={type === 'EXPENSE' ? 'chosen' : ''}
                                onClick={() => setType('EXPENSE')}
                            >
                                {t('Expense', 'ఖర్చు')}
                            </button>
                        </div>

                        {type === 'INCOME' && (
                            <>
                                <label>
                                    {t('Customer name', 'కస్టమర్ పేరు')}
                                    <input
                                        name="customer"
                                        placeholder="Customer name"
                                        defaultValue={editingEntry?.customer_name || ''}
                                    />
                                </label>

                                <label>
                                    {t('Service', 'సేవ')}
                                    <input
                                        name="service"
                                        placeholder="Haircut, facial, spa..."
                                        defaultValue={editingEntry?.service_name || ''}
                                    />
                                </label>
                            </>
                        )}

                       

                        <div className="two">
                            <label>
                                {t('Total amount (₹)', 'మొత్తం (₹)')}
                                <input
                                    name="amount"
                                    type="number"
                                    min="0.01"
                                    step="0.01"
                                    defaultValue={editingEntry?.amount ?? ''}
                                    required
                                />
                            </label>

                            {type === 'INCOME' && (
                                <label>
                                    {t('Paid now (₹)', 'ఇప్పుడు చెల్లించినది')}
                                    <input
                                        name="paid"
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        defaultValue="0"
                                        required
                                    />
                                </label>
                            )}
                        </div>

                        <div className="two">
                            <label>
                                {t('Payment method', 'చెల్లింపు విధానం')}
                                <select name="method" defaultValue={editingEntry?.payment_method || 'CASH'}>
                                    <option value="CASH">Cash</option>
                                    <option value="UPI">UPI</option>
                                </select>
                            </label>

                            <label>
                                {t('Date', 'తేదీ')}
                                <input
                                    name="date"
                                    type="date"
                                    defaultValue={editingEntry?.entry_date || new Date().toLocaleDateString('en-CA')}
                                    required
                                />
                            </label>
                        </div>

                        <label>
                            {t('Notes', 'గమనికలు')}
                            <textarea name="notes" rows="2" defaultValue={editingEntry?.notes || ''} />
                        </label>

                        <button className="primary submit" type="submit">
                            {editingEntry ? t('Save changes', 'మార్పులను సేవ్ చేయండి') : t('Save transaction', 'నమోదు చేయండి')}
                        </button>

                    </form>
                </div>
            )}

        </div>
    );
}

function Stat({ icon: Icon, label, value, green, gold, rose }) {
    return (
        <div className="stat">
            <div className={
                'stat-icon ' +
                (green ? 'green' : gold ? 'gold' : rose ? 'rose' : '')
            }>
                {Icon ? <Icon size={19} /> : <Wallet size={19} />}
            </div>

            <span>{label}</span>
            <strong>{value || '₹0.00'}</strong>
        </div>
    );
}

function Entries({ rows, onEdit, onDelete }) {
    if (!rows?.length) {
        return (
            <div className="empty">
                <div>✦</div>
                <b>No transactions yet</b>
                <p>Your business entries will appear here.</p>
            </div>
        );
    }

    return (
        <>
            <div className="table-wrap desktop-table">
                <table>
                    <thead>
                        <tr>
                            <th>Date</th>
                            <th>Type / Customer</th>
                            <th>Service / Category</th>
                            <th>Amount</th>
                            <th>Paid</th>
                            <th>Pending</th>
                            <th>Method</th>
                            <th>Actions</th>
                        </tr>
                    </thead>

                    <tbody>
                        {rows.map(r => (
                            <tr key={r.id}>
                                <td>{r.entry_date}</td>

                                <td>
                                    <b className={
                                        r.type === 'INCOME' ? 'income' : 'expense'
                                    }>
                                        {r.type}
                                    </b>
                                    <small>{r.customer_name || '—'}</small>
                                </td>

                                <td>{r.service_name || r.category || '—'}</td>
                                <td>{money(r.amount)}</td>
                                <td>{money(r.paid_amount)}</td>
                                <td>
                                    {money(Number(r.amount) - Number(r.paid_amount))}
                                </td>
                                <td>
                                    <span className="pill">
                                        {r.payment_method || '—'}
                                    </span>
                                </td>
                                <td><div className="entry-actions">
                                    <button type="button" className="icon-action" title="Edit transaction" onClick={() => onEdit(r)}><Pencil size={15}/></button>
                                    <button type="button" className="icon-action delete-action" title="Delete transaction" onClick={() => onDelete(r)}><Trash2 size={15}/></button>
                                </div></td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <div className="mobile-entry-list">
                {rows.map(r => (
                    <div className="mobile-entry-card" key={r.id}>
                        <div className="mobile-entry-top">
                            <div>
                                <b className="mobile-entry-name">
                                    {r.customer_name || r.category || 'Business expense'}
                                </b>
                                <small>
                                    {r.service_name || r.category || 'General entry'}
                                </small>
                            </div>

                            <span className={
                                'entry-type ' +
                                (r.type === 'INCOME' ? 'income-bg' : 'expense-bg')
                            }>
                                {r.type}
                            </span>
                        </div>

                        <div className="mobile-entry-amount">
                            {money(r.amount)}
                        </div>

                        <div className="mobile-entry-details">
                            <span>
                                Paid: <b>{money(r.paid_amount)}</b>
                            </span>
                            <span>
                                Pending: <b>
                                    {money(Number(r.amount) - Number(r.paid_amount))}
                                </b>
                            </span>
                        </div>

                        <div className="mobile-entry-footer">
                            <span>{r.entry_date}</span>
                            <span className="pill">
                                {r.payment_method || '—'}
                            </span>
                            <div className="entry-actions">
                                <button type="button" className="icon-action" title="Edit transaction" onClick={() => onEdit(r)}><Pencil size={15}/></button>
                                <button type="button" className="icon-action delete-action" title="Delete transaction" onClick={() => onDelete(r)}><Trash2 size={15}/></button>
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        </>
    );
}

function CustomerRows({ rows, onReceive, onHistory }) {
    const customers = {};
    rows.filter(r => r.type === 'INCOME' && r.customer_name).forEach(r => {
        const pending = Number(r.amount) - Number(r.paid_amount);
        if (pending <= 0) return;
        if (!customers[r.customer_name]) customers[r.customer_name] = { billed: 0, paid: 0, bills: [] };
        const customer = customers[r.customer_name];
        customer.billed += Number(r.amount);
        customer.paid += Number(r.paid_amount);
        customer.bills.push(r);
    });
    const list = Object.entries(customers);

    if (!list.length) {
        return <div className="empty"><div>✦</div><b>No pending customer balances</b><p>Unpaid customer amounts will appear here.</p></div>;
    }

    return (
        <div className="customer-khata-list">
            {list.map(([name, customer]) => (
                <article className="customer-khata-card" key={name}>
                    <div className="customer-khata-head">
                        <div><b>{name}</b><small>{customer.bills.length} unpaid {customer.bills.length === 1 ? 'bill' : 'bills'}</small></div>
                        <div className="customer-total-pending"><small>Total pending</small><strong>{money(customer.billed - customer.paid)}</strong></div>
                    </div>
                    <div className="customer-bill-list">
                        {customer.bills.map(bill => {
                            const pending = Number(bill.amount) - Number(bill.paid_amount);
                            return (
                                <div className="customer-bill" key={bill.id}>
                                    <div className="customer-bill-info">
                                        <b>{bill.service_name || bill.category || 'Service bill'}</b>
                                        <small>{bill.entry_date} · Billed {money(bill.amount)} · Paid {money(bill.paid_amount)}</small>
                                        <strong>Pending: {money(pending)}</strong>
                                    </div>
                                    <div className="customer-bill-actions">
                                        <button className="primary receive-btn" onClick={() => onReceive(bill)}><IndianRupee size={14} /> Receive</button>
                                        <button className="history-btn" onClick={() => onHistory(bill)} title="Payment history"><History size={15} /> History</button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </article>
            ))}
        </div>
    );
}
