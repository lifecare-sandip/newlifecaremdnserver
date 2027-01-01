import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Plus,
  Trash2,
  Search,
  CreditCard,
  Printer,
  FileEdit,
  DollarSign,
  Camera,
  Save,
  Check,
  CheckCircle,
  Package,
  Layers,
  FlaskConical,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  ListTree,
  X,
  Edit,
  AlertCircle,
  RefreshCw,
  ExternalLink,
  Percent,
  Download,
  Loader2,
} from 'lucide-react';
import Modal from '../common/Modal.jsx';
import { useMaster } from '../../context/context.master.jsx';
import { usePatientContext } from '../../context/context.patient.jsx';
import api, { getBillingPdfUrl, openBillingPdf } from '../../services/api';
import { groupInvestigationsIntoLots, isCatalogItemActive } from '../../utils/labTestUtils.js';
import { formatAgeDisplay } from '../../utils/dateUtils.js';
import { isFeatureEnabled } from '../../config/labConfig.js';

export default function TestSelectionView({
  patient,
  reports = [],
  templates = [],
  onRefresh,
  onPrintInvoice,
  onFillResults,
  onMakePayment,
  onAddDiscount,
}) {
  const navigate = useNavigate();
  const { id: routeId } = useParams();
  const { activePatient } = usePatientContext();
  const effectivePatient = patient || activePatient;
  const {
    tests: catalogTests = [],
    profiles: catalogProfiles = [],
    packages: catalogPackages = [],
    templates: catalogTemplates = [],
  } = useMaster();
  const [searchTerm, setSearchTerm] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [dropdownCategoryFilter, setDropdownCategoryFilter] = useState('ALL'); // ALL, PKG, PROF, TEST, TEMPLATE
  const [expandedSuggestions, setExpandedSuggestions] = useState({});
  const [expandedLots, setExpandedLots] = useState({});
  const [highlightedIndex, setHighlightedIndex] = useState(0);

  const dropdownContainerRef = useRef(null);
  const searchInputRef = useRef(null);
  const suggestionRowRefs = useRef([]);
  const suppressNextFocusOpenRef = useRef(false);

  // Close dropdown on outside click
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (dropdownContainerRef.current && !dropdownContainerRef.current.contains(e.target)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  // Map of test IDs to test names for sub-test resolution
  const testMapById = useMemo(() => {
    const map = new Map();
    (catalogTests || []).forEach((t) => {
      const id = String(t['Test Id'] || t.id || '').trim();
      const name = String(t.Name || t.name || '').trim();
      if (id) map.set(id, name);
    });
    return map;
  }, [catalogTests]);

  // Map of profile IDs to their resolved sub-tests
  const profileSubTestsMap = useMemo(() => {
    const map = new Map();
    (catalogProfiles || []).forEach((p) => {
      const pId = String(p['Profile Id'] || p.id || '').trim();
      const testIds = String(p['Test Id List'] || '').split(',').map((s) => s.trim()).filter(Boolean);
      const subNames = testIds.map((id) => testMapById.get(id) || id);
      map.set(pId, subNames);
    });
    return map;
  }, [catalogProfiles, testMapById]);

  // Combine tests, profiles, and packages into unified catalog with resolved sub-tests (strictly deduplicated)
  const allCatalogItems = useMemo(() => {
    const items = [];
    const seenKeys = new Set();

    const pushUnique = (entry) => {
      const k = `${String(entry.type || '').toUpperCase()}|${String(entry.id || '').trim().toUpperCase()}`;
      if (!entry.id || seenKeys.has(k)) return;
      seenKeys.add(k);
      items.push(entry);
    };

    // 1. Packages (Active only)
    (catalogPackages || []).forEach((pkg) => {
      if (!isCatalogItemActive(pkg)) return;
      const id = String(pkg['Package Id'] || pkg.id || '').trim();
      if (id) {
        const kTestIds = String(pkg['Test Id List'] || '').split(',').map((s) => s.trim()).filter(Boolean);
        const kProfIds = String(pkg['Profile Id List'] || '').split(',').map((s) => s.trim()).filter(Boolean);
        const subTests = [];

        kTestIds.forEach((tId) => {
          const name = testMapById.get(tId);
          if (name && !subTests.includes(name)) subTests.push(name);
        });

        kProfIds.forEach((pId) => {
          const profTests = profileSubTestsMap.get(pId) || [];
          profTests.forEach((name) => {
            if (name && !subTests.includes(name)) subTests.push(name);
          });
        });

        pushUnique({
          type: 'PKG',
          id,
          testId: id,
          name: pkg.Name || pkg.name,
          shortName: '',
          rate: Number(pkg.Rate) || 0,
          category: 'Package',
          subTests,
          subTestCount: subTests.length,
        });
      }
    });

    // 2. Profiles (Active only)
    (catalogProfiles || []).forEach((p) => {
      if (!isCatalogItemActive(p)) return;
      const id = String(p['Profile Id'] || p.id || '').trim();
      if (id) {
        const subTests = profileSubTestsMap.get(id) || [];
        pushUnique({
          type: 'PROF',
          id,
          testId: id,
          name: p.Name || p.name,
          shortName: '',
          rate: Number(p.Rate) || 0,
          category: 'Profile',
          subTests,
          subTestCount: subTests.length,
        });
      }
    });

    // 3. Standalone Individual Tests (Active only)
    (catalogTests || []).forEach((t) => {
      if (!isCatalogItemActive(t)) return;
      const id = String(t['Test Id'] || t.id || '').trim();
      if (id) {
        pushUnique({
          type: 'TEST',
          id,
          testId: id,
          name: t.Name || t.name,
          shortName: t['Short Name'] || '',
          rate: Number(t.Rate) || 0,
          category: 'Test',
          subTests: [],
          subTestCount: 0,
        });
      }
    });

    // 4. Master Template Reports (Active only)
    (catalogTemplates || []).forEach((tmpl, idx) => {
      if (!isCatalogItemActive(tmpl)) return;
      const id = String(tmpl.templatesId || tmpl.id || tmpl.reportId || `T${idx + 1}`).trim();
      if (id) {
        pushUnique({
          type: 'TEMPLATE',
          id,
          testId: id,
          name: tmpl.TEMPLATE_NAME || tmpl.name || `Template Report ${id}`,
          shortName: 'Template',
          rate: Number(tmpl.price || tmpl.Rate || 0) || 0,
          category: 'Template',
          subTests: [],
          subTestCount: 0,
        });
      }
    });

    return items;
  }, [catalogTests, catalogProfiles, catalogPackages, catalogTemplates, testMapById, profileSubTestsMap]);

  // Group existing reports and patient testList into clean Package, Profile, Test, and Template lots
  const existingLots = useMemo(() => {
    return groupInvestigationsIntoLots(
      reports,
      effectivePatient,
      catalogProfiles,
      catalogPackages,
      catalogTests,
      catalogTemplates,
      templates
    );
  }, [reports, effectivePatient, catalogProfiles, catalogPackages, catalogTests, catalogTemplates, templates]);

  // Combined selected investigations list: existing booked lots + newly added uncommitted lots
  const [selectedTests, setSelectedTests] = useState(existingLots);
  // Track booked lot IDs deleted locally before saving (switches Save to ADDTESTMULTIPLEREFRESH)
  const [removedBookedIds, setRemovedBookedIds] = useState([]);
  const removedBookedIdSet = useMemo(() => new Set(removedBookedIds), [removedBookedIds]);

  const currentPid = String(effectivePatient?.patientId || effectivePatient?.slNo || (routeId && !routeId.includes('?') ? routeId : '') || '').trim();
  const previousPidRef = useRef(currentPid);

  // Sync when patient reports update from backend or when switching patients
  useEffect(() => {
    // If the patient changed, strictly reset selectedTests to the new patient's existing lots
    if (previousPidRef.current !== currentPid) {
      previousPidRef.current = currentPid;
      setRemovedBookedIds([]);
      setSelectedTests(existingLots);
      setSearchTerm('');
      setDuplicateWarning(null);
      setSaveSuccess('');
      setSaveError('');
      return;
    }

    const keptExistingLots =
      removedBookedIdSet.size === 0
        ? existingLots
        : existingLots.filter((lot) => !removedBookedIdSet.has(lot.id));

    setSelectedTests((prev) => {
      // Build lookup of all kept already-booked lot keys & names
      const existingKeySet = new Set();
      const existingNameSet = new Set();

      keptExistingLots.forEach((lot) => {
        const type = (lot.type || 'TEST').toUpperCase();
        const id = String(lot.testId || lot.id || '').toUpperCase().trim();
        const name = String(lot.name || '').toLowerCase().trim();

        if (id) {
          existingKeySet.add(`${type}|${id}`);
          if (type === 'TEST') {
            if (id.startsWith('T')) existingKeySet.add(`TEST|${id.slice(1)}`);
            else existingKeySet.add(`TEST|T${id}`);
          } else if (type === 'PROF') {
            existingKeySet.add(`PROF|${id.replace(/^P+/i, '')}`);
            existingKeySet.add(`PROF|P${id.replace(/^P+/i, '')}`);
          } else if (type === 'PKG') {
            existingKeySet.add(`PKG|${id.replace(/^K+/i, '')}`);
            existingKeySet.add(`PKG|K${id.replace(/^K+/i, '')}`);
          } else if (type === 'TEMPLATE') {
            existingKeySet.add(`TEMPLATE|${id}`);
            existingKeySet.add(`TEMPLATE|${id.replace(/^T+/i, '')}`);
            existingKeySet.add(`TEMPLATE|T${id.replace(/^T+/i, '')}`);
            if (lot.reportId) existingKeySet.add(`TEMPLATE|${String(lot.reportId).toUpperCase()}`);
          }
        }
        if (name) existingNameSet.add(name);
      });

      // Keep only newly added items that have not yet been booked into keptExistingLots (must have t.isNew === true)
      const newlyAdded = prev.filter((t) => {
        if (!t.isNew) return false;
        const type = (t.type || 'TEST').toUpperCase();
        const id = String(t.testId || t.id || '').toUpperCase().trim();
        const name = String(t.name || '').toLowerCase().trim();

        if (existingKeySet.has(`${type}|${id}`)) return false;
        if (type === 'TEMPLATE') {
          if (existingKeySet.has(`TEMPLATE|${id.replace(/^T+/i, '')}`)) return false;
          if (existingKeySet.has(`TEMPLATE|T${id.replace(/^T+/i, '')}`)) return false;
          if (t.reportId && existingKeySet.has(`TEMPLATE|${String(t.reportId).toUpperCase()}`)) return false;
        }
        if (existingNameSet.has(name)) return false;
        return true;
      });

      // Avoid creating a new array reference if existing lots and newly added items haven't changed
      if (
        newlyAdded.length === 0 &&
        prev.length === keptExistingLots.length &&
        prev.every((p, i) => p.id === keptExistingLots[i]?.id && p.amount === keptExistingLots[i]?.amount)
      ) {
        return prev;
      }

      return [...keptExistingLots, ...newlyAdded];
    });
  }, [currentPid, existingLots, removedBookedIdSet]);

  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState('');
  const [saveError, setSaveError] = useState('');
  const [duplicateWarning, setDuplicateWarning] = useState(null); // { item, message }

  // Rate/Price editing state for ordered investigation lots
  const [editingLotRate, setEditingLotRate] = useState(null);
  const [editRateValue, setEditRateValue] = useState('');
  const [savingRate, setSavingRate] = useState(false);
  const [rateError, setRateError] = useState('');

  const handleOpenEditRateModal = (lot) => {
    setEditingLotRate(lot);
    setEditRateValue(String(lot.amount !== undefined ? lot.amount : '0'));
    setRateError('');
  };

  const handleSaveLotRate = async (e) => {
    if (e) e.preventDefault();
    const newPrice = parseFloat(editRateValue);
    if (isNaN(newPrice) || newPrice < 0) {
      setRateError('Please enter a valid price amount');
      return;
    }

    setSavingRate(true);
    setRateError('');

    try {
      const rawPid = effectivePatient?.patientId || effectivePatient?.id || (routeId && !routeId.includes('?') ? routeId : '');
      const cleanPid = rawPid
        ? String(rawPid).toUpperCase().startsWith('P')
          ? `P${String(rawPid).replace(/^P+/i, '')}`
          : `P${rawPid}`
        : '';

      // Check if this lot corresponds to an existing report
      const matchingRep = (reports || []).find(
        (r) =>
          String(r.testName || '').toLowerCase().trim() === String(editingLotRate.name || '').toLowerCase().trim() ||
          String(r.testId || '') === String(editingLotRate.testId || '') ||
          String(r.profileName || '').toLowerCase().trim() === String(editingLotRate.name || '').toLowerCase().trim()
      );

      if (matchingRep) {
        // Update report rate (which also automatically synchronizes the bill in backend via syncPatientBillFromReportRate)
        await api.post('/reports/update', {
          ...matchingRep,
          patientId: cleanPid,
          rate: String(newPrice),
        });
      } else {
        // Update bill directly via /billing/update-bill
        let items = [];
        try {
          const resBill = await api.get('/billing/bill-json', { params: { patientId: cleanPid || rawPid } });
          const bill = resBill.data?.payLoadJSON?.bill;
          if (bill && Array.isArray(bill['Test List'])) {
            items = bill['Test List'].map((t) => ({
              name: t['Bill Particulars'] || '',
              amount: parseFloat(t.Amount) || 0,
              date: t['Bill Date'] || '',
            }));
          }
        } catch (err) {
          console.warn('[TestSelection] bill-json fetch error:', err.message);
        }

        if (items.length === 0) {
          items = selectedTests.map((t) => ({
            name: t.name,
            amount: t.id === editingLotRate.id ? newPrice : Number(t.amount || 0),
            date: '',
          }));
        }

        const targetName = String(editingLotRate.name).toLowerCase().trim();
        let idx = items.findIndex((it) => String(it.name).toLowerCase().trim() === targetName);
        if (idx !== -1) {
          items[idx].amount = newPrice;
        } else {
          items.push({ name: editingLotRate.name, amount: newPrice, date: '' });
        }

        const updateRes = await api.post('/billing/update-bill', {
          patientId: cleanPid || rawPid,
          items,
        });

        if (
          updateRes.data?.STATUS === 'FAILED' ||
          updateRes.data?.STATUS === 'ERROR' ||
          (updateRes.data?.StatusCode && updateRes.data?.StatusCode !== '0000')
        ) {
          throw new Error(updateRes.data?.Message || 'BILLUPDATE failed on upstream server');
        }
      }

      // Update local state immediately
      setSelectedTests((prev) =>
        prev.map((lot) => {
          if (lot.id === editingLotRate.id || String(lot.testId) === String(editingLotRate.testId) || lot.name === editingLotRate.name) {
            return { ...lot, amount: newPrice };
          }
          return lot;
        })
      );

      setSaveSuccess(`Price for "${editingLotRate.name}" updated to ₹${newPrice.toFixed(2)} and synchronized across invoices & ledger!`);
      setEditingLotRate(null);
      if (onRefresh) await onRefresh();
    } catch (err) {
      setRateError(err.response?.data?.Message || err.message || 'Failed to update price');
    } finally {
      setSavingRate(false);
    }
  };

  // Map and Sets of already booked investigations for this patient
  const alreadyBookedInfo = useMemo(() => {
    const bookedTestIds = new Set();
    const bookedProfIds = new Set();
    const bookedPkgIds = new Set();
    const bookedTemplateIds = new Set();
    const bookedNames = new Set();
    const coveredSubTestNames = new Map(); // testNameLower -> parentLotName

    // 1. From selectedTests (both existing lots and newly added uncommitted lots)
    selectedTests.forEach((t) => {
      const type = (t.type || 'TEST').toUpperCase();
      const id = String(t.testId || t.id || '').toUpperCase().trim();
      const name = String(t.name || '').toLowerCase().trim();

      if (id) {
        if (type === 'TEST') {
          bookedTestIds.add(id);
          if (id.startsWith('T')) bookedTestIds.add(id.slice(1));
          else bookedTestIds.add(`T${id}`);
        }
        if (type === 'PROF') {
          bookedProfIds.add(id);
          bookedProfIds.add(id.replace(/^P+/i, ''));
        }
        if (type === 'PKG') {
          bookedPkgIds.add(id);
          bookedPkgIds.add(id.replace(/^K+/i, ''));
        }
        if (type === 'TEMPLATE') {
          bookedTemplateIds.add(id);
          bookedTemplateIds.add(id.replace(/^T+/i, ''));
          bookedTemplateIds.add(`T${id.replace(/^T+/i, '')}`);
          if (t.reportId) bookedTemplateIds.add(String(t.reportId).toUpperCase());
        }
      }
      if (name) bookedNames.add(name);

      // Record any sub-tests covered by this lot
      if (Array.isArray(t.subTests)) {
        t.subTests.forEach((sub) => {
          const sLower = String(sub).toLowerCase().trim();
          if (sLower && !coveredSubTestNames.has(sLower)) {
            coveredSubTestNames.set(sLower, t.name);
          }
        });
      }
    });

    // When no booked lots are pending deletion, also check raw server reports/templates/bill rows
    if (removedBookedIds.length === 0) {
      // 2. From patient reports (direct lab parameters)
      (reports || []).forEach((r) => {
        if (r.testId) {
          const tid = String(r.testId).toUpperCase().trim();
          bookedTestIds.add(tid);
          if (tid.startsWith('T')) bookedTestIds.add(tid.slice(1));
          else bookedTestIds.add(`T${tid}`);
        }
        if (r.testName) bookedNames.add(String(r.testName).toLowerCase().trim());
        if (r.profileName && String(r.profileName).trim() !== 'undefined') {
          const pid = String(r.profileName).toUpperCase().trim();
          bookedProfIds.add(pid);
          bookedProfIds.add(pid.replace(/^P+/i, ''));
        }
        if (r.packageName && String(r.packageName).trim() !== 'undefined') {
          const kid = String(r.packageName).toUpperCase().trim();
          bookedPkgIds.add(kid);
          bookedPkgIds.add(kid.replace(/^K+/i, ''));
        }
      });

      // 2b. From patient templates
      (templates || []).forEach((tmpl) => {
        const repId = String(tmpl.reportId || tmpl.templatesId || tmpl.id || '').toUpperCase().trim();
        const tId = String(tmpl.templatesId || '').toUpperCase().trim();
        if (repId) bookedTemplateIds.add(repId);
        if (tId) {
          bookedTemplateIds.add(tId);
          bookedTemplateIds.add(tId.replace(/^T+/i, ''));
        }
        if (tmpl.TEMPLATE_NAME || tmpl.name) {
          bookedNames.add(String(tmpl.TEMPLATE_NAME || tmpl.name).toLowerCase().trim());
        }
      });

      // 3. From bill test list
      const billList = patient?.testList || patient?.billing?.testList;
      if (Array.isArray(billList)) {
        billList.forEach((b) => {
          const n = String(b['Bill Particulars'] || b.name || '').toLowerCase().trim();
          if (n) bookedNames.add(n);
        });
      }
    }

    return {
      bookedTestIds,
      bookedProfIds,
      bookedPkgIds,
      bookedTemplateIds,
      bookedNames,
      coveredSubTestNames,
    };
  }, [selectedTests, reports, templates, patient, removedBookedIds.length]);

  // Check if a catalog item is already booked or covered under a booked profile/package
  const getCatalogItemStatus = (item) => {
    if (!item) return { isBooked: false, isCovered: false, coveredBy: null };
    const type = (item.type || 'TEST').toUpperCase();
    const id = String(item.id || item.testId || '').toUpperCase().trim();
    const name = String(item.name || '').toLowerCase().trim();

    let isBooked = false;
    if (type === 'TEST' && alreadyBookedInfo.bookedTestIds.has(id)) isBooked = true;
    if (type === 'PROF') {
      const cleanId = id.replace(/^P+/i, '');
      if (alreadyBookedInfo.bookedProfIds.has(id) || alreadyBookedInfo.bookedProfIds.has(cleanId)) {
        isBooked = true;
      }
    }
    if (type === 'PKG') {
      const cleanId = id.replace(/^K+/i, '');
      if (alreadyBookedInfo.bookedPkgIds.has(id) || alreadyBookedInfo.bookedPkgIds.has(cleanId)) {
        isBooked = true;
      }
    }
    if (type === 'TEMPLATE') {
      const cleanId = id.replace(/^T+/i, '');
      if (
        alreadyBookedInfo.bookedTemplateIds?.has(id) ||
        alreadyBookedInfo.bookedTemplateIds?.has(cleanId) ||
        alreadyBookedInfo.bookedTemplateIds?.has(`T${cleanId}`)
      ) {
        isBooked = true;
      }
    }

    if (!isBooked && alreadyBookedInfo.bookedNames.has(name)) {
      isBooked = true;
    }

    let coveredBy = null;
    if (type === 'TEST' && !isBooked) {
      coveredBy = alreadyBookedInfo.coveredSubTestNames.get(name);
    }

    return {
      isBooked,
      isCovered: Boolean(coveredBy),
      coveredBy,
    };
  };

  // Booked lots (official investigations already committed on AWS server, excluding locally deleted ones)
  const bookedLots = useMemo(() => {
    return selectedTests.filter((t) => !t.isNew);
  }, [selectedTests]);

  // Pending uncommitted lots (staged additions waiting to be saved to AWS)
  const pendingLots = useMemo(() => {
    return selectedTests.filter((t) => t.isNew);
  }, [selectedTests]);

  // Existing booked lots staged for deletion (will trigger ADDTESTMULTIPLEREFRESH on Save)
  const removedBookedLots = useMemo(() => {
    if (removedBookedIdSet.size === 0) return [];
    return existingLots.filter((lot) => removedBookedIdSet.has(lot.id));
  }, [existingLots, removedBookedIdSet]);

  const hasOrderChanges = pendingLots.length > 0 || removedBookedLots.length > 0;

  const pendingAmount = useMemo(() => {
    return pendingLots.reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
  }, [pendingLots]);

  const removedAmount = useMemo(() => {
    return removedBookedLots.reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
  }, [removedBookedLots]);

  // Financial calculations based on active booked lots (recalculated when booked lots are kept/removed)
  const subtotal = useMemo(() => {
    if (bookedLots.length > 0 || removedBookedLots.length > 0) {
      return bookedLots.reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
    }
    const disc = Number(effectivePatient?.discount || 0);
    const gross = Number(effectivePatient?.grossTotal || 0);
    if (gross > 0) return gross;
    const ptTotal = Number(effectivePatient?.totalBill || 0);
    if (ptTotal > 0 && disc > 0) return ptTotal + disc;
    return ptTotal;
  }, [bookedLots, removedBookedLots.length, effectivePatient]);

  const discount = Number(effectivePatient?.discount || 0);
  const totalAmount = Math.max(0, subtotal - discount);
  const totalDeposits = Number(effectivePatient?.paidBill || 0);
  const explicitDue =
    effectivePatient?.dueAmount !== undefined && effectivePatient?.dueAmount !== null
      ? Number(effectivePatient.dueAmount)
      : (effectivePatient?.balance !== undefined && effectivePatient?.balance !== null
          ? Number(effectivePatient.balance)
          : null);
  const balanceDue =
    totalAmount > 0
      ? (effectivePatient?.billPayStatus === 2 || effectivePatient?.billPayStatus === '2'
          ? 0
          : (explicitDue !== null && !isNaN(explicitDue) ? Math.max(0, explicitDue) : Math.max(0, totalAmount - totalDeposits)))
      : 0;

  // Filter matched suggestions: shows catalog items immediately on focus, and filters as user types
  const matchedSuggestions = useMemo(() => {
    let items = allCatalogItems;

    // Apply category filter if user clicked a category pill in the dropdown header
    if (dropdownCategoryFilter !== 'ALL') {
      items = items.filter((it) => it.type === dropdownCategoryFilter);
    }

    // If search term is present, filter by name, shortName, or code
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase().trim();
      items = items.filter((it) => {
        const n = String(it.name || '').toLowerCase();
        const s = String(it.shortName || '').toLowerCase();
        const id = String(it.id || '').toLowerCase();
        return n.includes(q) || s.includes(q) || id === q;
      });
    }

    return items.slice(0, 100);
  }, [searchTerm, allCatalogItems, dropdownCategoryFilter]);

  // Auto-focus test search input when arriving on Test Selection page or switching patient
  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchInputRef.current) {
        suppressNextFocusOpenRef.current = true;
        searchInputRef.current.focus();
      }
    }, 60);
    return () => clearTimeout(timer);
  }, [currentPid]);

  const activeHighlightedIndex =
    matchedSuggestions.length === 0
      ? -1
      : Math.min(Math.max(highlightedIndex, 0), matchedSuggestions.length - 1);

  // Scroll highlighted suggestion row into view during arrow key navigation
  useEffect(() => {
    suggestionRowRefs.current = suggestionRowRefs.current.slice(0, matchedSuggestions.length);
    if (!showSuggestions || activeHighlightedIndex < 0) return;
    const el = suggestionRowRefs.current[activeHighlightedIndex];
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ block: 'nearest' });
    }
  }, [activeHighlightedIndex, showSuggestions, matchedSuggestions.length]);

  const handleAddTest = (itemToAdd = null, allowRepeatOverride = false) => {
    let item = itemToAdd;
    if (!item && searchTerm.trim()) {
      const q = searchTerm.toLowerCase().trim();
      item = allCatalogItems.find((it) => {
        const n = String(it.name || '').toLowerCase();
        const s = String(it.shortName || '').toLowerCase();
        const id = String(it.id || '').toLowerCase();
        return n === q || s === q || id === q || n.includes(q);
      });
    }

    if (!item) {
      setSaveError('Please select a valid test, profile, or package from the catalog dropdown.');
      return;
    }

    const status = getCatalogItemStatus(item);

    // If already booked or covered and user has not clicked explicit repeat override
    if (!allowRepeatOverride) {
      if (status.isBooked) {
        setDuplicateWarning({
          item,
          message: `"${item.name}" is already booked for this patient. Duplicate addition was blocked.`,
        });
        setSaveError(`"${item.name}" is already booked in this patient's worklist.`);
        setShowSuggestions(false);
        return;
      }

      if (status.isCovered) {
        setDuplicateWarning({
          item,
          message: `"${item.name}" is already covered under booked panel "${status.coveredBy}".`,
        });
        setSaveError(`"${item.name}" is already covered under "${status.coveredBy}".`);
        setShowSuggestions(false);
        return;
      }
    }

    // Add as a single lot item with its lot name & lot total price
    const newLot = {
      id: `${item.type}|${item.id}_${Date.now()}`,
      testId: item.id,
      type: item.type,
      name: allowRepeatOverride ? `${item.name} (Repeat)` : item.name,
      amount: item.rate,
      category: item.category,
      isNew: true,
      isRepeat: Boolean(allowRepeatOverride),
      subTestCount: item.subTestCount || 0,
      subTests: item.subTests || [],
    };

    setSelectedTests((prev) => [...prev, newLot]);
    setSearchTerm('');
    setShowSuggestions(false);
    setHighlightedIndex(0);
    setDuplicateWarning(null);
    setSaveSuccess('');
    setSaveError('');
    setTimeout(() => {
      if (searchInputRef.current) {
        suppressNextFocusOpenRef.current = true;
        searchInputRef.current.focus();
      }
    }, 0);
  };

  const handleRemoveTest = (id) => {
    const targetLot = selectedTests.find((t) => t.id === id);
    if (targetLot && !targetLot.isNew) {
      setRemovedBookedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    }
    setSelectedTests((prev) => prev.filter((t) => t.id !== id));
    setSaveError('');
    setSaveSuccess('');
  };

  const handleRestoreBookedLot = (id) => {
    const lotToRestore = existingLots.find((lot) => lot.id === id);
    setRemovedBookedIds((prev) => prev.filter((item) => item !== id));
    if (lotToRestore) {
      setSelectedTests((prev) => {
        if (prev.some((t) => t.id === id)) return prev;
        return [lotToRestore, ...prev];
      });
    }
    setSaveError('');
  };

  const handleClear = () => {
    setRemovedBookedIds([]);
    setSelectedTests(existingLots);
    setSearchTerm('');
    setDuplicateWarning(null);
    setSaveSuccess('');
    setSaveError('');
    setShowSuggestions(false);
  };

  const toggleExpandSuggestion = (id, e) => {
    if (e) e.stopPropagation();
    setExpandedSuggestions((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const toggleExpandLot = (id) => {
    setExpandedLots((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const rawPid = effectivePatient?.patientId || effectivePatient?.slNo || (routeId && !routeId.includes('?') ? routeId : '') || '';
  const cleanPid = rawPid
    ? (String(rawPid).toUpperCase().startsWith('P') ? `P${String(rawPid).replace(/^P+/i, '')}` : `P${rawPid}`)
    : '';
  const pid = cleanPid || effectivePatient?.patientId || effectivePatient?.slNo || (routeId && !routeId.includes('?') ? routeId : '') || '';

  // Linked external Booking ID (strictly populated ONLY for patients registered via Booking Fetch)
  const [linkedBookingId, setLinkedBookingId] = useState(effectivePatient?.bookingId || null);
  const [fetchingBookedTests, setFetchingBookedTests] = useState(false);

  useEffect(() => {
    let active = true;
    if (effectivePatient?.bookingId) {
      setLinkedBookingId(effectivePatient.bookingId);
      return () => {
        active = false;
      };
    }
    if (!cleanPid) {
      setLinkedBookingId(null);
      return () => {
        active = false;
      };
    }

    api
      .get('/patients/booking-link', { params: { patientId: cleanPid } })
      .then((res) => {
        if (!active) return;
        if (res.data?.hasBooking && res.data?.bookingId) {
          setLinkedBookingId(res.data.bookingId);
        } else {
          setLinkedBookingId(null);
        }
      })
      .catch(() => {
        if (active) setLinkedBookingId(null);
      });

    return () => {
      active = false;
    };
  }, [cleanPid, effectivePatient?.bookingId]);

  const handleFetchBookedTests = async () => {
    if (!cleanPid || !linkedBookingId) return;
    setFetchingBookedTests(true);
    setSaveError('');
    setSaveSuccess('');
    setDuplicateWarning(null);

    try {
      const res = await api.get('/patients/booking-link', {
        params: { patientId: cleanPid },
      });

      if (!res.data?.hasBooking) {
        setSaveError('No online booking link was found for this patient.');
        return;
      }

      const fetchedList = Array.isArray(res.data?.tests) ? res.data.tests : [];
      const unmatched = Array.isArray(res.data?.unmatched) ? res.data.unmatched : [];

      if (fetchedList.length === 0) {
        setSaveError(
          unmatched.length > 0
            ? `Booked items from Booking #${linkedBookingId} could not be matched to the Master Catalog. Please select them manually.`
            : `No booked tests were returned for Booking #${linkedBookingId}.`
        );
        return;
      }

      const newlyMatchedLots = [];
      let skippedCount = 0;

      fetchedList.forEach((bt, idx) => {
        const bType = String(bt.type || 'TEST').toUpperCase();
        const bId = String(bt.id || bt.testId || '').trim().toLowerCase();
        const bName = String(bt.name || '').trim().toLowerCase();

        const catalogItem =
          allCatalogItems.find((it) => {
            const itType = String(it.type || 'TEST').toUpperCase();
            const itId = String(it.id || it.testId || '').trim().toLowerCase();
            const itName = String(it.name || '').trim().toLowerCase();
            if (itType === bType && bId && itId === bId) return true;
            if (itType === bType && bName && itName === bName) return true;
            return false;
          }) ||
          allCatalogItems.find((it) => {
            const itId = String(it.id || it.testId || '').trim().toLowerCase();
            const itName = String(it.name || '').trim().toLowerCase();
            return (bId && itId === bId) || (bName && itName === bName);
          }) || {
            type: bType,
            id: bt.id || bt.testId,
            testId: bt.testId || bt.id,
            name: bt.name,
            rate: Number(bt.rate) || 0,
            category: bt.category || 'Test',
            subTests: [],
            subTestCount: 0,
          };

        const status = getCatalogItemStatus(catalogItem);
        const alreadyStaged = newlyMatchedLots.some(
          (l) =>
            String(l.type).toUpperCase() === String(catalogItem.type).toUpperCase() &&
            String(l.testId).toLowerCase() === String(catalogItem.id || catalogItem.testId).toLowerCase()
        );

        if (status.isBooked || status.isCovered || alreadyStaged) {
          skippedCount++;
          return;
        }

        newlyMatchedLots.push({
          id: `${catalogItem.type}|${catalogItem.id}_${Date.now()}_${idx}`,
          testId: catalogItem.id || catalogItem.testId,
          type: catalogItem.type,
          name: catalogItem.name,
          amount: catalogItem.rate,
          category: catalogItem.category,
          isNew: true,
          isRepeat: false,
          subTestCount: catalogItem.subTestCount || 0,
          subTests: catalogItem.subTests || [],
        });
      });

      if (newlyMatchedLots.length > 0) {
        setSelectedTests((prev) => [...prev, ...newlyMatchedLots]);
        const notes = [];
        if (skippedCount > 0) notes.push(`${skippedCount} already in slip`);
        if (unmatched.length > 0) notes.push(`${unmatched.length} unmatched`);
        setSaveSuccess(
          `Fetched ${newlyMatchedLots.length} test(s) from Booking #${linkedBookingId}${notes.length ? ` (${notes.join(', ')})` : ''}. Review or add more tests manually, then save.`
        );
      } else {
        setSaveSuccess(
          `All ${fetchedList.length} booked test(s) from Booking #${linkedBookingId} are already in the investigation slip.`
        );
      }
    } catch (err) {
      setSaveError(err.response?.data?.Message || err.message || 'Failed to fetch booked tests');
    } finally {
      setFetchingBookedTests(false);
    }
  };

  const handleSaveTests = async () => {
    const newTests = selectedTests.filter((t) => t.isNew && t.testId);
    const useRefreshApi = removedBookedLots.length > 0;

    if (!useRefreshApi && newTests.length === 0) {
      setSaveError('No changes made. Search above to add tests or delete an existing test to update.');
      return;
    }

    if (!pid) {
      setSaveError('Patient ID is missing. Please refresh the page and try again.');
      return;
    }

    const formatLotToken = (t) => {
      let prefix = t.type || 'TEST';
      if (prefix === 'TEMPLATE') prefix = 'TEMP';
      let tid = t.testId;
      if (prefix === 'TEMP' && !String(tid).toUpperCase().startsWith('T')) {
        tid = `T${tid}`;
      }
      return `${prefix}|${tid}`;
    };

    setSaving(true);
    setSaveError('');
    setSaveSuccess('');

    try {
      // When booked tests were removed, ADDTESTMULTIPLEREFRESH sends ALL remaining + new tests.
      // When only new tests were added, ADDTESTMULTIPLE sends strictly the new tests.
      const itemsToSubmit = useRefreshApi
        ? selectedTests.filter((t) => t.testId)
        : newTests;

      const formattedIds = itemsToSubmit.map(formatLotToken).join(',');
      const hasRepeat = itemsToSubmit.some((t) => t.isRepeat);

      const res = await api.post('/patients/add-tests', {
        patientId: pid,
        selectedTestIds: formattedIds,
        allowRepeat: hasRepeat,
        useRefreshApi,
      });

      if (res.data?.STATUS === 'SUCCESS' || res.data?.StatusCode === '0000') {
        const targetPid = res.data?.patientId || cleanPid || pid;

        setRemovedBookedIds([]);
        // Immediately mark newly added items as booked so they transition cleanly
        setSelectedTests((prev) =>
          prev.map((t) => (t.isNew ? { ...t, isNew: false, isRepeat: false } : t))
        );

        // Refresh patient data in the background
        if (onRefresh) await onRefresh();

        // Redirect directly to Patient Overview (not to billing section)
        navigate(`/patients/${targetPid}`);
      } else {
        setSaveError(res.data?.Message || 'Failed to update tests');
      }
    } catch (err) {
      setSaveError(err.response?.data?.Message || 'Server error while saving tests');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* 1. Top Barcode Strip */}
      <div className="bg-white border border-slate-200/90 shadow-xs px-4 py-3 rounded-2xl flex flex-wrap items-center justify-between text-xs font-semibold gap-3">
        <div className="flex flex-wrap items-center gap-2.5 text-slate-700">
          <span className="font-bold text-blue-700 font-mono bg-blue-50 px-2.5 py-0.5 rounded-lg border border-blue-200">
            Barcode: #{effectivePatient?.slNo || effectivePatient?.barcode || '-'}
          </span>
          <span className="text-slate-300">|</span>
          <span className="font-bold text-slate-900">
            {effectivePatient?.title ? `${effectivePatient.title} ` : ''}
            {effectivePatient?.name || 'Patient'}
          </span>
          <span className="text-slate-300">|</span>
          <span className="text-slate-500">
            Age: {formatAgeDisplay(effectivePatient?.age, effectivePatient?.age_unit)}
          </span>
          <span className="text-slate-300">|</span>
          <span className="text-slate-500">
            Ref: <strong className="text-slate-800">{effectivePatient?.referedDr || 'Self'}</strong>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="bg-amber-50 border border-amber-200 text-amber-900 px-2.5 py-0.5 rounded-lg text-xs font-bold">
            {selectedTests.length} Investigation Lots
          </span>
          <span className="bg-indigo-50 border border-indigo-200 text-indigo-700 px-2.5 py-0.5 rounded-lg text-xs font-bold">
            {reports.length} Tests in Lab Bench
          </span>
        </div>
      </div>

      {/* 2. Main Test Selection Card */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-visible">
        {/* Header */}
        <div className="bg-slate-50/80 border-b border-slate-200 rounded-t-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
          <div className="flex items-center gap-2 text-slate-900">
            <Plus className="w-4 h-4 text-blue-600" />
            <span className="text-sm">Diagnostic Test Catalog & Investigation Slip</span>
            {isFeatureEnabled('onlineBooking') && linkedBookingId && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-800 border border-indigo-200 text-[10px] font-mono font-extrabold">
                Booking #{linkedBookingId}
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {isFeatureEnabled('onlineBooking') && linkedBookingId && (
              <button
                type="button"
                onClick={handleFetchBookedTests}
                disabled={fetchingBookedTests}
                className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white px-3 py-1.5 rounded-xl text-xs font-bold shadow-xs cursor-pointer transition-all disabled:opacity-50"
                title={`Fetch booked tests from Public Booking #${linkedBookingId}`}
              >
                {fetchingBookedTests ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>{fetchingBookedTests ? 'Fetching Tests...' : 'Fetch Tests'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onMakePayment}
              className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white px-3 py-1.5 rounded-xl text-xs font-bold shadow-xs cursor-pointer transition-all"
              title="Record Payment / Deposit"
            >
              <CreditCard className="w-3.5 h-3.5" />
              <span>Record Payment</span>
            </button>
            {onAddDiscount && (
              <button
                type="button"
                onClick={onAddDiscount}
                className="flex items-center gap-1.5 bg-rose-600 hover:bg-rose-700 active:scale-95 text-white px-3 py-1.5 rounded-xl text-xs font-bold shadow-xs cursor-pointer transition-all"
                title="Add Discount"
              >
                <Percent className="w-3.5 h-3.5" />
                <span>Add Discount</span>
              </button>
            )}
          </div>
        </div>

        <div className="p-4 space-y-4">
          {/* Test Search & Autocomplete Container */}
          <div className="flex flex-wrap items-center gap-2 relative" ref={dropdownContainerRef}>
            <div className="flex-1 min-w-[280px] relative">
              <div className="relative group">
                <div className="absolute left-3 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center pointer-events-none group-focus-within:bg-indigo-600 group-focus-within:border-indigo-600 transition-colors">
                  <Search className="w-3.5 h-3.5 text-indigo-600 group-focus-within:text-white transition-colors" />
                </div>
                <input
                  ref={searchInputRef}
                  type="text"
                  autoComplete="off"
                  placeholder="Type test, profile, package, or code (e.g. CBC, Urine, Lipid)..."
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    setHighlightedIndex(0);
                    setShowSuggestions(true);
                  }}
                  onFocus={() => {
                    if (suppressNextFocusOpenRef.current) {
                      suppressNextFocusOpenRef.current = false;
                      return;
                    }
                    setShowSuggestions(true);
                  }}
                  onClick={() => setShowSuggestions(true)}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowDown') {
                      e.preventDefault();
                      if (!showSuggestions) {
                        setShowSuggestions(true);
                        setHighlightedIndex(0);
                      } else if (matchedSuggestions.length > 0) {
                        setHighlightedIndex((prev) => (prev + 1) % matchedSuggestions.length);
                      }
                      return;
                    }
                    if (e.key === 'ArrowUp') {
                      e.preventDefault();
                      if (!showSuggestions) {
                        setShowSuggestions(true);
                        setHighlightedIndex(Math.max(0, matchedSuggestions.length - 1));
                      } else if (matchedSuggestions.length > 0) {
                        setHighlightedIndex((prev) =>
                          prev <= 0 ? matchedSuggestions.length - 1 : prev - 1
                        );
                      }
                      return;
                    }
                    if (e.key === 'Escape') {
                      setShowSuggestions(false);
                      return;
                    }
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      if (showSuggestions && activeHighlightedIndex >= 0 && matchedSuggestions[activeHighlightedIndex]) {
                        handleAddTest(matchedSuggestions[activeHighlightedIndex]);
                      } else {
                        handleAddTest();
                      }
                    }
                  }}
                  className="w-full pl-12 pr-28 py-2.5 bg-white border-2 border-indigo-200/90 hover:border-indigo-300 rounded-2xl text-sm font-semibold text-slate-900 placeholder:text-slate-400 placeholder:font-normal focus:outline-none focus:border-indigo-600 focus:ring-4 focus:ring-indigo-500/15 shadow-sm transition-all"
                />
                <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
                  <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-mono font-bold text-slate-400 bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded-md pointer-events-none select-none">
                    ↑↓ Enter
                  </span>
                  {searchTerm && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchTerm('');
                        setHighlightedIndex(0);
                        setShowSuggestions(true);
                        searchInputRef.current?.focus();
                      }}
                      title="Clear search"
                      className="p-1 rounded-lg bg-slate-100 hover:bg-rose-100 text-slate-500 hover:text-rose-600 transition-colors cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Autocomplete Dropdown: Shows items immediately on click/focus, filters as user types */}
              {showSuggestions && (
                <div
                  data-lenis-prevent="true"
                  className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-slate-300 rounded-2xl shadow-2xl z-50 overflow-hidden divide-y divide-slate-100 animate-in fade-in zoom-in-95 duration-100 max-h-[380px] flex flex-col"
                >
                  {/* Dropdown Header with Category Filter Tabs */}
                  <div className="p-2 bg-slate-50/90 border-b border-slate-200 flex flex-wrap items-center justify-between gap-1.5 text-[11px] font-bold">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setDropdownCategoryFilter('ALL');
                          setHighlightedIndex(0);
                        }}
                        className={`px-2 py-0.5 rounded-lg transition-all cursor-pointer ${
                          dropdownCategoryFilter === 'ALL'
                            ? 'bg-slate-900 text-white shadow-2xs'
                            : 'bg-white text-slate-600 hover:bg-slate-200 border border-slate-200'
                        }`}
                      >
                        All ({allCatalogItems.length})
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setDropdownCategoryFilter('PKG');
                          setHighlightedIndex(0);
                        }}
                        className={`px-2 py-0.5 rounded-lg transition-all cursor-pointer flex items-center gap-1 ${
                          dropdownCategoryFilter === 'PKG'
                            ? 'bg-amber-600 text-white shadow-2xs'
                            : 'bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100'
                        }`}
                      >
                        <Package className="w-3 h-3" />
                        <span>Packages ({allCatalogItems.filter((it) => it.type === 'PKG').length})</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setDropdownCategoryFilter('PROF');
                          setHighlightedIndex(0);
                        }}
                        className={`px-2 py-0.5 rounded-lg transition-all cursor-pointer flex items-center gap-1 ${
                          dropdownCategoryFilter === 'PROF'
                            ? 'bg-purple-600 text-white shadow-2xs'
                            : 'bg-purple-50 text-purple-900 border border-purple-200 hover:bg-purple-100'
                        }`}
                      >
                        <Layers className="w-3 h-3" />
                        <span>Profiles ({allCatalogItems.filter((it) => it.type === 'PROF').length})</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setDropdownCategoryFilter('TEST');
                          setHighlightedIndex(0);
                        }}
                        className={`px-2 py-0.5 rounded-lg transition-all cursor-pointer flex items-center gap-1 ${
                          dropdownCategoryFilter === 'TEST'
                            ? 'bg-sky-600 text-white shadow-2xs'
                            : 'bg-sky-50 text-sky-900 border border-sky-200 hover:bg-sky-100'
                        }`}
                      >
                        <FlaskConical className="w-3 h-3" />
                        <span>Tests ({allCatalogItems.filter((it) => it.type === 'TEST').length})</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setDropdownCategoryFilter('TEMPLATE');
                          setHighlightedIndex(0);
                        }}
                        className={`px-2 py-0.5 rounded-lg transition-all cursor-pointer flex items-center gap-1 ${
                          dropdownCategoryFilter === 'TEMPLATE'
                            ? 'bg-rose-600 text-white shadow-2xs'
                            : 'bg-rose-50 text-rose-900 border border-rose-200 hover:bg-rose-100'
                        }`}
                      >
                        <FileEdit className="w-3 h-3" />
                        <span>Templates ({allCatalogItems.filter((it) => it.type === 'TEMPLATE').length})</span>
                      </button>
                    </div>

                    <span className="text-[10px] text-slate-400 font-normal hidden sm:inline">
                      ↑↓ Navigate • Enter/Click to add • Icon to preview
                    </span>
                  </div>

                  {/* Suggestions List */}
                  <div
                    data-lenis-prevent="true"
                    className="overflow-y-auto divide-y divide-slate-100 flex-1"
                  >
                    {matchedSuggestions.length > 0 ? (
                      matchedSuggestions.map((t, idx) => {
                        const testName = t.name;
                        const testCode = t.id || '';
                        const rate = t.rate || 0;
                        const category = t.category || 'Test';
                        const hasSubTests = t.subTests && t.subTests.length > 0;
                        const expansionKey = `${t.type}_${t.id}`;
                        const isExpanded = Boolean(expandedSuggestions[expansionKey]);
                        const isHighlighted = idx === activeHighlightedIndex;

                        let badgeColor = 'bg-sky-50 text-sky-800 border-sky-300';
                        let icon = <FlaskConical className="w-3.5 h-3.5 text-sky-600" />;
                        if (category === 'Package') {
                          badgeColor = 'bg-amber-50 text-amber-900 border-amber-300';
                          icon = <Package className="w-3.5 h-3.5 text-amber-600" />;
                        } else if (category === 'Profile') {
                          badgeColor = 'bg-purple-50 text-purple-900 border-purple-300';
                          icon = <Layers className="w-3.5 h-3.5 text-purple-600" />;
                        } else if (category === 'Template') {
                          badgeColor = 'bg-rose-50 text-rose-900 border-rose-300';
                          icon = <FileEdit className="w-3.5 h-3.5 text-rose-600" />;
                        }

                        const itemStatus = getCatalogItemStatus(t);
                        const isAlreadyBooked = itemStatus.isBooked;
                        const isCovered = itemStatus.isCovered;

                        return (
                          <div
                            key={`${t.type}_${testCode}`}
                            ref={(el) => {
                              suggestionRowRefs.current[idx] = el;
                            }}
                            onMouseEnter={() => setHighlightedIndex(idx)}
                            className={`transition-colors ${
                              isHighlighted
                                ? 'bg-red-200/90 border-l-4 border-l-red-600 ring-2 ring-inset ring-red-500 shadow-xs'
                                : isAlreadyBooked
                                ? 'bg-slate-50/70 hover:bg-amber-50/50'
                                : 'hover:bg-red-50/60'
                            }`}
                          >
                            <div
                              onClick={() => handleAddTest(t)}
                              className="p-2.5 flex items-center justify-between cursor-pointer"
                            >
                              <div className="flex items-center gap-2.5 flex-1 min-w-0 pr-3">
                                <span className="p-1 rounded-lg bg-slate-100 shrink-0">{icon}</span>

                                <div className="min-w-0 flex-1">
                                  <div className="font-bold text-slate-900 text-xs flex flex-wrap items-center gap-1.5">
                                    <span className="truncate">{testName}</span>
                                    <span
                                      className={`text-[9px] font-extrabold px-1.5 py-0.2 rounded-full border ${badgeColor}`}
                                    >
                                      {category}
                                    </span>
                                    {isAlreadyBooked && (
                                      <span className="text-[9px] font-bold px-1.5 py-0.2 rounded-full border bg-emerald-100 text-emerald-900 border-emerald-300 flex items-center gap-0.5">
                                        <Check className="w-2.5 h-2.5 stroke-[3]" /> Booked
                                      </span>
                                    )}
                                    {isCovered && !isAlreadyBooked && (
                                      <span className="text-[9px] font-semibold px-1.5 py-0.2 rounded-full border bg-amber-100 text-amber-900 border-amber-300">
                                        In {itemStatus.coveredBy}
                                      </span>
                                    )}
                                  </div>

                                  <div className={`flex items-center gap-2 mt-0.5 text-[10px] font-mono ${isHighlighted ? 'text-red-900 font-semibold' : 'text-slate-400'}`}>
                                    {testCode && <span>Code: #{testCode}</span>}
                                    {hasSubTests && (
                                      <span className={`${isHighlighted ? 'text-red-800 font-bold' : 'text-indigo-600 font-semibold'} font-sans`}>
                                        • {t.subTestCount} Tests Included
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                {/* Dedicated Icon Button beside Profile/Package to toggle child test preview */}
                                {hasSubTests && (
                                  <button
                                    type="button"
                                    onClick={(e) => toggleExpandSuggestion(expansionKey, e)}
                                    title="Click to view all tests included under this panel"
                                    className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold border transition-all cursor-pointer ${
                                      isExpanded
                                        ? 'bg-indigo-600 text-white border-indigo-600'
                                        : 'bg-white text-indigo-700 border-indigo-200 hover:bg-indigo-50'
                                    }`}
                                  >
                                    <ListTree className="w-3 h-3" />
                                    <span>{isExpanded ? 'Hide' : `${t.subTestCount} Tests`}</span>
                                    {isExpanded ? (
                                      <ChevronUp className="w-3 h-3" />
                                    ) : (
                                      <ChevronDown className="w-3 h-3" />
                                    )}
                                  </button>
                                )}

                                <span className={`font-extrabold font-mono text-xs w-16 text-right ${isHighlighted ? 'text-red-900' : 'text-indigo-700'}`}>
                                  ₹{rate}
                                </span>

                                {isAlreadyBooked ? (
                                  <span className="text-[10px] bg-slate-100 text-slate-500 px-2 py-0.5 rounded-md font-semibold border border-slate-200" title="Already in patient worklist">
                                    In Worklist
                                  </span>
                                ) : (
                                  <span
                                    className={`text-[10px] px-2 py-0.5 rounded-md font-bold transition-colors ${
                                      isHighlighted
                                        ? 'bg-red-600 text-white shadow-xs'
                                        : 'bg-indigo-100 hover:bg-indigo-200 text-indigo-800'
                                    }`}
                                  >
                                    + Add
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Expanded Sub-tests preview drawer inside dropdown */}
                            {isExpanded && hasSubTests && (
                              <div
                                onClick={(e) => e.stopPropagation()}
                                className="px-3.5 pb-2.5 pt-1 bg-indigo-50/50 border-t border-indigo-100/80 animate-in fade-in duration-150"
                              >
                                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                                  Tests under {testName}:
                                </span>
                                <div className="flex flex-wrap gap-1">
                                  {t.subTests.map((sub, sIdx) => (
                                    <span
                                      key={sIdx}
                                      className="text-[10px] font-medium bg-white text-slate-700 px-2 py-0.5 rounded-md border border-indigo-200 shadow-2xs"
                                    >
                                      {sub}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })
                    ) : (
                      <div className="p-8 text-center text-slate-400 text-xs">
                        No tests, profiles, or packages found matching "{searchTerm}".
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleClear}
              className="flex items-center gap-1 bg-white hover:bg-rose-50 text-rose-600 hover:text-rose-700 active:scale-95 border border-rose-200 hover:border-rose-300 font-bold text-xs py-2 px-3.5 rounded-xl shadow-2xs transition-all cursor-pointer shrink-0"
              title="Clear search or newly staged tests"
            >
              <Trash2 className="w-3.5 h-3.5 text-rose-500" />
              <span>CLEAR</span>
            </button>

            {linkedBookingId && (
              <button
                type="button"
                onClick={handleFetchBookedTests}
                disabled={fetchingBookedTests}
                className="flex items-center gap-1 bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white font-bold text-xs py-2 px-3.5 rounded-xl shadow-xs transition-all cursor-pointer shrink-0 disabled:opacity-50"
                title={`Fetch tests booked under Booking #${linkedBookingId}`}
              >
                {fetchingBookedTests ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>{fetchingBookedTests ? 'Fetching...' : 'Fetch Tests'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => handleAddTest()}
              className="flex items-center gap-1 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white font-bold text-xs py-2 px-4 rounded-xl shadow-xs transition-all cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>ADD</span>
            </button>
          </div>

          {/* Duplicate Test Warning Banner with Repeat Test Option */}
          {duplicateWarning && (
            <div className="p-3 bg-amber-50 border border-amber-300 rounded-xl text-xs flex flex-wrap items-center justify-between gap-3 shadow-2xs animate-in fade-in">
              <div className="flex items-start gap-2.5 text-amber-900 font-semibold max-w-xl">
                <span className="p-1 rounded-lg bg-amber-200 text-amber-900 shrink-0 text-sm">⚠️</span>
                <div>
                  <div className="font-bold text-amber-950">{duplicateWarning.message}</div>
                  <div className="text-[11px] text-amber-800 font-normal mt-0.5">
                    Adding the same test again was blocked to prevent double-billing. If this is a physician-directed repeat order, click below to confirm.
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleAddTest(duplicateWarning.item, true)}
                  className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 active:scale-95 text-white font-bold rounded-lg cursor-pointer text-xs shadow-xs transition-all"
                >
                  Order Repeat Test
                </button>
                <button
                  type="button"
                  onClick={() => setDuplicateWarning(null)}
                  className="px-2.5 py-1.5 text-slate-600 hover:text-slate-900 font-medium cursor-pointer transition-colors"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          {/* Feedback Banners */}
          {saveSuccess && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg text-xs flex flex-wrap items-center justify-between gap-2 font-semibold">
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{saveSuccess}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={onMakePayment}
                  className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded font-bold text-xs cursor-pointer shadow-2xs"
                >
                  Record Payment (Deposit)
                </button>
                <button
                  onClick={onPrintInvoice}
                  className="px-3 py-1 bg-white border border-emerald-300 text-emerald-800 hover:bg-emerald-100 rounded font-bold text-xs cursor-pointer"
                >
                  View Billing
                </button>
              </div>
            </div>
          )}

          {saveError && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg text-xs font-semibold">
              {saveError}
            </div>
          )}

          {/* Staged Investigations / Deletions (Pending AWS Save) */}
          {hasOrderChanges && (
            <div className="bg-amber-50/90 border-2 border-dashed border-amber-300 rounded-2xl p-4 space-y-3 shadow-xs animate-in fade-in">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="p-2 rounded-xl bg-amber-200 text-amber-900 shadow-2xs">
                    <Layers className="w-5 h-5 text-amber-800" />
                  </span>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-xs sm:text-sm font-extrabold text-amber-950">
                        {pendingLots.length > 0 && removedBookedLots.length > 0
                          ? `Order Update: +${pendingLots.length} Added, -${removedBookedLots.length} Removed`
                          : pendingLots.length > 0
                          ? `${pendingLots.length} Staged Investigation Lot${pendingLots.length === 1 ? '' : 's'} (Pending Save)`
                          : `${removedBookedLots.length} Booked Investigation${removedBookedLots.length === 1 ? '' : 's'} Marked for Deletion`}
                      </h4>
                      <span className="bg-amber-200/80 text-amber-900 text-[10px] font-bold px-2 py-0.5 rounded-full font-mono uppercase">
                        {removedBookedLots.length > 0 ? 'Refresh Order' : 'Uncommitted'}
                      </span>
                    </div>
                    <p className="text-[11px] text-amber-800 mt-0.5">
                      {removedBookedLots.length > 0
                        ? `Saving will refresh the full test order (${selectedTests.length} remaining test${selectedTests.length === 1 ? '' : 's'}) on the main server.`
                        : 'Items below are staged locally. Bill calculations & official billing will be generated by AWS once saved.'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleClear}
                    className="px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100/60 rounded-xl transition-colors cursor-pointer"
                  >
                    Discard Changes
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveTests}
                    disabled={saving}
                    className="flex items-center gap-1.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 active:scale-95 text-white font-extrabold text-xs py-2 px-4 rounded-xl shadow-xs transition-all cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    <span>
                      {saving
                        ? 'Saving...'
                        : removedBookedLots.length > 0
                        ? `Save Updated Order (${selectedTests.length})`
                        : 'Save Tests'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Staged Additions & Deletions Chips */}
              <div className="flex flex-wrap gap-2 pt-1 border-t border-amber-200/70">
                {pendingLots.map((t) => (
                  <span
                    key={t.id}
                    className="inline-flex items-center gap-1.5 bg-white border border-amber-300 text-amber-950 px-2.5 py-1 rounded-lg text-xs font-bold shadow-2xs"
                  >
                    <span className="text-[10px] text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded uppercase font-mono">
                      +{t.category}
                    </span>
                    <span>{t.name}</span>
                    <span className="font-mono text-amber-700 font-semibold">(₹{Number(t.amount || 0).toFixed(2)})</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveTest(t.id)}
                      className="text-slate-400 hover:text-rose-600 ml-1 cursor-pointer transition-colors"
                      title="Remove"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                ))}
                {removedBookedLots.map((t) => (
                  <span
                    key={`removed_${t.id}`}
                    className="inline-flex items-center gap-1.5 bg-rose-50 border border-rose-300 text-rose-900 px-2.5 py-1 rounded-lg text-xs font-bold shadow-2xs"
                  >
                    <span className="text-[10px] text-rose-700 bg-rose-100 px-1.5 py-0.5 rounded uppercase font-mono">
                      Deleted
                    </span>
                    <span className="line-through">{t.name}</span>
                    <button
                      type="button"
                      onClick={() => handleRestoreBookedLot(t.id)}
                      className="text-[10px] font-extrabold text-indigo-700 hover:text-indigo-900 underline ml-1 cursor-pointer"
                      title="Restore removed booked lot"
                    >
                      Undo
                    </button>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Two-Column Grid: Grouped Investigation Lots vs Financial Summary */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* Left: Investigation Lots Table (8 cols) */}
            <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
              <div className="bg-slate-50/90 px-4 py-2.5 border-b border-slate-200 flex items-center justify-between text-xs font-bold text-slate-800">
                <span className="flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-indigo-600" />
                  <span>Ordered Investigation Lots (Packages, Profiles & Standalone Tests)</span>
                </span>
                <span className="bg-indigo-900 text-white px-2 py-0.5 rounded text-[10px] font-mono">
                  {selectedTests.length} Lots
                </span>
              </div>

              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-600 font-bold bg-slate-50/50 text-[11px] uppercase tracking-wider">
                    <th className="py-2.5 px-4">Investigation Lot Name</th>
                    <th className="py-2.5 px-3 text-right w-32">Lot Total (₹)</th>
                    <th className="py-2.5 px-3 text-center w-24">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white text-slate-800">
                  {selectedTests.length > 0 ? (
                    selectedTests.map((t) => {
                      const isExpanded = Boolean(expandedLots[t.id]);
                      const hasSubTests = t.subTests && t.subTests.length > 0;

                      let categoryBadge = 'bg-sky-50 text-sky-800 border-sky-300';
                      let catIcon = <FlaskConical className="w-3 h-3 text-sky-600" />;
                      if (t.category === 'Package') {
                        categoryBadge = 'bg-amber-50 text-amber-900 border-amber-300';
                        catIcon = <Package className="w-3 h-3 text-amber-600" />;
                      } else if (t.category === 'Profile') {
                        categoryBadge = 'bg-purple-50 text-purple-900 border-purple-300';
                        catIcon = <Layers className="w-3 h-3 text-purple-600" />;
                      } else if (t.category === 'Template') {
                        categoryBadge = 'bg-rose-50 text-rose-900 border-rose-300';
                        catIcon = <FileEdit className="w-3 h-3 text-rose-600" />;
                      }

                      return (
                        <React.Fragment key={t.id}>
                          <tr className="hover:bg-blue-100/70 transition-colors">
                            <td className="py-3 px-4">
                              <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span
                                    className={`inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${categoryBadge}`}
                                  >
                                    {catIcon}
                                    <span>{t.category} Lot</span>
                                  </span>

                                  <span className="font-bold text-slate-900 text-xs tracking-tight">
                                    {t.name}
                                  </span>

                                  {t.isNew ? (
                                    t.isRepeat ? (
                                      <span className="text-[9px] bg-amber-100 text-amber-800 border border-amber-300 font-bold px-1.5 py-0.2 rounded-md">
                                        Repeat
                                      </span>
                                    ) : (
                                      <span className="text-[9px] bg-emerald-100 text-emerald-800 border border-emerald-300 font-bold px-1.5 py-0.2 rounded-md">
                                        New
                                      </span>
                                    )
                                  ) : (
                                    <span className="text-[9px] bg-slate-100 text-slate-600 font-semibold px-1.5 py-0.2 rounded-md">
                                      Booked
                                    </span>
                                  )}
                                </div>

                                {/* Expandable subtest toggle */}
                                {hasSubTests && (
                                  <button
                                    type="button"
                                    onClick={() => toggleExpandLot(t.id)}
                                    className="text-[10px] text-indigo-600 hover:text-indigo-800 font-semibold inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <ListTree className="w-3 h-3" />
                                    <span>
                                      {t.subTestCount} Included Investigation{t.subTestCount === 1 ? '' : 's'}
                                    </span>
                                    {isExpanded ? (
                                      <ChevronUp className="w-3 h-3" />
                                    ) : (
                                      <ChevronDown className="w-3 h-3" />
                                    )}
                                  </button>
                                )}
                              </div>
                            </td>

                            {/* Lot Total Amount */}
                            <td className="py-3 px-3 text-right">
                              <span className="font-mono font-extrabold text-slate-900 text-xs">
                                ₹{Number(t.amount || 0).toFixed(2)}
                              </span>
                            </td>

                            {/* Actions / Status */}
                            <td className="py-3 px-3 text-center">
                              <div className="inline-flex items-center gap-1.5">
                                {!t.isNew && (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                                    <Check className="w-3 h-3 text-emerald-600" />
                                    Booked
                                  </span>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleRemoveTest(t.id)}
                                  className="p-1 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                                  title={t.isNew ? 'Remove New Investigation Lot' : 'Delete Booked Investigation Lot'}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>


                          {/* Expanded sub-test chips */}
                          {isExpanded && hasSubTests && (
                            <tr className="bg-slate-50/60">
                              <td colSpan="3" className="py-2.5 px-6">
                                <div className="space-y-1">
                                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                                    Included Tests in {t.name}:
                                  </span>
                                  <div className="flex flex-wrap gap-1.5">
                                    {t.subTests.map((subName, sIdx) => (
                                      <span
                                        key={sIdx}
                                        className="text-[10px] font-medium bg-white text-slate-700 px-2 py-0.5 rounded-md border border-slate-200 shadow-2xs"
                                      >
                                        {subName}
                                      </span>
                                    ))}
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan="3" className="py-8 text-center text-slate-400 italic">
                        No investigation lots ordered. Search above to add packages, profiles, or tests.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Right: Financial Summary Box (4 cols) */}
            <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-4 space-y-3.5 shadow-xs">
              <div className="text-xs font-bold text-slate-900 flex items-center justify-between border-b border-slate-100 pb-2.5">
                <span className="flex items-center gap-1.5">
                  <CreditCard className="w-4 h-4 text-indigo-600" />
                  <span>Recorded Ledger (AWS Server)</span>
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                  {bookedLots.length} Booked
                </span>
              </div>

              <div className="text-xs space-y-2.5 text-slate-700">
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 font-medium">Gross Lot Subtotal:</span>
                  <span className="font-bold text-slate-900 font-mono text-sm">
                    ₹{subtotal.toFixed(2)}
                  </span>
                </div>

                {discount > 0 && (
                  <div className="flex justify-between items-center text-rose-600">
                    <span className="font-medium">Discount Applied:</span>
                    <span className="font-bold font-mono text-sm">
                      (-) ₹{discount.toFixed(2)}
                    </span>
                  </div>
                )}

                <div className="flex justify-between items-center pt-2 border-t border-slate-100">
                  <span className="font-extrabold text-slate-900">Net Bill Amount:</span>
                  <span className="font-extrabold text-slate-900 font-mono text-base">
                    ₹{totalAmount.toFixed(2)}
                  </span>
                </div>

                <div className="flex justify-between items-center">
                  <span className="text-slate-500 font-medium">Deposits Recorded:</span>
                  <span className="font-bold text-emerald-600 font-mono text-sm">
                    ₹{totalDeposits.toFixed(2)}
                  </span>
                </div>

                <div className="flex justify-between items-center pt-2 border-t border-slate-100">
                  <span className="font-extrabold text-slate-800">Outstanding Balance:</span>
                  <span
                    className={`font-extrabold font-mono text-base ${
                      balanceDue > 0 ? 'text-rose-600' : 'text-emerald-600'
                    }`}
                  >
                    ₹{balanceDue.toFixed(2)}
                  </span>
                </div>
              </div>

              {/* Pending Staged Additions / Deletions Notification */}
              {hasOrderChanges && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl space-y-1.5 animate-in fade-in text-xs">
                  {pendingLots.length > 0 && (
                    <div className="flex items-center justify-between text-amber-950 font-bold">
                      <span>{pendingLots.length} Staged Addition{pendingLots.length === 1 ? '' : 's'}:</span>
                      <span className="font-mono text-emerald-700">+₹{pendingAmount.toFixed(2)} Est.</span>
                    </div>
                  )}
                  {removedBookedLots.length > 0 && (
                    <div className="flex items-center justify-between text-rose-900 font-bold">
                      <span>{removedBookedLots.length} Deleted Booked Item{removedBookedLots.length === 1 ? '' : 's'}:</span>
                      <span className="font-mono text-rose-700">-₹{removedAmount.toFixed(2)}</span>
                    </div>
                  )}
                  <p className="text-[11px] text-amber-700 leading-tight">
                    {removedBookedLots.length > 0
                      ? `Saving sends all ${selectedTests.length} kept/added tests via refresh API.`
                      : 'Official ledger & discounts will be calculated on AWS when saved.'}
                  </p>
                </div>
              )}

              {/* Save Tests Action right after the Total */}
              <div className="pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={handleSaveTests}
                  disabled={saving || !hasOrderChanges}
                  className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed text-white font-extrabold text-xs py-3 px-4 rounded-xl shadow-md transition-all cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>
                    {saving
                      ? 'Saving Tests...'
                      : removedBookedLots.length > 0
                      ? `Save Updated Order (${selectedTests.length} Tests)`
                      : pendingLots.length > 0
                      ? `Save Tests (${pendingLots.length} New)`
                      : 'Add or Delete Tests Above to Save'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Edit Lot Rate Modal */}
      {editingLotRate && (
        <Modal
          isOpen={!!editingLotRate}
          onClose={() => !savingRate && setEditingLotRate(null)}
          title={`Update Price / Rate — ${editingLotRate.name}`}
          maxWidth="max-w-md"
        >
          <form onSubmit={handleSaveLotRate} className="space-y-4 text-xs">
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1.5">
              <div className="flex items-center justify-between text-slate-600">
                <span>Investigation Lot:</span>
                <span className="font-bold text-slate-800">{editingLotRate.name}</span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span>Category:</span>
                <span className="font-semibold text-indigo-700">{editingLotRate.category || 'Test'}</span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span>Current Price:</span>
                <span className="font-mono font-bold text-slate-800">₹{Number(editingLotRate.amount || 0).toFixed(2)}</span>
              </div>
            </div>

            {rateError && (
              <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-rose-700 font-semibold flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{rateError}</span>
              </div>
            )}

            <div>
              <label className="font-bold text-slate-700 block mb-1">
                New Price / Rate (₹)
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={editRateValue}
                onChange={(e) => {
                  setEditRateValue(e.target.value);
                  setRateError('');
                }}
                disabled={savingRate}
                autoFocus
                placeholder="e.g. 500"
                className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl font-mono text-base font-extrabold text-slate-900 focus:outline-none focus:bg-white focus:border-indigo-600 focus:ring-2 focus:ring-indigo-500/20"
              />
              <p className="text-[10px] text-slate-500 mt-1.5">
                Updating this price synchronizes the diagnostic invoice, the deposit balance due, and the patient directory.
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setEditingLotRate(null)}
                disabled={savingRate}
                className="px-4 py-2 border border-slate-300 rounded-xl text-slate-700 font-semibold hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingRate}
                className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white font-bold rounded-xl shadow-xs transition-all cursor-pointer disabled:opacity-50"
              >
                {savingRate ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Updating...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-3.5 h-3.5" />
                    <span>Save Price</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

