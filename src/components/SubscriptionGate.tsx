import React, { useEffect, useState, useRef } from 'react';
import { Lock, Loader2, CalendarClock, LogOut } from 'lucide-react';
import { Session } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { setStorageUser } from '../utils/userStorage';
import { startSubscriptionCheckout } from '../lib/payments';
import { CURRENCIES, CURRENCY_NAMES, Currency, PRICE_LABELS } from '../../shared/pricing';
import { BrandBadge } from './BrandBadge';

const RENEWAL_WARNING_DAYS = 30;

interface GateProps {
  children: React.ReactNode;
}

type Access =
  | { state: 'loading' }
  | { state: 'active'; expiresAt: Date }
  | { state: 'suspended'; expiresAt: Date | null };

/**
 * Blocks the dashboard until the signed-in customer has an unexpired subscription.
 * The browser check is for user experience. Access to paid server functions is
 * enforced in Netlify Functions and Supabase RLS, not by this component.
 */
export const SubscriptionGate: React.FC<GateProps> = ({ children }) => {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [access, setAccess] = useState<Access>({ state: 'loading' });
  const [now, setNow] = useState(() => Date.now());

  // Track the session.
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    supabase.auth.getSession().then(({ data }) => {
      setStorageUser(data.session?.user.id ?? null);
      setSession(data.session);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      setStorageUser(s?.user.id ?? null);
      setSession(s);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  // Re-read the subscription when the session changes.
  const loadAccess = async (userId: string) => {
    const { data, error } = await supabase
      .from('subscriptions')
      .select('status, current_period_end')
      .eq('user_id', userId)
      .maybeSingle();
    if (error) {
      console.error('Could not read subscription:', error.message);
      setAccess({ state: 'suspended', expiresAt: null });
      return;
    }
    if (!data) return setAccess({ state: 'suspended', expiresAt: null });
    const expiresAt = new Date(data.current_period_end);
    // Access requires both an active status and an unexpired period.
    const isActive = (data.status === 'active' || data.status === 'trial') && expiresAt.getTime() > Date.now();
    setAccess(isActive ? { state: 'active', expiresAt } : { state: 'suspended', expiresAt });
  };

  useEffect(() => {
    if (session === undefined) return;
    if (!session) {
  setAccess({ state: 'loading' });
  return;
}
    setAccess({ state: 'loading' });
    loadAccess(session.user.id);
  }, [session]);

  // Keep the expiry check fresh while the app stays open.
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);

  // Local development without Supabase keys: skip the gate. Production never does.
  if (!isSupabaseConfigured) {
    if (import.meta.env.DEV) return <>{children}</>;
    return (
      <Shell>
        <p className="text-sm text-rose-300">Billing is not configured on this deployment. Add the Supabase variables and redeploy.</p>
      </Shell>
    );
  }

  if (session === undefined) {
    return <Shell><Loader2 className="h-6 w-6 animate-spin text-emerald-400 mx-auto" /></Shell>;
  }

  if (!session) return <Shell showSlides><LoginForm /></Shell>;

  if (access.state === 'loading') {
    return <Shell><Loader2 className="h-6 w-6 animate-spin text-emerald-400 mx-auto" /></Shell>;
  }

  const active = access.state === 'active' && access.expiresAt.getTime() > now;
  if (active) {
    const msLeft = access.expiresAt.getTime() - now;
    const daysLeft = Math.ceil(msLeft / 86_400_000);
    return (
      <>
        {daysLeft <= RENEWAL_WARNING_DAYS && (
          <RenewalBanner expiresAt={access.expiresAt} daysLeft={daysLeft} onRenewed={() => loadAccess(session.user.id)} />
        )}
        {children}
              <BrandBadge />
      </>
    );
  }

  return (
    <Shell>
      <Paywall
        email={session.user.email ?? ''}
        expiredAt={access.expiresAt}
        onPaid={() => loadAccess(session.user.id)}
      />
    </Shell>
  );
};

const SLIDES = [
  { src: '/00-landing.png', audio: '/00-landing.mp3', title: 'Welcome', text: 'Welcome to SELL SMART AI. AryameshDigiSphere invites you to a 15-day trial, and you can then continue at a very competitive price.' },
  { src: '/01-overview.png', audio: '/01-overview.mp3', title: 'Overview', text: 'See sales, net profit, margins, and stock alerts in one place.' },
  { src: '/02-profit-calculator.png', audio: '/02-profit-calculator.mp3', title: 'Profit Calculator', text: 'Break down costs item by item, with margins and break-even price.' },
  { src: '/03-orders-inventory.png', audio: '/03-orders-inventory.mp3', title: 'Orders & Inventory', text: 'Track stock and orders, and prevent selling items you do not have.' },
  { src: '/04-content-studio.png', audio: '/04-content-studio.mp3', title: 'Content Studio', text: 'Create SEO listings, social captions, and keywords in seconds.' },
  { src: '/05-settings.png', audio: '/05-settings.mp3', title: 'Settings', text: 'Choose your currency, brand name, and data backup options.' },
  { src: '/06-about.png', audio: '/06-about.mp3', title: 'About Us', text: 'Who we are and what SELL SMART AI does.' },
  { src: '/07-contact.png', audio: '/07-contact.mp3', title: 'Contact Us', text: 'Reach our support team for product, account, or billing questions.' },
  { src: '/08-pricing.png', audio: '/08-pricing.mp3', title: 'Pricing', text: 'Initial and annual renewal prices, in your chosen currency.' },
  { src: '/09-terms.png', audio: '/09-terms.mp3', title: 'Terms & Conditions', text: 'The terms for using the software.' },
  { src: '/10-privacy.png', audio: '/10-privacy.mp3', title: 'Privacy Policy', text: 'How your information is handled.' },
  { src: '/11-refund.png', audio: '/11-refund.mp3', title: 'Refund Policy', text: 'The refund terms.' },
  { src: '/12-delivery.png', audio: '/12-delivery.mp3', title: 'Delivery Policy', text: 'Delivery and dispatch terms.' },
];

const PageSlides: React.FC = () => {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [voiceOn, setVoiceOn] = useState(false);
  
  // Silent slideshow: advance every 6 seconds unless hovered or voice is playing.
  useEffect(() => {
    if (voiceOn || paused) return;
    const t = setInterval(() => setI((n) => (n + 1) % SLIDES.length), 6000);
    return () => clearInterval(t);
  }, [voiceOn, paused]);

    // Voice tour: read the current slide's text with the browser's built-in voice.
  useEffect(() => {
    if (!voiceOn || !('speechSynthesis' in window)) {
      window.speechSynthesis?.cancel();
      return;
    }
    let active = true;
    const u = new SpeechSynthesisUtterance(SLIDES[i].text);
    u.lang = 'en-US';
    u.rate = 0.95;
    u.onend = () => {
      if (!active) return;
      if (i === SLIDES.length - 1) {
        setVoiceOn(false);
        setI(0);
      } else {
        setI((n) => n + 1);
      }
    };
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
    return () => {
      active = false;
      window.speechSynthesis.cancel();
    };
  }, [i, voiceOn]);

  // When a narration ends, move to the next slide. Stop after the last one.
  
  const go = (step: number) => setI((n) => (n + step + SLIDES.length) % SLIDES.length);
  const s = SLIDES[i];

  return (
    <div
      className="block relative min-h-[300px] md:min-h-screen overflow-hidden bg-slate-950"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
          <img src={s.src} alt={s.title} className="absolute inset-0 w-full h-full object-cover opacity-40" />
      <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/60 to-slate-950/20" />
      <div className="absolute bottom-10 left-0 right-0 px-10 text-center">
        <p className="text-emerald-400 text-xs font-bold tracking-widest uppercase">{s.title}</p>
        <p className="mt-2 text-xl text-white font-semibold">{s.text}</p>
        <div className="mt-5 flex items-center justify-center gap-4">
          <button onClick={() => go(-1)} className="px-3 py-1 rounded bg-slate-800 text-slate-200">‹</button>
          <div className="flex gap-1.5">
            {SLIDES.map((_, n) => (
              <button
                key={n}
                onClick={() => setI(n)}
                aria-label={`Slide ${n + 1}`}
                className={`h-2 w-2 rounded-full ${n === i ? 'bg-emerald-400' : 'bg-slate-600'}`}
              />
            ))}
          </div>
          <button onClick={() => go(1)} className="px-3 py-1 rounded bg-slate-800 text-slate-200">›</button>
        </div>
        <button
          onClick={() => setVoiceOn((v) => !v)}
          className="mt-4 px-4 py-2 rounded-lg border border-emerald-500 text-emerald-400 text-sm font-semibold hover:bg-emerald-500/10"
        >
          {voiceOn ? 'Stop voice tour' : 'Play voice tour'}
        </button>
      </div>
    </div>
  );
};
const Shell: React.FC<{ children: React.ReactNode; showSlides?: boolean }> = ({ children, showSlides = false }) => (
  <div className={`min-h-screen bg-[#060A13] text-slate-100 grid grid-cols-1 ${showSlides ? 'md:grid-cols-[55fr_45fr]' : ''}`}>
    {showSlides && <PageSlides />}
    <div className="flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
        <div className="text-center mb-5">
          <span className="font-extrabold text-lg tracking-tight">SELL SMART</span>
          <span className="ml-2 text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">AI</span>
          <h2 className="mt-3 text-base font-extrabold text-white leading-snug">
            Manage Your Small Business Smarter with <span className="text-emerald-400">SELL SMART AI</span>
          </h2>
          <p className="mt-2 text-sm text-slate-300 leading-relaxed">
            SELL SMART AI brings small business management software into one dashboard. Calculate sales and profits, manage orders and inventory, and create SEO-friendly product descriptions and Instagram marketing content with AI tools for online sellers.
          </p>
        </div>
        {children}
      </div>
    </div>
  </div>
);

const LoginForm: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      if (isSignUp) {
        const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
        if (error) throw error;
        if (!data.session) setInfo('Check your email to confirm your account, then sign in.');
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      }
    } catch (err: any) {
      setError(err.message || 'Sign-in failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      <h2 className="text-base font-semibold text-center">{isSignUp ? 'Create your account' : 'Sign in to continue'}</h2>
      <input
        type="email" required placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)}
        className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
      />
      <input
        type="password" required minLength={6} placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)}
        className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
      />
      {error && <p className="text-xs text-rose-400">{error}</p>}
      {info && <p className="text-xs text-emerald-400">{info}</p>}
      <button type="submit" disabled={busy}
        className="w-full py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm disabled:opacity-60">
        {busy ? 'Please wait…' : isSignUp ? 'Create account' : 'Sign in'}
      </button>
      <button type="button" onClick={() => setIsSignUp(!isSignUp)} className="w-full text-xs text-slate-400 hover:text-slate-200 underline">
        {isSignUp ? 'Already have an account? Sign in' : 'New here? Create an account'}
      </button>
          <button
        type="button"
        onClick={() =>
          supabase.auth.signInWithOAuth({
            provider: 'google',
            options: { redirectTo: 'https://sellsmart.aryameshdigisphere.online' },
          })
        }
        className="w-full py-2.5 rounded-lg border border-slate-600 text-slate-100 text-sm font-semibold hover:bg-slate-800"
      >
        Continue with Google
      </button>
    </form>
  );
};

