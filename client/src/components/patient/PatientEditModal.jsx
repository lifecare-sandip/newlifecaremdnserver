import React, { useState, useEffect, useRef } from 'react';
import Modal from '../common/Modal.jsx';
import api from '../../services/api.js';
import { useMaster } from '../../context/context.master.jsx';
import {
  UserCheck,
  Phone,
  Calendar,
  CreditCard,
  User,
  ChevronRight,
  ChevronDown,
  Loader2,
  X,
} from 'lucide-react';
import { getLocalDateString } from '../../utils/dateUtils.js';

export default function PatientEditModal({ isOpen, onClose, patient, onPatientUpdated }) {
  const { doctors = [], branches = [], references = [] } = useMaster();

  const [formData, setFormData] = useState({
    patientId: '',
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
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  // Initialize form when modal opens or patient prop updates
  useEffect(() => {
    if (isOpen && patient) {
      const pid = patient.patientId || patient.slNo || patient.id || '';
      const rawGender = String(patient.gender || '').trim();
      const isMale = rawGender.toLowerCase().startsWith('m');
      const isFemale = rawGender.toLowerCase().startsWith('f');
      const isTrans = rawGender.toLowerCase().startsWith('t') || rawGender.toLowerCase().startsWith('o');
      const resolvedGender = isMale ? 'Male' : isFemale ? 'Female' : isTrans ? 'Transgender' : 'Male';

      // Clean age string to separate number and unit (e.g., "25 Years")
      let initialAge = String(patient.age || '').trim();
      let initialAgeUnit = patient.age_unit || 'Years';
      if (initialAge.toLowerCase().includes('year')) {
        initialAge = initialAge.replace(/years?/i, '').trim();
        initialAgeUnit = 'Years';
      } else if (initialAge.toLowerCase().includes('month')) {
        initialAge = initialAge.replace(/months?/i, '').trim();
        initialAgeUnit = 'Months';
      } else if (initialAge.toLowerCase().includes('day')) {
        initialAge = initialAge.replace(/days?/i, '').trim();
        initialAgeUnit = 'Days';
      }

      const initialTitle =
        patient.title ||
        (resolvedGender === 'Female' ? 'Mrs' : 'Mr');

      const initialReferedDr = patient.referedDr || '';
      const initialReferDr =
        patient.referDr && String(patient.referDr).toLowerCase() !== 'self'
          ? String(patient.referDr)
          : '';

      const initialBranch = String(
        patient.branch !== undefined && patient.branch !== null && String(patient.branch).trim() !== ''
          ? patient.branch
          : '0'
      );

      const initialRefagent = String(patient.referAgent || patient.refagent || '');

      const rawDate = patient.regDate || patient.collectionDate;
      const initialRegDate = getLocalDateString(rawDate || new Date());

      setFormData({
        patientId: pid,
        slNo: patient.slNo || '',
        title: initialTitle,
        name: patient.name || '',
        mobile: patient.mobile || patient.phone || '',
        regDate: initialRegDate,
        gender: resolvedGender,
        age: initialAge,
        age_unit: initialAgeUnit,
        sampleType: patient.sampleType || 'Inside',
        referedDr: initialReferedDr,
        referDr: initialReferDr,
        refagent: initialRefagent,
        branch: initialBranch,
      });

      // Initialize Doctor search query (supports catalog ID, Self, OR custom text)
      const matchDoc = initialReferDr
        ? doctors.find(
            (d) =>
              String(d['Doct Id'] || d.id || '').toLowerCase() === String(initialReferDr).toLowerCase()
          )
        : null;

      if (matchDoc) {
        setDoctorSearchQuery(formatDoctorWithDegree(matchDoc));
      } else if (
        initialReferDr.toLowerCase() === 'self' ||
        (!initialReferDr && initialReferedDr.trim().toLowerCase() === 'self')
      ) {
        setDoctorSearchQuery('Self / Walk-in');
      } else if (initialReferedDr.trim()) {
        setDoctorSearchQuery(initialReferedDr.trim());
      } else if (initialReferDr) {
        setDoctorSearchQuery(initialReferDr);
      } else {
        setDoctorSearchQuery('');
      }

      // Initialize Referral agent search query from master catalog
      const matchRef = references.find(
        (r) => String(r.id ?? r['Doct Id'] ?? r['Refer Id'] ?? '').toLowerCase() === String(initialRefagent).toLowerCase()
      );
      setReferralSearchQuery(matchRef ? (matchRef.Name || matchRef.name || '') : '');

      setIsTitleDropdownOpen(false);
      setIsDoctorDropdownOpen(false);
      setIsReferralDropdownOpen(false);
      setError('');
    }
  }, [isOpen, patient, doctors, references]);

  // Handle Title Change (supports typing custom words or picking preset options) with Automatic Gender Sync
  const applyTitleValue = (newTitle) => {
    setFormData((prev) => {
      let newGender = prev.gender;
      const lower = String(newTitle || '').trim().toLowerCase();
      if (['mr', 'master'].includes(lower)) {
        newGender = 'Male';
      } else if (['mrs', 'miss', 'ms'].includes(lower)) {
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

    try {
      setLoading(true);
      setError('');
      const rawDate = formData.regDate;
      const cleanRegDate = getLocalDateString(rawDate || new Date());
      const cleanAge = String(formData.age || '30').replace(/\D/g, '') || '30';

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
        patientId: formData.patientId || patient.patientId || patient.slNo,
        slNo: formData.slNo.trim() || patient.slNo || '',
        gender: cleanGender,
        mobile: cleanMobile,
        regDate: cleanRegDate,
        age: cleanAge,
        referedDr: trimmedReferedDr,
        referDr: cleanReferDr,
        refagent: cleanRefAgent,
        referAgent: cleanRefAgent,
        branch: cleanBranch,
      };

      const res = await api.post('/patients/update', payload);
      if (res.data?.STATUS === 'SUCCESS' || res.data?.StatusCode === '0000') {
        if (onPatientUpdated) onPatientUpdated(res.data);
        onClose();
      } else {
        setError(res.data?.Message || 'Failed to update patient details');
      }
    } catch (err) {
      setError(err.response?.data?.Message || 'Server connection error');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen || !patient) return null;

  return (
    <Modal isOpen={isOpen} onClose={onClose} maxWidth="max-w-4xl" overflow="overflow-visible">
      <div className="-mt-1">
        {/* Header with Title and PID Badge matching Add Patient modal style */}
        <div className="flex items-center justify-between pb-3.5 mb-4 border-b border-slate-100">
          <div className="flex items-center gap-2 text-blue-600 font-bold text-base">
            <UserCheck className="w-5 h-5 stroke-[2.5]" />
            <span>Edit Patient Details</span>
            {(formData.slNo || patient.slNo) && (
              <span className="text-xs font-mono font-bold text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-md ml-1">
                Barcode: {formData.slNo || patient.slNo || '-'}
              </span>
            )}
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
          <div className="mb-4 p-2.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg font-semibold">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {/* Row 1: BarCode Serial | Collection Date */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* 1. BarCode Serial */}
            <div>
              <label className="text-[11px] font-semibold text-slate-500 block mb-1.5">
                BarCode Serial
              </label>
              <div className="relative">
                <CreditCard className="w-4 h-4 text-emerald-600 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  name="slNo"
                  placeholder="Barcode Serial"
                  value={formData.slNo}
                  onChange={handleInputChange}
                  className="w-full pl-9 pr-3 py-2 bg-white border border-emerald-500/80 rounded-lg text-xs font-mono font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-emerald-500 shadow-2xs"
                />
              </div>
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
            {/* 6. Age */}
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

                {/* Autocomplete Dropdown List - Anchored directly below input */}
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
                          className="px-3 py-2 hover:bg-blue-50 cursor-pointer text-xs text-slate-800 flex justify-between items-center"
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

            {/* 11. Referral Partner (Master Catalog) */}
            <div className={`relative ${isReferralDropdownOpen ? 'z-40' : 'z-20'}`} ref={referralDropdownRef}>
              <label className="text-[11px] font-semibold text-slate-500 block mb-1.5">
                Referral Partner
              </label>
              <div className="relative">
                <input
                  type="text"
                  placeholder="Search referral partner by name, contact or ID (optional)..."
                  value={referralSearchQuery}
                  onFocus={() => setIsReferralDropdownOpen(true)}
                  onClick={() => setIsReferralDropdownOpen(true)}
                  onChange={handleReferralSearchChange}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 shadow-2xs"
                />

                {/* Referral Dropdown List - Anchored directly below input */}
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

            {/* 12. Collection Center (Master Catalog Branches) */}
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

          {/* Bottom Action Footer with Sample Type Toggle (left) & Cancel / Update (right) */}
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
                <span>Update Patient</span>
                <ChevronRight className="w-4 h-4 stroke-[2.5]" />
              </button>
            </div>
          </div>
        </form>
      </div>
    </Modal>
  );
}
