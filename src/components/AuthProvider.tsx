import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { handleFirestoreError, OperationType } from '../lib/firestore-errors';

interface AuthContextType {
  user: User | null;
  isAdmin: boolean;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType>({ user: null, isAdmin: false, loading: true });

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    return onAuthStateChanged(auth, (u) => {
      setUser(u);
      if (u) {
        // Use onSnapshot for more resilience against "offline" errors
        const path = `users/${u.uid}`;
        const unsubscribe = onSnapshot(doc(db, 'users', u.uid), (userDoc) => {
          setIsAdmin(userDoc.exists() && userDoc.data()?.role === 'admin');
          setLoading(false);
        }, (err) => {
          handleFirestoreError(err, OperationType.GET, path);
          setIsAdmin(false);
          setLoading(false);
        });
        return unsubscribe;
      } else {
        setIsAdmin(false);
        setLoading(false);
      }
    });
  }, []);

  return (
    <AuthContext.Provider value={{ user, isAdmin, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
