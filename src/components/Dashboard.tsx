import React, { useState, useEffect } from 'react';
import { ShoppingBag, Utensils, DollarSign, TrendingUp, Clock, User, Phone, MapPin, Sparkles } from 'lucide-react';
import { motion } from 'motion/react';
import { Order, Dish } from '../types';
import { collection, onSnapshot, query, orderBy } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { useNavigate } from 'react-router-dom';
import { handleFirestoreError, OperationType } from '../lib/firestore-errors';

export default function Dashboard() {
  const navigate = useNavigate();
  const [stats, setStats] = useState({
    totalRevenue: 0,
    totalOrders: 0,
    avgValue: 0,
    todayRevenue: 0
  });
  const [recentOrders, setRecentOrders] = useState<Order[]>([]);

  useEffect(() => {
    // Query without orderBy first to ensure all documents are fetched even if createdAt is missing
    const q = query(collection(db, 'orders'));
    const path = 'orders';
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => {
        const d = doc.data();
        const createdAt = typeof d.createdAt === 'number' ? d.createdAt : (d.createdAt?.seconds ? d.createdAt.seconds * 1000 : Date.now());
        return { 
          id: doc.id, 
          ...d, 
          totalPrice: Number(d.totalPrice || d.amount || 0),
          createdAt 
        } as Order;
      });
      
      const delivered = data.filter(o => o.status === 'Delivered');
      const totalRev = delivered.reduce((acc, o) => acc + o.totalPrice, 0);
      
      const today = new Date().setHours(0,0,0,0);
      const todayRev = delivered
        .filter(o => {
          const orderDate = typeof o.createdAt === 'number' ? o.createdAt : (o.createdAt as any).seconds * 1000;
          return new Date(orderDate).setHours(0,0,0,0) === today;
        })
        .reduce((acc, o) => acc + o.totalPrice, 0);

      setStats({
        totalRevenue: totalRev,
        totalOrders: data.length,
        avgValue: data.length > 0 ? totalRev / data.length : 0,
        todayRevenue: todayRev
      });
      setRecentOrders(data.slice(0, 5));
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    });

    return () => unsubscribe();
  }, []);

  return (
    <div className="space-y-10">
      <header>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">Dashboard</h1>
        <p className="text-slate-500 mt-1">Welcome back. Here's what's happening today.</p>
      </header>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard 
          label="Total Revenue" 
          value={`$${(Number(stats.totalRevenue) || 0).toFixed(2)}`} 
          icon={DollarSign} 
          color="bg-emerald-500" 
          trend="+12% from last month"
        />
        <StatCard 
          label="Total Orders" 
          value={stats.totalOrders.toString()} 
          icon={ShoppingBag} 
          color="bg-blue-500" 
          trend="+5 new orders today"
        />
        <StatCard 
          label="Avg. Order Value" 
          value={`$${(Number(stats.avgValue) || 0).toFixed(2)}`} 
          icon={TrendingUp} 
          color="bg-amber-500" 
          trend="Stable"
        />
        <StatCard 
          label="Today's Revenue" 
          value={`$${(Number(stats.todayRevenue) || 0).toFixed(2)}`} 
          icon={Clock} 
          color="bg-purple-500" 
          trend="Refreshed just now"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Recent Orders */}
        <div className="lg:col-span-2 bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-6 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-lg font-semibold">Latest Incoming Orders</h2>
            <button 
              onClick={() => navigate('/orders')}
              className="text-amber-600 text-sm font-medium hover:underline"
            >
              View all
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wider">
                  <th className="px-6 py-4 font-medium">Order ID</th>
                  <th className="px-6 py-4 font-medium">Customer</th>
                  <th className="px-6 py-4 font-medium">Status</th>
                  <th className="px-6 py-4 font-medium text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentOrders.map((order) => (
                  <tr key={order.id} className="hover:bg-slate-50/50 transition-colors group">
                    <td className="px-6 py-4">
                      <span className="font-mono text-xs font-semibold text-slate-400 group-hover:text-amber-600 transition-colors">#{order.id}</span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-col">
                        <span className="font-medium text-sm">{order.customerName}</span>
                        <span className="text-xs text-slate-400">{order.phone}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <StatusBadge status={order.status} />
                    </td>
                    <td className="px-6 py-4 text-right">
                      <span className="font-semibold text-sm">${(Number(order.totalPrice) || 0).toFixed(2)}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Quick Actions / Tips */}
        <div className="space-y-6">
          <div className="bg-amber-600 rounded-3xl p-6 text-white shadow-xl shadow-amber-600/20 relative overflow-hidden">
            <Sparkles className="absolute -right-4 -top-4 w-24 h-24 opacity-20 rotate-12" />
            <h3 className="text-lg font-bold mb-2">Pro Tip</h3>
            <p className="text-amber-100 text-sm leading-relaxed mb-4">
              Regularly updating your "Explore Real Taste" section can increase conversion by up to 25%.
            </p>
            <button className="bg-white/20 hover:bg-white/30 transition-colors py-2 px-4 rounded-xl text-sm font-medium backdrop-blur-sm">
              Update Featured Content
            </button>
          </div>
          
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm">
            <h3 className="font-semibold mb-4 text-slate-900">System Status</h3>
            <div className="space-y-4">
              <StatusItem label="Sync Engine" status="Online" />
              <StatusItem label="Database" status="Green" />
              <StatusItem label="Cloud Run" status="Active" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value, icon: Icon, color, trend }: any) {
  return (
    <motion.div 
      whileHover={{ y: -5 }}
      className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm flex flex-col justify-between"
    >
      <div className="flex items-center justify-between mb-4">
        <div className={cn("p-3 rounded-2xl text-white", color)}>
          <Icon size={24} />
        </div>
        <div className="text-slate-400 hover:text-slate-600 cursor-help transition-colors">
          <Clock size={16} />
        </div>
      </div>
      <div>
        <p className="text-slate-500 text-sm font-medium">{label}</p>
        <h3 className="text-2xl font-bold text-slate-900 mt-1">{value}</h3>
      </div>
      <p className="text-xs text-slate-400 mt-4 font-medium">{trend}</p>
    </motion.div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    Pending: "bg-amber-100 text-amber-700 border-amber-200",
    Confirmed: "bg-blue-100 text-blue-700 border-blue-200",
    Preparing: "bg-indigo-100 text-indigo-700 border-indigo-200",
    "Out for Delivery": "bg-purple-100 text-purple-700 border-purple-200",
    Delivered: "bg-emerald-100 text-emerald-700 border-emerald-200",
    Cancelled: "bg-red-100 text-red-700 border-red-200",
  };

  return (
    <span className={cn("px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border", colors[status] || "bg-slate-100 text-slate-700 border-slate-200")}>
      {status}
    </span>
  );
}

function StatusItem({ label, status }: { label: string, status: string }) {
  return (
    <div className="flex items-center justify-between text-sm">
      <span className="text-slate-500">{label}</span>
      <div className="flex items-center gap-2">
        <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
        <span className="font-medium text-slate-700">{status}</span>
      </div>
    </div>
  );
}

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
