import { Link } from 'react-router-dom';

const YEAR = new Date().getFullYear();

const HOW_STEPS = [
  {
    icon: '📝',
    title: 'List Locally',
    text: 'Sellers post what they have — vegetables, grains, livestock, seeds, tools — or what they want to buy.',
  },
  {
    icon: '🔍',
    title: 'Discover Nearby',
    text: 'Buyers browse listings filtered by village, distance (2 km, 5 km, 10 km), and category.',
  },
  {
    icon: '💬',
    title: 'Connect Directly',
    text: 'Talk by phone or in-app chat to negotiate price, confirm availability, and arrange pickup.',
  },
  {
    icon: '🌱',
    title: 'Save Time & Money',
    text: 'No unnecessary travel. No middlemen. No surprises at the weekly market.',
  },
];

const FEATURES = [
  {
    icon: '📍',
    title: 'Local Village Listings',
    text: 'See what is for sale or wanted in your village and nearby areas. Search by distance, category, and village name.',
  },
  {
    icon: '🔄',
    title: 'Buy & Sell Listings',
    text: 'Post items to sell and items you are looking for. Create multiple listings, update availability, manage your profile.',
  },
  {
    icon: '💬',
    title: 'Direct Negotiation',
    text: 'Contact buyers and sellers directly via phone or chat. Agree on fair price without intermediaries.',
  },
  {
    icon: '🐐',
    title: 'Diverse Categories',
    text: 'Produce, livestock, farm tools, seeds, tractor rental, transportation and local services — all in one place.',
  },
  {
    icon: '🧭',
    title: 'Hyperlocal Radius Filters',
    text: 'Filter everything within 2 km, 5 km or 10 km. Only travel for trades that are actually worth it.',
  },
  {
    icon: '🌍',
    title: 'Village-First Design',
    text: 'Clear visuals, easy photo uploads, and simple flows built for every level of tech comfort.',
  },
];

const CATEGORIES = [
  { icon: '🥕', title: 'Produce & Crops', text: 'Vegetables, grains, fruits, fodder' },
  { icon: '🐄', title: 'Livestock & Animals', text: 'Cows, buffaloes, goats, chickens' },
  { icon: '🧰', title: 'Farm Tools & Services', text: 'Seeds, fertilizers, equipment rental' },
  { icon: '🚜', title: 'Local Services', text: 'Tractor rent, transport, farm labor' },
];