const CurrencyPicker: React.FC<{ value: Currency; onChange: (c: Currency) => void; disabled?: boolean }> = ({ value, onChange, disabled }) => (
  <label className="block text-left text-xs text-slate-400">
    Pay in
    <select
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value as Currency)}
      className="mt-1 w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
    >
      {CURRENCIES.map((c) => (
        <option key={c} value={c}>{CURRENCY_NAMES[c]}</option>
      ))}
    </select>
  </label>
);

const Paywall: React.FC<{ email: string; expiredAt: Date | null; onPaid: () => void }> = ({ email, expiredAt, onPaid }) => {
  const [currency, setCurrency] = useState<Currency>('INR');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);

    const startTrial = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const { data } = await supabase.auth.getSession();
      const res = await fetch('/.netlify/functions/start-trial', {
        method: 'POST',
        headers: { Authorization: `Bearer ${data.session?.access_token ?? ''}` },
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || 'Could not start the trial.');
      onPaid();
    } catch (err: any) {
      setMessage({ text: err.message, error: true });
    } finally {
      setBusy(false);
    }
  };
const pay = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const result = await startSubscriptionCheckout(currency, (msg) => setMessage({ text: msg, error: false }));
      if (result.status === 'paid') {
        setMessage({ text: 'Payment confirmed. Welcome back!', error: false });
        onPaid();
      } else if (result.status === 'pending') {
        setMessage({ text: 'Payment received and being confirmed. This page will update shortly.', error: false });
        setTimeout(onPaid, 5000);
      } else {
        setMessage(null);
      }
    } catch (err: any) {
      setMessage({ text: err.message || 'Payment failed.', error: true });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4 text-center">
      <Lock className="h-8 w-8 text-emerald-400 mx-auto" />
      <h2 className="text-base font-semibold">{expiredAt ? 'Access suspended' : 'Subscribe to unlock the dashboard'}</h2>
      <p className="text-xs text-slate-400">
        {expiredAt
          ? `Your subscription ended on ${expiredAt.toLocaleDateString()} and was not renewed, so access is suspended. Renew to restore it. Your data stays on this device.`
          : 'One payment unlocks full access for 12 months.'}
      </p>
      <CurrencyPicker value={currency} onChange={setCurrency} disabled={busy} />
      <p className="text-lg font-bold text-slate-100">
        {expiredAt ? PRICE_LABELS[currency].renewal : PRICE_LABELS[currency].first_year}{' '}
        <span className="text-xs font-normal text-slate-400">{expiredAt ? 'to renew for 12 months' : 'for the first 12 months'}</span>
      </p>
      {!expiredAt && <p className="text-xs text-slate-400">Renewals: {PRICE_LABELS[currency].renewal} per 12 months</p>}
            {!expiredAt && (
        <button onClick={startTrial} disabled={busy}
          className="w-full py-2.5 rounded-lg border border-emerald-500 text-emerald-400 font-semibold text-sm disabled:opacity-60">
          Start 15-day free trial
        </button>
      )}
<button onClick={pay} disabled={busy}
        className="w-full py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm disabled:opacity-60">
        {busy ? 'Working…' : expiredAt ? 'Renew access' : 'Subscribe now'}
      </button>
      {message && <p className={`text-xs ${message.error ? 'text-rose-400' : 'text-slate-300'}`}>{message.text}</p>}
      <button onClick={async () => { await supabase.auth.signOut(); window.location.reload(); }} className="text-xs text-slate-500 hover:text-slate-300 inline-flex items-center gap-1">
        <LogOut className="h-3 w-3" /> Sign out ({email})
      </button>
    </div>
  );
};

