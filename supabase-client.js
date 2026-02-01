import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

export const SUPABASE_URL = "https://eysbkdgyhaopcccwbnvm.supabase.co";
export const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImV5c2JrZGd5aGFvcGNjY3dibnZtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk2NjM4MjUsImV4cCI6MjA4NTIzOTgyNX0.YNohSFUbFsZkRjG1XM6Y6ikTV4OtDzRoqRiedQLKa60";

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { persistSession: false }
});

const USER_KEY = "mf_user";
const REDIRECT_KEY = "mf_redirect";

export function getCurrentUser() {
  const raw = localStorage.getItem(USER_KEY);
  try {
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setCurrentUser(user) {
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearCurrentUser() {
  localStorage.removeItem(USER_KEY);
}

export function requireUser(redirectTo = "./login.html") {
  const user = getCurrentUser();
  if (!user) {
    localStorage.setItem(REDIRECT_KEY, window.location.pathname);
    window.location.href = redirectTo;
  }
  return user;
}

export function getRedirectPath(defaultPath = "./index.html") {
  const path = localStorage.getItem(REDIRECT_KEY);
  if (path) localStorage.removeItem(REDIRECT_KEY);
  return path || defaultPath;
}