const STATS = [
  { value: '0%', label: 'Commission on every trade' },
  { value: '10 km', label: 'Hyperlocal village radius' },
  { value: '4', label: 'Trade categories covered' },
  { value: '6+', label: 'Villages live near Rampur' },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-white text-dark">

      {/* ===== Header ===== */}
      <header className="sticky top-0 z-40 bg-gray-900 backdrop-blur border-b border-gray-800">
        <div className="container-primary flex items-center justify-between h-16 sm:h-20 gap-3">
          <Link to="/" className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center text-white text-xl shadow-md">
              🌾
            </div>
            <div className="flex flex-col">
              <span className="text-xl font-bold tracking-tight text-white leading-tight">Mandi</span>
              <span className="text-[10px] text-gray-400 font-medium tracking-wide">गाँव का बाज़ार • Hyperlocal</span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-8 text-sm font-semibold text-gray-200">
            <a href="#how-it-works" className="text-gray-200 hover:text-green-400 transition-colors">How it Works</a>
            <a href="#features" className="text-gray-200 hover:text-green-400 transition-colors">Features</a>
            <a href="#categories" className="text-gray-200 hover:text-green-400 transition-colors">Categories</a>
            <Link to="/auth?tab=phone" className="text-gray-200 hover:text-green-400 transition-colors">Browse Market</Link>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              to="/auth?tab=phone"
              className="border-2 border-green-400 text-green-400 hover:bg-gray-800 font-semibold text-xs sm:text-sm py-1.5 sm:py-2 px-3 sm:px-5 rounded-full transition-colors"
            >
              Sign In
            </Link>
            <Link
              to="/auth?tab=register"
              className="bg-primary hover:bg-green-800 text-white font-semibold text-xs sm:text-sm py-1.5 sm:py-2 px-3 sm:px-5 rounded-full shadow-xs hover:shadow transition-all"
            >
              Sign Up Free
            </Link>
          </div>
        </div>
      </header>

      {/* ===== Hero ===== */}
      <section className="relative overflow-hidden bg-gradient-to-br from-amber-50 via-white to-green-50">
        <div className="absolute inset-0 opacity-[0.07] bg-[radial-gradient(#006400_1px,transparent_1px)] [background-size:22px_22px]"></div>

        <div className="container-primary relative py-14 sm:py-20 grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          {/* Copy */}
          <div>
            <span className="inline-flex items-center gap-2 bg-white border border-green-200 text-primary text-xs font-semibold px-4 py-1.5 rounded-full shadow-xs">
              <span className="w-2 h-2 rounded-full bg-success animate-pulse"></span>
              Live in Rampur & nearby 6 villages
            </span>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-dark leading-tight mt-6">
              Your village market,
              <span className="text-primary block">before you travel to it.</span>
            </h1>

            <p className="text-base sm:text-lg text-gray-600 mt-5 max-w-xl leading-relaxed">
              Mandi is a hyperlocal marketplace that connects farmers, sellers, and buyers
              within and across nearby villages — <span className="font-semibold text-dark">before</span> anyone
              spends fuel, time, and effort on the weekly mandi trip.
            </p>

            <div className="flex flex-wrap items-center gap-4 mt-8">
              <Link
                to="/auth?tab=register"
                className="bg-primary hover:bg-green-800 text-white font-semibold py-3.5 px-8 rounded-full shadow-md hover:shadow-lg transition-all text-base"
              >
                Sign Up Free →
              </Link>
              <Link
                to="/auth?tab=phone"
                className="border-2 border-primary text-primary hover:bg-white font-semibold py-3 px-8 rounded-full transition-colors text-base"
              >
                Sign In
              </Link>
              <Link
                to="/auth?tab=register"
                className="text-sm font-semibold text-gray-600 hover:text-primary transition-colors"
              >
                or sign up free to browse →
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 mt-8 text-xs font-medium text-gray-500">
              <span>✓ 100% free & zero commission</span>
              <span>✓ 2–10 km radius filters</span>
              <span>✓ Direct phone & chat negotiation</span>
            </div>
          </div>

          {/* Illustration: mock nearby listings panel */}
          <div className="relative">
            <div className="absolute -top-6 -right-4 w-24 h-24 rounded-full bg-amber-500/20"></div>
            <div className="absolute -bottom-6 -left-4 w-20 h-20 rounded-full bg-primary/10"></div>

            <div className="relative bg-white rounded-3xl border border-gray-200 shadow-xl p-5 sm:p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <p className="text-sm font-bold text-dark">Nearby Listings</p>
                  <p className="text-xs text-gray-500">Within 5 km of Rampur</p>
                </div>
                <span className="text-[11px] font-semibold text-primary bg-green-50 border border-green-200 px-3 py-1 rounded-full">
                  🔎 5 km
                </span>
              </div>

              <div className="space-y-3">
                <div className="flex items-center gap-3 bg-amber-50 border border-amber-100 rounded-xl p-3">
                  <div className="w-10 h-10 rounded-lg bg-white flex items-center justify-center text-xl shadow-xs">🍅</div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-dark truncate">Fresh Tomatoes (Sell)</p>
                    <p className="text-[11px] text-gray-500">2 km • Rampur • 40 kg available</p>
                  </div>
                  <p className="text-sm font-bold text-primary whitespace-nowrap">₹24/kg</p>
                </div>

                <div className="flex items-center gap-3 bg-green-50 border border-green-200 rounded-xl p-3">
                  <div className="w-10 h-10 rounded-lg bg-white flex items-center justify-center text-xl shadow-xs">🐄</div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-dark truncate">HF Cow — Milking (Sell)</p>
                    <p className="text-[11px] text-gray-500">4 km • Dhani • Healthy</p>
                  </div>
                  <p className="text-sm font-bold text-primary whitespace-nowrap">₹42,000</p>
                </div>

                <div className="flex items-center gap-3 bg-gray-50 border border-gray-200 rounded-xl p-3">
                  <div className="w-10 h-10 rounded-lg bg-white flex items-center justify-center text-xl shadow-xs">🚜</div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-dark truncate">Tractor on Rent (Wanted)</p>
                    <p className="text-[11px] text-gray-500">6 km • Khera • 2 hours</p>
                  </div>
                  <p className="text-sm font-bold text-primary whitespace-nowrap">₹700/hr</p>
                </div>
              </div>

              <div className="mt-4 pt-4 border-t border-gray-100 flex items-center justify-between">
                <span className="text-[11px] text-gray-500">📞 Call or chat directly — no middleman</span>
                <span className="text-[11px] font-bold text-success">0% commission</span>
              </div>
            </div>

            <div className="absolute -bottom-5 right-4 sm:right-8 bg-white border border-gray-200 rounded-full shadow-md px-4 py-2 flex items-center gap-2">
              <span className="text-sm">🏡</span>
              <span className="text-[11px] font-semibold text-dark">12 farmers online near you</span>
            </div>
          </div>
        </div>
      </section>

      {/* ===== Problem ===== */}
      <section className="bg-amber-50 border-y border-amber-100">
        <div className="container-primary py-14 sm:py-20">
          <div className="text-center max-w-2xl mx-auto">
            <p className="text-xs font-bold uppercase tracking-widest text-amber-600">The Problem</p>
            <h2 className="text-2xl sm:text-3xl font-bold text-dark mt-3">
              Every week, the same frustration repeats
            </h2>
            <p className="text-gray-600 mt-4">
              Farmers and buyers travel 10–20 km to the weekly mandi — often only to lose time,
              money, and opportunity.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-10">
            <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-xs">
              <div className="w-12 h-12 rounded-xl bg-red-50 flex items-center justify-center text-2xl mb-4">🧺</div>
              <h3 className="text-base font-bold text-dark">Sellers arrive, sell at a loss</h3>
              <p className="text-sm text-gray-600 mt-2">
                Fuel money, hours away from home, and goods transported — all so a middleman
                takes the margin.
              </p>
            </div>

            <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-xs">
              <div className="w-12 h-12 rounded-xl bg-red-50 flex items-center justify-center text-2xl mb-4">🛵</div>
              <h3 className="text-base font-bold text-dark">Buyers travel for nothing</h3>
              <p className="text-sm text-gray-600 mt-2">
                Hours searching for a milking cow, specific seeds, or fresh vegetables — only to
                find them unavailable that day.
              </p>
            </div>

            <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-xs">
              <div className="w-12 h-12 rounded-xl bg-red-50 flex items-center justify-center text-2xl mb-4">🏘️</div>
              <h3 className="text-base font-bold text-dark">Neighbors miss each other</h3>
              <p className="text-sm text-gray-600 mt-2">
                A seller in Village A and a buyer 2 km away never find out about each other —
                until it's too late.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ===== How it Works ===== */}
      <section id="how-it-works" className="bg-white scroll-mt-24">
        <div className="container-primary py-14 sm:py-20">
          <div className="text-center max-w-2xl mx-auto">
            <p className="text-xs font-bold uppercase tracking-widest text-primary">How It Works</p>
            <h2 className="text-2xl sm:text-3xl font-bold text-dark mt-3">
              Four simple steps to a better mandi day
            </h2>
            <p className="text-gray-600 mt-4">
              Mandi works before you leave home — so every trip you make is worth it.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mt-10">
            {HOW_STEPS.map((step, i) => (
              <div key={step.title} className="relative bg-white border border-gray-200 rounded-2xl p-6 hover:shadow-md hover:border-green-200 transition-all">
                <span className="absolute top-4 right-4 text-3xl font-bold text-gray-100">{i + 1}</span>
                <div className="w-12 h-12 rounded-xl bg-green-50 border border-green-100 flex items-center justify-center text-2xl mb-4">
                  {step.icon}
                </div>
                <h3 className="text-base font-bold text-dark">{step.title}</h3>
                <p className="text-sm text-gray-600 mt-2">{step.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== Features ===== */}
      <section id="features" className="bg-green-950 relative overflow-hidden scroll-mt-24">
        <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#fff_1px,transparent_1px)] [background-size:20px_20px]"></div>

        <div className="container-primary relative py-14 sm:py-20">
          <div className="text-center max-w-2xl mx-auto">
            <p className="text-xs font-bold uppercase tracking-widest text-amber-500">Platform Features</p>
            <h2 className="text-2xl sm:text-3xl font-bold text-white mt-3">
              Everything the weekly market gives you — plus control
            </h2>
            <p className="text-green-100/80 mt-4">
              Built for rural India: simple, direct, and free to use.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 mt-10">
            {FEATURES.map((f) => (
              <div key={f.title} className="bg-white/[0.06] border border-white/10 rounded-2xl p-6 hover:bg-white/[0.1] transition-colors">
                <div className="w-11 h-11 rounded-xl bg-amber-500/20 flex items-center justify-center text-xl mb-4">{f.icon}</div>
                <h3 className="text-base font-bold text-white">{f.title}</h3>
                <p className="text-sm text-green-100/70 mt-2 leading-relaxed">{f.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== Categories ===== */}
      <section id="categories" className="bg-amber-50 border-y border-amber-100 scroll-mt-24">
        <div className="container-primary py-14 sm:py-20">
          <div className="text-center max-w-2xl mx-auto">
            <p className="text-xs font-bold uppercase tracking-widest text-amber-600">Categories</p>
            <h2 className="text-2xl sm:text-3xl font-bold text-dark mt-3">
              Trade what your village actually needs
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mt-10">
            {CATEGORIES.map((c) => (
              <div key={c.title} className="bg-white border border-gray-200 rounded-2xl p-6 text-center hover:-translate-y-1 hover:shadow-md transition-all">
                <div className="w-14 h-14 rounded-2xl bg-green-50 border border-green-100 flex items-center justify-center text-3xl mx-auto mb-4">
                  {c.icon}
                </div>
                <h3 className="text-base font-bold text-dark">{c.title}</h3>
                <p className="text-sm text-gray-600 mt-2">{c.text}</p>
              </div>
            ))}
          </div>

          <div className="text-center mt-10">
            <Link
              to="/auth?tab=register"
              className="inline-block border-2 border-primary text-primary hover:bg-white font-semibold py-3 px-8 rounded-full transition-colors"
            >
              Sign up to explore listings →
            </Link>
          </div>
        </div>
      </section>

      {/* ===== Stats ===== */}
      <section className="bg-white">
        <div className="container-primary py-14 sm:py-16">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
            {STATS.map((s) => (
              <div key={s.label} className="text-center bg-gray-50 border border-gray-200 rounded-2xl py-8 px-4">
                <p className="text-3xl sm:text-4xl font-bold text-primary">{s.value}</p>
                <p className="text-xs sm:text-sm text-gray-600 font-medium mt-2">{s.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== Final CTA ===== */}
      <section className="bg-gradient-to-br from-primary via-green-800 to-green-950 relative overflow-hidden">
        <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#fff_1px,transparent_1px)] [background-size:18px_18px]"></div>

        <div className="container-primary relative py-14 sm:py-20 text-center">
          <span className="text-4xl">🌾</span>
          <h2 className="text-2xl sm:text-4xl font-bold text-white mt-4 max-w-2xl mx-auto leading-snug">
            Start trading in your village today — before the next mandi day
          </h2>
          <p className="text-green-100/80 mt-4 max-w-xl mx-auto">
            Create your free village profile, post your first listing in under a minute,
            and let nearby buyers come to you.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-4 mt-8">
            <Link
              to="/auth?tab=register"
              className="bg-white text-primary hover:bg-amber-50 font-bold py-3.5 px-8 rounded-full shadow-md hover:shadow-lg transition-all text-base"
            >
              Sign Up Free
            </Link>
            <Link
              to="/auth?tab=phone"
              className="border-2 border-white/70 text-white hover:bg-white/10 font-semibold py-3 px-8 rounded-full transition-colors text-base"
            >
              Sign In
            </Link>
          </div>

          <p className="text-xs text-green-100/60 mt-6">
            Free forever · Zero commission · Works on any phone
          </p>
        </div>
      </section>

      {/* ===== Footer ===== */}
      <footer className="bg-gray-900 text-gray-300 pt-12 pb-24 sm:pb-12 border-t border-gray-800">
        <div className="container-primary">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 pb-10 border-b border-gray-800">
            <div className="col-span-2 md:col-span-1">
              <div className="flex items-center gap-2 mb-3">
                <span className="text-2xl">🌾</span>
                <span className="text-xl font-bold text-white tracking-tight">Mandi</span>
              </div>
              <p className="text-xs text-gray-400 leading-relaxed mb-4">
                Hyperlocal agricultural marketplace empowering rural producers, farmers, and
                buyers to trade directly in nearby village clusters.
              </p>
              <div className="flex items-center gap-2 text-xs text-green-400 font-semibold">
                <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
                Live in Rampur & nearby 6 villages
              </div>
            </div>

            <div>
              <h5 className="text-white font-semibold text-sm mb-3">Platform</h5>
              <ul className="space-y-2 text-xs text-gray-400">
                <li><a href="#how-it-works" className="hover:text-green-400 text-gray-400">How it Works</a></li>
                <li><a href="#features" className="hover:text-green-400 text-gray-400">Features</a></li>
                <li><a href="#categories" className="hover:text-green-400 text-gray-400">Categories</a></li>
                <li><Link to="/auth?tab=phone" className="hover:text-green-400 text-gray-400">Browse the Market</Link></li>
              </ul>
            </div>

            <div>
              <h5 className="text-white font-semibold text-sm mb-3">Categories</h5>
              <ul className="space-y-2 text-xs text-gray-400">
                <li><Link to="/feed?category=grains" className="hover:text-green-400 text-gray-400">Wheat & Grains (गेहूं)</Link></li>
                <li><Link to="/feed?category=vegetables" className="hover:text-green-400 text-gray-400">Fresh Vegetables (सब्जी)</Link></li>
                <li><Link to="/feed?category=dairy" className="hover:text-green-400 text-gray-400">Milk, Ghee & Curd (दूध-घी)</Link></li>
                <li><Link to="/feed?category=livestock" className="hover:text-green-400 text-gray-400">Cow, Buffalo & Goats (पशु)</Link></li>
              </ul>
            </div>

            <div>
              <h5 className="text-white font-semibold text-sm mb-3">Get Started</h5>
              <ul className="space-y-2 text-xs text-gray-400">
                <li><Link to="/auth?tab=register" className="hover:text-green-400 text-gray-400">Create Free Account</Link></li>
                <li><Link to="/auth?tab=phone" className="hover:text-green-400 text-gray-400">Sign In (Mobile OTP)</Link></li>
                <li><Link to="/auth?tab=email" className="hover:text-green-400 text-gray-400">Sign In (Email)</Link></li>
                <li><Link to="/create-listing" className="hover:text-green-400 text-gray-400">+ Post Free Listing</Link></li>
              </ul>
            </div>
          </div>

          <div className="pt-8 border-t border-gray-800 text-center text-xs text-gray-500">
            <p>© {YEAR} Mandi Marketplace. Empowering Indian Agriculture & Villages.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
