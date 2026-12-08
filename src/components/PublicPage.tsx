import React, { useEffect } from 'react';
import { CURRENCIES, CURRENCY_NAMES, PRICE_LABELS } from '../../shared/pricing';

type Route = 'features' | 'pricing';

export function publicRoute(pathname: string): Route | null {
  const clean = pathname.replace(/\/+$/, '');
  if (clean === '/features') return 'features';
  if (clean === '/pricing') return 'pricing';
  return null;
}

export const META: Record<Route, { title: string; description: string }> = {
  features: {
    title: 'SELL SMART AI: Profit Calculator, Inventory & Order Tool for Online Sellers',
    description:
      'Calculate profit per product, track orders and stock, and generate SEO listings and Instagram captions. Built for small online sellers.',
  },
  pricing: {
    title: 'SELL SMART AI Pricing: 15-Day Free Trial, Then ₹3,000 a Year',
    description:
      'Start with a 15-day free trial. First year ₹3,000, then ₹1,500 per year. Prices in INR, USD, CAD, GBP and AUD.',
  },
};

const Header: React.FC = () => (
  <header className="border-b border-slate-800 px-6 py-4 flex items-center justify-between">
    <a href="/" className="font-extrabold tracking-tight">
      SELL SMART <span className="text-emerald-400">AI</span>
    </a>
    <nav className="flex gap-5 text-sm text-slate-300">
      <a href="/features" className="hover:text-white">Features</a>
      <a href="/pricing" className="hover:text-white">Pricing</a>
      <a href="/" className="text-emerald-400 font-semibold hover:text-emerald-300">Start free trial</a>
    </nav>
  </header>
);

const FeaturesBody: React.FC = () => (
  <>
    <h1 className="text-3xl font-extrabold text-white">What SELL SMART AI does</h1>
    <p className="mt-3 text-slate-300">
      SELL SMART AI is a browser-based tool for small online sellers. It brings profit
      calculation, stock and order tracking, and product marketing copy into one dashboard.
    </p>

    <section className="mt-8">
      <h2 className="text-xl font-bold text-white">Profit calculator</h2>
      <p className="mt-2 text-slate-300">
        Enter your product costs item by item, including cost of goods, shipping and fees.
        See your margin, net profit and break-even price before you set a selling price.
      </p>
    </section>

    <section className="mt-8">
      <h2 className="text-xl font-bold text-white">Orders and inventory</h2>
      <p className="mt-2 text-slate-300">
        Record orders and track stock levels for each product. Stock is deducted when an order
        is confirmed and restored when it is cancelled or refunded. The system blocks sales
        that would take stock below zero, and flags items that fall under your restock threshold.
      </p>
    </section>

    <section className="mt-8">
      <h2 className="text-xl font-bold text-white">Content studio</h2>
      <p className="mt-2 text-slate-300">
        Generate an SEO product title, short and detailed descriptions, meta tags, keyword
        groups, and Instagram, Facebook and Pinterest captions for each product. Save the
        results to a library and export them as CSV.
      </p>
    </section>

    <section className="mt-8">
      <h2 className="text-xl font-bold text-white">Settings and backup</h2>
      <p className="mt-2 text-slate-300">
        Choose your display currency, store name and brand tone. Export a full backup as a
        JSON file and restore it at any time.
      </p>
    </section>
  </>
);

const PricingBody: React.FC = () => (
  <>
    <h1 className="text-3xl font-extrabold text-white">Simple pricing</h1>
    <p className="mt-3 text-slate-300">
      Try SELL SMART AI free for 15 days. After the trial, pay once for the first year.
      Renew each year at the renewal price.
    </p>

    <div className="mt-8 rounded-2xl border border-slate-800 bg-slate-900 p-6">
      <p className="text-sm text-emerald-400 font-semibold uppercase tracking-wider">
        First year
      </p>
      <p className="mt-2 text-4xl font-extrabold text-white">{PRICE_LABELS.INR.first_year}</p>
      <p className="mt-2 text-sm text-slate-400">
        Then {PRICE_LABELS.INR.renewal} per year to renew.
      </p>
    </div>

    <section className="mt-8">
      <h2 className="text-xl font-bold text-white">Prices in your currency</h2>
      <table className="mt-3 w-full text-sm text-slate-300">
        <thead>
          <tr className="text-left text-slate-400">
            <th className="py-2">Currency</th>
            <th className="py-2">First year</th>
            <th className="py-2">Renewal</th>
          </tr>
        </thead>
        <tbody>
          {CURRENCIES.map((c) => (
            <tr key={c} className="border-t border-slate-800">
              <td className="py-2">{CURRENCY_NAMES[c]}</td>
              <td className="py-2">{PRICE_LABELS[c].first_year}</td>
              <td className="py-2">{PRICE_LABELS[c].renewal}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>

    <section className="mt-8">
      <h2 className="text-xl font-bold text-white">How the free trial works</h2>
      <p className="mt-2 text-slate-300">
        Sign up with your email and start the 15-day free trial. You get full access to the
        dashboard during the trial. Payment is due only when you choose to continue after the
        trial ends. Each account can use one free trial.
      </p>
    </section>

    <section className="mt-8">
      <h2 className="text-xl font-bold text-white">Questions</h2>
      <p className="mt-2 text-slate-300">
        Contact us at{' '}
        <a href="mailto:support@aryameshdigisphere.online" className="text-emerald-400 underline">
          support@aryameshdigisphere.online
        </a>.
      </p>
    </section>
  </>
);

export const PublicPage: React.FC<{ route: Route }> = ({ route }) => {
  useEffect(() => {
    document.title = META[route].title;
    let tag = document.querySelector('meta[name="description"]');
    if (!tag) {
      tag = document.createElement('meta');
      tag.setAttribute('name', 'description');
      document.head.appendChild(tag);
    }
    tag.setAttribute('content', META[route].description);
  }, [route]);

  return (
    <div className="min-h-screen bg-[#060A13] text-slate-100">
      <Header />
      <main className="max-w-3xl mx-auto px-6 py-10">
        {route === 'features' ? <FeaturesBody /> : <PricingBody />}
      </main>
      <footer className="border-t border-slate-800 px-6 py-6 text-xs text-slate-500">
        SELL SMART AI · Operated by AryameshDigiSphere ·{' '}
        <a href="mailto:support@aryameshdigisphere.online" className="underline">
          support@aryameshdigisphere.online
        </a>
      </footer>
    </div>
  );
};