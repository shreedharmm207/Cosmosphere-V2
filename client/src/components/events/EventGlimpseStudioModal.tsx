import React, { useState } from 'react';
import { CosmosEvent, EventGalleryItem } from '../../types';
import { api } from '../../services/api';
import { compressImageFile } from '../../utils/imageCompressor';
import {
  Camera,
  Trophy,
  Megaphone,
  Sparkles,
  Plus,
  Trash2,
  Upload,
  CheckCircle2,
  X,
  FileText,
  AlertCircle,
  Bell,
  Send,
} from 'lucide-react';

interface EventGlimpseStudioModalProps {
  event: CosmosEvent;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const EventGlimpseStudioModal: React.FC<EventGlimpseStudioModalProps> = ({
  event,
  isOpen,
  onClose,
  onSuccess,
}) => {
  // Parse initial gallery
  let initialGallery: EventGalleryItem[] = [];
  if (event.event_gallery) {
    try {
      initialGallery = typeof event.event_gallery === 'string' ? JSON.parse(event.event_gallery) : event.event_gallery;
    } catch {
      initialGallery = [];
    }
  }

  const [gallery, setGallery] = useState<EventGalleryItem[]>(initialGallery);
  const [posterUrl, setPosterUrl] = useState<string>(event.poster_url || event.banner_url || '');
  const [promotionalText, setPromotionalText] = useState<string>(event.promotional_text || '');
  const [reportContent, setReportContent] = useState<string>(event.post_event_report || '');
  const [activeSubTab, setActiveSubTab] = useState<'photos' | 'poster' | 'winners' | 'broadcast'>('photos');

  // New photo input fields
  const [newPhotoUrl, setNewPhotoUrl] = useState('');
  const [newPhotoCaption, setNewPhotoCaption] = useState('');
  const [newPhotoCredit, setNewPhotoCredit] = useState('');
  const [newPhotoTag, setNewPhotoTag] = useState<string>(
    event.category?.toLowerCase() === 'cultural'
      ? 'Stage & Performance'
      : event.category?.toLowerCase() === 'sports'
      ? 'Sports Action'
      : 'General Capture'
  );

  // Winner entry inputs
  const [winnerRank, setWinnerRank] = useState('1st Place');
  const [winnerName, setWinnerName] = useState('');
  const [winnerUsn, setWinnerUsn] = useState('');
  const [winnerPrize, setWinnerPrize] = useState('');

  // Notice broadcast inputs
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastMessage, setBroadcastMessage] = useState('');
  const [broadcasting, setBroadcasting] = useState(false);
  const [broadcastFeedback, setBroadcastFeedback] = useState<string | null>(null);

  // Submission state
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleAddPhoto = () => {
    if (!newPhotoUrl.trim()) return;
    const item: EventGalleryItem = {
      id: `photo_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      url: newPhotoUrl.trim(),
      caption: newPhotoCaption.trim() || undefined,
      photographer_credit: newPhotoCredit.trim() || undefined,
      tag: newPhotoTag || undefined,
    };
    setGallery([...gallery, item]);
    setNewPhotoUrl('');
    setNewPhotoCaption('');
    setNewPhotoCredit('');
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const result = await compressImageFile(file, { maxDimension: 1280, quality: 0.75, format: 'image/webp' });
      setNewPhotoUrl(result.dataUrl);
    } catch {
      alert('Failed to process and compress image file.');
    }
  };

  const handlePosterFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const result = await compressImageFile(file, { maxDimension: 1080, quality: 0.75, format: 'image/webp' });
      setPosterUrl(result.dataUrl);
    } catch {
      alert('Failed to process and compress poster file.');
    }
  };

  const handleRemovePhoto = (index: number) => {
    setGallery(gallery.filter((_, i) => i !== index));
  };

  const handleAddWinner = () => {
    if (!winnerName.trim()) return;
    const winnerLine = `- ${winnerRank}: ${winnerName.trim()} (${winnerUsn.trim() || 'CSE'}) - ${winnerPrize.trim() || 'Winner Citation'}`;

    let current = reportContent || '';
    if (!/prize winners|distinctions|awards/i.test(current)) {
      current += `\n\n### Prize Winners & Distinctions:\n${winnerLine}`;
    } else {
      current += `\n${winnerLine}`;
    }

    setReportContent(current);
    setWinnerName('');
    setWinnerUsn('');
    setWinnerPrize('');
  };

