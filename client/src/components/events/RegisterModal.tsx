import React, { useState } from 'react';
import { Modal } from '../common/Modal';
import { CosmosEvent, EventRegistration } from '../../types';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { QRCodeView } from '../common/QRCodeView';
import { CheckCircle2, AlertCircle, Copy, Check, Calendar, MapPin, Users, ExternalLink, Upload, ShieldCheck, Clock } from 'lucide-react';
import { UPLOAD_LIMITS, validateFileSize } from '../../utils/uploadLimits';

interface RegisterModalProps {
  event: CosmosEvent | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

interface PaymentPayload {
  id: string;
  amount_paise: number;
  amount_in_rupees: string;
  target_upi_id: string;
  coordinator_name: string;
  transaction_note: string;
  upi_uri: string;
  payment_status: string;
  transaction_ref?: string;
}

export const RegisterModal: React.FC<RegisterModalProps> = ({
  event,
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { user } = useAuth();

  const [name, setName] = useState(user?.full_name || '');
  const [usn, setUsn] = useState(user?.usn || '');
  const [email, setEmail] = useState(user?.email || '');
  const [department, setDepartment] = useState(user?.department || 'CSE');
  const [semester, setSemester] = useState<number>(user?.semester || 6);
  const [section, setSection] = useState(user?.section || 'A');
  const [phone, setPhone] = useState(user?.phone || '');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedReg, setConfirmedReg] = useState<EventRegistration | null>(null);
  const [paymentInfo, setPaymentInfo] = useState<PaymentPayload | null>(null);
  
  // UTR & Proof Submission state
  const [utrNumber, setUtrNumber] = useState('');
  const [proofImageBase64, setProofImageBase64] = useState<string>('');
  const [proofFileName, setProofFileName] = useState<string>('');
  const [submittingProof, setSubmittingProof] = useState(false);
  const [proofSuccessMessage, setProofSuccessMessage] = useState<string | null>(null);

  const [copied, setCopied] = useState(false);
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [copiedNote, setCopiedNote] = useState(false);

  if (!event) return null;

  const isPaidEvent = Boolean(event.is_paid && event.fee_amount && event.fee_amount > 0);
  const feeInRupees = event.fee_amount ? (event.fee_amount / 100).toFixed(2) : '0.00';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await api.registerForEvent(event.id, {
        student_name: name,
        usn: usn.trim().toUpperCase(),
        email: email.trim(),
        department,
        semester: Number(semester),
        section: section.trim().toUpperCase(),
        phone: phone.trim(),
      });

      setConfirmedReg(res.registration);
      if (res.payment) {
        setPaymentInfo(res.payment);
        if (res.payment.transaction_ref) {
          setUtrNumber(res.payment.transaction_ref);
        }
      }

      if (onSuccess) onSuccess();
    } catch (err: any) {
      setError(err.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setError('Please upload an image file (PNG, JPG, or WEBP).');
      return;
    }

    // Limit proof image using centralized upload limit (5 MB)
    const validation = validateFileSize(file, 'PAYMENT_PROOF');
    if (!validation.valid) {
      setError(validation.error || 'File size exceeds limit.');
      return;
    }

    setProofFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      setProofImageBase64(reader.result as string);
      setError(null);
    };
    reader.onerror = () => {
      setError('Failed to read selected image file.');
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitProof = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmedReg || !paymentInfo) return;

    const cleanUtr = utrNumber.trim();
    if (!/^[0-9]{12}$/.test(cleanUtr)) {
      setError('Transaction Reference (UTR) must be exactly 12 numeric digits.');
      return;
    }

    setError(null);
    setSubmittingProof(true);

