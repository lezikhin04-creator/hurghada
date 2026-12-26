import { createContext, useContext, useEffect, useState } from 'react';

const AccountContext = createContext(null);
const databaseKey = 'hurghada-demo-account-v1';
const guestKey = 'hurghada-favorites';
const sessionKey = 'hurghada-demo-session';
const emptyDatabase = { users: [], listings: [], threads: [] };

function readDatabase() {
  try { return JSON.parse(localStorage.getItem(databaseKey)) || emptyDatabase; }
  catch { return emptyDatabase; }
}

function readGuestFavorites() {
  try {
    const ids = JSON.parse(localStorage.getItem(guestKey));
    return Array.isArray(ids) ? ids : [];
  } catch { return []; }
}

function readSession() {
  try { return sessionStorage.getItem(sessionKey); }
  catch { return null; }
}

const e164 = phone => phone.replace(/\D/g, '');

async function passwordVerifier(password, salt) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: Uint8Array.from(salt), iterations: 600000, hash: 'SHA-256' }, key, 256);
  return Array.from(new Uint8Array(bits)).join(',');
}

async function makeCredential(password) {
  const salt = Array.from(crypto.getRandomValues(new Uint8Array(16)));
  return { salt, verifier: await passwordVerifier(password, salt) };
}

export function AccountProvider({ children }) {
  const [database, setDatabase] = useState(readDatabase);
  const [guestFavorites, setGuestFavorites] = useState(readGuestFavorites);
  const [userId, setUserId] = useState(readSession);
  const user = database.users.find(entry => entry.id === userId);

  useEffect(() => {
    function sync(event) {
      if (event.key === databaseKey || event.key === null) setDatabase(readDatabase());
      if (event.key === guestKey || event.key === null) setGuestFavorites(readGuestFavorites());
    }
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  function commit(update) {
    const next = update(readDatabase());
    try { localStorage.setItem(databaseKey, JSON.stringify(next)); }
    catch { throw new Error('Browser storage is full or unavailable. Try removing an attachment and try again.'); }
    setDatabase(next);
  }

  function startSession(id) {
    const saved = readGuestFavorites();
    if (saved.length) {
      updateUser(id, entry => ({ ...entry, favorites: [...new Set([...entry.favorites, ...saved])] }));
      localStorage.removeItem(guestKey);
      setGuestFavorites([]);
    }
    try { sessionStorage.setItem(sessionKey, id); } catch { /* This tab can still use the demo. */ }
    setUserId(id);
  }

  function logout() {
    try { sessionStorage.removeItem(sessionKey); } catch { /* Clear the active session below. */ }
    setUserId(null);
  }

  function updateUser(id, update) {
    commit(current => ({ ...current, users: current.users.map(entry => entry.id === id ? update(entry, current.users) : entry) }));
  }

  function checkContact(users, fields, except) {
    if (users.some(entry => entry.id !== except && entry.email === fields.email.toLowerCase())) throw new Error('An account with this email already exists.');
    if (users.some(entry => entry.id !== except && e164(entry.phone) === e164(fields.phone))) throw new Error('An account with this phone number already exists.');
  }

  async function register({ name, email, phone, password }) {
    const credential = await makeCredential(password);
    const id = crypto.randomUUID();
    commit(current => {
      checkContact(current.users, { email, phone });
      return { ...current, users: [...current.users, { id, name, email: email.toLowerCase(), phone, credential, favorites: [] }] };
    });
    startSession(id);
  }

  async function login({ email, phone, password }) {
    const entry = readDatabase().users.find(candidate => email ? candidate.email === email.toLowerCase() : e164(candidate.phone) === e164(phone));
    if (!entry || await passwordVerifier(password, entry.credential.salt) !== entry.credential.verifier) throw new Error('The email or phone number and password do not match a demo account.');
    startSession(entry.id);
  }

  function saveProfile({ name, email, phone }) {
    updateUser(user.id, (entry, users) => {
      checkContact(users, { email, phone }, entry.id);
      return { ...entry, name, email: email.toLowerCase(), phone };
    });
  }

  async function changePassword({ currentPassword, password }) {
    if (await passwordVerifier(currentPassword, user.credential.salt) !== user.credential.verifier) throw new Error('Enter your current password to change it.');
    const credential = await makeCredential(password);
    updateUser(user.id, entry => ({ ...entry, credential }));
  }

  function toggleFavorite(id) {
    const toggle = ids => ids.includes(id) ? ids.filter(value => value !== id) : [...ids, id];
    if (user) updateUser(user.id, entry => ({ ...entry, favorites: toggle(entry.favorites) }));
    else {
      const next = toggle(guestFavorites);
      try { localStorage.setItem(guestKey, JSON.stringify(next)); } catch { /* Guest favorites still work in this tab. */ }
      setGuestFavorites(next);
    }
  }

  function saveListing(fields, kind, id = crypto.randomUUID()) {
    commit(current => {
      const old = current.listings.find(entry => entry.id === id);
      if (old && (old.ownerId !== user.id || old.kind !== kind)) throw new Error('You can only edit your own listings.');
      const listing = { ...fields, kind, id, ownerId: user.id, date: old?.date || new Date().toISOString() };
      return { ...current, listings: old ? current.listings.map(entry => entry.id === id ? listing : entry) : [listing, ...current.listings] };
    });
    return id;
  }

  function removeListing(id) {
    commit(current => ({ ...current, listings: current.listings.filter(entry => entry.id !== id || entry.ownerId !== user.id) }));
  }

  function startThread(kind, item, application) {
    const id = [kind, item.id, user.id].join(':');
    commit(current => {
      if (current.threads.some(entry => entry.id === id)) return current;
      const thread = {
        id, kind, targetId: item.id, title: item.title, senderId: user.id, recipientId: item.ownerId || null,
        date: new Date().toISOString(), messages: [], application,
      };
      return { ...current, threads: [thread, ...current.threads] };
    });
    return id;
  }

  function sendMessage(id, body) {
    commit(current => ({ ...current, threads: current.threads.map(thread => {
      if (thread.id !== id || ![thread.senderId, thread.recipientId].includes(user.id) || thread.kind !== 'properties') return thread;
      const entry = { id: crypto.randomUUID(), from: user.id, body, date: new Date().toISOString() };
      return { ...thread, date: entry.date, messages: [...thread.messages, entry] };
    }) }));
  }

  const value = {
    user, listings: database.listings, threads: database.threads.filter(entry => user && [entry.senderId, entry.recipientId].includes(user.id)),
    favorites: user?.favorites ?? guestFavorites, register, login, logout, saveProfile, changePassword,
    toggleFavorite, saveListing, removeListing, startThread, sendMessage,
  };
  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}

export const useAccount = () => useContext(AccountContext);
