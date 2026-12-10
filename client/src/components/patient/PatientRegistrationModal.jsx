import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import Modal from '../common/Modal.jsx';
import api from '../../services/api';
import { useMaster } from '../../context/context.master.jsx';
import { usePatientContext } from '../../context/context.patient.jsx';
import {
  UserPlus,
  Phone,
  Calendar,
  CreditCard,
  User,
  ChevronRight,
  Loader2,
  X,
  AlertCircle,
  Barcode,
  Sparkles,
  Download,
  CheckCircle2,
  List,
  ChevronDown,
  RefreshCw,
  Search,
} from 'lucide-react';
import { getLocalDateString } from '../../utils/dateUtils.js';

export default function PatientRegistrationModal({ isOpen, onClose, onPatientAdded }) {
  const navigate = useNavigate();
  const { doctors = [], branches = [], references = [] } = useMaster();
  const { setActivePatient } = usePatientContext();

  const [barcodeMode, setBarcodeMode] = useState('auto'); // 'auto' | 'manual'

  const [formData, setFormData] = useState({
    slNo: '',
    title: 'Mr',
    name: '',
    mobile: '',
    regDate: getLocalDateString(),
    gender: 'Male',
    age: '',
    age_unit: 'Years',
    sampleType: 'Inside', // 'Inside' or 'Outside'
    referedDr: '',
    referDr: '',
    refagent: '',
    branch: '0',
  });

  const TITLE_OPTIONS = [
    { value: 'Mr', label: 'Mr' },
    { value: 'Mrs', label: 'Mrs' },
    { value: 'Master', label: 'Master' },
    { value: 'Baby', label: 'Baby' },
    { value: 'B/O', label: 'B/O (Baby of)' },
    { value: 'Dr', label: 'Dr' },
    { value: 'Other', label: 'Other' },
  ];

  const [isTitleDropdownOpen, setIsTitleDropdownOpen] = useState(false);
  const titleDropdownRef = useRef(null);

  const [doctorSearchQuery, setDoctorSearchQuery] = useState('');
  const [isDoctorDropdownOpen, setIsDoctorDropdownOpen] = useState(false);
  const doctorDropdownRef = useRef(null);

  const [referralSearchQuery, setReferralSearchQuery] = useState('');
  const [isReferralDropdownOpen, setIsReferralDropdownOpen] = useState(false);
  const referralDropdownRef = useRef(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Public Booking Website Fetch State
  const [bookingIdInput, setBookingIdInput] = useState('');
  const [fetchingBooking, setFetchingBooking] = useState(false);
  const [fetchedBooking, setFetchedBooking] = useState(null);
  const [bookingStatusMsg, setBookingStatusMsg] = useState('');

  // Show Bookings Dropdown State
  const [isBookingsDropdownOpen, setIsBookingsDropdownOpen] = useState(false);
  const [bookingsList, setBookingsList] = useState([]);
  const [loadingBookings, setLoadingBookings] = useState(false);
  const [bookingsError, setBookingsError] = useState('');
  const [bookingsFilter, setBookingsFilter] = useState('');
  const [bookingsHighlightIdx, setBookingsHighlightIdx] = useState(0);
  const bookingsDropdownRef = useRef(null);
  const bookingRowRefs = useRef([]);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (titleDropdownRef.current && !titleDropdownRef.current.contains(e.target)) {
        setIsTitleDropdownOpen(false);
      }
      if (doctorDropdownRef.current && !doctorDropdownRef.current.contains(e.target)) {
        setIsDoctorDropdownOpen(false);
      }
      if (referralDropdownRef.current && !referralDropdownRef.current.contains(e.target)) {
        setIsReferralDropdownOpen(false);
      }
      if (bookingsDropdownRef.current && !bookingsDropdownRef.current.contains(e.target)) {
        setIsBookingsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  // Reset form when modal opens
  useEffect(() => {
    if (isOpen) {
      setBarcodeMode('auto');
      setFormData({
        slNo: '',
        title: 'Mr',
        name: '',
        mobile: '',
        regDate: getLocalDateString(),
        gender: 'Male',
        age: '',
        age_unit: 'Years',
        sampleType: 'Inside',
        referedDr: '',
        referDr: '',
        refagent: '',
        branch: '0',
      });
      setIsTitleDropdownOpen(false);
      setDoctorSearchQuery('');
      setIsDoctorDropdownOpen(false);
      setReferralSearchQuery('');
      setIsReferralDropdownOpen(false);
      setError('');
      setBookingIdInput('');
      setFetchingBooking(false);
      setFetchedBooking(null);
      setBookingStatusMsg('');
      setIsBookingsDropdownOpen(false);
      setBookingsList([]);
      setLoadingBookings(false);
      setBookingsError('');
      setBookingsFilter('');
    }
  }, [isOpen]);

  // Fetch sorted summary list of recent bookings from Public Booking Portal
  const loadBookingsList = async () => {
    setLoadingBookings(true);
    setBookingsError('');
    try {
      const res = await api.get('/patients/bookings', { timeout: 45000 });
      if (res.data?.STATUS !== 'SUCCESS') {
        throw new Error(res.data?.Message || 'Failed to load bookings list');
      }
      setBookingsList(Array.isArray(res.data?.bookings) ? res.data.bookings : []);
      setBookingsHighlightIdx(0);
    } catch (err) {
      setBookingsError(err.response?.data?.Message || err.message || 'Unable to load bookings list');
    } finally {
      setLoadingBookings(false);
    }
  };

  useEffect(() => {
    if (!isBookingsDropdownOpen || bookingsHighlightIdx < 0) return;
    const el = bookingRowRefs.current[bookingsHighlightIdx];
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ block: 'nearest' });
    }
  }, [bookingsHighlightIdx, isBookingsDropdownOpen]);

  const handleToggleBookingsDropdown = () => {
    const nextOpen = !isBookingsDropdownOpen;
    setIsBookingsDropdownOpen(nextOpen);
    if (nextOpen) {
      loadBookingsList();
    }
  };

  const filteredBookingsList = bookingsList.filter((b) => {
    const q = bookingsFilter.trim().toLowerCase();
    if (!q) return true;
    return (
      String(b.bookingId || '').toLowerCase().includes(q) ||
      String(b.name || '').toLowerCase().includes(q)
    );
  });

  const formatBookingTimestamp = (raw) => {
    if (!raw) return '';
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const normalizeSelectTitle = (rawTitle, gender) => {
    const raw = String(rawTitle || '').trim();
    const t = raw.toLowerCase();
    if (!raw) {
      if (String(gender || '').toLowerCase() === 'female') return 'Mrs';
      if (String(gender || '').toLowerCase() === 'transgender') return 'Other';
      return 'Mr';
    }
    if (t === 'mr') return 'Mr';
    if (t === 'mrs' || t === 'miss' || t === 'ms') return 'Mrs';
    if (t === 'master') return 'Master';
    if (t === 'b/o' || t === 'baby of' || t === 'baby of ()' || t === 'b/o (baby of)') return 'B/O';
    if (t === 'baby') return 'Baby';
    if (t === 'dr') return 'Dr';
    if (t === 'other') return 'Other';
    return raw;
  };

  // Fetch patient & booked test details from Public Booking Portal by Booking ID
  const handleFetchBooking = async (overrideBookingId) => {
    const cleanId = String(
      typeof overrideBookingId === 'string' ? overrideBookingId : bookingIdInput
    ).trim();
    if (!cleanId) {
      setError('Please enter a Booking ID from the public portal before clicking Fetch.');
      return;
    }

    if (typeof overrideBookingId === 'string') {
      setBookingIdInput(cleanId);
    }

    setFetchingBooking(true);
    setError('');
    setBookingStatusMsg('');

    try {
      const res = await api.get(`/patients/booking/${encodeURIComponent(cleanId)}`, {
        timeout: 45000,
      });
      if (res.data?.STATUS !== 'SUCCESS') {
        throw new Error(res.data?.Message || 'Failed to fetch booking details');
      }

      const bp = res.data?.patient || {};
      const resolvedBookingId = res.data?.bookingId || cleanId;
      const bookedTests = Array.isArray(res.data?.tests) ? res.data.tests : [];

      // Try matching doctor from Master Catalog if provided
      let matchedDocId = String(bp.referDr || '').trim();
      let matchedDocDisplay = String(bp.referedDr || 'Self').trim() || 'Self';
      if (doctors.length > 0 && (matchedDocId || matchedDocDisplay !== 'Self')) {
        const docMatch = doctors.find(
          (d) =>
            (matchedDocId && String(d['Doct Id'] || d.id || '').toLowerCase() === matchedDocId.toLowerCase()) ||
            (matchedDocDisplay && String(d.Name || '').toLowerCase() === matchedDocDisplay.toLowerCase())
        );
        if (docMatch) {
          matchedDocId = String(docMatch['Doct Id'] || docMatch.id || '');
          matchedDocDisplay = formatDoctorWithDegree(docMatch);
        }
      }

      // Try matching referral agent from Master Catalog if provided
      let matchedRefId = String(bp.refagent || '').trim();
      let matchedRefName = '';
      if (references.length > 0 && matchedRefId) {
        const refMatch = references.find(
          (r) =>
            String(r['Refer Id'] ?? r.id ?? r['Doct Id'] ?? '').toLowerCase() === matchedRefId.toLowerCase() ||
            String(r.Name || r.name || '').toLowerCase() === matchedRefId.toLowerCase()
        );
        if (refMatch) {
          matchedRefId = String(refMatch['Refer Id'] ?? refMatch.id ?? refMatch['Doct Id'] ?? '');
          matchedRefName = refMatch.Name || refMatch.name || '';
        }
      }

      setFormData((prev) => ({
        ...prev,
        title: bp.title ? normalizeSelectTitle(bp.title, bp.gender) : prev.title || 'Mr',
        name: bp.name || prev.name,
        mobile: bp.mobile || prev.mobile,
        regDate: bp.regDate ? getLocalDateString(bp.regDate) : prev.regDate,
        gender: bp.gender || prev.gender || 'Male',
        age: bp.age !== undefined && bp.age !== null && String(bp.age) !== '' ? String(bp.age) : prev.age,
        age_unit: bp.age_unit || prev.age_unit || 'Years',
        sampleType: bp.sampleType || prev.sampleType || 'Outside',
        referedDr: matchedDocDisplay,
        referDr: matchedDocId,
        refagent: matchedRefId,
        branch: bp.branch || prev.branch || '0',
      }));

      setDoctorSearchQuery(matchedDocDisplay === 'Self' ? 'Self / Walk-in' : (matchedDocDisplay || ''));
      if (matchedRefName) setReferralSearchQuery(matchedRefName);

      setFetchedBooking({
        bookingId: resolvedBookingId,
        tests: bookedTests,
        unmatched: res.data?.unmatched || [],
      });
      setBookingStatusMsg(
        `Booking #${resolvedBookingId} fetched — details auto-filled (${bookedTests.length} test${bookedTests.length === 1 ? '' : 's'} ready on Test Selection).`
      );
    } catch (err) {
      setFetchedBooking(null);
      setError(err.response?.data?.Message || err.message || 'Unable to fetch booking details');
    } finally {
      setFetchingBooking(false);
    }
  };

  const handleClearBooking = () => {
    setFetchedBooking(null);
    setBookingStatusMsg('');
    setBookingIdInput('');
  };

  // Handle Title Change (supports typing custom words or picking preset options) with Automatic Gender Sync
  const applyTitleValue = (newTitle) => {
    setFormData((prev) => {
      let newGender = prev.gender;
      const lower = String(newTitle || '').trim().toLowerCase();
      if (lower === 'mr' || lower === 'master') {
        newGender = 'Male';
      } else if (lower === 'mrs' || lower === 'miss' || lower === 'ms') {
        newGender = 'Female';
      } else if (lower === 'other') {
        newGender = 'Transgender';
      }
      return {
        ...prev,
        title: newTitle,
        gender: newGender,
      };
    });
  };

  const handleTitleChange = (e) => {
    applyTitleValue(e.target.value);
    setIsTitleDropdownOpen(true);
  };

  const handleSelectTitleOption = (optionValue) => {
    applyTitleValue(optionValue);
    setIsTitleDropdownOpen(false);
  };

  // Handle Box Clicking for Gender
  const handleGenderSelect = (selectedGender) => {
    setFormData((prev) => ({
      ...prev,
      gender: selectedGender,
    }));
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  // Filtered doctors based on search in Commission dropdown
  const filteredDoctors = doctors.filter((doc) => {
    if (!doctorSearchQuery.trim()) return true;
    const q = doctorSearchQuery.toLowerCase();
    const name = (doc.Name || '').toLowerCase();
    const deg = (doc.Deg || '').toLowerCase();
    const id = String(doc['Doct Id'] || '').toLowerCase();
    return name.includes(q) || deg.includes(q) || id.includes(q);
  });

  // Helper to format doctor name with degree (e.g., "Dr. Name, (Degree)")
  const formatDoctorWithDegree = (doc) => {
    if (!doc || !doc.Name || doc.Name === 'Self') return 'Self';
    const cleanName = (doc.Name || '').trim().replace(/,+$/, '').trim();
    const deg = (doc.Deg || '').trim();
    if (!deg) return cleanName;
    const formattedDeg = deg.startsWith('(') && deg.endsWith(')') ? deg : `(${deg})`;
    return `${cleanName}, ${formattedDeg}`;
  };

  // When a doctor is selected from Master Doctor dropdown
  const handleSelectCommissionDoctor = (doc) => {
    if (!doc || !doc.Name || doc['Doct Id'] === '') {
      setFormData((prev) => ({
        ...prev,
        referDr: '',
        referedDr: '',
      }));
      setDoctorSearchQuery('');
    } else if (doc['Doct Id'] === 'Self' || doc.Name === 'Self') {
      setFormData((prev) => ({
        ...prev,
        referDr: '',
        referedDr: 'Self',
      }));
      setDoctorSearchQuery('Self / Walk-in');
    } else {
      const docId = String(doc['Doct Id'] || doc.id || '');
      const fullNameWithDeg = formatDoctorWithDegree(doc);
      setFormData((prev) => ({
        ...prev,
        referDr: docId,
        referedDr: fullNameWithDeg,
      }));
      setDoctorSearchQuery(fullNameWithDeg);
    }
    setIsDoctorDropdownOpen(false);
  };

  // When user types directly into Master Doctor field (supports catalog match OR custom doctor name)
  const handleDoctorSearchChange = (e) => {
    const text = e.target.value;
    setDoctorSearchQuery(text);
    setIsDoctorDropdownOpen(true);

    const trimmed = text.trim();
    if (!trimmed) {
      setFormData((prev) => ({
        ...prev,
        referDr: '',
        referedDr: '',
      }));
      return;
    }

    const normalized = trimmed.toLowerCase();
    if (normalized === 'self' || normalized === 'self / walk-in') {
      setFormData((prev) => ({
        ...prev,
        referDr: '',
        referedDr: 'Self',
      }));
      return;
    }

    const match = doctors.find(
      (d) =>
        (d.Name && d.Name.toLowerCase() === normalized) ||
        formatDoctorWithDegree(d).toLowerCase() === normalized ||
        String(d['Doct Id'] || d.id || '').toLowerCase() === normalized
    );

    if (match) {
      const docId = String(match['Doct Id'] || match.id || '');
      const fullNameWithDeg = formatDoctorWithDegree(match);
      setFormData((prev) => ({
        ...prev,
        referDr: docId,
        referedDr: fullNameWithDeg,
      }));
    } else {
      // Custom doctor not in Master Catalog: keep referDr blank and store written name in referedDr
      setFormData((prev) => ({
        ...prev,
        referDr: '',
        referedDr: trimmed,
      }));
    }
  };

  // Find currently matched doctor (by ID) to display their degree pill
  const matchedDoctor = formData.referDr
    ? doctors.find((d) => String(d['Doct Id'] || d.id || '') === String(formData.referDr))
    : null;

  // Filtered referrals based on search
  const filteredReferrals = references.filter((ref) => {
    if (!referralSearchQuery.trim()) return true;
    const q = referralSearchQuery.toLowerCase();
    const name = (ref.Name || ref.name || '').toLowerCase();
    const contact = String(ref.contact || '').toLowerCase();
    const id = String(ref['Refer Id'] ?? ref.id ?? ref['Doct Id'] ?? '').toLowerCase();
    return name.includes(q) || contact.includes(q) || id.includes(q);
  });

  const handleSelectReferral = (ref) => {
    if (!ref || !ref.Name) {
      setFormData((prev) => ({
        ...prev,
        refagent: '',
      }));
      setReferralSearchQuery('');
    } else {
      const refName = ref.Name || ref.name || '';
      const refId = String(ref['Refer Id'] ?? ref.id ?? ref['Doct Id'] ?? '');
      setFormData((prev) => ({
        ...prev,
        refagent: refId,
      }));
      setReferralSearchQuery(refName);
    }
    setIsReferralDropdownOpen(false);
  };

  const handleReferralSearchChange = (e) => {
    const text = e.target.value;
    setReferralSearchQuery(text);
    setIsReferralDropdownOpen(true);

    if (!text.trim()) {
      setFormData((prev) => ({ ...prev, refagent: '' }));
      return;
    }

    const match = references.find(
      (r) =>
        String(r.Name || r.name || '').toLowerCase() === text.toLowerCase().trim() ||
        String(r['Refer Id'] ?? r.id ?? r['Doct Id'] ?? '').trim() === text.trim()
    );
    if (match) {
      const matchId = String(match['Refer Id'] ?? match.id ?? match['Doct Id'] ?? '');
      setFormData((prev) => ({ ...prev, refagent: matchId }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    // 0. Validate Barcode Serial (Mandatory if Manual mode is selected)
    if (barcodeMode === 'manual' && !formData.slNo.trim()) {
      setError('Please enter BarCode Serial (Required in Manual mode, or switch to Auto)');
      return;
    }

    // 1. Validate Patient Name (Cannot be empty)
    if (!formData.name || !formData.name.trim()) {
      setError('Please enter patient name (Required)');
      return;
    }

    // 2. Validate Mobile Number (Optional - validate only if provided)
    const cleanMobile = String(formData.mobile || '').replace(/\D/g, '');
    if (cleanMobile && cleanMobile.length !== 10) {
      setError('Please enter a valid 10-digit mobile number, or leave it blank');
      return;
    }

    // 3. Validate Age (Cannot be empty)
    if (!formData.age || !String(formData.age).trim()) {
      setError('Please enter patient age (Required)');
      return;
    }

    // 4. Validate Doctor (Catalog selection OR custom doctor name)
    const normalizedDocQuery = doctorSearchQuery.trim().toLowerCase();
    const typedDoctorName =
      normalizedDocQuery === 'self' || normalizedDocQuery === 'self / walk-in'
        ? 'Self'
        : doctorSearchQuery.trim();
    const hasConsultingDoctor = Boolean(
      String(formData.referDr || '').trim() ||
        String(formData.referedDr || '').trim() ||
        typedDoctorName
    );
    if (!hasConsultingDoctor) {
      setError('Please select a Master Doctor or enter a Doctor name (Required)');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const rawDate = formData.regDate;
      const cleanRegDate = getLocalDateString(rawDate || new Date());
      const rawGender = String(formData.gender || '').trim().toLowerCase();
      const cleanGender = rawGender.startsWith('m')
        ? 'Male'
        : rawGender.startsWith('f')
        ? 'Female'
        : 'Transgender';

      const cleanTitle = String(formData.title || '').trim() || 'Mr';
      const cleanReferDr = String(formData.referDr || '').trim();
      const trimmedReferedDr = String(formData.referedDr || typedDoctorName || '').trim();
      const cleanRefAgent = String(formData.refagent || '').trim();
      const cleanBranch = String(
        formData.branch !== undefined && formData.branch !== null && formData.branch !== ''
          ? formData.branch
          : '0'
      ).trim();

      const payload = {
        ...formData,
        title: cleanTitle,
        gender: cleanGender,
        mobile: cleanMobile,
        regDate: cleanRegDate,
        slNo: barcodeMode === 'manual' ? formData.slNo.trim() : '',
        referedDr: trimmedReferedDr,
        referDr: cleanReferDr,
        refagent: cleanRefAgent,
        referAgent: cleanRefAgent,
        branch: cleanBranch,
        bookingId: fetchedBooking?.bookingId || '',
        bookingTests: fetchedBooking?.tests || [],
      };

      const res = await api.post('/patients/add', payload);
      if (res.data?.STATUS === 'SUCCESS' || res.data?.StatusCode === '0000') {
        const rawPid = res.data?.patientId || res.data?.patient?.patientId;
        const pid = rawPid || res.data?.patient?.slNo || payload.slNo;
        const patientData = {
          ...(res.data?.patient || {}),
          ...payload,
          patientId: pid,
          slNo: res.data?.patient?.slNo || payload.slNo,
          barcode: res.data?.patient?.barcode || res.data?.patient?.slNo || payload.slNo,
          bookingId: res.data?.patient?.bookingId || fetchedBooking?.bookingId || null,
        };
        setActivePatient(patientData);
        if (onPatientAdded) {
          onPatientAdded(res.data);
        } else if (pid) {
          navigate(`/patients/${pid}?tab=tests`);
        }
        onClose();
      } else {
        setError(res.data?.Message || 'Failed to register patient');
      }
    } catch (err) {
      setError(err.response?.data?.Message || 'Server connection error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} maxWidth="max-w-4xl" overflow="overflow-visible">
      <div className="-mt-1">
        {/* Header matching Edit modal style */}
        <div className="flex items-center justify-between pb-3.5 mb-4 border-b border-slate-100">
          <div className="flex items-center gap-2 text-blue-600 font-bold text-base">
            <UserPlus className="w-5 h-5 stroke-[2.5]" />
            <span>Add New Patient</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            title="Cancel / Close (Esc)"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="mb-4 p-2.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {/* Online Booking Fetch Bar (Public Portal Booking ID) */}
          <div
            ref={bookingsDropdownRef}
            className={`relative p-3 bg-indigo-50/70 border border-indigo-200/80 rounded-xl space-y-2 ${
              isBookingsDropdownOpen ? 'z-50' : 'z-30'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-600 text-white text-[10px] font-extrabold uppercase tracking-wider">
                  Online Booking
                </span>
                <span className="text-xs font-bold text-slate-800">
                  Fetch Patient from Public Booking ID
                </span>
              </div>
              {fetchedBooking && (
                <button
                  type="button"
                  onClick={handleClearBooking}
                  className="text-[11px] font-bold text-rose-600 hover:underline cursor-pointer"
                >
                  Clear Booking Link
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={bookingIdInput}
                onChange={(e) => setBookingIdInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleFetchBooking();
                  }
                }}
                placeholder="Enter Booking ID from public booking portal (e.g. BK-1024)"
                className="flex-1 min-w-[220px] px-3 py-1.5 bg-white border border-indigo-300 rounded-lg text-xs font-mono font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
              />
              <button
                type="button"
                onClick={() => handleFetchBooking()}
                disabled={fetchingBooking}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white font-bold text-xs rounded-lg shadow-xs transition-all cursor-pointer disabled:opacity-50"
              >
                {fetchingBooking ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>{fetchingBooking ? 'Fetching...' : 'Fetch'}</span>
              </button>
              <button
                type="button"
                onClick={handleToggleBookingsDropdown}
                disabled={fetchingBooking}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 font-bold text-xs rounded-lg border shadow-xs transition-all cursor-pointer disabled:opacity-50 ${
                  isBookingsDropdownOpen
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white hover:bg-indigo-50 text-indigo-700 border-indigo-300'
                }`}
              >
                {loadingBookings ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <List className="w-3.5 h-3.5" />
                )}
                <span>Show Bookings</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform ${
                    isBookingsDropdownOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
            </div>

            {/* Dropdown of Recent Public Bookings (Newest First) */}
            {isBookingsDropdownOpen && (
              <div className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-indigo-200 rounded-xl shadow-2xl z-50 overflow-hidden">
                <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                      Recent Online Bookings
                    </span>
                    <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-700">
                      {filteredBookingsList.length}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 flex-1 max-w-xs">
                    <div className="relative flex-1">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        autoFocus
                        value={bookingsFilter}
                        onChange={(e) => {
                          setBookingsFilter(e.target.value);
                          setBookingsHighlightIdx(0);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'ArrowDown') {
                            e.preventDefault();
                            if (filteredBookingsList.length > 0) {
                              setBookingsHighlightIdx((prev) => (prev + 1) % filteredBookingsList.length);
                            }
                            return;
                          }
                          if (e.key === 'ArrowUp') {
                            e.preventDefault();
                            if (filteredBookingsList.length > 0) {
                              setBookingsHighlightIdx((prev) =>
                                prev <= 0 ? filteredBookingsList.length - 1 : prev - 1
                              );
                            }
                            return;
                          }
                          if (e.key === 'Escape') {
                            setIsBookingsDropdownOpen(false);
                            return;
                          }
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            const target = filteredBookingsList[bookingsHighlightIdx];
                            if (target) {
                              setIsBookingsDropdownOpen(false);
                              handleFetchBooking(target.bookingId);
                            }
                          }
                        }}
                        placeholder="Filter by ID or name (↑↓ Enter)..."
                        className="w-full pl-7 pr-2.5 py-1 bg-white border border-slate-300 rounded-md text-[11px] text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={loadBookingsList}
                      disabled={loadingBookings}
                      title="Refresh bookings list"
                      className="p-1.5 bg-white border border-slate-300 hover:bg-slate-100 rounded-md text-slate-600 cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${loadingBookings ? 'animate-spin' : ''}`} />
                    </button>
                  </div>
                </div>

                <div className="max-h-64 overflow-y-auto divide-y divide-slate-100">
                  {loadingBookings && bookingsList.length === 0 ? (
                    <div className="py-6 flex items-center justify-center gap-2 text-xs text-slate-500 font-medium">
                      <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
                      <span>Loading recent bookings from public portal...</span>
                    </div>
                  ) : bookingsError ? (
                    <div className="p-3 text-xs font-semibold text-rose-600 bg-rose-50/70 flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{bookingsError}</span>
                    </div>
                  ) : filteredBookingsList.length > 0 ? (
                    filteredBookingsList.map((b, idx) => {
                      const ageLabel =
                        b.age !== '' && b.age !== null && b.age !== undefined
                          ? `${b.age} ${b.age_unit || 'Years'}`
                          : '';
                      const timeLabel = formatBookingTimestamp(b.createdAt);
                      const isHighlighted = idx === bookingsHighlightIdx;
                      return (
                        <button
                          key={b.bookingId}
                          ref={(el) => {
                            bookingRowRefs.current[idx] = el;
                          }}
                          type="button"
                          onMouseEnter={() => setBookingsHighlightIdx(idx)}
                          onClick={() => {
                            setIsBookingsDropdownOpen(false);
                            handleFetchBooking(b.bookingId);
                          }}
                          className={`w-full text-left px-3 py-2.5 transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                            isHighlighted ? 'bg-indigo-100/90' : 'hover:bg-indigo-50/80'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="px-2 py-0.5 bg-indigo-50 border border-indigo-200 text-indigo-700 font-mono font-bold text-[11px] rounded-md shrink-0">
                              {b.bookingId}
                            </span>
                            <span className="font-bold text-slate-900 text-xs truncate">
                              {b.name || 'Unnamed Patient'}
                            </span>
                            {ageLabel && (
                              <span className="text-[11px] font-semibold text-slate-500 shrink-0">
                                • {ageLabel}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {timeLabel && (
                              <span className="text-[10px] font-mono text-slate-400">
                                {timeLabel}
                              </span>
                            )}
                            <span className="text-[11px] font-bold text-indigo-600">
                              Import →
                            </span>
                          </div>
                        </button>
                      );
                    })
                  ) : (
                    <div className="py-5 text-center text-xs text-slate-400 italic">
                      {bookingsFilter
                        ? `No bookings match "${bookingsFilter}".`
                        : 'No online bookings found.'}
                    </div>
                  )}
                </div>
              </div>
            )}

            {bookingStatusMsg && (
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 rounded-lg">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>{bookingStatusMsg}</span>
              </div>
            )}
          </div>

          {/* Row 1: BarCode Serial | Collection Date */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* 1. BarCode Serial with Auto / Manual Toggle */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
                  <Barcode className="w-3.5 h-3.5 text-slate-400" />
                  <span>BarCode Serial</span>
                </label>
                {/* Auto / Manual Toggle */}
                <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg border border-slate-200">
                  <button
                    type="button"
                    onClick={() => {
                      setBarcodeMode('auto');
                      setFormData((prev) => ({ ...prev, slNo: '' }));
                    }}
                    className={`px-2 py-0.5 text-[10px] font-bold rounded-md transition-all cursor-pointer ${
                      barcodeMode === 'auto'
                        ? 'bg-emerald-600 text-white shadow-2xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Auto
                  </button>
                  <button
                    type="button"
                    onClick={() => setBarcodeMode('manual')}
                    className={`px-2 py-0.5 text-[10px] font-bold rounded-md transition-all cursor-pointer ${
                      barcodeMode === 'manual'
                        ? 'bg-blue-600 text-white shadow-2xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Manual
                  </button>
                </div>
              </div>

              {barcodeMode === 'auto' ? (
                <div className="flex items-center justify-between px-3 py-2 bg-slate-50 border border-dashed border-slate-200 rounded-lg text-xs font-medium text-slate-400 select-none">
                  <span className="flex items-center gap-1.5 text-slate-500">
                    <Sparkles className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>Auto-Assigned</span>
                  </span>
                  <span className="text-[10px] font-mono text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                    AWS Auto
                  </span>
                </div>
              ) : (
                <div className="relative">
                  <CreditCard className="w-4 h-4 text-blue-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    name="slNo"
                    required
                    placeholder="Enter manual barcode *"
                    value={formData.slNo}
                    onChange={handleInputChange}
                    className="w-full pl-9 pr-3 py-2 bg-white border border-blue-500/80 rounded-lg text-xs font-mono font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs"
                    autoFocus
                  />
                </div>
              )}
            </div>

            {/* 2. Collection Date */}
            <div>
              <label className="text-[11px] font-semibold text-slate-500 block mb-1.5">
                Collection Date
              </label>
              <div className="relative">
                <Calendar className="w-4 h-4 text-blue-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="date"
                  name="regDate"
                  value={formData.regDate}
                  onChange={handleInputChange}
                  className="w-full pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-800 focus:outline-none focus:border-blue-600 shadow-2xs cursor-pointer"
                />
              </div>
            </div>
          </div>

          {/* Row 2: Title | Patient Name | Mobile Number */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* 3. Title (Editable Word Input + Dropdown List, Auto-changes Gender) */}
            <div className={`relative ${isTitleDropdownOpen ? 'z-40' : 'z-20'}`} ref={titleDropdownRef}>
              <label className="text-[11px] font-semibold text-slate-500 block mb-1.5">
                Title
              </label>
              <div className="relative">
                <input
                  type="text"
                  name="title"
                  placeholder="Type or select title"
                  value={formData.title}
                  onFocus={() => setIsTitleDropdownOpen(true)}
                  onClick={() => setIsTitleDropdownOpen(true)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape' || e.key === 'Tab') {
                      setIsTitleDropdownOpen(false);
                    }
                  }}
                  onChange={handleTitleChange}
                  className="w-full pl-3 pr-8 py-2 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 shadow-2xs"
                />
                <button
                  type="button"
                  tabIndex={-1}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setIsTitleDropdownOpen((prev) => !prev);
                  }}
                  aria-label="Toggle title options"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isTitleDropdownOpen ? 'rotate-180' : ''}`} />
                </button>

                {isTitleDropdownOpen && (
                  <div className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-slate-300 rounded-lg shadow-2xl z-50 max-h-52 overflow-y-auto divide-y divide-slate-100">
                    {TITLE_OPTIONS.map((opt) => {
                      const isSelected = String(formData.title || '').trim().toLowerCase() === opt.value.toLowerCase();
                      return (
                        <div
                          key={opt.value}
                          onMouseDown={(e) => {
                            e.preventDefault();
                            handleSelectTitleOption(opt.value);
                          }}
                          className={`px-3 py-2 cursor-pointer text-xs flex items-center justify-between transition-colors ${
                            isSelected
                              ? 'bg-blue-50 text-blue-800 font-bold'
                              : 'text-slate-800 hover:bg-blue-50 font-medium'
                          }`}
                        >
                          <span>{opt.label}</span>
                          {opt.value !== opt.label && (
                            <span className="text-[10px] font-mono text-slate-400">{opt.value}</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* 4. Patient Name (Required) */}
            <div>
              <label className="text-[11px] font-semibold text-slate-500 block mb-1.5">
                Patient Name <span className="text-rose-500 font-bold">*</span>
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-blue-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  name="name"
                  placeholder="Full name"
                  value={formData.name}
                  onChange={handleInputChange}
                  required
                  className="w-full pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 shadow-2xs"
                />
              </div>
            </div>

            {/* 5. Mobile Number (Optional) */}
            <div>
              <label className="text-[11px] font-semibold text-slate-500 block mb-1.5">
                Mobile Number
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-blue-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="tel"
                  name="mobile"
                  placeholder="10-digit number (Optional)"
                  maxLength={10}
                  value={formData.mobile}
                  onChange={handleInputChange}
                  className="w-full pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 shadow-2xs"
                />
              </div>
            </div>
          </div>

          {/* Row 3: Age & Unit | Gender | Master Doctor (Required) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* 6. Age (Required) */}
            <div>
              <label className="text-[11px] font-semibold text-slate-500 block mb-1.5">
                Age <span className="text-rose-500 font-bold">*</span>
              </label>
              <div className="flex gap-2">
                <input
                  type="number"
                  name="age"
                  placeholder="Age"
                  min="0"
                  max="120"
                  required
                  value={formData.age}
                  onChange={handleInputChange}
                  className="w-1/2 px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 shadow-2xs"
                />
                <select
                  name="age_unit"
                  value={formData.age_unit}
                  onChange={handleInputChange}
                  className="w-1/2 px-2.5 py-2 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-800 focus:outline-none focus:border-blue-600 shadow-2xs cursor-pointer"
                >
                  <option value="Years">Years</option>
                  <option value="Months">Months</option>
                  <option value="Days">Days</option>
                </select>
              </div>
            </div>

            {/* 7. Gender (Segmented Clickable Boxes) */}
            <div>
              <label className="text-[11px] font-semibold text-slate-500 block mb-1.5">
                Gender
              </label>
              <div className="flex rounded-lg border border-slate-300 overflow-hidden divide-x divide-slate-300 shadow-2xs">
                {['Male', 'Female', 'Transgender'].map((g) => {
                  const isSelected = formData.gender.toLowerCase() === g.toLowerCase();
                  return (
                    <button
                      key={g}
                      type="button"
                      onClick={() => handleGenderSelect(g)}
                      className={`flex-1 py-2 px-1 text-center font-bold text-xs transition-colors cursor-pointer select-none ${
                        isSelected
                          ? g === 'Male'
                            ? 'bg-blue-600 text-white shadow-inner'
                            : g === 'Female'
                            ? 'bg-rose-600 text-white shadow-inner'
                            : 'bg-purple-600 text-white shadow-inner'
                          : 'bg-white text-slate-700 hover:bg-slate-50 font-semibold'
                      }`}
                    >
                      {g}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 8. Master Doctor (Required - Searchable Catalog OR Custom Doctor Name) */}
            <div className={`relative ${isDoctorDropdownOpen ? 'z-40' : 'z-20'}`} ref={doctorDropdownRef}>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-[11px] font-semibold text-slate-500 block">
                  Master Doctor <span className="text-rose-500 font-bold">*</span>
                </label>
                {matchedDoctor?.Deg ? (
                  <span className="text-[10px] text-blue-700 font-bold bg-blue-50 border border-blue-200 px-1.5 py-0.2 rounded-md">
                    {matchedDoctor.Deg}
                  </span>
                ) : doctorSearchQuery.trim() && !formData.referDr && !['self', 'self / walk-in'].includes(doctorSearchQuery.trim().toLowerCase()) ? (
                  <span className="text-[10px] text-amber-700 font-semibold bg-amber-50 border border-amber-200 px-1.5 py-0.2 rounded-md">
                    Custom Name
                  </span>
                ) : null}
              </div>
              <div className="relative">
                <input
                  type="text"
                  required
                  placeholder="Select master doctor or type custom name..."
                  value={doctorSearchQuery}
                  onFocus={() => setIsDoctorDropdownOpen(true)}
                  onClick={() => setIsDoctorDropdownOpen(true)}
                  onChange={handleDoctorSearchChange}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 shadow-2xs"
                />

                {/* Autocomplete Dropdown List - Opens directly below input */}
                {isDoctorDropdownOpen && (
                  <div className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-slate-300 rounded-lg shadow-2xl z-50 max-h-56 overflow-y-auto divide-y divide-slate-100">
                    <div className="px-3 py-1.5 bg-slate-50 text-[10px] font-bold text-slate-500 uppercase tracking-wider sticky top-0 border-b border-slate-200">
                      Select Master Doctor
                    </div>
                    <div
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleSelectCommissionDoctor({ 'Doct Id': '', Name: '' });
                      }}
                      className="px-3 py-2 hover:bg-rose-50 text-rose-600 cursor-pointer text-xs font-semibold flex justify-between items-center"
                    >
                      <span>None / Blank</span>
                      <span className="text-[10px] font-mono italic">Blank</span>
                    </div>
                    <div
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleSelectCommissionDoctor({ 'Doct Id': 'Self', Name: 'Self' });
                      }}
                      className="px-3 py-2 hover:bg-blue-50 cursor-pointer text-xs font-semibold text-slate-700 flex justify-between items-center"
                    >
                      <span>Self / Walk-in</span>
                      <span className="text-[10px] text-slate-400 font-mono italic">Walk-in</span>
                    </div>

                    {filteredDoctors.length > 0 ? (
                      filteredDoctors.map((doc, idx) => (
                        <div
                          key={doc['Doct Id'] || idx}
                          onMouseDown={(e) => {
                            e.preventDefault();
                            handleSelectCommissionDoctor(doc);
                          }}
                          className="px-3 py-2 hover:bg-blue-50 cursor-pointer text-xs text-slate-800 flex justify-between items-center transition-colors"
                        >
                          <div>
                            <span className="font-bold">{doc.Name}</span>
                            {doc.Deg && (
                              <span className="text-[11px] text-blue-700 font-semibold ml-1.5 bg-blue-50 border border-blue-200 px-1.5 py-0.2 rounded-md">
                                {doc.Deg}
                              </span>
                            )}
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="p-3 text-center text-amber-700 bg-amber-50/50 text-xs font-medium">
                        {doctorSearchQuery.trim()
                          ? `Not in Master Catalog — "${doctorSearchQuery.trim()}" will be submitted as written.`
                          : 'No matching doctor found'}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Row 4: Referral Partner | Collection Center */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

            {/* 10. Referral Partner (Master Catalog) */}
            <div className={`relative ${isReferralDropdownOpen ? 'z-40' : 'z-20'}`} ref={referralDropdownRef}>
              <label className="text-[11px] font-semibold text-slate-500 block mb-1.5">
                Referral Partner
              </label>
              <div className="relative">
                <input
                  type="text"
                  placeholder="Search referral partner by name, contact or ID..."
                  value={referralSearchQuery}
                  onFocus={() => setIsReferralDropdownOpen(true)}
                  onClick={() => setIsReferralDropdownOpen(true)}
                  onChange={handleReferralSearchChange}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 shadow-2xs"
                />

                {/* Referral Dropdown List - Opens directly below input */}
                {isReferralDropdownOpen && (
                  <div className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-slate-300 rounded-lg shadow-2xl z-50 max-h-56 overflow-y-auto divide-y divide-slate-100">
                    <div className="px-3 py-1.5 bg-slate-50 text-[10px] font-bold text-slate-500 uppercase tracking-wider sticky top-0 border-b border-slate-200 flex items-center justify-between">
                      <span>Select Referral Partner</span>
                      <span className="font-mono text-[9px] text-slate-400">{filteredReferrals.length} in Catalog</span>
                    </div>

                    <div
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleSelectReferral(null);
                      }}
                      className="px-3 py-2 hover:bg-rose-50 text-rose-600 cursor-pointer text-xs font-semibold flex justify-between items-center"
                    >
                      <span>None / Direct (No Partner - Blank)</span>
                      <span className="text-[10px] font-mono italic">Blank</span>
                    </div>

                    {filteredReferrals.length > 0 ? (
                      filteredReferrals.map((ref, idx) => {
                        const refId = String(ref.id ?? ref['Doct Id'] ?? ref['Refer Id'] ?? idx + 1);
                        const isSelected = String(formData.refagent) === refId;
                        return (
                          <div
                            key={refId}
                            onMouseDown={(e) => {
                              e.preventDefault();
                              handleSelectReferral(ref);
                            }}
                            className={`px-3 py-2 hover:bg-blue-50 cursor-pointer text-xs flex justify-between items-center transition-colors ${
                              isSelected ? 'bg-blue-50/80 font-bold text-blue-900' : 'text-slate-800'
                            }`}
                          >
                            <div>
                              <div className="font-bold">{ref.Name || ref.name}</div>
                              {ref.Address && (
                                <div className="text-[10px] text-slate-400 truncate max-w-xs">
                                  {ref.Address}
                                </div>
                              )}
                            </div>
                            <div className="text-right shrink-0">
                              <span className="text-[10px] font-mono font-bold bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200 text-indigo-700">
                                Partner #{refId}
                              </span>
                              {ref.Contact && (
                                <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                                  {ref.Contact}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })
                    ) : (
                      <div className="p-3 text-center text-slate-400 italic text-xs">
                        No referral partners found matching "{referralSearchQuery}".
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* 11. Collection Center (Master Catalog Branches) */}
            <div>
              <label className="text-[11px] font-semibold text-slate-500 block mb-1.5">
                Collection Center (Master Catalog)
              </label>
              <select
                name="branch"
                value={formData.branch}
                onChange={handleInputChange}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-800 focus:outline-none focus:border-blue-600 shadow-2xs cursor-pointer"
              >
                {!branches.some((b) => String(b.branchId ?? b['Branch Id'] ?? b.id) === '0') && (
                  <option value="0">Main Lab (Central)</option>
                )}
                {branches.map((b) => {
                  const bId = String(b.branchId ?? b['Branch Id'] ?? b.id ?? '');
                  return (
                    <option key={bId} value={bId}>
                      {b.name || b.Name || `Branch ${bId}`}
                    </option>
                  );
                })}
              </select>
            </div>
          </div>

          {/* Bottom Action Footer with Sample Type Toggle (left) & Cancel / Submit (right) */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 mt-2 border-t border-slate-100">
            <div className="flex items-center gap-2.5 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg">
              <span className="text-[11px] font-semibold text-slate-500 select-none">
                Sample Type:
              </span>
              <button
                type="button"
                onClick={() =>
                  setFormData((prev) => ({
                    ...prev,
                    sampleType: prev.sampleType === 'Outside' ? 'Inside' : 'Outside',
                  }))
                }
                className={`relative inline-flex h-5 w-10 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  formData.sampleType === 'Outside' ? 'bg-blue-600' : 'bg-slate-300'
                }`}
                role="switch"
                aria-checked={formData.sampleType === 'Outside'}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                    formData.sampleType === 'Outside' ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
              <span className="text-xs font-semibold text-slate-700 select-none">
                Outside Sample
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 border border-slate-300 hover:bg-slate-100 active:scale-95 text-slate-700 font-semibold rounded-lg text-xs transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex items-center gap-2 px-6 py-2.5 bg-[#0b172a] hover:bg-slate-800 active:scale-95 text-white font-bold rounded-lg text-xs shadow-md transition-all cursor-pointer disabled:opacity-50"
              >
                {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                <span>Add Patient</span>
                <ChevronRight className="w-4 h-4 stroke-[2.5]" />
              </button>
            </div>
          </div>
        </form>
      </div>
    </Modal>
  );
}