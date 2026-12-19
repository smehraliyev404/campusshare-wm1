import { useContext } from 'react';
import { UserContext } from '../context/UserContext.js';

// The selected user and everything to switch users, from any component
export function useCurrentUser() {
  const value = useContext(UserContext);
  if (!value) {
    throw new Error('useCurrentUser must be used inside UserProvider');
  }
  return value;
}