  const handleSaveAll = async () => {
    setSaving(true);
    setError(null);
    setSuccessMsg(null);
    try {
      await api.updateEventGallery(event.id, {
        gallery,
        poster_url: posterUrl || undefined,
        promotional_text: promotionalText || undefined,
        post_event_report: reportContent || undefined,
      });
      setSuccessMsg('Retrospective Glimpse and promotional assets saved successfully!');
      setTimeout(() => {
        onSuccess();
        onClose();
      }, 1200);
    } catch (err: any) {
      setError(err.message || 'Failed to update retrospective studio.');
    } finally {
      setSaving(false);
    }
  };

  const handleSendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastTitle.trim() || !broadcastMessage.trim()) return;
    setBroadcasting(true);
    setBroadcastFeedback(null);
    try {
      await api.broadcastEventNotice(event.id, {
        title: broadcastTitle.trim(),
        message: broadcastMessage.trim(),
        target_audience: 'all',
      });
      setBroadcastFeedback('Broadcast notification transmitted to scholars successfully!');
      setBroadcastTitle('');
      setBroadcastMessage('');
    } catch (err: any) {
      setBroadcastFeedback(`Error transmitting broadcast: ${err.message}`);
    } finally {
      setBroadcasting(false);
    }
  };

  const tagOptions = [
    'Stage & Performance',
    'Sports Action',
    'Podium & Award',
    'Audience & Atmosphere',
    'Keynote & Workshop',
    'Behind the Scenes',
    'General Capture',
  ];

  return (
    <div className="fixed inset-0 z-50 bg-charcoal/70 dark:bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto animate-fadeIn">
      <div
        className="relative bg-canvas dark:bg-obsidian border border-charcoal/20 dark:border-cream/20 max-w-4xl w-full my-auto shadow-2xl overflow-hidden text-left"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-6 border-b editorial-rule flex items-start justify-between gap-4 bg-canvas-subtle dark:bg-obsidian-subtle">
          <div>
            <span className="text-[10px] font-mono uppercase tracking-widest text-olive dark:text-sage font-bold flex items-center gap-1.5">
              <Camera className="w-3.5 h-3.5" />
              COSMOS Event Retrospective & Glimpse Studio
            </span>
            <h3 className="font-serif text-2xl font-bold text-charcoal dark:text-cream mt-1">
              {event.title}
            </h3>
            <p className="text-xs font-mono text-charcoal-subtle dark:text-cream-subtle mt-0.5">
              Manage promotional circulars, retrospective photographs, honors podium, and student reminders.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-charcoal/40 hover:text-charcoal dark:text-cream/40 dark:hover:text-cream border border-charcoal/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Selector */}
        <div className="flex border-b editorial-rule bg-canvas dark:bg-obsidian px-6 pt-3 gap-2 text-xs font-mono">
          <button
            onClick={() => setActiveSubTab('photos')}
            className={`pb-3 px-3 uppercase tracking-wider font-bold transition flex items-center gap-1.5 border-b-2 ${
              activeSubTab === 'photos'
                ? 'border-olive dark:border-sage text-olive dark:text-sage'
                : 'border-transparent text-charcoal-subtle dark:text-cream-subtle hover:text-charcoal'
            }`}
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Field Photos ({gallery.length})</span>
          </button>

          <button
            onClick={() => setActiveSubTab('poster')}
            className={`pb-3 px-3 uppercase tracking-wider font-bold transition flex items-center gap-1.5 border-b-2 ${
              activeSubTab === 'poster'
                ? 'border-olive dark:border-sage text-olive dark:text-sage'
                : 'border-transparent text-charcoal-subtle dark:text-cream-subtle hover:text-charcoal'
            }`}
          >
            <Megaphone className="w-3.5 h-3.5" />
            <span>Poster & Teaser</span>
          </button>

          <button
            onClick={() => setActiveSubTab('winners')}
            className={`pb-3 px-3 uppercase tracking-wider font-bold transition flex items-center gap-1.5 border-b-2 ${
              activeSubTab === 'winners'
                ? 'border-olive dark:border-sage text-olive dark:text-sage'
                : 'border-transparent text-charcoal-subtle dark:text-cream-subtle hover:text-charcoal'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" />
            <span>Podium & Laureates</span>
          </button>

          <button
            onClick={() => setActiveSubTab('broadcast')}
            className={`pb-3 px-3 uppercase tracking-wider font-bold transition flex items-center gap-1.5 border-b-2 ${
              activeSubTab === 'broadcast'
                ? 'border-olive dark:border-sage text-olive dark:text-sage'
                : 'border-transparent text-charcoal-subtle dark:text-cream-subtle hover:text-charcoal'
            }`}
          >
            <Bell className="w-3.5 h-3.5" />
            <span>Broadcast Reminder</span>
          </button>
        </div>

        {/* Tab Body */}
        <div className="p-6 max-h-[60vh] overflow-y-auto space-y-6">
          {error && (
            <div className="p-3 bg-red-950/20 border border-red-500/30 text-red-600 dark:text-red-400 text-xs font-mono flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}
          {successMsg && (
            <div className="p-3 bg-emerald-950/20 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-mono flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* TAB 1: FIELD PHOTOS */}
          {activeSubTab === 'photos' && (
            <div className="space-y-6">
              {/* Add Photo Form */}
              <div className="p-4 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/10 dark:border-cream/10 space-y-4">
                <span className="text-[10px] font-mono uppercase tracking-widest text-olive dark:text-sage font-bold block">
                  Add Retrospective Moment
                </span>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                  <div className="md:col-span-8">
                    <label className="block text-[10px] font-mono uppercase text-charcoal-subtle dark:text-cream-subtle mb-1">
                      Photo Source (Image URL or File Upload)
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={newPhotoUrl.startsWith('data:') ? 'Local file selected (Base64)' : newPhotoUrl}
                        onChange={(e) => setNewPhotoUrl(e.target.value)}
                        placeholder="https://images.unsplash.com/... or choose file"
                        className="input-editorial text-xs py-1.5 px-3 flex-1"
                      />
                      <label className="btn-editorial-outline text-xs py-1.5 px-3 flex items-center gap-1 cursor-pointer whitespace-nowrap">
                        <Upload className="w-3.5 h-3.5" />
                        <span>Browse</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleFileUpload}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>

                  <div className="md:col-span-4">
                    <label className="block text-[10px] font-mono uppercase text-charcoal-subtle dark:text-cream-subtle mb-1">
                      Moment Category Tag
                    </label>
                    <select
                      value={newPhotoTag}
                      onChange={(e) => setNewPhotoTag(e.target.value)}
                      className="input-editorial text-xs py-1.5 px-3 w-full"
                    >
                      {tagOptions.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="md:col-span-7">
                    <label className="block text-[10px] font-mono uppercase text-charcoal-subtle dark:text-cream-subtle mb-1">
                      Photo Story Caption (Editorial Description)
                    </label>
                    <input
                      type="text"
                      value={newPhotoCaption}
                      onChange={(e) => setNewPhotoCaption(e.target.value)}
                      placeholder="e.g. Classical dance troupe performing during cultural inauguration"
                      className="input-editorial text-xs py-1.5 px-3 w-full"
                    />
                  </div>

                  <div className="md:col-span-5">
                    <label className="block text-[10px] font-mono uppercase text-charcoal-subtle dark:text-cream-subtle mb-1">
                      Photographer Attribution
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={newPhotoCredit}
                        onChange={(e) => setNewPhotoCredit(e.target.value)}
                        placeholder="e.g. Rahul K., Sem 4"
                        className="input-editorial text-xs py-1.5 px-3 flex-1"
                      />
                      <button
                        type="button"
                        onClick={handleAddPhoto}
                        disabled={!newPhotoUrl.trim()}
                        className="btn-editorial-solid text-xs py-1.5 px-3 flex items-center gap-1 disabled:opacity-30"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Gallery Grid */}
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs font-mono text-charcoal-subtle dark:text-cream-subtle">
                  <span>Current Event Moments ({gallery.length} Photos)</span>
                  <span className="text-[10px]">Max 30 photos per event</span>
                </div>

                {gallery.length === 0 ? (
                  <div className="p-8 border border-dashed border-charcoal/20 dark:border-cream/20 text-center text-xs font-mono text-charcoal-subtle dark:text-cream-subtle">
                    No retrospective photos uploaded yet. Add high-contrast moments above.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                    {gallery.map((item, idx) => (
                      <div
                        key={item.id || idx}
                        className="relative group border border-charcoal/15 dark:border-cream/15 bg-charcoal/5 overflow-hidden"
                      >
                        <img
                          src={item.url}
                          alt={item.caption || 'Event photo'}
                          className="w-full h-36 object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemovePhoto(idx)}
                          className="absolute top-2 right-2 p-1 bg-red-600 text-white rounded-none hover:bg-red-700 transition"
                          title="Remove Photo"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                        <div className="p-2 bg-canvas dark:bg-obsidian text-[11px] font-mono space-y-0.5">
                          {item.tag && (
                            <span className="text-[9px] text-olive dark:text-sage font-bold uppercase block">
                              {item.tag}
                            </span>
                          )}
                          <p className="font-serif font-medium line-clamp-1 text-charcoal dark:text-cream">
                            {item.caption || 'No caption'}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: POSTER & TEASER */}
          {activeSubTab === 'poster' && (
            <div className="space-y-4">
              <div className="p-4 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/10 dark:border-cream/10 space-y-4">
                <span className="text-[10px] font-mono uppercase tracking-widest text-olive dark:text-sage font-bold block">
                  Promotional Poster Artwork
                </span>

                <div className="space-y-2">
                  <label className="block text-[10px] font-mono uppercase text-charcoal-subtle dark:text-cream-subtle">
                    Poster URL or Upload
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={posterUrl.startsWith('data:') ? 'Local poster file selected (Base64)' : posterUrl}
                      onChange={(e) => setPosterUrl(e.target.value)}
                      placeholder="https://... or choose poster file"
                      className="input-editorial text-xs py-2 px-3 flex-1"
                    />
                    <label className="btn-editorial-outline text-xs py-2 px-4 flex items-center gap-1 cursor-pointer whitespace-nowrap">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload Poster</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handlePosterFileUpload}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-[10px] font-mono uppercase text-charcoal-subtle dark:text-cream-subtle">
                    Promotional Teaser Tagline
                  </label>
                  <textarea
                    rows={2}
                    value={promotionalText}
                    onChange={(e) => setPromotionalText(e.target.value)}
                    placeholder="e.g. Join the greatest annual celebration of code, choreography, and campus camaraderie."
                    className="input-editorial text-xs py-2 px-3 w-full"
                  />
                </div>
              </div>

              {posterUrl && (
                <div className="p-4 border border-charcoal/10 dark:border-cream/10 bg-canvas dark:bg-obsidian space-y-2">
                  <span className="text-[10px] font-mono text-charcoal-subtle uppercase">Poster Artwork Preview:</span>
                  <img
                    src={posterUrl}
                    alt="Poster Preview"
                    className="max-h-72 object-contain mx-auto border border-charcoal/15"
                  />
                </div>
              )}
            </div>
          )}

          {/* TAB 3: WINNERS & LAUREATES */}
          {activeSubTab === 'winners' && (
            <div className="space-y-4">
              <div className="p-4 bg-canvas-subtle dark:bg-obsidian-subtle border border-charcoal/10 dark:border-cream/10 space-y-4">
                <span className="text-[10px] font-mono uppercase tracking-widest text-olive dark:text-sage font-bold block">
                  Add Podium Laureate / Winner
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-3">
                    <label className="block text-[10px] font-mono uppercase text-charcoal-subtle mb-1">
                      Rank / Title
                    </label>
                    <select
                      value={winnerRank}
                      onChange={(e) => setWinnerRank(e.target.value)}
                      className="input-editorial text-xs py-1.5 px-2 w-full"
                    >
                      <option value="1st Place (Gold)">1st Place (Gold)</option>
                      <option value="2nd Place (Silver)">2nd Place (Silver)</option>
                      <option value="3rd Place (Bronze)">3rd Place (Bronze)</option>
                      <option value="Consolation Prize">Consolation Prize</option>
                      <option value="Best Performer">Best Performer</option>
                      <option value="Player of the Tournament">Player of the Tournament</option>
                    </select>
                  </div>

                  <div className="sm:col-span-4">
                    <label className="block text-[10px] font-mono uppercase text-charcoal-subtle mb-1">
                      Scholar Name
                    </label>
                    <input
                      type="text"
                      value={winnerName}
                      onChange={(e) => setWinnerName(e.target.value)}
                      placeholder="e.g. Aditi Sharma"
                      className="input-editorial text-xs py-1.5 px-3 w-full"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[10px] font-mono uppercase text-charcoal-subtle mb-1">
                      USN
                    </label>
                    <input
                      type="text"
                      value={winnerUsn}
                      onChange={(e) => setWinnerUsn(e.target.value)}
                      placeholder="4JN23CS012"
                      className="input-editorial text-xs py-1.5 px-3 w-full"
                    />
                  </div>

                  <div className="sm:col-span-3">
                    <label className="block text-[10px] font-mono uppercase text-charcoal-subtle mb-1">
                      Prize / Citation
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={winnerPrize}
                        onChange={(e) => setWinnerPrize(e.target.value)}
                        placeholder="₹5,000 & Trophy"
                        className="input-editorial text-xs py-1.5 px-3 flex-1"
                      />
                      <button
                        type="button"
                        onClick={handleAddWinner}
                        disabled={!winnerName.trim()}
                        className="btn-editorial-solid text-xs py-1.5 px-3 flex items-center gap-1 disabled:opacity-30"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Full Report & Proceedings Editor */}
              <div className="space-y-2">
                <label className="block text-xs font-mono uppercase text-charcoal dark:text-cream font-bold flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-olive dark:text-sage" />
                  Post-Event Report, Proceedings & Key Takeaways
                </label>
                <textarea
                  rows={8}
                  value={reportContent}
                  onChange={(e) => setReportContent(e.target.value)}
                  placeholder={`### Executive Summary:\n[Brief narrative of proceedings]\n\n### Prize Winners & Distinctions:\n- 1st Place: [Name, USN] - [Prize]\n\n### Pedagogical Outcomes & Student Reception:\n- [Takeaway 1]\n- [Takeaway 2]`}
                  className="input-editorial text-xs py-2 px-3 w-full font-mono"
                />
              </div>
            </div>
          )}

          {/* TAB 4: BROADCAST REMINDER */}
          {activeSubTab === 'broadcast' && (
            <form onSubmit={handleSendBroadcast} className="space-y-4">
              <div className="p-4 bg-canvas-subtle dark:bg-obsidian-subtle border-l-4 border-olive dark:border-sage space-y-2">
                <span className="text-[10px] font-mono uppercase tracking-widest text-olive dark:text-sage font-bold flex items-center gap-1.5">
                  <Bell className="w-3.5 h-3.5" />
                  Transmit Direct In-App Notice to Registered Students
                </span>
                <p className="text-xs text-charcoal-muted dark:text-cream-muted font-sans">
                  Send immediate timely reminders, venue changes, or instructions regarding this {event.category} assembly.
                </p>
              </div>

              {broadcastFeedback && (
                <div className="p-3 bg-olive/10 border border-olive/30 text-olive dark:text-sage text-xs font-mono">
                  {broadcastFeedback}
                </div>
              )}

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-mono uppercase text-charcoal dark:text-cream mb-1 font-bold">
                    Notice Subject
                  </label>
                  <input
                    type="text"
                    value={broadcastTitle}
                    onChange={(e) => setBroadcastTitle(e.target.value)}
                    placeholder="e.g. Cultural Prelims Venue Changed to Seminar Hall 1"
                    className="input-editorial text-xs py-2 px-3 w-full font-bold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-mono uppercase text-charcoal dark:text-cream mb-1 font-bold">
                    Notice Message
                  </label>
                  <textarea
                    rows={4}
                    value={broadcastMessage}
                    onChange={(e) => setBroadcastMessage(e.target.value)}
                    placeholder="Please report by 2:30 PM with your student ID and performance audio file..."
                    className="input-editorial text-xs py-2 px-3 w-full"
                  />
                </div>

                <div className="text-right">
                  <button
                    type="submit"
                    disabled={broadcasting || !broadcastTitle.trim() || !broadcastMessage.trim()}
                    className="btn-editorial-solid text-xs py-2 px-4 flex items-center gap-1.5 ml-auto disabled:opacity-40"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{broadcasting ? 'Transmitting...' : 'Dispatch Broadcast'}</span>
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 sm:p-6 border-t editorial-rule bg-canvas-subtle dark:bg-obsidian-subtle flex flex-col sm:flex-row items-center justify-between gap-3">
          <span className="text-[10px] font-mono text-charcoal-subtle dark:text-cream-subtle">
            Changes will be published immediately to public and scholar views.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="btn-editorial-outline text-xs py-2 px-4"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSaveAll}
              disabled={saving}
              className="btn-editorial-solid text-xs py-2 px-5 flex items-center gap-1.5 disabled:opacity-40"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{saving ? 'Publishing Studio...' : 'Save & Publish Glimpse'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
