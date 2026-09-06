/**
 * i18n.js — SokoShamba Multi-Language Support (English / Kiswahili)
 * SokoShamba by VirrTech
 */
const translations = {
  en: {
    // Navigation
    home: 'Home', marketplace: 'Marketplace', founder: 'Founder', about: 'About',
    contact: 'Contact', startFarming: 'Start Farming', farmTools: 'Farm Tools',
    services: 'Services', cart: 'Cart', orders: 'My Orders', login: 'Login',
    getStarted: 'Get Started', logout: 'Log out', profile: 'Profile',
    settings: 'Settings', notifications: 'Notifications',
    // Dashboard
    myDashboard: 'My Dashboard', adminConsole: 'Admin Console',
    riderHub: 'Rider Hub', sellProduct: 'Sell a Product',
    // Product
    addToCart: 'Add to Cart', details: 'Details', outOfStock: 'Out of Stock',
    inStock: 'in stock', verifiedFarmer: 'Verified Farmer',
    // Checkout
    delivery: 'Delivery', payment: 'Payment', subtotal: 'Subtotal',
    serviceFee: 'Service Fee', deliveryFee: 'Delivery Fee', total: 'Total',
    payNow: 'Pay Now', proceedToPayment: 'Proceed to Payment',
    deliveryDestination: 'Delivery Destination',
    recipientName: 'Recipient Full Name',
    recipientPhone: 'Recipient Phone Number',
    recipientEmail: 'Recipient Email Address',
    destinationCounty: 'Destination County', town: 'Town / Landmark',
    exactAddress: 'Exact Street Address / Landmark',
    // Order tracking
    orderActive: 'Order Active & Paid', inTransit: 'In Transit',
    delivered: 'Delivered', escrowProtected: 'Escrow Protected',
    trackOrder: 'Track Order', orderPlaced: 'Order Placed',
    // Marketplace
    searchProducts: 'Search products…', filters: 'Filters',
    category: 'Category', county: 'County', priceRange: 'Price Range',
    apply: 'Apply', clearAll: 'Clear All', sortBy: 'Sort by',
    newest: 'Newest', priceLowHigh: 'Price: Low to High',
    priceHighLow: 'Price: High to Low', loadMore: 'Load More',
    noProducts: 'No products found', tryDifferent: 'Try a different search or clear filters.',
    // Common
    save: 'Save', cancel: 'Cancel', confirm: 'Confirm', delete: 'Delete',
    loading: 'Loading…', error: 'Something went wrong', success: 'Success',
    // Footer
    connecting: "Connecting Kenya's Agricultural Community",
    support: 'Customer Support', privacy: 'Privacy Policy',
    terms: 'Terms of Service', help: 'Help Center',
    // Farmer dashboard
    myProducts: 'My Products', totalSales: 'Total Sales',
    pendingPayouts: 'Pending Payouts', addNewProduct: 'Add New Product',
    // Bulk orders
    bulkOrder: 'Bulk Order', bulkOrderDesc: 'For hotels, restaurants, schools and institutions',
    requestQuote: 'Request Quote', minimumOrder: 'Minimum Order',
  },
  sw: {
    // Navigation
    home: 'Nyumbani', marketplace: 'Soko', founder: 'Mwanzilishi', about: 'Kuhusu',
    contact: 'Wasiliana', startFarming: 'Anza Kilimo', farmTools: 'Zana za Kilimo',
    services: 'Huduma', cart: 'Kikapu', orders: 'Agizo Zangu', login: 'Ingia',
    getStarted: 'Anza', logout: 'Ondoka', profile: 'Wasifu',
    settings: 'Mipangilio', notifications: 'Arifa',
    // Dashboard
    dashMyDashboard: 'Dashibodi Yangu', adminConsole: 'Dashibodi ya Msimamizi',
    riderHub: 'Kituo cha Dereva', sellProduct: 'Uza Bidhaa',
    // Product
    addToCart: 'Ongeza Kwenye Kikapu', details: 'Maelezo', outOfStock: 'Imeisha',
    inStock: 'ipo sokoni', verifiedFarmer: 'Mkulima Imethibitishwa',
    // Checkout
    delivery: 'Usafirishaji', payment: 'Malipo', subtotal: 'Jumla Ndogo',
    serviceFee: 'Ada ya Huduma', deliveryFee: 'Ada ya Usafirishaji', total: 'Jumla',
    payNow: 'Lipa Sasa', proceedToPayment: 'Endelea kwa Malipo',
    deliveryDestination: 'Mahali pa Kufikisha',
    recipientName: 'Jina la Mpokeaji',
    recipientPhone: 'Nambari ya Simu ya Mpokeaji',
    recipientEmail: 'Barua Pepe ya Mpokeaji',
    destinationCounty: 'Kaunti ya Kufikisha', town: 'Mji / Alama',
    exactAddress: 'Anwani Kamili / Alama',
    // Order tracking
    orderActive: 'Agizo Limelipiwa', inTransit: 'Njiani',
    delivered: 'Imefikishwa', escrowProtected: 'Imelindwa na Escrow',
    trackOrder: 'Fuatilia Agizo', orderPlaced: 'Agizo Limewekwa',
    // Marketplace
    searchProducts: 'Tafuta bidhaa…', filters: 'Vichujio',
    category: 'Jamii', county: 'Kaunti', priceRange: 'Bei',
    apply: 'Tumia', clearAll: 'Futa Zote', sortBy: 'Panga kwa',
    newest: 'Mpya', priceLowHigh: 'Bei: Chini hadi Juu',
    priceHighLow: 'Bei: Juu hadi Chini', loadMore: 'Pakia Zaidi',
    noProducts: 'Hakuna bidhaa zilizopatikana', tryDifferent: 'Jaribu utafutaji tofauti au futa vichujio.',
    // Common
    save: 'Hifadhi', cancel: 'Ghairi', confirm: 'Thibitisha', delete: 'Futa',
    loading: 'Inapakia…', error: 'Kuna kosa limetokea', success: 'Imefanikiwa',
    // Footer
    connecting: 'Tunaunganisha Jamii ya Kilimo ya Kenya',
    support: 'Msaada wa Wateja', privacy: 'Sera ya Faragha',
    terms: 'Masharti ya Huduma', help: 'Kituo cha Msaada',
    // Farmer dashboard
    myProducts: 'Bidhaa Zangu', totalSales: 'Mauzo Jumla',
    pendingPayouts: 'Malipo Yanayosubiri', addNewProduct: 'Ongeza Bidhaa Mpya',
    // Bulk orders
    bulkOrder: 'Agizo Kubwa', bulkOrderDesc: 'Kwa hoteli, mikahawa, shule na taasisi',
    requestQuote: 'Omba Bei', minimumOrder: 'Agizo la Chini',
  }
};