const RenewalBanner: React.FC<{ expiresAt: Date; daysLeft: number; onRenewed: () => void }> = ({ expiresAt, daysLeft, onRenewed }) => {
  const [currency, setCurrency] = useState<Currency>('INR');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const renew = async () => {
    setBusy(true);
    setError(null);
    try {
      const result = await startSubscriptionCheckout(currency);
      if (result.status === 'paid') onRenewed();
    } catch (err: any) {
      setError(err.message || 'Renewal failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-amber-500/10 border-b border-amber-500/30 text-amber-200 text-xs">
      <div className="max-w-7xl mx-auto px-4 py-2 flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2">
          <CalendarClock className="h-3.5 w-3.5" />
          {daysLeft <= 1 ? 'Your access ends today' : `${daysLeft} days left`} (until {expiresAt.toLocaleDateString()}). Renewals are manual.
          {error && <span className="text-rose-300 ml-2">{error}</span>}
        </span>
        <span className="inline-flex items-center gap-2">
          <select
            value={currency}
            disabled={busy}
            onChange={(e) => setCurrency(e.target.value as Currency)}
            className="bg-slate-800 border border-amber-500/40 rounded px-2 py-1 text-xs text-slate-100"
            aria-label="Renewal currency"
          >
            {CURRENCIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <button onClick={renew} disabled={busy} className="px-3 py-1 rounded bg-amber-400 text-slate-950 font-semibold disabled:opacity-60">
            {busy ? 'Working…' : `Renew now (${PRICE_LABELS[currency].renewal})`}
          </button>
        </span>
      </div>
    </div>
  );
};
