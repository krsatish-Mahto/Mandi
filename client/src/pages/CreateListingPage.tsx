import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { CATEGORIES } from '../data/mockData';
import { listingService } from '../services/listingService';
import { authErrorMessage } from '../services/authService';
import { useAuth } from '../hooks/useAuth';
import type { ListingType } from '../types';

interface CreateListingFormData {
  listing_type: ListingType;
  category: string;
  title: string;
  price: string;
  price_unit: string;
  price_negotiable: boolean;
  quantity: string;
  unit: string;
  village: string;
  description: string;
}

export default function CreateListingPage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [formData, setFormData] = useState<CreateListingFormData>({
    listing_type: 'sell',
    category: 'produce',
    title: '',
    price: '',
    price_unit: 'quintal',
    price_negotiable: true,
    quantity: '',
    unit: 'Quintal',
    village: user?.village || '',
    description: '',
  });

  const [images, setImages] = useState<{ file: File; url: string }[]>([]);
  const previews = useRef(new Set<string>());
  useEffect(() => {
    const urls = previews.current;
    return () => {
      urls.forEach(url => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value, type, checked } = e.target as HTMLInputElement;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleImageUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (images.length + files.length > 5) {
      setError('Choose up to five photos.');
      return;
    }
    if (files.some(file => !file.size || file.size > 5 * 1024 * 1024 || !/\.(jpe?g|png|gif|webp)$/i.test(file.name))) {
      setError('Choose JPEG, PNG, GIF or WebP photos up to 5 MB each.');
      return;
    }
    setError('');
    const added = files.map(file => {
      const url = URL.createObjectURL(file);
      previews.current.add(url);
      return { file, url };
    });
    setImages([...images, ...added]);
  };

  const removeImage = (index: number) => {
    URL.revokeObjectURL(images[index].url);
    previews.current.delete(images[index].url);
    setImages((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (!formData.title.trim()) {
      setError('Please enter a listing title');
      return;
    }
    if (!formData.village.trim()) {
      setError('Please enter your village');
      return;
    }
    if (!formData.price || Number(formData.price) <= 0) {
      setError('Please enter a valid price');
      return;
    }

    if (!user || loading) return;
    const { village, ...fields } = formData;
    const body = new FormData();
    body.set('village_name', village.trim());
    if (village.trim() === user.village && user.latitude != null && user.longitude != null) {
      body.set('latitude', String(user.latitude));
      body.set('longitude', String(user.longitude));
    }
    for (const [name, value] of Object.entries(fields)) {
      if (value !== '' && (name !== 'unit' || formData.quantity)) body.set(name, String(value));
    }
    images.forEach(({ file }) => body.append('images', file));
    setLoading(true);
    try {
      const id = await listingService.create(user.id, body);
      navigate(`/listings/${id}`, { replace: true, state: { published: true } });
    } catch (error) {
      setError(authErrorMessage(error, 'Could not publish your listing. Please try again.'));
      setLoading(false);
    }
  };

  return (
    <div className="bg-gray-50 py-8 sm:py-12 pb-24 sm:pb-16">
      <div className="max-w-3xl mx-auto px-4 sm:px-6">

        {/* Header */}
        <div className="text-center mb-8">
          <span className="text-3xl mb-2 block">🌾</span>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">
            Post Free Ad on Mandi
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 mt-1">
            Connect directly with buyers & farmers in your village and nearby clusters.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-gray-200 p-6 sm:p-8 shadow-xs space-y-6">

          {/* 1. Listing Type Toggle */}
          <div>
            <label className="form-label font-bold">What do you want to do?</label>
            <div className="grid grid-cols-2 gap-4">
              <label
                className={`flex items-center justify-center gap-2 p-3.5 rounded-xl border-2 cursor-pointer transition-all ${
                  formData.listing_type === 'sell'
                    ? 'border-primary bg-green-50 text-primary font-bold shadow-xs'
                    : 'border-gray-200 text-gray-600 hover:border-gray-300'
                }`}
              >
                <input
                  type="radio"
                  name="listing_type"
                  value="sell"
                  checked={formData.listing_type === 'sell'}
                  onChange={handleChange}
                  className="sr-only"
                />
                <span className="text-xl">💰</span>
                <span>I Want to SELL (बेचना है)</span>
              </label>

              <label
                className={`flex items-center justify-center gap-2 p-3.5 rounded-xl border-2 cursor-pointer transition-all ${
                  formData.listing_type === 'buy'
                    ? 'border-amber-600 bg-amber-50 text-amber-800 font-bold shadow-xs'
                    : 'border-gray-200 text-gray-600 hover:border-gray-300'
                }`}
              >
                <input
                  type="radio"
                  name="listing_type"
                  value="buy"
                  checked={formData.listing_type === 'buy'}
                  onChange={handleChange}
                  className="sr-only"
                />
                <span className="text-xl">🛒</span>
                <span>I Want to BUY (खरीदना है)</span>
              </label>
            </div>
          </div>

          {/* 2. Category */}
          <div>
            <label className="form-label font-bold">Select Category</label>
            <select
              name="category"
              value={formData.category}
              onChange={handleChange}
              className="input-field bg-white"
            >
              {CATEGORIES.filter((c) => c.id !== 'all').map((c) => (
                <option key={c.id} value={c.id === 'grains' ? 'produce' : c.id}>
                  {c.icon} {c.name}
                </option>
              ))}
              <option value="other">Other</option>
            </select>
          </div>

          {/* 3. Title */}
          <div>
            <label className="form-label font-bold">Ad Title / शीर्षक</label>
            <input
              type="text"
              name="title"
              maxLength={255}
              value={formData.title}
              onChange={handleChange}
              placeholder="e.g. Fresh Sharbati Wheat 40 Quintal, Desi Gir Cow, John Deere Tractor"
              className="input-field"
              required
            />
          </div>

          {/* 4. Price & Quantity Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="form-label font-bold">Price (₹ INR)</label>
              <div className="relative flex items-center">
                <span className="absolute left-3 text-gray-500 font-bold">₹</span>
                <input
                  type="number"
                  name="price"
                  min="0.01"
                  step="0.01"
                  value={formData.price}
                  onChange={handleChange}
                  placeholder="2400"
                  className="input-field pl-8 font-bold"
                  required
                />
              </div>
            </div>

            <div>
              <label className="form-label font-bold">Per Unit (प्रति इकाई)</label>
              <select
                name="price_unit"
                value={formData.price_unit}
                onChange={handleChange}
                className="input-field bg-white"
              >
                <option value="quintal">Per Quintal (क्विंटल)</option>
                <option value="kg">Per kg (किलो)</option>
                <option value="litre">Per Litre (लीटर)</option>
                <option value="piece">Per Piece / Head (पीस/नग)</option>
                <option value="hour">Per Hour (प्रति घंटा)</option>
                <option value="acre">Per Acre (प्रति एकड़)</option>
                <option value="bag (50kg)">Per Bag 50kg (बोरी)</option>
                <option value="animal">Per Animal (प्रति पशु)</option>
              </select>
            </div>
          </div>

          {/* 5. Quantity & Negotiable */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
            <div>
              <label className="form-label">Available Quantity (कुल मात्रा)</label>
              <div className="flex gap-2">
                <input
                  type="number"
                  name="quantity"
                  min="0.01"
                  step="any"
                  value={formData.quantity}
                  onChange={handleChange}
                  placeholder="e.g. 50"
                  className="input-field"
                />
                <select
                  name="unit"
                  value={formData.unit}
                  onChange={handleChange}
                  className="input-field bg-white w-32"
                >
                  <option value="Quintal">Quintal</option>
                  <option value="kg">kg</option>
                  <option value="Litre">Litre</option>
                  <option value="Pieces">Pieces</option>
                  <option value="Bags">Bags</option>
                  <option value="Tractor">Tractor</option>
                </select>
              </div>
            </div>

            <div className="pt-4">
              <label className="flex items-center gap-2 cursor-pointer p-3 bg-gray-50 rounded-xl border border-gray-200 hover:bg-gray-100 transition-colors">
                <input
                  type="checkbox"
                  name="price_negotiable"
                  checked={formData.price_negotiable}
                  onChange={handleChange}
                  className="w-4 h-4 text-primary rounded-md focus:ring-primary"
                />
                <span className="text-xs font-semibold text-gray-800">
                  🤝 Price Negotiable (बातचीत संभव है)
                </span>
              </label>
            </div>
          </div>

          {/* 6. Village Location */}
          <div>
            <label className="form-label font-bold">Your Village / Location</label>
            <input
              name="village"
              required
              maxLength={255}
              value={formData.village}
              onChange={handleChange}
              className="input-field bg-white"
            />
          </div>

          {/* 7. Image Upload & Previews */}
          <div>
            <label className="form-label font-bold">Photos / तस्वीरें (Max 5)</label>

            <div className="grid grid-cols-3 sm:grid-cols-5 gap-3 mb-3">
              {images.map((img, idx) => (
                <div key={img.url} className="relative aspect-square rounded-xl overflow-hidden border border-gray-200 group">
                  <img src={img.url} alt={img.file.name} className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => removeImage(idx)}
                    aria-label={`Remove ${img.file.name}`}
                    className="absolute top-1 right-1 bg-red-600 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs shadow-md"
                  >
                    ✕
                  </button>
                </div>
              ))}

              {images.length < 5 && (
                <label className="aspect-square rounded-xl border-2 border-dashed border-gray-300 hover:border-primary flex flex-col items-center justify-center cursor-pointer bg-gray-50 hover:bg-green-50/50 transition-colors text-center p-2">
                  <span className="text-2xl text-gray-400">📸</span>
                  <span className="text-[10px] text-gray-500 font-semibold mt-1">+ Add Photo</span>
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png,.webp,.gif"
                    multiple
                    onChange={handleImageUpload}
                    className="sr-only"
                  />
                </label>
              )}
            </div>
            <p className="text-[11px] text-gray-400">
              JPEG, PNG, WebP or GIF, up to 5 MB each.
            </p>
          </div>

          {/* 8. Description */}
          <div>
            <label className="form-label font-bold">Description / विवरण</label>
            <textarea
              name="description"
              maxLength={1024}
              value={formData.description}
              onChange={handleChange}
              rows={4}
              placeholder="Mention quality, moisture content, breed details, exact pickup location, tractor attachments included..."
              className="input-field"
            />
          </div>

          {error && <p role="alert" className="form-error text-center">{error}</p>}

          {/* Submit CTA */}
          <button
            type="submit"
            disabled={loading}
            className="w-full btn-primary py-4 text-base font-bold rounded-xl shadow-md hover:shadow-lg flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <span className="spinner w-5 h-5 border-2"></span>
                <span>Publishing Listing to Mandi...</span>
              </>
            ) : (
              <span>Create Listing (विज्ञापन प्रकाशित करें) →</span>
            )}
          </button>

        </form>

      </div>
    </div>
  );
}
