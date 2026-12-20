import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getServices } from '../../services/api/servicesApi';
import { getCustomerTypes } from '../../common/api/commonApi';
import { DateInput } from '../../../components/ui/DateInput';

const REQUIRED_PRICE_CODES = ['PRM', 'CNT', 'OCE', 'VIS', 'OFF'];

export function MenuForm({ initialData, onSubmit, onCancel, isSubmitting }) {
  const navigate = useNavigate();
  const isEdit = !!initialData;
  const [prevInitialData, setPrevInitialData] = useState(initialData);
  const [services, setServices] = useState([]);
  const [customerTypes, setCustomerTypes] = useState([]);

  // Base Form Data
  const [formData, setFormData] = useState(() => ({
    MENUCODE: initialData?.MENUCODE || '',
    SHORTNAME: initialData?.SHORTNAME || '',
    ITEMNAME: initialData?.ITEMNAME || '',
    ITEMDESCR: initialData?.DESCR || initialData?.ITEMDESCR || '',
    ISSPECIAL: initialData?.ISSPECIAL || 0,
    OFFSER: initialData?.ISOFFSER !== undefined ? initialData.ISOFFSER : (initialData?.OFFSER || 0),
    SERVICEID: initialData?.SERVICEID || '',
    STATUS: initialData?.STATUSCODE || initialData?.STATUS || 'ACT',
    CHGREASON: ''
  }));

  // Initial Pricing State (Add Mode)
  const todayStr = new Date().toISOString().split('T')[0];
  const [effFrom, setEffFrom] = useState(todayStr);
  const [basePrice, setBasePrice] = useState('');
  const [prices, setPrices] = useState({});
  const [errors, setErrors] = useState({});

  useEffect(() => {
    Promise.all([
      getServices().catch(() => []),
      getCustomerTypes().catch(() => [])
    ]).then(([servicesData, ctypesData]) => {
      setServices(Array.isArray(servicesData) ? servicesData : []);
      const ctypes = Array.isArray(ctypesData) ? ctypesData : [];
      setCustomerTypes(ctypes);

      if (!isEdit) {
        const initialPrices = {};
        ctypes.forEach((ct) => {
          initialPrices[ct.CTYPECODE] = '';
        });
        setPrices(initialPrices);
      }
    });
  }, [isEdit]);

  if (initialData !== prevInitialData) {
    setPrevInitialData(initialData);
    setFormData({
      MENUCODE: initialData?.MENUCODE || '',
      SHORTNAME: initialData?.SHORTNAME || '',
      ITEMNAME: initialData?.ITEMNAME || '',
      ITEMDESCR: initialData?.DESCR || initialData?.ITEMDESCR || '',
      ISSPECIAL: initialData?.ISSPECIAL || 0,
      OFFSER: initialData?.ISOFFSER !== undefined ? initialData.ISOFFSER : (initialData?.OFFSER || 0),
      SERVICEID: initialData?.SERVICEID || '',
      STATUS: initialData?.STATUSCODE || initialData?.STATUS || 'ACT',
      CHGREASON: ''
    });
  }

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? (checked ? 1 : 0) : value
    }));
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: '' }));
    }
  };

  const handlePriceChange = (ctypeCode, val) => {
    setPrices(prev => ({
      ...prev,
      [ctypeCode]: val
    }));
    if (errors[`price_${ctypeCode}`] || errors.pricing) {
      setErrors(prev => ({ ...prev, [`price_${ctypeCode}`]: '', pricing: '' }));
    }
  };

  const handleApplyBasePrice = () => {
    if (basePrice === '' || !Number.isFinite(Number(basePrice)) || Number(basePrice) < 0) return;
    const updated = {};
    customerTypes.forEach(ct => {
      updated[ct.CTYPECODE] = basePrice;
    });
    setPrices(updated);
    setErrors(prev => ({ ...prev, pricing: '' }));
  };

  const validate = () => {
    const newErrors = {};
    if (!formData.SHORTNAME.trim()) newErrors.SHORTNAME = 'Short Name is required';
    if (!formData.ITEMNAME.trim()) newErrors.ITEMNAME = 'Item Name is required';
    if (isEdit && !formData.CHGREASON?.trim()) newErrors.CHGREASON = 'Change reason is required';

    // In Add Mode, validate pricing
    if (!isEdit) {
      if (!effFrom) newErrors.effFrom = 'Effective Date is required';
      
      REQUIRED_PRICE_CODES.forEach((code) => {
        const val = prices[code];
        if (val === '' || val === null || val === undefined || !Number.isFinite(Number(val))) {
          newErrors[`price_${code}`] = 'Enter a price for this customer type.';
          return;
        }
        const num = Number(val);
        if (num < 0 || num > 99999999.99) {
          newErrors[`price_${code}`] = 'Price must be between 0.00 and 99,999,999.99';
        }
      });
      if (!REQUIRED_PRICE_CODES.every((code) => customerTypes.some((ct) => ct.CTYPECODE === code))) {
        newErrors.pricing = 'Required customer type configuration is incomplete. Refresh and try again.';
      } else if (Object.keys(newErrors).some((key) => key.startsWith('price_'))) {
        newErrors.pricing = 'Enter a valid price for each customer type.';
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;
    
    // Clean up payload
    const payload = { ...formData };
    if (!payload.ITEMDESCR) payload.ITEMDESCR = null;
    payload.DESCR = payload.ITEMDESCR;
    payload.SERVICEID = payload.SERVICEID ? Number(payload.SERVICEID) : null;
    payload.ISSPECIAL = Number(formData.ISSPECIAL || 0);
    payload.OFFSER = Number(formData.OFFSER || 0);
    payload.ISOFFSER = payload.OFFSER;
    
    // MENUCODE is auto-generated by procedure CMSGENAUTO on insert
    delete payload.MENUCODE;
    if (!isEdit) {
      delete payload.STATUS;
      delete payload.CHGREASON;

      // Attach initial pricing payload
      const validPrices = REQUIRED_PRICE_CODES.map((code) => ({
          CTYPECODE: code,
          PRICE: Number(prices[code])
        }));
      payload.PRICING = {
        EFFFROM: effFrom || todayStr,
        PRICES: validPrices
      };
    }

    onSubmit(payload);
  };

  const handleNavigateToPricing = () => {
    if (initialData?.MENUITEMID) {
      onCancel();
      navigate(`/pricing?itemId=${initialData.MENUITEMID}`);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col my-8 max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between" style={{ backgroundColor: '#0F172A' }}>
          <div>
            <h2 className="text-lg font-bold font-grotesk text-white">
              {isEdit ? 'Edit Menu Item' : 'Add New Menu Item & Pricing'}
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              {isEdit ? 'Update catalog details or navigate to manage price schedules.' : 'Define item metadata and assign initial customer rates in a single step.'}
            </p>
          </div>
          <button 
            onClick={onCancel}
            className="text-white/60 hover:text-white transition-colors focus:outline-none p-1 rounded-lg hover:bg-white/10"
            type="button"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto">
          <div className="p-6 space-y-6">
            
            {/* Section 1: Item Details */}
            <div>
              <div className="flex items-center gap-2 mb-3">
                <span className="w-2 h-2 rounded-full bg-orange-500"></span>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 font-grotesk">Item Details</h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[0.75rem] font-semibold text-slate-700 mb-1">
                    Menu Code
                  </label>
                  <input
                    type="text"
                    name="MENUCODE"
                    value={isEdit ? formData.MENUCODE : 'Auto-generated (e.g. ITM...)'}
                    disabled
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-slate-100 text-slate-500 font-mono cursor-not-allowed"
                  />
                </div>

                <div>
                  <label className="block text-[0.75rem] font-semibold text-slate-700 mb-1">
                    Short Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="SHORTNAME"
                    value={formData.SHORTNAME}
                    onChange={handleChange}
                    maxLength={30}
                    className={`w-full px-3 py-2 text-sm border rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/50 transition-all ${
                      errors.SHORTNAME ? 'border-red-300 ring-1 ring-red-300' : 'border-slate-200'
                    }`}
                    placeholder="e.g. Veg Thali"
                  />
                  {errors.SHORTNAME && <p className="text-red-500 text-[0.65rem] mt-1">{errors.SHORTNAME}</p>}
                </div>
              </div>

              <div className="mt-4">
                <label className="block text-[0.75rem] font-semibold text-slate-700 mb-1">
                  Full Item Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  name="ITEMNAME"
                  value={formData.ITEMNAME}
                  onChange={handleChange}
                  maxLength={100}
                  className={`w-full px-3 py-2 text-sm border rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/50 transition-all ${
                    errors.ITEMNAME ? 'border-red-300 ring-1 ring-red-300' : 'border-slate-200'
                  }`}
                  placeholder="e.g. Standard Vegetarian Thali"
                />
                {errors.ITEMNAME && <p className="text-red-500 text-[0.65rem] mt-1">{errors.ITEMNAME}</p>}
              </div>

              <div className="mt-4">
                <label className="block text-[0.75rem] font-semibold text-slate-700 mb-1">
                  Description
                </label>
                <textarea
                  name="ITEMDESCR"
                  value={formData.ITEMDESCR}
                  onChange={handleChange}
                  maxLength={255}
                  rows={2}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/50 transition-all resize-none"
                  placeholder="Optional description of ingredients or portion details..."
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
                <div>
                  <label className="block text-[0.75rem] font-semibold text-slate-700 mb-1">
                    Primary Service / Meal Category
                  </label>
                  <select
                    name="SERVICEID"
                    value={formData.SERVICEID}
                    onChange={handleChange}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/50 transition-all"
                  >
                    <option value="">All Services / Generic (Any Meal)</option>
                    {services.map((s) => (
                      <option key={s.SERVICEID} value={s.SERVICEID}>
                        {s.SERVNAME} ({s.SERVCODE})
                      </option>
                    ))}
                  </select>
                  <p className="text-[0.65rem] text-slate-400 mt-1">Used for smart menu template matching</p>
                </div>

                <div className="space-y-3 pt-2 sm:pt-4">
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="ISSPECIAL"
                      name="ISSPECIAL"
                      checked={formData.ISSPECIAL === 1}
                      onChange={handleChange}
                      className="w-4 h-4 text-orange-500 border-slate-300 rounded focus:ring-orange-500 cursor-pointer"
                    />
                    <label htmlFor="ISSPECIAL" className="text-sm font-medium text-slate-700 cursor-pointer">
                      Mark as Special Item
                    </label>
                  </div>

                  <div className="flex items-start gap-2">
                    <input
                      type="checkbox"
                      id="OFFSER"
                      name="OFFSER"
                      checked={formData.OFFSER === 1}
                      onChange={handleChange}
                      className="w-4 h-4 mt-0.5 text-orange-500 border-slate-300 rounded focus:ring-orange-500 cursor-pointer"
                    />
                    <div>
                      <label htmlFor="OFFSER" className="text-sm font-medium text-slate-700 cursor-pointer flex items-center gap-1.5">
                        <span>Available for Official Catering</span>
                        <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-200">
                          Official
                        </span>
                      </label>
                      <p className="text-[0.65rem] text-slate-400">
                        Enables this item to be selected when configuring Official Services & Combos.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Section 2: Pricing Configuration (Only in Add Mode) */}
            {!isEdit ? (
              <div className="pt-4 border-t border-slate-100">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 font-grotesk">
                      Initial Price Configuration
                    </h3>
                  </div>
                  <span className="text-[0.68rem] font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                    Effective Immediately
                  </span>
                </div>

                {errors.pricing && (
                  <div className="mb-3 p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-rose-700 text-xs font-medium">
                    {errors.pricing}
                  </div>
                )}

                {/* Date & Quick Fill Bar */}
                <div className="bg-slate-50/80 border border-slate-200/80 p-4 rounded-xl space-y-3 mb-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[0.72rem] font-semibold text-slate-700 mb-1">
                        Effective From Date <span className="text-red-500">*</span>
                      </label>
                      <DateInput
                        value={effFrom}
                        onChange={(e) => setEffFrom(e.target.value)}
                        className={`w-full px-3 py-1.5 text-xs bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500/30 ${
                          errors.effFrom ? 'border-red-300' : 'border-slate-300'
                        }`}
                      />
                    </div>

                    <div>
                      <label className="block text-[0.72rem] font-semibold text-slate-700 mb-1">
                        Quick Fill Base Rate (₹)
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          placeholder="e.g. 50"
                          value={basePrice}
                          onChange={(e) => setBasePrice(e.target.value)}
                          className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500/30"
                        />
                        <button
                          type="button"
                          onClick={handleApplyBasePrice}
                          className="px-3 py-1.5 text-xs font-semibold text-slate-800 bg-slate-200 hover:bg-slate-300 rounded-lg transition-colors whitespace-nowrap"
                        >
                          Apply to All
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Customer Types Rate Matrix */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {customerTypes.map((ct) => (
                    <div 
                      key={ct.CTYPECODE}
                      className="flex items-center justify-between p-3 bg-white border border-slate-200 rounded-xl hover:border-slate-300 transition-all shadow-2xs"
                    >
                      <div>
                        <div className="text-xs font-bold text-slate-800">{ct.CTYPENAME}</div>
                        <div className="text-[0.65rem] font-mono text-slate-400 uppercase">{ct.CTYPECODE}</div>
                      </div>
                      <div className="w-28 relative">
                        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">
                          ₹
                        </span>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          max="99999999.99"
                          placeholder="0.00"
                          value={prices[ct.CTYPECODE] || ''}
                          onChange={(e) => handlePriceChange(ct.CTYPECODE, e.target.value)}
                          className={`w-full pl-6 pr-2 py-1.5 text-xs font-bold text-right text-slate-900 border rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/50 ${
                            errors[`price_${ct.CTYPECODE}`] ? 'border-red-300 ring-1 ring-red-300' : 'border-slate-300'
                          }`}
                        />
                      </div>
                    </div>
                  ))}
                </div>
                <p className="text-[0.68rem] text-slate-400 mt-2">
                  * Future price revisions, histories, and deactivations can be scheduled at any time on the Pricing page.
                </p>
              </div>
            ) : (
              /* Edit Mode: Change Reason + Pricing Link Callout */
              <div className="pt-4 border-t border-slate-100 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[0.75rem] font-semibold text-slate-700 mb-1">
                      Status <span className="text-red-500">*</span>
                    </label>
                    <select
                      name="STATUS"
                      value={formData.STATUS}
                      onChange={handleChange}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/50 transition-all"
                    >
                      <option value="ACT">Active</option>
                      <option value="DIS">Inactive</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[0.75rem] font-semibold text-slate-700 mb-1">
                      Reason for Change <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      name="CHGREASON"
                      value={formData.CHGREASON}
                      onChange={handleChange}
                      maxLength={255}
                      className={`w-full px-3 py-2 text-sm border rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/50 transition-all ${
                        errors.CHGREASON ? 'border-red-300 ring-1 ring-red-300' : 'border-slate-200'
                      }`}
                      placeholder="e.g. Updated item recipe description"
                    />
                    {errors.CHGREASON && <p className="text-red-500 text-[0.65rem] mt-1">{errors.CHGREASON}</p>}
                  </div>
                </div>

                {/* Dedicated Pricing Callout in Edit Mode */}
                <div className="p-4 bg-blue-50/70 border border-blue-100 rounded-xl flex items-center justify-between">
                  <div>
                    <div className="text-xs font-bold text-blue-900">Need to update or schedule item prices?</div>
                    <div className="text-[0.7rem] text-blue-700/80 mt-0.5">
                      Price changes are date-versioned and audited through the Pricing module.
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleNavigateToPricing}
                    className="px-3.5 py-1.5 text-xs font-semibold text-blue-700 bg-white border border-blue-200 rounded-lg hover:bg-blue-50 transition-colors shadow-2xs whitespace-nowrap"
                  >
                    Manage Price Bands →
                  </button>
                </div>
              </div>
            )}
            
          </div>

          {/* Footer */}
          <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 text-sm font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 hover:text-slate-900 transition-colors focus:outline-none"
              disabled={isSubmitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 text-sm font-semibold text-slate-900 bg-orange-500 rounded-lg hover:bg-orange-400 transition-colors shadow-sm focus:outline-none disabled:opacity-70 flex items-center gap-2"
            >
              {isSubmitting && (
                <svg className="animate-spin h-4 w-4 text-slate-900" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
              )}
              {isEdit ? 'Save Changes' : 'Save & Publish Item'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

