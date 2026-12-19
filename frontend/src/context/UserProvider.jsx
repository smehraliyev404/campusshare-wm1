import { useState } from 'react';
import { UserContext } from './UserContext.js';
import { useAsync } from '../hooks/useAsync.js';
import { getAllUsers, getCurrentUser } from '../api/users.js';

const STORAGE_KEY = 'cs:currentUserId';

export function UserProvider({ children }) {
  // the chosen id survives a page refresh
  const [savedUserId, setSavedUserId] = useState(() => localStorage.getItem(STORAGE_KEY));

  const usersRequest = useAsync(getAllUsers, []);
  const users = usersRequest.data || [];

  // derived during render: use the saved id if that user exists, otherwise the first user
  let currentUserId = null;
  if (users.some((user) => user.id === savedUserId)) {
    currentUserId = savedUserId;
  } else if (users.length > 0) {
    currentUserId = users[0].id;
  }

  const meRequest = useAsync(
    () => (currentUserId ? getCurrentUser(currentUserId) : Promise.resolve(null)),
    [currentUserId]
  );

  // useAsync returns null while a different user is loading, so this is never the previous user
  const currentUser = meRequest.data;

  function selectUser(id) {
    localStorage.setItem(STORAGE_KEY, id);
    setSavedUserId(id);
  }

  // after a profile edit: reload the list (names) and the selected user
  function refreshCurrentUser() {
    usersRequest.reload();
    meRequest.reload();
  }

  const value = {
    users,
    currentUser,
    currentUserId,
    selectUser,
    refreshCurrentUser,
    loading: usersRequest.loading || meRequest.loading,
    error: usersRequest.error || meRequest.error,
  };

  return <UserContext.Provider value={value}>{children}</UserContext.Provider>;
}
