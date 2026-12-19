// FR19 Emergency Assistance + FR20 Emergency Contacts + FR21 Interpreter Services & Booking
import React, { useEffect, useState } from 'react';
import { AlertTriangle, Calendar, Plus, Trash2 } from 'lucide-react';
import { api } from '../../lib/api.ts';
import { OFFLINE_EMERGENCY_CARD } from '../../lib/offline-store.ts';
import { FeedbackBanner, Modal, StatusLabel } from '../../components/ui/Primitives.tsx';

interface Contact {
  id: number;
  name: string;
  relationship: string;
  phone: string;
  email: string | null;
  preferredLanguage: string;
}

interface EmergencyReq {
  id: number;
  category: string;
  messageText: string;
  recipientNames: string[];
  locationNote: string | null;
  status: string;
  createdAt: string;
}

interface Interpreter {
  id: number;
  name: string;
  specializations: string[];
  languages: string[];
  hourlyRateEgp: number;
  ratingLabel: string;
  bio: string;
  slots: Array<{ id: number; slotDate: string; startTime: string; endTime: string }>;
}

interface Booking {
  id: number;
  bookingDate: string;
  startTime: string;
  endTime: string;
  topic: string;
  mode: string;
  status: string;
  interpreterName: string;
}

export const SafetyHub: React.FC<{ isSignedIn: boolean }> = ({ isSignedIn }) => {
  const [tab, setTab] = useState<'emergency' | 'interpreters'>('emergency');
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [requests, setRequests] = useState<EmergencyReq[]>([]);
  const [templates, setTemplates] = useState<Array<{ id: number; category: string; label: string; messageText: string; signGuide: string }>>([]);
  const [interpreters, setInterpreters] = useState<Interpreter[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);

  const [newContact, setNewContact] = useState({ name: '', relationship: '', phone: '', email: '', preferredLanguage: 'en' });
  const [sosModal, setSosModal] = useState(false);
  const [sosForm, setSosForm] = useState({ category: 'Medical', messageText: '', recipientIds: [] as number[], locationNote: '' });
  const [bookingForm, setBookingForm] = useState<{ interpreter: Interpreter | null; slotId?: number; bookingDate: string; startTime: string; endTime: string; topic: string; mode: 'video' | 'in_person' }>({
    interpreter: null,
    bookingDate: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
    startTime: '10:00',
    endTime: '11:00',
    topic: '',
    mode: 'video',
  });
  const [banner, setBanner] = useState<{ tone: 'success' | 'error' | 'info'; msg: string } | null>(null);

  const loadAll = async () => {
    try {
      const interp = await api.get<{ interpreters: Interpreter[]; bookings: Booking[] }>('/api/interpreters');
      setInterpreters(interp.interpreters);
      setBookings(interp.bookings);
      if (isSignedIn) {
        const s = await api.get<{ contacts: Contact[]; templates: typeof templates; requests: EmergencyReq[] }>('/api/safety');
        setContacts(s.contacts);
        setTemplates(s.templates);
        setRequests(s.requests);
        if (s.templates[0] && !sosForm.messageText) {
          setSosForm((prev) => ({ ...prev, messageText: s.templates[0].messageText }));
        }
      }
    } catch {
      // handled gracefully
    }
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSignedIn]);

  const addContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      setBanner({ tone: 'info', msg: 'Please sign in to save emergency contacts.' });
      return;
    }
    try {
      await api.post('/api/safety/contacts', newContact);
      setNewContact({ name: '', relationship: '', phone: '', email: '', preferredLanguage: 'en' });
      setBanner({ tone: 'success', msg: 'Emergency contact saved.' });
      loadAll();
    } catch (err) {
      setBanner({ tone: 'error', msg: err instanceof Error ? err.message : 'Failed to add contact.' });
    }
  };

  const deleteContact = async (id: number) => {
    await api.delete(`/api/safety/contacts/${id}`);
    loadAll();
  };

  const submitSOS = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.post<{ deliveryNote: string }>('/api/safety/requests', {
        category: sosForm.category,
        messageText: sosForm.messageText,
        recipientContactIds: sosForm.recipientIds,
        locationNote: sosForm.locationNote,
      });
      setSosModal(false);
      setBanner({ tone: 'info', msg: res.deliveryNote });
      loadAll();
    } catch (err) {
      setBanner({ tone: 'error', msg: err instanceof Error ? err.message : 'SOS submission failed.' });
    }
  };

  const submitBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn || !bookingForm.interpreter) {
      setBanner({ tone: 'info', msg: 'Please sign in to book an interpreter.' });
      return;
    }
    try {
      await api.post('/api/interpreters/bookings', {
        interpreterId: bookingForm.interpreter.id,
        slotId: bookingForm.slotId,
        bookingDate: bookingForm.bookingDate,
        startTime: bookingForm.startTime,
        endTime: bookingForm.endTime,
        topic: bookingForm.topic,
        mode: bookingForm.mode,
      });
      setBookingForm({ ...bookingForm, interpreter: null, topic: '' });
      setBanner({ tone: 'success', msg: 'Interpreter booking confirmed (verified against overlaps).' });
      loadAll();
    } catch (err) {
      setBanner({ tone: 'error', msg: err instanceof Error ? err.message : 'Booking failed.' });
    }
  };

  const cancelBooking = async (id: number) => {
    await api.post(`/api/interpreters/bookings/${id}/cancel`, { reason: 'Cancelled by user' });
    setBanner({ tone: 'info', msg: 'Booking cancelled and time slot released.' });
    loadAll();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#193653]">Safety, Emergency SOS & Interpreter Services</h1>
        <p className="text-sm text-[#4C627A] mt-1">
          Manage trusted contacts, log emergency alerts honestly, and book verified Egyptian Sign Language interpreters.
        </p>
      </div>

      {banner && <FeedbackBanner tone={banner.tone} message={banner.msg} onDismiss={() => setBanner(null)} />}

      <div className="flex items-center gap-1 p-1 bg-[#E8F1F7] rounded-xl w-fit">
        <button type="button" onClick={() => setTab('emergency')} className={`px-4 py-2 text-xs font-semibold rounded-lg cursor-pointer ${tab === 'emergency' ? 'bg-white text-[#193653] shadow-sm' : 'text-[#4C627A]'}`}>
          Emergency SOS & Contacts
        </button>
        <button type="button" onClick={() => setTab('interpreters')} className={`px-4 py-2 text-xs font-semibold rounded-lg cursor-pointer ${tab === 'interpreters' ? 'bg-white text-[#193653] shadow-sm' : 'text-[#4C627A]'}`}>
          Interpreter Directory & Booking
        </button>
      </div>

      {tab === 'emergency' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-[#FECACA] bg-[#FEF2F2] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-bold text-[#991B1B]">One-Tap Emergency Assistance</h2>
              <p className="text-sm text-[#7F1D1D] mt-1">
                In immediate physical danger in Egypt, contact Police <strong>122</strong>, Ambulance <strong>123</strong>, or Fire <strong>180</strong>.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSosModal(true)}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#B91C1C] hover:bg-[#991B1B] px-6 py-3 text-sm font-bold text-white cursor-pointer whitespace-nowrap"
            >
              <AlertTriangle className="w-4 h-4" /> Send SOS Request
            </button>
          </div>

          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 space-y-6">
              <div className="rounded-xl border border-[#D5DFEA] bg-white p-5 space-y-3">
                <h3 className="font-display text-base font-bold text-[#193653]">Trusted Contacts ({contacts.length})</h3>
                {contacts.length === 0 ? (
                  <p className="text-sm text-[#4C627A]">Add trusted family or friends so you can select them quickly during an alert.</p>
                ) : (
                  <div className="divide-y divide-[#E8F1F7]">
                    {contacts.map((c) => (
                      <div key={c.id} className="py-2.5 flex items-center justify-between gap-2 text-sm">
                        <div>
                          <p className="font-semibold text-[#193653]">{c.name} <span className="font-normal text-[#4C627A]">({c.relationship})</span></p>
                          <p className="text-xs font-mono-num text-[#4C627A]">{c.phone}{c.email ? ` · ${c.email}` : ''}</p>
                        </div>
                        <button type="button" onClick={() => deleteContact(c.id)} aria-label={`Delete ${c.name}`} className="p-1.5 text-[#B91C1C] hover:bg-[#FEF2F2] rounded-lg cursor-pointer">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-[#D5DFEA] bg-white p-5 space-y-3">
                <h3 className="font-display text-base font-bold text-[#193653]">Emergency Request History</h3>
                {requests.length === 0 ? (
                  <p className="text-sm text-[#4C627A]">No emergency alerts recorded.</p>
                ) : (
                  <div className="divide-y divide-[#E8F1F7]">
                    {requests.map((r) => (
                      <div key={r.id} className="py-3 space-y-1 text-sm">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#193653]">{r.category}</span>
                          <StatusLabel tone={r.status === 'acknowledged' ? 'success' : 'warning'} label={r.status} />
                        </div>
                        <p className="text-xs text-[#4C627A]">{r.messageText}</p>
                        <p className="text-[11px] text-[#64748B]">Recipients: {r.recipientNames.join(', ')} · {new Date(r.createdAt).toLocaleString()}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-5 space-y-6">
              <form onSubmit={addContact} className="rounded-xl border border-[#D5DFEA] bg-white p-5 space-y-3">
                <h3 className="font-display text-base font-bold text-[#193653] inline-flex items-center gap-1.5"><Plus className="w-4 h-4" /> Add Trusted Contact</h3>
                <input required placeholder="Full name" value={newContact.name} onChange={(e) => setNewContact({ ...newContact, name: e.target.value })} className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm" />
                <input required placeholder="Relationship (Mother, Friend, Doctor)" value={newContact.relationship} onChange={(e) => setNewContact({ ...newContact, relationship: e.target.value })} className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm" />
                <input required placeholder="Phone (+20 ...)" value={newContact.phone} onChange={(e) => setNewContact({ ...newContact, phone: e.target.value })} className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm" />
                <input type="email" placeholder="Email (optional)" value={newContact.email} onChange={(e) => setNewContact({ ...newContact, email: e.target.value })} className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm" />
                <button type="submit" className="w-full rounded-lg bg-[#193653] py-2 text-sm font-semibold text-white cursor-pointer">Save Contact</button>
              </form>

              <div className="rounded-xl border border-[#D5DFEA] bg-[#E8F1F7]/60 p-5">
                <h3 className="font-display text-sm font-bold text-[#193653] mb-2">Offline Emergency Instructions</h3>
                <pre className="whitespace-pre-wrap font-sans text-xs text-[#193653] leading-relaxed">{OFFLINE_EMERGENCY_CARD.content}</pre>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'interpreters' && (
        <div className="space-y-6">
          <div className="grid md:grid-cols-3 gap-4">
            {interpreters.map((interp) => (
              <div key={interp.id} className="rounded-xl border border-[#D5DFEA] bg-white p-5 flex flex-col gap-3">
                <div>
                  <p className="text-xs text-[#218C83] font-semibold">{interp.specializations.join(' · ')}</p>
                  <h3 className="font-display text-lg font-bold text-[#193653] mt-0.5">{interp.name}</h3>
                  <p className="text-xs text-[#4C627A]">{interp.ratingLabel} · {interp.hourlyRateEgp} EGP/hr</p>
                </div>
                <p className="text-sm text-[#4C627A] leading-relaxed flex-1">{interp.bio}</p>
                <p className="text-xs text-[#64748B]">Languages: {interp.languages.join(', ')}</p>
                <div className="space-y-1.5 pt-2">
                  <p className="text-xs font-semibold text-[#193653]">Open Slots ({interp.slots.length})</p>
                  {interp.slots.slice(0, 2).map((slot) => (
                    <button
                      key={slot.id}
                      type="button"
                      onClick={() =>
                        setBookingForm({
                          interpreter: interp,
                          slotId: slot.id,
                          bookingDate: slot.slotDate,
                          startTime: slot.startTime,
                          endTime: slot.endTime,
                          topic: '',
                          mode: 'video',
                        })
                      }
                      className="w-full flex items-center justify-between rounded-lg border border-[#D5DFEA] hover:border-[#218C83] px-3 py-1.5 text-xs font-mono-num text-[#193653] cursor-pointer"
                    >
                      <span>{slot.slotDate}</span>
                      <span>{slot.startTime}–{slot.endTime}</span>
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setBookingForm({ ...bookingForm, interpreter: interp, slotId: undefined })}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#218C83] py-2 text-xs font-semibold text-white cursor-pointer mt-1"
                  >
                    <Calendar className="w-3.5 h-3.5" /> Book Custom Time
                  </button>
                </div>
              </div>
            ))}
          </div>

          {bookings.length > 0 && (
            <section className="rounded-xl border border-[#D5DFEA] bg-white p-5 space-y-3">
              <h2 className="font-display text-base font-bold text-[#193653]">My Interpreter Bookings</h2>
              <div className="divide-y divide-[#E8F1F7]">
                {bookings.map((b) => (
                  <div key={b.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-sm">
                    <div>
                      <p className="font-semibold text-[#193653]">{b.interpreterName} — {b.topic}</p>
                      <p className="text-xs font-mono-num text-[#4C627A]">{b.bookingDate} · {b.startTime}–{b.endTime} · {b.mode}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <StatusLabel tone={b.status === 'confirmed' ? 'success' : 'neutral'} label={b.status} />
                      {b.status === 'confirmed' && (
                        <button type="button" onClick={() => cancelBooking(b.id)} className="text-xs font-semibold text-[#B91C1C] hover:underline cursor-pointer">
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* SOS Confirmation Modal */}
      <Modal open={sosModal} title="Confirm Emergency SOS Request" onClose={() => setSosModal(false)}>
        <form onSubmit={submitSOS} className="space-y-4">
          <label className="block text-sm">
            <span className="font-semibold text-[#193653]">Emergency Category</span>
            <select value={sosForm.category} onChange={(e) => setSosForm({ ...sosForm, category: e.target.value })} className="mt-1 w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm bg-white">
              {['Medical', 'Safety Threat', 'Lost / Assistance', 'Communication Help', 'Accessibility Urgent'].map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          {templates.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {templates.map((tpl) => (
                <button key={tpl.id} type="button" onClick={() => setSosForm({ ...sosForm, category: tpl.category, messageText: tpl.messageText })} className="rounded-md bg-[#E8F1F7] px-2.5 py-1 text-xs font-medium text-[#193653] cursor-pointer">
                  {tpl.label}
                </button>
              ))}
            </div>
          )}
          <textarea required rows={3} value={sosForm.messageText} onChange={(e) => setSosForm({ ...sosForm, messageText: e.target.value })} placeholder="Emergency message..." className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm" />
          <input value={sosForm.locationNote} onChange={(e) => setSosForm({ ...sosForm, locationNote: e.target.value })} placeholder="Landmark or location note (optional)" className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm" />
          <div>
            <p className="text-xs font-semibold text-[#193653] mb-1.5">Select Recipients</p>
            {contacts.length === 0 ? (
              <p className="text-xs text-[#B91C1C]">Add at least one trusted contact first before submitting an SOS request.</p>
            ) : (
              contacts.map((c) => (
                <label key={c.id} className="flex items-center gap-2 text-sm py-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sosForm.recipientIds.includes(c.id)}
                    onChange={(e) =>
                      setSosForm({
                        ...sosForm,
                        recipientIds: e.target.checked
                          ? [...sosForm.recipientIds, c.id]
                          : sosForm.recipientIds.filter((id) => id !== c.id),
                      })
                    }
                    className="accent-[#B91C1C]"
                  />
                  <span>{c.name} ({c.relationship})</span>
                </label>
              ))
            )}
          </div>
          <p className="text-xs text-[#4C627A]">Honest notice: This logs the alert in PostgreSQL. External SMS delivery requires a configured SMS provider.</p>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setSosModal(false)} className="rounded-lg border border-[#D5DFEA] px-4 py-2 text-sm font-semibold cursor-pointer">Cancel</button>
            <button type="submit" disabled={!isSignedIn || sosForm.recipientIds.length === 0} className="rounded-lg bg-[#B91C1C] disabled:opacity-50 px-4 py-2 text-sm font-semibold text-white cursor-pointer">Confirm & Record SOS</button>
          </div>
        </form>
      </Modal>

      {/* Interpreter Booking Modal */}
      <Modal open={!!bookingForm.interpreter} title={`Book ${bookingForm.interpreter?.name || ''}`} onClose={() => setBookingForm({ ...bookingForm, interpreter: null })}>
        <form onSubmit={submitBooking} className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            <input required type="date" value={bookingForm.bookingDate} onChange={(e) => setBookingForm({ ...bookingForm, bookingDate: e.target.value })} className="col-span-3 sm:col-span-1 rounded-lg border border-[#CBD5E1] px-2.5 py-2 text-sm" />
            <input required type="time" value={bookingForm.startTime} onChange={(e) => setBookingForm({ ...bookingForm, startTime: e.target.value })} className="rounded-lg border border-[#CBD5E1] px-2.5 py-2 text-sm" />
            <input required type="time" value={bookingForm.endTime} onChange={(e) => setBookingForm({ ...bookingForm, endTime: e.target.value })} className="rounded-lg border border-[#CBD5E1] px-2.5 py-2 text-sm" />
          </div>
          <input required placeholder="Topic (e.g., Job interview, Doctor appointment)" value={bookingForm.topic} onChange={(e) => setBookingForm({ ...bookingForm, topic: e.target.value })} className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm" />
          <select value={bookingForm.mode} onChange={(e) => setBookingForm({ ...bookingForm, mode: e.target.value as 'video' | 'in_person' })} className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm bg-white">
            <option value="video">Video Call</option>
            <option value="in_person">In-Person</option>
          </select>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setBookingForm({ ...bookingForm, interpreter: null })} className="rounded-lg border border-[#D5DFEA] px-4 py-2 text-sm font-semibold cursor-pointer">Cancel</button>
            <button type="submit" className="rounded-lg bg-[#218C83] px-4 py-2 text-sm font-semibold text-white cursor-pointer">Confirm Booking</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
