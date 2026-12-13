import React, { useState } from 'react';
import { CheckCircle2, Upload } from 'lucide-react';
import { getTomorrowDateString } from '../types/store';
import { useAuth } from '../contexts/AuthContext';
import { SEO } from '../components/SEO';

const SHAPES = ['Round', 'Heart', 'Square', 'Two-Tier Classic', 'Hexagon Couture'];
const FLAVORS = [
  'Belgian Chocolate Truffle',
  'Red Velvet Cream Cheese',
  'Madagascar Vanilla Berry',
  'Pineapple Caramel',
  'Butterscotch Praline',
  'Hazelnut Ferrero',
];
const WEIGHTS = ['1 KG', '1.5 KG', '2 KG', '3 KG', '5 KG'];
const FROSTINGS = [
  { name: 'Pastel Pink', hex: '#F8C8D8' },
  { name: 'Cream White', hex: '#FFF9F2' },
  { name: 'Chocolate Ganache', hex: '#4A2925' },
  { name: 'Royal Ivory & Gold', hex: '#D6AD60' },
  { name: 'Lavender Mist', hex: '#E3D4F3' },
  { name: 'Mint Sage', hex: '#CDE5D6' },
];

export const CustomCakePage: React.FC = () => {
  const { user, token } = useAuth();

  const [customerName, setCustomerName] = useState(user?.full_name || '');
  const [mobileNumber, setMobileNumber] = useState(user?.mobile_number || '');
  const [email, setEmail] = useState(user?.email || '');
  const [cakeShape, setCakeShape] = useState(SHAPES[0]);
  const [flavor, setFlavor] = useState(FLAVORS[0]);
  const [weight, setWeight] = useState(WEIGHTS[0]);
  const [frostingColor, setFrostingColor] = useState(FROSTINGS[0].name);
  const [cakeMessage, setCakeMessage] = useState('');
  const [deliveryDate, setDeliveryDate] = useState(getTomorrowDateString());
  const [instructions, setInstructions] = useState('');
  const [refFile, setRefFile] = useState<File | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  const selectedHex = FROSTINGS.find((f) => f.name === frostingColor)?.hex || '#F8C8D8';

  const fileToDataUrl = (file: File) =>
    new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Failed to read image file.'));
      reader.readAsDataURL(file);
    });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);

    try {
      let referenceImageUrl: string | null = null;
      if (refFile) {
        const dataUrl = await fileToDataUrl(refFile);
        const upRes = await fetch('/api/uploads', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ dataUrl, filename: refFile.name }),
        });
        const upData = await upRes.json();
        if (!upRes.ok || !upData.url) {
          throw new Error(upData.error || 'Could not upload reference image.');
        }
        referenceImageUrl = upData.url;
      }

      const res = await fetch('/api/custom-cakes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          customer_name: customerName.trim(),
          mobile_number: mobileNumber.trim(),
          email: email.trim(),
          cake_shape: cakeShape,
          flavor,
          weight,
          frosting_color: frostingColor,
          cake_message: cakeMessage.trim(),
          reference_image_url: referenceImageUrl,
          delivery_date: deliveryDate,
          special_instructions: instructions.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.id) {
        throw new Error(data.error || 'Unable to save custom cake request.');
      }

      setSubmittedId(data.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <SEO
        title="Custom Cake Designer"
        description="Design your dream custom birthday, wedding, or theme cake online at LELO JI CAKE."
      />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#B88D3E]">
            Bespoke Cake Studio
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#4A2925] mt-1">
            Custom Cake Designer
          </h1>
          <p className="text-sm text-[#4A2925]/75 mt-2">
            Customize your cake shape, flavour, weight, frosting colour, and upload an inspiration photo. Confirmation appears only after your request is saved.
          </p>
        </div>

        {submittedId ? (
          <div className="max-w-xl mx-auto bg-white rounded-3xl p-8 border border-[#4A2925]/10 text-center space-y-4">
            <CheckCircle2 className="w-14 h-14 text-emerald-700 mx-auto" />
            <h2 className="font-serif text-2xl font-bold text-[#4A2925]">
              Custom Cake Request Saved!
            </h2>
            <p className="text-sm text-[#4A2925]/80">
              Reference ID:{' '}
              <span className="font-mono font-bold">{submittedId.toUpperCase()}</span>
            </p>
            <p className="text-xs text-[#4A2925]/70">
              We saved your {weight} {cakeShape} ({flavor}, {frostingColor}) request for{' '}
              {deliveryDate}. Our patisserie team will contact you soon.
            </p>
            <button
              type="button"
              onClick={() => setSubmittedId(null)}
              className="px-6 py-2.5 rounded-full bg-[#4A2925] text-[#FFF9F2] text-xs font-bold"
            >
              Design Another Cake
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
            <div className="lg:col-span-2 bg-white rounded-3xl p-6 border border-[#4A2925]/10 h-fit lg:sticky lg:top-24 space-y-4 text-center">
              <p className="text-xs font-bold uppercase tracking-widest text-[#B88D3E]">
                Live Concept Preview
              </p>

              <div className="py-8 flex items-center justify-center bg-[#FFF9F2] rounded-2xl border border-[#4A2925]/10">
                <div
                  style={{ backgroundColor: selectedHex }}
                  className={`w-48 h-44 flex flex-col items-center justify-center p-4 shadow-md border-4 border-[#D6AD60] transition-all ${
                    cakeShape === 'Round'
                      ? 'rounded-full'
                      : cakeShape === 'Heart'
                      ? 'rounded-t-full rounded-b-3xl'
                      : 'rounded-2xl'
                  }`}
                >
                  <span
                    className={`font-serif text-sm font-bold text-center break-words ${
                      frostingColor === 'Chocolate Ganache' ? 'text-[#FFF9F2]' : 'text-[#4A2925]'
                    }`}
                  >
                    {cakeMessage || 'Your Cake Message'}
                  </span>
                </div>
              </div>

              <div className="text-left text-xs space-y-1.5 bg-[#FFF9F2] p-4 rounded-2xl">
                <p><strong>Shape:</strong> {cakeShape}</p>
                <p><strong>Flavour:</strong> {flavor}</p>
                <p><strong>Weight:</strong> {weight}</p>
                <p><strong>Frosting:</strong> {frostingColor}</p>
                <p><strong>Delivery Date:</strong> {deliveryDate}</p>
              </div>
            </div>

            <form
              onSubmit={handleSubmit}
              className="lg:col-span-3 bg-white rounded-3xl p-6 sm:p-8 border border-[#4A2925]/10 space-y-5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold block mb-1">Full Name *</label>
                  <input
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold block mb-1">Mobile Number *</label>
                  <input
                    required
                    value={mobileNumber}
                    onChange={(e) => setMobileNumber(e.target.value)}
                    className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold block mb-1">Email Address *</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold block mb-1">Delivery Date *</label>
                  <input
                    type="date"
                    required
                    min={getTomorrowDateString()}
                    value={deliveryDate}
                    onChange={(e) => setDeliveryDate(e.target.value)}
                    className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="text-xs font-bold block mb-1">Cake Shape</label>
                  <select
                    value={cakeShape}
                    onChange={(e) => setCakeShape(e.target.value)}
                    className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3 py-2.5 text-sm"
                  >
                    {SHAPES.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold block mb-1">Flavour</label>
                  <select
                    value={flavor}
                    onChange={(e) => setFlavor(e.target.value)}
                    className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3 py-2.5 text-sm"
                  >
                    {FLAVORS.map((f) => (
                      <option key={f}>{f}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold block mb-1">Weight</label>
                  <select
                    value={weight}
                    onChange={(e) => setWeight(e.target.value)}
                    className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3 py-2.5 text-sm"
                  >
                    {WEIGHTS.map((w) => (
                      <option key={w}>{w}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold block mb-2">Frosting Colour</label>
                <div className="flex flex-wrap gap-2">
                  {FROSTINGS.map((f) => (
                    <button
                      key={f.name}
                      type="button"
                      onClick={() => setFrostingColor(f.name)}
                      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold border whitespace-nowrap shrink-0 ${
                        frostingColor === f.name
                          ? 'border-[#4A2925] bg-[#F8C8D8]/40'
                          : 'border-[#4A2925]/15'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-black/15"
                        style={{ backgroundColor: f.hex }}
                      />
                      {f.name}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-bold block mb-1">Custom Message on Cake</label>
                <input
                  maxLength={60}
                  value={cakeMessage}
                  onChange={(e) => setCakeMessage(e.target.value)}
                  placeholder="e.g. Happy Anniversary Mom & Dad!"
                  className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="text-xs font-bold block mb-1">Reference Image (Optional)</label>
                <label className="flex items-center gap-3 px-4 py-3 rounded-xl border border-dashed border-[#D6AD60] bg-[#FFF9F2] cursor-pointer text-xs font-semibold text-[#4A2925]">
                  <Upload className="w-4 h-4 text-[#B88D3E]" />
                  <span>{refFile ? refFile.name : 'Choose cake inspiration photo (JPG/PNG/WEBP)'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => setRefFile(e.target.files?.[0] || null)}
                    className="hidden"
                  />
                </label>
              </div>

              <div>
                <label className="text-xs font-bold block mb-1">Special Instructions</label>
                <textarea
                  rows={3}
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  placeholder="Eggless preference, theme details, flower preferences, allergy notes..."
                  className="w-full rounded-xl border border-[#4A2925]/15 bg-[#FFF9F2] px-3.5 py-2.5 text-sm"
                />
              </div>

              {errorMsg && <p className="text-xs font-bold text-red-600">{errorMsg}</p>}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 rounded-xl bg-[#4A2925] text-[#FFF9F2] font-bold text-sm hover:bg-[#6B423D] disabled:opacity-60"
              >
                {submitting ? 'Saving Request...' : 'Submit Custom Cake Request'}
              </button>
            </form>
          </div>
        )}
      </div>
    </>
  );
};
