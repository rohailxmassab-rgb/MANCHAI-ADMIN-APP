import React, { useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useLocation, Navigate } from 'react-router-dom';
import { 
  LayoutDashboard, 
  UtensilsCrossed, 
  Sparkles, 
  Tag,
  ShoppingBag, 
  BarChart3, 
  LogOut,
  Menu,
  X,
  ShieldAlert
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import Dashboard from './components/Dashboard';
import DishesManager from './components/DishesManager';
import RealTasteManager from './components/RealTasteManager';
import OffersManager from './components/OffersManager';
import OrdersManager from './components/OrdersManager';
import Analytics from './components/Analytics';
import { AuthProvider, useAuth } from './components/AuthProvider';
import Login from './components/Login';
import { auth } from './lib/firebase';
import { signOut } from 'firebase/auth';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const navItems = [
  { path: '/', label: 'Dashboard', icon: LayoutDashboard },
  { path: '/dishes', label: 'Explore Dishes', icon: UtensilsCrossed },
  { path: '/real-taste', label: 'Explore Real Taste', icon: Sparkles },
  { path: '/offers', label: 'Manage Offers', icon: Tag },
  { path: '/orders', label: 'Orders', icon: ShoppingBag },
  { path: '/analytics', label: 'Analytics', icon: BarChart3 },
];

function Sidebar() {
  const location = useLocation();
  const [isOpen, setIsOpen] = useState(true);

  const handleLogout = () => {
    signOut(auth);
  };

  return (
    <>
      {/* Mobile Toggle */}
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="fixed top-4 left-4 z-50 p-2 bg-white rounded-md shadow-md lg:hidden"
      >
        {isOpen ? <X size={20} /> : <Menu size={20} />}
      </button>

      <motion.aside 
        initial={false}
        animate={{ width: isOpen ? 280 : 0, opacity: isOpen ? 1 : 0 }}
        className={cn(
          "fixed inset-y-0 left-0 z-40 bg-slate-900 text-slate-300 transition-all duration-300 ease-in-out border-r border-slate-800 lg:relative lg:block overflow-hidden",
          !isOpen && "w-0 p-0 border-0"
        )}
      >
        <div className="flex flex-col h-full p-6">
          <div className="flex items-center gap-3 mb-10 px-2">
            <div className="w-10 h-10 bg-amber-500 rounded-xl flex items-center justify-center text-white font-bold text-xl">A</div>
            <h1 className="text-lg font-bold text-white tracking-tight leading-none uppercase">Admin<span className="text-amber-500 block text-[10px]">Restricted Access</span></h1>
          </div>

          <nav className="flex-1 space-y-2">
            {navItems.map((item) => {
              const isActive = location.pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={cn(
                    "flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 group text-sm font-medium",
                    isActive 
                      ? "bg-amber-500 text-white shadow-lg shadow-amber-500/20" 
                      : "hover:bg-slate-800 hover:text-white"
                  )}
                >
                  <item.icon size={18} className={cn(isActive ? "text-white" : "text-slate-500 group-hover:text-amber-400")} />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <button 
            onClick={handleLogout}
            className="mt-auto flex items-center gap-3 px-4 py-3 rounded-xl text-slate-400 hover:bg-red-500/10 hover:text-red-400 transition-all text-sm font-medium"
          >
            <LogOut size={18} />
            Logout
          </button>
        </div>
      </motion.aside>
    </>
  );
}

function MainLayout() {
  const { user, isAdmin, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center text-white">
        <div className="w-12 h-12 border-4 border-amber-500/20 border-t-amber-500 rounded-full animate-spin mb-4" />
        <p className="text-xs font-black uppercase tracking-[0.3em] text-slate-500">Initializing System</p>
      </div>
    );
  }

  if (!user) {
    return <Login />;
  }

  /* 
  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-slate-800 rounded-[2.5rem] p-12 text-center border border-slate-700">
          <ShieldAlert size={64} className="text-red-500 mx-auto mb-6" />
          <h1 className="text-2xl font-black text-white mb-2">Access Denied</h1>
          <p className="text-slate-400 text-sm leading-relaxed mb-8">
            Your account does not have administrator privileges. Please contact the system administrator to request access.
          </p>
          <button 
            onClick={() => signOut(auth)}
            className="w-full bg-slate-700 hover:bg-slate-600 text-white font-bold py-4 rounded-2xl transition-all"
          >
            Switch Account
          </button>
        </div>
      </div>
    );
  }
  */

  return (
    <div className="flex min-h-screen bg-slate-50 font-sans text-slate-900 selection:bg-amber-100 selection:text-amber-900">
      <Sidebar />
      <main className="flex-1 p-6 lg:p-10 overflow-auto">
        <AnimatePresence mode="wait">
          <Routes>
            <Route path="/" element={<PageTransition><Dashboard /></PageTransition>} />
            <Route path="/dishes" element={<PageTransition><DishesManager /></PageTransition>} />
            <Route path="/real-taste" element={<PageTransition><RealTasteManager /></PageTransition>} />
            <Route path="/offers" element={<PageTransition><OffersManager /></PageTransition>} />
            <Route path="/orders" element={<PageTransition><OrdersManager /></PageTransition>} />
            <Route path="/analytics" element={<PageTransition><Analytics /></PageTransition>} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AnimatePresence>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <Router>
      <AuthProvider>
        <MainLayout />
      </AuthProvider>
    </Router>
  );
}

function PageTransition({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.25, ease: "easeOut" }}
      className="max-w-7xl mx-auto"
    >
      {children}
    </motion.div>
  );
}