    try {
      const res = await api.submitPaymentProof(event.id, {
        registration_id: confirmedReg.id,
        transaction_ref: cleanUtr,
        proof_image: proofImageBase64 || undefined,
      });

      setPaymentInfo(prev => prev ? { ...prev, payment_status: 'UNDER_REVIEW', transaction_ref: cleanUtr } : null);
      setProofSuccessMessage('Payment proof & 12-digit UTR submitted successfully! The coordinator will verify and confirm your admission.');
      if (onSuccess) onSuccess();
    } catch (err: any) {
      setError(err.message || 'Failed to submit payment details.');
    } finally {
      setSubmittingProof(false);
    }
  };

  const copyRefCode = () => {
    if (confirmedReg?.registration_ref) {
      navigator.clipboard.writeText(confirmedReg.registration_ref);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const copyUpiId = () => {
    if (paymentInfo?.target_upi_id) {
      navigator.clipboard.writeText(paymentInfo.target_upi_id);
      setCopiedUpi(true);
      setTimeout(() => setCopiedUpi(false), 2000);
    }
  };

  const copyNote = () => {
    if (paymentInfo?.transaction_note) {
      navigator.clipboard.writeText(paymentInfo.transaction_note);
      setCopiedNote(true);
      setTimeout(() => setCopiedNote(false), 2000);
    }
  };

  const handleClose = () => {
    setConfirmedReg(null);
    setPaymentInfo(null);
    setError(null);
    setProofSuccessMessage(null);
    setUtrNumber('');
    setProofImageBase64('');
    setProofFileName('');
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={
        confirmedReg && paymentInfo
          ? `Event Fee Settlement: ₹${paymentInfo.amount_in_rupees}`
          : confirmedReg
          ? 'Admission Pass Confirmed'
          : `Enrolment: ${event.title}`
      }
    >
      {/* CASE 1: PAID EVENT PAYMENT & UTR SUBMISSION WORKBENCH */}
      {confirmedReg && paymentInfo ? (
        <div className="py-2 space-y-6 animate-fadeIn text-left">
          {/* Header Summary */}
          <div className="p-4 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 flex items-start justify-between">
            <div>
              <span className="text-[10px] uppercase font-mono tracking-widest text-olive dark:text-sage font-bold block">
                COSMOS Verified Enrollment
              </span>
              <h4 className="font-serif text-xl font-bold text-charcoal dark:text-cream mt-0.5">
                {event.title}
              </h4>
              <p className="text-xs text-charcoal-muted dark:text-cream-muted font-mono mt-1">
                Ref Docket: <span className="font-bold text-charcoal dark:text-cream">{confirmedReg.registration_ref}</span>
              </p>
            </div>
            <div className="text-right">
              <span className="text-[10px] font-mono uppercase tracking-wider text-charcoal-subtle dark:text-cream-subtle block">Fee Due</span>
              <span className="font-serif text-2xl font-bold text-olive dark:text-sage">
                ₹{paymentInfo.amount_in_rupees}
              </span>
            </div>
          </div>

          {/* Status Banner */}
          {paymentInfo.payment_status === 'CONFIRMED' ? (
            <div className="p-4 bg-olive/10 border border-olive/30 text-olive dark:text-sage flex items-center gap-3">
              <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
              <div>
                <p className="font-bold text-xs uppercase tracking-wider">Payment Verified & Seat Confirmed</p>
                <p className="text-xs mt-0.5">Your fee of ₹{paymentInfo.amount_in_rupees} has been approved by the coordinator.</p>
              </div>
            </div>
          ) : paymentInfo.payment_status === 'UNDER_REVIEW' ? (
            <div className="p-4 bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-400 flex items-center gap-3">
              <Clock className="w-5 h-5 flex-shrink-0 animate-spin" />
              <div>
                <p className="font-bold text-xs uppercase tracking-wider font-mono">UTR Verification Under Review</p>
                <p className="text-xs mt-0.5 font-mono">
                  UTR: <span className="font-bold text-charcoal dark:text-cream">{paymentInfo.transaction_ref}</span>. The event coordinator will verify and confirm your admission.
                </p>
              </div>
            </div>
          ) : (
            <div className="p-4 bg-canvas-subtle dark:bg-obsidian-subtle border border-olive/20 flex items-center gap-3">
              <ShieldCheck className="w-5 h-5 text-olive dark:text-sage flex-shrink-0" />
              <p className="text-xs font-mono text-charcoal-muted dark:text-cream-muted">
                Scan the dynamic UPI QR Code or tap the UPI payment link below. After completing payment in your UPI app, submit the 12-digit UTR number for manual coordinator reconciliation.
              </p>
            </div>
          )}

          {error && (
            <div className="p-3 bg-red-950/20 border border-red-500/30 text-red-700 dark:text-red-400 text-xs font-mono flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {proofSuccessMessage && (
            <div className="p-3 bg-olive/10 border border-olive/30 text-olive dark:text-sage text-xs font-mono flex items-center gap-2">
              <Check className="w-4 h-4 flex-shrink-0" />
              <span>{proofSuccessMessage}</span>
            </div>
          )}

          {/* Step 1: Scan / Pay with UPI */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 border border-charcoal/15 dark:border-cream/15 p-4 bg-canvas-subtle dark:bg-obsidian-subtle">
            {/* Dynamic QR */}
            <div className="flex flex-col items-center justify-center p-3 text-center border-r md:border-r border-charcoal/10 dark:border-cream/10">
              <span className="text-[10px] font-mono uppercase tracking-widest text-charcoal-subtle dark:text-cream-subtle mb-2 font-bold">
                Scan with Any UPI App
              </span>
              <QRCodeView value={paymentInfo.upi_uri} size={150} />
              <span className="text-[9px] font-mono text-charcoal-subtle dark:text-cream-subtle mt-2">
                Google Pay • PhonePe • Paytm • BHIM
              </span>
            </div>

            {/* UPI Details & Mobile Intent Link */}
            <div className="space-y-3 text-xs font-mono flex flex-col justify-between">
              <div>
                <span className="text-charcoal-subtle dark:text-cream-subtle text-[10px] uppercase block">Coordinator UPI ID (VPA):</span>
                <div className="flex items-center justify-between bg-canvas dark:bg-obsidian p-2 border border-charcoal/10 dark:border-cream/10 mt-1">
                  <span className="font-bold text-charcoal dark:text-cream truncate">{paymentInfo.target_upi_id}</span>
                  <button onClick={copyUpiId} className="text-olive dark:text-sage hover:underline flex items-center gap-1 text-[10px]">
                    {copiedUpi ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedUpi ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              </div>

              <div>
                <span className="text-charcoal-subtle dark:text-cream-subtle text-[10px] uppercase block">Beneficiary Name:</span>
                <p className="font-bold text-charcoal dark:text-cream">{paymentInfo.coordinator_name || 'COSMOS Event Coordinator'}</p>
              </div>

              <div>
                <span className="text-charcoal-subtle dark:text-cream-subtle text-[10px] uppercase block">Transaction Note:</span>
                <div className="flex items-center justify-between bg-canvas dark:bg-obsidian p-2 border border-charcoal/10 dark:border-cream/10 mt-1">
                  <span className="text-charcoal dark:text-cream font-mono truncate">{paymentInfo.transaction_note}</span>
                  <button onClick={copyNote} className="text-olive dark:text-sage hover:underline flex items-center gap-1 text-[10px]">
                    {copiedNote ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedNote ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              </div>

              <a
                href={paymentInfo.upi_uri}
                className="btn-editorial-solid flex items-center justify-center gap-2 text-center text-xs py-2 w-full mt-2"
              >
                <span>Pay via UPI App</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          {/* Step 2: 12-Digit UTR Submission Form */}
          {paymentInfo.payment_status !== 'CONFIRMED' && (
            <form onSubmit={handleSubmitProof} className="border border-charcoal/15 dark:border-cream/15 p-4 bg-canvas-subtle dark:bg-obsidian-subtle space-y-3">
              <div className="flex items-center justify-between border-b editorial-rule pb-2">
                <span className="text-xs font-mono uppercase tracking-wider text-charcoal dark:text-cream font-bold">
                  Submit 12-Digit UTR for Reconciliation
                </span>
                <span className="text-[10px] font-mono text-olive dark:text-sage">Required for Admission</span>
              </div>

              <div>
                <label className="block text-[10px] font-mono uppercase tracking-wider text-charcoal dark:text-cream mb-1">
                  12-Digit UTR / Transaction Reference Number *
                </label>
                <input
                  type="text"
                  required
                  maxLength={12}
                  pattern="[0-9]{12}"
                  value={utrNumber}
                  onChange={(e) => setUtrNumber(e.target.value.replace(/\D/g, '').slice(0, 12))}
                  placeholder="e.g. 432109876543"
                  className="w-full px-3 py-2 bg-canvas dark:bg-obsidian border border-charcoal/15 dark:border-cream/15 text-charcoal dark:text-cream text-sm font-mono tracking-widest focus:border-olive dark:focus:border-sage focus:outline-none"
                />
                <span className="text-[10px] font-mono text-charcoal-subtle dark:text-cream-subtle mt-0.5 block">
                  Find this 12-digit numeric reference in your GPay / PhonePe / Paytm payment receipt details.
                </span>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[10px] font-mono uppercase tracking-wider text-charcoal dark:text-cream">
                    Payment Screenshot Receipt (Optional Proof)
                  </label>
                  <span className="text-[9px] font-mono text-charcoal-subtle dark:text-cream-subtle">
                    Max 5 MB • PNG, JPG, WebP
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <label className="cursor-pointer flex items-center gap-2 px-3 py-2 bg-canvas dark:bg-obsidian border border-charcoal/15 dark:border-cream/15 text-charcoal dark:text-cream text-xs font-mono hover:border-olive dark:hover:border-sage">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{proofFileName ? 'Replace Screenshot' : 'Upload Receipt Screenshot'}</span>
                    <input
                      type="file"
                      accept={UPLOAD_LIMITS.PAYMENT_PROOF.accept}
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>
                  {proofFileName && (
                    <span className="text-xs font-mono text-olive dark:text-sage truncate">
                      ✓ {proofFileName}
                    </span>
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={submittingProof || utrNumber.length !== 12}
                className="w-full btn-editorial-solid text-xs py-2 disabled:opacity-50"
              >
                {submittingProof ? 'Submitting to Coordinator Desk...' : 'Submit 12-Digit UTR for Verification'}
              </button>
            </form>
          )}

          <div className="pt-2">
            <button
              onClick={handleClose}
              className="w-full py-2 border border-charcoal/20 dark:border-cream/20 text-xs font-mono uppercase tracking-wider text-charcoal dark:text-cream hover:bg-charcoal/5 dark:hover:bg-cream/5"
            >
              Done & Close Window
            </button>
          </div>
        </div>
      ) : confirmedReg ? (
        /* CASE 2: FREE EVENT DIRECT CONFIRMATION */
        <div className="text-center py-4 space-y-6 animate-fadeIn">
          <div className="w-14 h-14 bg-olive text-canvas dark:bg-sage dark:text-obsidian flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-8 h-8" />
          </div>

          <div>
            <span className="text-[10px] uppercase font-mono tracking-widest text-olive dark:text-sage font-bold block">
              COSMOS Assembly Pass Issued
            </span>
            <h4 className="font-serif text-2xl font-bold text-charcoal dark:text-cream mt-1">
              Admission Registered
            </h4>
            <p className="text-xs text-charcoal-muted dark:text-cream-muted mt-1 font-sans">
              You are officially registered for <span className="font-semibold text-charcoal dark:text-cream">{event.title}</span>.
            </p>
          </div>

          {/* Reference Receipt Card */}
          <div className="p-6 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 text-left space-y-4">
            <div className="flex items-center justify-between border-b editorial-rule pb-3">
              <span className="text-[10px] font-mono uppercase tracking-widest text-charcoal-subtle dark:text-cream-subtle font-bold">
                Pass Docket Identifier
              </span>
              <button
                onClick={copyRefCode}
                className="flex items-center gap-1 text-xs text-olive dark:text-sage font-mono hover:opacity-80"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>

            <div className="text-center py-2">
              <span className="font-mono text-3xl font-black tracking-widest text-charcoal dark:text-cream">
                {confirmedReg.registration_ref}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs font-mono pt-3 border-t editorial-rule text-charcoal dark:text-cream">
              <div>
                <span className="text-charcoal-subtle dark:text-cream-subtle block text-[10px] uppercase">Scholar:</span>
                <span className="font-bold">{confirmedReg.student_name}</span>
              </div>
              <div>
                <span className="text-charcoal-subtle dark:text-cream-subtle block text-[10px] uppercase">VTU USN:</span>
                <span className="font-bold">{confirmedReg.usn}</span>
              </div>
              <div>
                <span className="text-charcoal-subtle dark:text-cream-subtle block text-[10px] uppercase">Assembly Hall:</span>
                <span>{event.venue}</span>
              </div>
              <div>
                <span className="text-charcoal-subtle dark:text-cream-subtle block text-[10px] uppercase">Session Schedule:</span>
                <span>{new Date(event.start_time).toLocaleDateString()}</span>
              </div>
            </div>
          </div>

          <p className="text-[11px] font-mono text-charcoal-subtle dark:text-cream-subtle">
            Present this Pass ID at the symposium entrance or attendance verification terminal.
          </p>

          <button
            onClick={handleClose}
            className="w-full btn-editorial-solid"
          >
            Acknowledge & Close
          </button>
        </div>
      ) : (
        /* CASE 3: INITIAL REGISTRATION FORM */
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Quick Event Summary */}
          <div className="p-4 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 space-y-2 text-xs font-mono text-charcoal-muted dark:text-cream-muted">
            <div className="flex items-center justify-between text-charcoal dark:text-cream font-bold">
              <div className="flex items-center gap-2">
                <Calendar className="w-3.5 h-3.5 text-olive dark:text-sage" />
                <span>{new Date(event.start_time).toLocaleString()}</span>
              </div>
              {isPaidEvent ? (
                <span className="px-2 py-0.5 bg-olive text-canvas dark:bg-sage dark:text-obsidian text-[10px] font-mono uppercase tracking-wider font-bold">
                  Fee: ₹{feeInRupees}
                </span>
              ) : (
                <span className="px-2 py-0.5 bg-canvas dark:bg-obsidian border border-charcoal/20 dark:border-cream/20 text-[10px] font-mono uppercase tracking-wider text-charcoal dark:text-cream">
                  Free Admission
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <MapPin className="w-3.5 h-3.5 text-olive dark:text-sage" />
              <span>{event.venue}</span>
            </div>
            <div className="flex items-center gap-2">
              <Users className="w-3.5 h-3.5 text-olive dark:text-sage" />
              <span>
                Capacity: {event.current_count} / {event.max_capacity} seats filled
              </span>
            </div>
          </div>

          {error && (
            <div className="p-3 bg-red-950/20 border border-red-500/30 text-red-700 dark:text-red-400 text-xs font-mono flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-mono uppercase tracking-wider text-charcoal dark:text-cream mb-1">Scholar Full Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Student Name"
                className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 text-charcoal dark:text-cream text-xs font-mono focus:border-olive dark:focus:border-sage focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] font-mono uppercase tracking-wider text-charcoal dark:text-cream mb-1">VTU USN</label>
              <input
                type="text"
                required
                value={usn}
                onChange={(e) => setUsn(e.target.value)}
                placeholder="4JN22CS..."
                className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 text-charcoal dark:text-cream text-xs font-mono focus:border-olive dark:focus:border-sage focus:outline-none uppercase"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-mono uppercase tracking-wider text-charcoal dark:text-cream mb-1">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@jnnce.ac.in"
                className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 text-charcoal dark:text-cream text-xs font-mono focus:border-olive dark:focus:border-sage focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] font-mono uppercase tracking-wider text-charcoal dark:text-cream mb-1">Mobile Contact</label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="9876543210"
                className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 text-charcoal dark:text-cream text-xs font-mono focus:border-olive dark:focus:border-sage focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-[10px] font-mono uppercase tracking-wider text-charcoal dark:text-cream mb-1">Department</label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 text-charcoal dark:text-cream text-xs font-mono focus:border-olive dark:focus:border-sage focus:outline-none"
              >
                <option value="CSE">CSE</option>
                <option value="ISE">ISE</option>
                <option value="AIML">AIML</option>
                <option value="ECE">ECE</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-mono uppercase tracking-wider text-charcoal dark:text-cream mb-1">Semester</label>
              <select
                value={semester}
                onChange={(e) => setSemester(Number(e.target.value))}
                className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 text-charcoal dark:text-cream text-xs font-mono focus:border-olive dark:focus:border-sage focus:outline-none"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                  <option key={s} value={s}>{s}th Sem</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-mono uppercase tracking-wider text-charcoal dark:text-cream mb-1">Section</label>
              <select
                value={section}
                onChange={(e) => setSection(e.target.value)}
                className="w-full px-3 py-2 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/15 dark:border-cream/15 text-charcoal dark:text-cream text-xs font-mono focus:border-olive dark:focus:border-sage focus:outline-none"
              >
                <option value="A">Sec A</option>
                <option value="B">Sec B</option>
                <option value="C">Sec C</option>
                <option value="D">Sec D</option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full btn-editorial-solid mt-2"
          >
            {loading
              ? 'Processing Admission...'
              : isPaidEvent
              ? `Proceed to Fee Settlement (₹${feeInRupees})`
              : 'Confirm Admission Pass'}
          </button>
        </form>
      )}
    </Modal>
  );
};