let currentLang = localStorage.getItem('sokoshamba:lang') || 'en';

export function t(key) {
  return translations[currentLang]?.[key] || translations.en[key] || key;
}

export function getLang() {
  return currentLang;
}

export function setLang(lang) {
  if (translations[lang]) {
    currentLang = lang;
    localStorage.setItem('sokoshamba:lang', lang);
    document.documentElement.lang = lang;
    // Trigger re-render if needed
    window.dispatchEvent(new CustomEvent('langchange', { detail: { lang } }));
  }
}

export function renderLanguageSwitcher() {
  return `
    <div style="display:inline-flex;align-items:center;gap:6px;font-size:13px">
      <button onclick="window.setLang && window.setLang('en')" style="background:${currentLang === 'en' ? '#0f5132' : 'transparent'};color:${currentLang === 'en' ? '#fff' : '#64748b'};border:1px solid #e2e8f0;padding:3px 10px;border-radius:4px;cursor:pointer;font-size:12px;font-weight:600">EN</button>
      <button onclick="window.setLang && window.setLang('sw')" style="background:${currentLang === 'sw' ? '#0f5132' : 'transparent'};color:${currentLang === 'sw' ? '#fff' : '#64748b'};border:1px solid #e2e8f0;padding:3px 10px;border-radius:4px;cursor:pointer;font-size:12px;font-weight:600">SW</button>
    </div>`;
}

// Expose globally for inline onclick handlers
if (typeof window !== 'undefined') {
  window.setLang = setLang;
  window.t = t;
  window.getLang = getLang;
}

export default { t, getLang, setLang, renderLanguageSwitcher };
