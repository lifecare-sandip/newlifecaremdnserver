import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Helmet } from 'react-helmet-async';
import { useNavigate } from 'react-router-dom';
import api from '../services/api.js';
import { LAB_CONFIG } from '../config/labConfig.js';
import { useMaster } from '../context/context.master.jsx';
import { formatDisplayDate, getLocalDateString, shiftDateDays } from '../utils/dateUtils.js';
import {
  Stethoscope,
  Users,
  Percent,
  Building,
  Calendar,
  RefreshCw,
  Search,
  Wallet,
  Award,
  TrendingUp,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

const normalizeText = (val) => String(val ?? '').trim();

export default function CommissionsPage() {
  const navigate = useNavigate();
  const { branches = [], doctors = [], references = [] } = useMaster();

  const todayStr = getLocalDateString();
  const [dateFilterPreset, setDateFilterPreset] = useState('today');
  const [fromDate, setFromDate] = useState(todayStr);
  const [toDate, setToDate] = useState(todayStr);

  const [selectedBranch, setSelectedBranch] = useState('ALL');
  const [commissionTab, setCommissionTab] = useState('ALL'); // 'ALL' | 'DOCTOR' | 'AGENT'
  const [ledgerMode, setLedgerMode] = useState('WITH_COMMISSION'); // 'WITH_COMMISSION' | 'ALL'
  const [selectedEntityFilter, setSelectedEntityFilter] = useState(null); // { kind: 'DOCTOR' | 'AGENT', key: string, label: string }
  const [showEntityCards, setShowEntityCards] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);

  // Master lookups for Referring Doctors & Referral Agents
  const doctorById = useMemo(() => {
    const map = new Map();
    (doctors || []).forEach((d) => {
      const id = normalizeText(d['Doct Id'] || d.doctId || d.id);
      if (id) map.set(id, d);
    });
    return map;
  }, [doctors]);

  const referenceById = useMemo(() => {
    const map = new Map();
    (references || []).forEach((r) => {
      const id = normalizeText(r['Refer Id'] || r['Doct Id'] || r.referId || r.id);
      const name = normalizeText(r.Name || r.name);
      if (id) map.set(id, r);
      if (name) map.set(`name:${name.toLowerCase()}`, r);
    });
    return map;
  }, [references]);

  const allBranches = useMemo(() => {
    const list = [
      {
        branchId: '0',
        name: 'Main Lab (Central)',
        shortName: 'Central Lab',
        badgeColor: 'bg-slate-100 text-slate-800 border-slate-300',
      },
    ];

    (branches || []).forEach((b) => {
      const bid = normalizeText(b.branchId || b.id);
      if (bid && bid !== '0') {
        list.push({
          branchId: bid,
          name: b.name ? `${b.name} Branch` : `Branch ${bid}`,
          shortName: b.name || `B${bid}`,
          badgeColor:
            bid === '1'
              ? 'bg-amber-50 text-amber-800 border-amber-300'
              : bid === '2'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
              : 'bg-indigo-50 text-indigo-800 border-indigo-300',
        });
      }
    });

    return list;
  }, [branches]);

  const branchLookup = useMemo(() => {
    const map = new Map();
    allBranches.forEach((b) => map.set(String(b.branchId), b));
    rows.forEach((p) => {
      const bKey = normalizeText(p.branch || '0');
      if (!map.has(bKey)) {
        map.set(bKey, {
          branchId: bKey,
          name: bKey === '0' ? 'Main Lab (Central)' : `Branch ${bKey}`,
          shortName: bKey === '0' ? 'Central Lab' : `B${bKey}`,
          badgeColor: 'bg-purple-50 text-purple-800 border-purple-300',
        });
      }
    });
    return map;
  }, [allBranches, rows]);

  const handleDatePreset = (preset) => {
    setDateFilterPreset(preset);
    if (preset === 'today') {
      setFromDate(todayStr);
      setToDate(todayStr);
    } else if (preset === 'yesterday') {
      const yest = shiftDateDays(todayStr, -1);
      setFromDate(yest);
      setToDate(yest);
    } else if (preset === 'last7days') {
      const past7 = shiftDateDays(todayStr, -7);
      setFromDate(past7);
      setToDate(todayStr);
    }
  };

  const fetchCommissionsData = useCallback(async () => {
    setLoading(true);
    try {
      const [patientRes, billRes] = await Promise.all([
        api.get('/patients/list', { params: { fromDate, toDate } }),
        api.get('/billing/list', { params: { fromDate, toDate } }).catch(() => ({ data: { bills: [] } })),
      ]);

      const patientList = patientRes.data?.patients || [];
      const billList = billRes.data?.bills || [];

      const billMap = new Map();
      billList.forEach((b) => {
        const bPid = normalizeText(b['Patient Id'] || b.patientId).toUpperCase();
        if (bPid) billMap.set(bPid, b);
      });

      const mapped = patientList.map((p, idx) => {
        const pidKey = normalizeText(p.patientId || p.slNo).toUpperCase();
        const b = billMap.get(pidKey) || {};

        const discountAmount = Number(b['Discount Amount'] ?? p.discount ?? 0);
        const roundOff = Number(b['Round Off'] ?? b.roundOff ?? p.roundOff ?? 0);
        const grossAmount = Number(
          b['Total Amount'] ?? (Number(b['Total Bill'] ?? p.totalBill ?? 0) + discountAmount)
        );
        const totalBill = Number(
          b['Total Bill'] ??
            (grossAmount > 0 && discountAmount > 0
              ? Math.max(0, grossAmount - discountAmount - roundOff)
              : grossAmount)
        );
        const totalPayment = Number(
          b['Total Payment'] ?? p.paidBill ?? (p.billPayStatus === 2 ? totalBill : 0)
        );
        const drCom = Number(b['Dr Com'] ?? b.drCom ?? p.drCom ?? 0);
        const agentCom = Number(b['Agent Com'] ?? b.agentCom ?? p.agentCom ?? 0);
        const testList = b['Test List'] || [];

        // Resolve Refer Doctor details from Patient API + Doctor Master
        const referDrId = normalizeText(p.referDr || p.doctId);
        const masterDoc = referDrId ? doctorById.get(referDrId) : null;
        const rawDoctorName = normalizeText(p.referedDr || b['Ref Doctor'] || masterDoc?.Name || masterDoc?.name);
        const doctorName = rawDoctorName || 'Self';
        const isSelfDoctor = doctorName.toLowerCase() === 'self';

        // Resolve Refer Agent / Partner details from Patient API (referAgent / refagent) + Reference Master
        const rawAgentVal = normalizeText(
          p.referAgent ?? p.refagent ?? b['Ref Agent'] ?? b.referAgent ?? p.agentName
        );
        const matchedRef = rawAgentVal
          ? referenceById.get(rawAgentVal) || referenceById.get(`name:${rawAgentVal.toLowerCase()}`)
          : null;
        const agentName = normalizeText(matchedRef?.Name || matchedRef?.name) || rawAgentVal;
        const agentRateLabel = matchedRef?.Rate
          ? `${matchedRef.Rate}${String(matchedRef.Type || 'P').toUpperCase() === 'P' ? '%' : ' Fixed'}`
          : '';

        return {
          ...p,
          sn: idx + 1,
          branch: normalizeText(p.branch || '0'),
          grossAmount,
          discountAmount,
          roundOff,
          totalBill,
          totalPayment,
          drCom,
          agentCom,
          totalCommission: drCom + agentCom,
          testList,
          referDrId,
          doctorName,
          isSelfDoctor,
          agentKey: rawAgentVal || agentName,
          agentName,
          agentRateLabel,
        };
      });

      setRows(mapped);
    } catch (err) {
      console.error('[Commissions] Failed to load patient & billing commission data:', err.message);
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate, doctorById, referenceById]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchCommissionsData();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchCommissionsData]);

  const activeBranchRows = useMemo(() => {
    if (selectedBranch === 'ALL') return rows;
    return rows.filter((r) => String(r.branch) === selectedBranch);
  }, [rows, selectedBranch]);

  // Doctor-wise and Agent-wise summaries across active branch
  const { doctorSummaries, agentSummaries } = useMemo(() => {
    const docMap = new Map();
    const agMap = new Map();

    activeBranchRows.forEach((r) => {
      if (!r.isSelfDoctor || r.drCom > 0) {
        const dKey = r.doctorName.toLowerCase();
        const prev = docMap.get(dKey) || {
          kind: 'DOCTOR',
          key: dKey,
          label: r.doctorName,
          cases: 0,
          billed: 0,
          collected: 0,
          commission: 0,
        };
        prev.cases += 1;
        prev.billed += r.totalBill;
        prev.collected += r.totalPayment;
        prev.commission += r.drCom;
        docMap.set(dKey, prev);
      }

      if (r.agentName || r.agentCom > 0) {
        const displayAgent = r.agentName || 'Unassigned Agent';
        const aKey = displayAgent.toLowerCase();
        const prev = agMap.get(aKey) || {
          kind: 'AGENT',
          key: aKey,
          label: displayAgent,
          rateLabel: r.agentRateLabel,
          cases: 0,
          billed: 0,
          collected: 0,
          commission: 0,
        };
        prev.cases += 1;
        prev.billed += r.totalBill;
        prev.collected += r.totalPayment;
        prev.commission += r.agentCom;
        agMap.set(aKey, prev);
      }
    });

    const sortDesc = (a, b) => b.commission - a.commission || b.billed - a.billed;
    return {
      doctorSummaries: Array.from(docMap.values()).sort(sortDesc),
      agentSummaries: Array.from(agMap.values()).sort(sortDesc),
    };
  }, [activeBranchRows]);

  const branchSummaryCounts = useMemo(() => {
    const map = new Map();
    rows.forEach((r) => {
      const prev = map.get(r.branch) || { count: 0, totalCom: 0 };
      prev.count += 1;
      prev.totalCom += r.totalCommission;
      map.set(r.branch, prev);
    });
    return map;
  }, [rows]);

  const aggregates = useMemo(() => {
    let totalDrCom = 0;
    let totalAgentCom = 0;
    let totalBilled = 0;
    let totalCollected = 0;
    let doctorCases = 0;
    let agentCases = 0;

    activeBranchRows.forEach((r) => {
      totalDrCom += r.drCom;
      totalAgentCom += r.agentCom;
      if (r.drCom > 0 || !r.isSelfDoctor) doctorCases += 1;
      if (r.agentCom > 0 || Boolean(r.agentName)) agentCases += 1;
      if (r.drCom > 0 || r.agentCom > 0 || !r.isSelfDoctor || Boolean(r.agentName)) {
        totalBilled += r.totalBill;
        totalCollected += r.totalPayment;
      }
    });

    return {
      totalDrCom,
      totalAgentCom,
      totalCombined: totalDrCom + totalAgentCom,
      totalBilled,
      totalCollected,
      doctorCases,
      agentCases,
    };
  }, [activeBranchRows]);

  const filtered = useMemo(() => {
    return activeBranchRows.filter((r) => {
      if (commissionTab === 'DOCTOR' && r.drCom <= 0 && r.isSelfDoctor) return false;
      if (commissionTab === 'AGENT' && r.agentCom <= 0 && !r.agentName) return false;

      if (ledgerMode === 'WITH_COMMISSION' && r.drCom <= 0 && r.agentCom <= 0) {
        return false;
      }

      if (selectedEntityFilter) {
        if (selectedEntityFilter.kind === 'DOCTOR') {
          if (r.doctorName.toLowerCase() !== selectedEntityFilter.key) return false;
        } else if (selectedEntityFilter.kind === 'AGENT') {
          const agLabel = (r.agentName || 'Unassigned Agent').toLowerCase();
          if (agLabel !== selectedEntityFilter.key) return false;
        }
      }

      if (!searchTerm.trim()) return true;
      const q = searchTerm.trim().toLowerCase();
      return (
        normalizeText(r.name).toLowerCase().includes(q) ||
        normalizeText(r.slNo).toLowerCase().includes(q) ||
        normalizeText(r.mobile || r.phone).toLowerCase().includes(q) ||
        r.doctorName.toLowerCase().includes(q) ||
        r.agentName.toLowerCase().includes(q)
      );
    });
  }, [activeBranchRows, commissionTab, ledgerMode, selectedEntityFilter, searchTerm]);

  const filteredTotals = useMemo(() => {
    return filtered.reduce(
      (acc, r) => {
        acc.billed += r.totalBill;
        acc.collected += r.totalPayment;
        acc.discount += r.discountAmount;
        acc.drCom += r.drCom;
        acc.agentCom += r.agentCom;
        acc.totalCom += r.totalCommission;
        return acc;
      },
      { billed: 0, collected: 0, discount: 0, drCom: 0, agentCom: 0, totalCom: 0 }
    );
  }, [filtered]);

  const visibleSummaryCards = useMemo(() => {
    if (commissionTab === 'DOCTOR') return doctorSummaries;
    if (commissionTab === 'AGENT') return agentSummaries;
    return [...doctorSummaries, ...agentSummaries].sort(
      (a, b) => b.commission - a.commission || b.billed - a.billed
    );
  }, [commissionTab, doctorSummaries, agentSummaries]);

  return (
    <section className="space-y-5">
      <Helmet>
        <title>Doctor & Agent Commissions | {LAB_CONFIG.labName}</title>
        <meta
          name="description"
          content="Track referring doctor commissions (Dr Com) and referral agent commissions (Agent Com) across patients and branches."
        />
      </Helmet>

      {/* Header & Date Controls Banner */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-violet-50 border border-violet-200 text-violet-600 flex items-center justify-center font-bold shadow-2xs">
            <Percent className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900 tracking-tight">
              Doctor & Agent Commissions
            </h1>
            <p className="text-xs text-slate-500">
              Referral doctor (`Dr Com`) & referral agent (`Agent Com`) commission ledger synced with patient referrals
            </p>
          </div>
        </div>

        {/* Date Controls matching BillingPage */}
        <div className="flex flex-wrap items-center gap-2 bg-slate-50 p-1.5 rounded-xl border border-slate-200 text-xs">
          <div className="flex items-center bg-white p-0.5 rounded-lg border border-slate-200 shadow-2xs font-semibold">
            <button
              type="button"
              onClick={() => handleDatePreset('today')}
              className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                dateFilterPreset === 'today'
                  ? 'bg-blue-600 text-white shadow-xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => handleDatePreset('yesterday')}
              className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                dateFilterPreset === 'yesterday'
                  ? 'bg-blue-600 text-white shadow-xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Yesterday
            </button>
            <button
              type="button"
              onClick={() => handleDatePreset('last7days')}
              className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                dateFilterPreset === 'last7days'
                  ? 'bg-blue-600 text-white shadow-xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Last 7 Days
            </button>
          </div>

          <div className="flex items-center gap-1.5 text-slate-600">
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
            <input
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setDateFilterPreset('custom');
              }}
              className="bg-white border border-slate-200 rounded-md px-2 py-0.5 text-xs text-slate-800 font-medium"
            />
            <span className="text-slate-400">to</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setDateFilterPreset('custom');
              }}
              className="bg-white border border-slate-200 rounded-md px-2 py-0.5 text-xs text-slate-800 font-medium"
            />
          </div>

          <button
            type="button"
            onClick={fetchCommissionsData}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold transition-all cursor-pointer disabled:opacity-50 ml-1 shadow-2xs"
            title="Refresh commission ledger"
          >
            <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
            <span>Fetch</span>
          </button>
        </div>
      </div>

      {/* Branch Selector Bar */}
      <div className="bg-white p-3.5 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mr-1">
            <Building className="w-4 h-4 text-indigo-600" />
            <span>Branch View:</span>
          </div>

          <button
            type="button"
            onClick={() => setSelectedBranch('ALL')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
              selectedBranch === 'ALL'
                ? 'bg-indigo-600 text-white shadow-xs font-bold'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <span>All Branches</span>
            <span
              className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                selectedBranch === 'ALL' ? 'bg-indigo-700 text-white' : 'bg-white text-slate-600 border border-slate-200'
              }`}
            >
              {rows.length}
            </span>
          </button>

          {Array.from(branchLookup.values()).map((b) => {
            const isSelected = selectedBranch === b.branchId;
            const stats = branchSummaryCounts.get(b.branchId) || { count: 0, totalCom: 0 };
            return (
              <button
                key={b.branchId}
                type="button"
                onClick={() => setSelectedBranch(b.branchId)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-blue-600 text-white shadow-xs font-bold'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <span>{b.name}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                    isSelected ? 'bg-blue-700 text-white' : 'bg-white text-slate-600 border border-slate-200'
                  }`}
                >
                  {stats.count}
                </span>
                {stats.totalCom > 0 && (
                  <span className={`text-[10px] font-mono ${isSelected ? 'text-blue-100' : 'text-slate-500'}`}>
                    ₹{stats.totalCom.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setShowEntityCards((prev) => !prev)}
          className="text-xs font-semibold text-slate-600 hover:text-indigo-600 flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 hover:border-indigo-300 bg-slate-50 cursor-pointer transition-all self-end md:self-auto"
        >
          {showEntityCards ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          <span>{showEntityCards ? 'Hide Referral Cards' : 'Show Doctor & Agent Cards'}</span>
        </button>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <button
          type="button"
          onClick={() => {
            setCommissionTab('DOCTOR');
            setSelectedEntityFilter(null);
          }}
          className={`bg-white p-3.5 rounded-2xl border shadow-2xs space-y-1 text-left transition-all cursor-pointer ${
            commissionTab === 'DOCTOR' ? 'border-indigo-400 ring-2 ring-indigo-500/20' : 'border-slate-200/90 hover:border-indigo-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 block truncate">
              Doctor Commission
            </span>
            <Stethoscope className="w-3.5 h-3.5 text-indigo-600" />
          </div>
          <div className="text-lg font-extrabold text-indigo-700 font-mono">
            ₹{aggregates.totalDrCom.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
          </div>
          <span className="text-[10px] text-slate-500 block truncate">
            {doctorSummaries.length} Doctor{doctorSummaries.length === 1 ? '' : 's'} • {aggregates.doctorCases} case{aggregates.doctorCases === 1 ? '' : 's'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setCommissionTab('AGENT');
            setSelectedEntityFilter(null);
          }}
          className={`bg-white p-3.5 rounded-2xl border shadow-2xs space-y-1 text-left transition-all cursor-pointer ${
            commissionTab === 'AGENT' ? 'border-purple-400 ring-2 ring-purple-500/20' : 'border-slate-200/90 hover:border-purple-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-purple-700 block truncate">
              Agent Commission
            </span>
            <Users className="w-3.5 h-3.5 text-purple-600" />
          </div>
          <div className="text-lg font-extrabold text-purple-700 font-mono">
            ₹{aggregates.totalAgentCom.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
          </div>
          <span className="text-[10px] text-slate-500 block truncate">
            {agentSummaries.length} Agent{agentSummaries.length === 1 ? '' : 's'} • {aggregates.agentCases} case{aggregates.agentCases === 1 ? '' : 's'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setCommissionTab('ALL');
            setSelectedEntityFilter(null);
          }}
          className={`bg-white p-3.5 rounded-2xl border shadow-2xs space-y-1 text-left transition-all cursor-pointer ${
            commissionTab === 'ALL' ? 'border-emerald-400 ring-2 ring-emerald-500/20' : 'border-slate-200/90 hover:border-emerald-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 block truncate">
              Total Payout (Dr + Agent)
            </span>
            <Wallet className="w-3.5 h-3.5 text-emerald-600" />
          </div>
          <div className="text-lg font-extrabold text-emerald-700 font-mono">
            ₹{aggregates.totalCombined.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
          </div>
          <span className="text-[10px] text-slate-500 block truncate">Combined commission</span>
        </button>

        <div className="bg-white p-3.5 rounded-2xl border border-slate-200/90 shadow-2xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block truncate">
              Referred Billing
            </span>
            <TrendingUp className="w-3.5 h-3.5 text-slate-500" />
          </div>
          <div className="text-lg font-extrabold text-slate-900 font-mono">
            ₹{aggregates.totalBilled.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
          </div>
          <span className="text-[10px] text-slate-500 block truncate">
            Collected: ₹{aggregates.totalCollected.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
          </span>
        </div>

        <div className="bg-white p-3.5 rounded-2xl border border-slate-200/90 shadow-2xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 block truncate">
              Referral Entities
            </span>
            <Award className="w-3.5 h-3.5 text-amber-600" />
          </div>
          <div className="text-lg font-extrabold text-amber-700 font-mono">
            {doctorSummaries.length + agentSummaries.length}
          </div>
          <span className="text-[10px] text-slate-500 block truncate">
            {doctorSummaries.length} Dr • {agentSummaries.length} Partners
          </span>
        </div>
      </div>

      {/* Doctor & Referral Agent Breakdown Cards */}
      {showEntityCards && visibleSummaryCards.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Award className="w-3.5 h-3.5 text-violet-600" />
              <span>
                {commissionTab === 'DOCTOR'
                  ? 'Doctor-Wise Commission Breakdown'
                  : commissionTab === 'AGENT'
                  ? 'Agent-Wise Commission Breakdown'
                  : 'Doctor & Agent Commission Breakdown'}
              </span>
            </h2>
            <span className="text-[11px] text-slate-400 italic">
              Click any card to filter ledger below
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {visibleSummaryCards.map((card) => {
              const isSelected =
                selectedEntityFilter?.kind === card.kind && selectedEntityFilter?.key === card.key;
              const isDoc = card.kind === 'DOCTOR';

              return (
                <div
                  key={`${card.kind}_${card.key}`}
                  onClick={() =>
                    setSelectedEntityFilter(isSelected ? null : { kind: card.kind, key: card.key, label: card.label })
                  }
                  className={`bg-white rounded-2xl border p-3.5 shadow-2xs transition-all cursor-pointer group ${
                    isSelected
                      ? 'border-violet-500 ring-2 ring-violet-500/20 shadow-sm'
                      : 'border-slate-200/90 hover:border-violet-300 hover:shadow-xs'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-2.5">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.5 rounded border shrink-0 ${
                            isDoc
                              ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                              : 'bg-purple-50 text-purple-700 border-purple-200'
                          }`}
                        >
                          {isDoc ? 'DOCTOR' : 'AGENT'}
                        </span>
                        <span className="font-bold text-xs text-slate-900 truncate" title={card.label}>
                          {card.label}
                        </span>
                      </div>
                      {card.rateLabel && (
                        <span className="text-[10px] font-mono text-slate-500 mt-0.5 block">
                          Master Rate: {card.rateLabel}
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-full border border-slate-200 shrink-0">
                      {card.cases} Case{card.cases === 1 ? '' : 's'}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 bg-slate-50/80 rounded-xl p-2 border border-slate-100">
                    <div>
                      <span className="text-[10px] font-semibold text-slate-400 block uppercase">Billed</span>
                      <span className="text-xs font-extrabold text-slate-800 font-mono">
                        ₹{card.billed.toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] font-semibold text-emerald-600 block uppercase">Collected</span>
                      <span className="text-xs font-extrabold text-emerald-600 font-mono">
                        ₹{card.collected.toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] font-semibold text-violet-700 block uppercase">Commission</span>
                      <span className="text-xs font-extrabold text-violet-700 font-mono">
                        ₹{card.commission.toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Commission Ledger Table */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
        <div className="p-4 bg-slate-50/70 border-b border-slate-200 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
            <div className="relative w-full sm:w-80">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search Barcode, Patient, Ref Doctor, Agent..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-8 pr-7 py-1.5 text-xs bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 font-medium"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs cursor-pointer"
                  title="Clear search"
                >
                  &times;
                </button>
              )}
            </div>

            {selectedEntityFilter && (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold bg-violet-50 text-violet-800 border border-violet-200 px-2.5 py-1 rounded-full">
                <span>
                  {selectedEntityFilter.kind === 'DOCTOR' ? 'Doctor' : 'Agent'}: {selectedEntityFilter.label}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedEntityFilter(null)}
                  className="text-violet-600 hover:text-violet-900 font-extrabold cursor-pointer"
                >
                  &times;
                </button>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center bg-slate-100 p-1 rounded-xl text-xs font-semibold gap-1">
              <button
                type="button"
                onClick={() => setLedgerMode('WITH_COMMISSION')}
                className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                  ledgerMode === 'WITH_COMMISSION'
                    ? 'bg-violet-600 text-white shadow-xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                With Commission
              </button>
              <button
                type="button"
                onClick={() => setLedgerMode('ALL')}
                className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                  ledgerMode === 'ALL'
                    ? 'bg-blue-600 text-white shadow-xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All Patients
              </button>
            </div>

            <span className="text-xs text-slate-500 font-medium">
              Showing <strong>{filtered.length}</strong> record{filtered.length === 1 ? '' : 's'}
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100/90 text-slate-700 font-bold border-b border-slate-200 text-[11px]">
                <th className="py-3 px-3 w-12 text-center text-slate-500">SN</th>
                <th className="py-3 px-3 w-28 text-slate-500">Barcode / Date</th>
                <th className="py-3 px-3 min-w-[150px]">Patient Name</th>
                <th className="py-3 px-3 min-w-[110px] text-slate-500">Branch</th>
                <th className="py-3 px-3 min-w-[150px] text-indigo-700">Ref Doctor</th>
                <th className="py-3 px-3 min-w-[150px] text-purple-700">Ref Agent</th>
                <th className="py-3 px-3 text-right">Net Bill</th>
                <th className="py-3 px-3 text-right text-emerald-700">Collected</th>
                <th className="py-3 px-3 text-right text-slate-500">Discount</th>
                <th className="py-3 px-3 text-right text-indigo-700">Dr Com</th>
                <th className="py-3 px-3 text-right text-purple-700">Agent Com</th>
                <th className="py-3 px-3 text-right text-emerald-700">Total Com</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={12} className="py-12 text-center text-slate-400">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-violet-600" />
                    <span className="font-semibold text-xs">Loading doctor & agent commissions...</span>
                  </td>
                </tr>
              ) : filtered.length > 0 ? (
                filtered.map((p, idx) => {
                  const bInfo = branchLookup.get(String(p.branch || '0')) || {
                    shortName: `B${p.branch}`,
                    badgeColor: 'bg-slate-100 text-slate-700 border-slate-200',
                  };

                  return (
                    <tr
                      key={p.patientId || p.slNo || idx}
                      className="hover:bg-blue-50/60 transition-colors"
                    >
                      <td className="py-2.5 px-3 text-center text-slate-400 font-mono text-[11px]">
                        {idx + 1}
                      </td>

                      <td className="py-2.5 px-3">
                        <span className="font-bold text-slate-900 font-mono block text-xs">
                          #{p.slNo || p.barcode || '-'}
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono">
                          {formatDisplayDate(p.regDate)}
                        </span>
                      </td>

                      <td className="py-2.5 px-3">
                        <button
                          type="button"
                          onClick={() => navigate(`/patients/${p.patientId || p.slNo}`)}
                          className="font-bold text-slate-800 hover:text-indigo-700 text-left inline-flex items-center gap-1 cursor-pointer group"
                        >
                          <span>{p.name}</span>
                          <ArrowUpRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                        </button>
                        {p.mobile && (
                          <span className="text-[10px] text-slate-400 font-mono block">{p.mobile}</span>
                        )}
                      </td>

                      <td className="py-2.5 px-3">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold border ${bInfo.badgeColor}`}
                        >
                          {bInfo.shortName}
                        </span>
                      </td>

                      <td className="py-2.5 px-3">
                        {!p.isSelfDoctor ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-800 border border-indigo-200 text-[11px] font-semibold">
                            <Stethoscope className="w-3 h-3 text-indigo-600 shrink-0" />
                            <span className="truncate max-w-[160px]" title={p.doctorName}>
                              {p.doctorName}
                            </span>
                          </span>
                        ) : (
                          <span className="text-slate-400 text-[11px]">Self</span>
                        )}
                      </td>

                      <td className="py-2.5 px-3">
                        {p.agentName ? (
                          <div>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-purple-50 text-purple-800 border border-purple-200 text-[11px] font-semibold">
                              <Users className="w-3 h-3 text-purple-600 shrink-0" />
                              <span className="truncate max-w-[150px]" title={p.agentName}>
                                {p.agentName}
                              </span>
                            </span>
                            {p.agentRateLabel && (
                              <span className="text-[10px] text-slate-400 font-mono block mt-0.5">
                                {p.agentRateLabel}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>

                      <td className="py-2.5 px-3 text-right font-bold text-slate-900 font-mono">
                        ₹{p.totalBill.toLocaleString('en-IN')}
                      </td>

                      <td className="py-2.5 px-3 text-right font-bold text-emerald-700 font-mono">
                        ₹{p.totalPayment.toLocaleString('en-IN')}
                      </td>

                      <td className="py-2.5 px-3 text-right font-mono text-slate-500">
                        {p.discountAmount > 0 ? `₹${p.discountAmount.toLocaleString('en-IN')}` : '—'}
                      </td>

                      <td className="py-2.5 px-3 text-right font-extrabold font-mono">
                        {p.drCom > 0 ? (
                          <span className="text-indigo-700">₹{p.drCom.toLocaleString('en-IN')}</span>
                        ) : (
                          <span className="text-slate-300 font-normal">₹0</span>
                        )}
                      </td>

                      <td className="py-2.5 px-3 text-right font-extrabold font-mono">
                        {p.agentCom > 0 ? (
                          <span className="text-purple-700">₹{p.agentCom.toLocaleString('en-IN')}</span>
                        ) : (
                          <span className="text-slate-300 font-normal">₹0</span>
                        )}
                      </td>

                      <td className="py-2.5 px-3 text-right font-extrabold font-mono">
                        <span className={p.totalCommission > 0 ? 'text-emerald-700' : 'text-slate-400'}>
                          ₹{p.totalCommission.toLocaleString('en-IN')}
                        </span>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={12} className="py-12 text-center text-slate-400 font-medium text-xs">
                    {ledgerMode === 'WITH_COMMISSION'
                      ? 'No bills with Doctor or Agent commission found for this range. Try switching to "All Patients" or expanding the date filter.'
                      : 'No patient records found for the selected filter.'}
                  </td>
                </tr>
              )}
            </tbody>

            {filtered.length > 0 && (
              <tfoot>
                <tr className="bg-slate-100/80 border-t-2 border-slate-200 font-extrabold text-xs">
                  <td colSpan={6} className="py-3 px-3 text-right text-slate-600 uppercase tracking-wider text-[11px]">
                    Totals ({filtered.length} record{filtered.length === 1 ? '' : 's'})
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-slate-900">
                    ₹{filteredTotals.billed.toLocaleString('en-IN')}
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-emerald-700">
                    ₹{filteredTotals.collected.toLocaleString('en-IN')}
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-slate-600">
                    ₹{filteredTotals.discount.toLocaleString('en-IN')}
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-indigo-700">
                    ₹{filteredTotals.drCom.toLocaleString('en-IN')}
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-purple-700">
                    ₹{filteredTotals.agentCom.toLocaleString('en-IN')}
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-emerald-700">
                    ₹{filteredTotals.totalCom.toLocaleString('en-IN')}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </section>
  );
}
