import React, { useState, useEffect, useRef } from 'react';
import { Search, Filter, Phone, MapPin, Package, CreditCard, ChevronRight, Bell, Clock, User, Trash2, X, Mail, Calendar } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Order, OrderStatus } from '../types';
import { collection, onSnapshot, query, orderBy, doc, updateDoc, deleteDoc, writeBatch } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { handleFirestoreError, OperationType } from '../lib/firestore-errors';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export default function OrdersManager() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<OrderStatus | 'All'>('All');
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    setIsRefreshing(true);
    // Query without orderBy first to see if documents exist but lack the field
    const q = query(collection(db, 'orders'));
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => {
        const d = doc.data();
        // Handle potential Timestamp or missing createdAt
        const createdAt = typeof d.createdAt === 'number' ? d.createdAt : (d.createdAt?.seconds ? d.createdAt.seconds * 1000 : Date.now());
        const timestampTime = typeof d.timestamp === 'number' ? d.timestamp : (d.timestamp?.seconds ? d.timestamp.seconds * 1000 : createdAt);
        
        return { 
          id: doc.id, 
          ...d,
          phone: d.phoneNumber || d.phone || '',
          address: d.deliveryAddress || d.address || '',
          totalPrice: Number(d.totalPrice || d.amount || 0),
          createdAt: timestampTime
        } as Order;
      });

      // Sort client-side to be safe
      const sortedData = [...data].sort((a, b) => b.createdAt - a.createdAt);

      setOrders(sortedData);
      setIsRefreshing(false);
      
      if (selectedOrder) {
        const updated = sortedData.find(o => o.id === selectedOrder.id);
        if (updated) setSelectedOrder(updated);
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'orders');
      setIsRefreshing(false);
    });

    return () => unsubscribe();
  }, []);

  const handleStatusUpdate = async (id: string, status: OrderStatus) => {
    try {
      const orderRef = doc(db, 'orders', id);
      await updateDoc(orderRef, { status });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `orders/${id}`);
    }
  };

  const handleDeleteOrder = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation(); // Don't select the order when deleting
    
    try {
      await deleteDoc(doc(db, 'orders', id));
      if (selectedOrder?.id === id) setSelectedOrder(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `orders/${id}`);
    }
  };

  const handleClearAllOrders = async () => {
    if (orders.length === 0) return;

    try {
      setIsRefreshing(true);
      const batch = writeBatch(db);
      orders.forEach((order) => {
        batch.delete(doc(db, 'orders', order.id));
      });
      await batch.commit();
      setSelectedOrder(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'orders/all');
    } finally {
      setIsRefreshing(false);
    }
  };

  const filteredOrders = orders.filter(o => {
    const matchesSearch = o.id.toLowerCase().includes(search.toLowerCase()) || 
                          o.customerName.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === 'All' || o.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="h-[calc(100vh-120px)] flex flex-col gap-8">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold tracking-tight text-slate-900">Incoming Orders</h1>
            {isRefreshing && <div className="w-2 h-2 rounded-full bg-amber-500 animate-ping" />}
          </div>
          <p className="text-slate-500 mt-1">Real-time order processing center.</p>
        </div>
        
        <div className="flex flex-wrap items-center gap-4">
          <button 
            onClick={handleClearAllOrders}
            className="px-6 py-2.5 bg-red-50 text-red-600 rounded-2xl text-sm font-bold hover:bg-red-100 transition-all flex items-center gap-2 ring-1 ring-red-100"
            disabled={orders.length === 0}
          >
            <Trash2 size={16} />
            Clear All
          </button>

          <div className="bg-white border border-slate-200 rounded-2xl px-4 py-2.5 flex items-center gap-3 shadow-sm focus-within:ring-2 focus-within:ring-amber-500/20 transition-all">
            <Search size={18} className="text-slate-400" />
            <input 
              type="text" 
              placeholder="Order ID / Customer..." 
              className="bg-transparent border-none outline-none text-sm w-40 sm:w-60"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          
          <select 
            className="bg-white border border-slate-200 rounded-2xl px-4 py-2.5 text-sm font-medium shadow-sm outline-none focus:ring-2 focus:ring-amber-500/20 appearance-none min-w-[140px]"
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value as any)}
          >
            <option value="All">All Status</option>
            <option>Pending</option>
            <option>Pending Payment</option>
            <option>Confirmed</option>
            <option>Preparing</option>
            <option>Out for Delivery</option>
            <option>Delivered</option>
            <option>Cancelled</option>
          </select>
        </div>
      </header>

      <div className="flex-1 flex gap-8 min-h-0">
        {/* Order List */}
        <div className="flex-1 bg-white rounded-[2rem] border border-slate-200 shadow-sm overflow-hidden flex flex-col">
          <div className="overflow-y-auto flex-1">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 bg-slate-50 z-10">
                <tr className="text-[10px] font-black uppercase tracking-widest text-slate-400 border-b border-slate-100">
                  <th className="px-8 py-5">Order Detail</th>
                  <th className="px-8 py-5">Amount</th>
                  <th className="px-8 py-5">Status</th>
                  <th className="px-8 py-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredOrders.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-8 py-20 text-center text-slate-400">
                      No orders found matching your criteria.
                    </td>
                  </tr>
                ) : (
                  filteredOrders.map((order) => (
                    <tr 
                      key={order.id} 
                      onClick={() => setSelectedOrder(order)}
                      className={cn(
                        "hover:bg-slate-50/80 transition-all cursor-pointer group",
                        selectedOrder?.id === order.id && "bg-amber-50/50"
                      )}
                    >
                      <td className="px-8 py-6">
                        <div className="flex items-center gap-4">
                          <div className="w-12 h-12 bg-slate-100 rounded-2xl flex items-center justify-center text-slate-500 font-bold text-xs ring-1 ring-slate-200 shrink-0">
                            #{order.id.slice(-3)}
                          </div>
                          <div className="min-w-0">
                            <div className="font-bold text-slate-900 truncate">{order.customerName}</div>
                            <div className="text-[11px] mt-1 space-y-1">
                              <div className="flex items-center gap-1.5 text-slate-500 font-medium whitespace-nowrap">
                                <Phone size={10} />
                                {order.phone}
                              </div>
                              <div className="flex items-center gap-1.5 text-slate-400 truncate max-w-[150px] sm:max-w-xs">
                                <MapPin size={10} />
                                {order.address}
                              </div>
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-8 py-6">
                        <span className="font-bold text-slate-900">${(Number(order.totalPrice) || 0).toFixed(2)}</span>
                      </td>
                      <td className="px-8 py-6">
                        <StatusChip status={order.status} />
                      </td>
                      <td className="px-8 py-6 text-right">
                        <div className="flex items-center justify-end gap-3">
                          <button 
                            onClick={(e) => handleDeleteOrder(order.id, e)}
                            className="p-2 rounded-xl bg-red-50 text-red-500 hover:bg-red-100 transition-all shadow-sm"
                            title="Delete Order"
                          >
                            <Trash2 size={16} />
                          </button>
                          <ChevronRight className="text-slate-300 group-hover:text-amber-500 transition-colors" size={20} />
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Details Panel */}
        <div className={cn(
          "w-full lg:w-[400px] transition-all",
          !selectedOrder ? "hidden lg:block" : "fixed inset-0 z-50 lg:relative lg:inset-auto lg:block p-4 sm:p-0"
        )}>
          <AnimatePresence mode="wait">
            {selectedOrder ? (
              <motion.div 
                key={selectedOrder.id}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                className="h-full bg-slate-900 rounded-[2rem] text-white p-8 overflow-y-auto relative shadow-2xl lg:shadow-none"
              >
                <div className="absolute top-6 right-6 flex items-center gap-3">
                   <button 
                     onClick={() => setSelectedOrder(null)}
                     className="lg:hidden p-2 bg-white/10 hover:bg-white/20 rounded-xl transition-colors"
                   >
                     <X size={20} />
                   </button>
                   <div className="w-3 h-3 bg-emerald-500 rounded-full animate-pulse" />
                </div>

                <div className="space-y-10">
                  <header>
                    <span className="text-[10px] font-black text-amber-500 uppercase tracking-widest">Order Details</span>
                    <h2 className="text-3xl font-bold mt-2">#{selectedOrder.id}</h2>
                  </header>

                  <section className="space-y-6">
                    <div className="flex items-start gap-4">
                      <div className="p-3 bg-white/5 rounded-2xl text-slate-400 group-hover:text-white transition-colors">
                        <User size={20} />
                      </div>
                      <div>
                        <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Customer Name</p>
                        <p className="font-bold text-lg text-white mt-0.5">{selectedOrder.customerName}</p>
                      </div>
                    </div>
                    
                    <div className="flex items-start gap-4">
                      <div className="p-3 bg-white/5 rounded-2xl text-amber-500/80">
                        <Phone size={20} />
                      </div>
                      <div>
                        <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Contact Number</p>
                        <p className="font-bold text-white mt-0.5 flex items-center gap-2">
                          {selectedOrder.phone || (
                            <span className="text-slate-600 italic font-normal text-sm">Not provided</span>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-4">
                      <div className="p-3 bg-white/5 rounded-2xl text-amber-500/80">
                        <MapPin size={20} />
                      </div>
                      <div>
                        <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Delivery Address</p>
                        <p className="text-sm text-slate-200 leading-relaxed font-medium mt-0.5 max-w-[280px]">
                          {selectedOrder.address || (
                            <span className="text-slate-600 italic font-normal">Not provided</span>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-4">
                      <div className="p-3 bg-white/5 rounded-2xl text-amber-500/80">
                        <Mail size={20} />
                      </div>
                      <div>
                        <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Email Address</p>
                        <p className="font-bold text-white mt-0.5 max-w-[280px] break-all">
                          {selectedOrder.email || (
                            <span className="text-slate-600 italic font-normal">Not provided</span>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-4">
                      <div className="p-3 bg-white/5 rounded-2xl text-amber-500/80">
                        <Calendar size={20} />
                      </div>
                      <div>
                        <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Order Time</p>
                        <p className="font-bold text-white mt-0.5">
                          {new Date(selectedOrder.createdAt).toLocaleString()}
                        </p>
                      </div>
                    </div>
                  </section>

                  <section>
                    <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold mb-6">Items Checklist</p>
                    <div className="space-y-4 mb-8">
                      {selectedOrder.items.map((item, idx) => (
                        <div key={idx} className="flex items-center justify-between p-4 bg-white/5 rounded-2xl group border border-white/0 hover:border-white/10 transition-colors">
                          <div className="flex items-center gap-4">
                            <div className="w-8 h-8 rounded-lg bg-amber-500/20 text-amber-500 flex items-center justify-center font-bold text-xs">{item.quantity}x</div>
                            <span className="font-bold text-sm">{item.name}</span>
                          </div>
                          <span className="text-slate-400 text-sm font-medium">${(Number(item.price || 0) * Number(item.quantity || 1)).toFixed(2)}</span>
                        </div>
                      ))}
                    </div>

                    <div className="pt-6 border-t border-white/10 space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 text-slate-400">
                          <CreditCard size={16} />
                          <span className="text-sm font-medium">Payment Method</span>
                        </div>
                        <span className="font-bold text-white">{selectedOrder.paymentMethod}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-slate-400">Total Price</span>
                        <span className="text-2xl font-black text-amber-500">${(Number(selectedOrder.totalPrice) || 0).toFixed(2)}</span>
                      </div>
                    </div>
                  </section>

                  <div className="p-6 bg-amber-500 rounded-3xl text-slate-900 border-none">
                    <div className="flex justify-between items-center mb-6">
                       <span className="text-xs font-black uppercase tracking-widest opacity-60">Status Control</span>
                       <StatusChip dark status={selectedOrder.status} />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                       {['Pending', 'Pending Payment', 'Confirmed', 'Preparing', 'Out for Delivery', 'Delivered', 'Cancelled'].map(s => (
                         <button 
                           key={s}
                           onClick={() => handleStatusUpdate(selectedOrder.id, s as any)}
                           className={cn(
                             "px-3 py-2 rounded-xl text-[10px] font-black uppercase tracking-tighter transition-all",
                             selectedOrder.status === s ? "bg-slate-900 text-white" : "bg-white/30 hover:bg-white/50 text-slate-900"
                           )}
                         >
                           {s}
                         </button>
                       ))}
                    </div>
                  </div>
                </div>
              </motion.div>
            ) : (
              <div className="h-full bg-slate-100 rounded-[2rem] border-2 border-dashed border-slate-200 flex flex-col items-center justify-center text-slate-400 p-12 text-center">
                <Bell size={48} className="mb-6 opacity-20" />
                <h3 className="font-bold text-lg text-slate-500">Select an Order</h3>
                <p className="text-sm">Click any order in the list to view full details and update delivery status.</p>
              </div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

function StatusChip({ status, dark = false }: { status: string, dark?: boolean }) {
  const colors: Record<string, string> = {
    Pending: "bg-amber-100 text-amber-700",
    "Pending Payment": "bg-amber-100 text-amber-700",
    Confirmed: "bg-blue-100 text-blue-700",
    Preparing: "bg-indigo-100 text-indigo-700",
    "Out for Delivery": "bg-purple-100 text-purple-700",
    Delivered: "bg-emerald-100 text-emerald-700",
    Cancelled: "bg-red-100 text-red-700",
  };

  const darkColors: Record<string, string> = {
    Pending: "bg-amber-100/20 text-amber-100",
    "Pending Payment": "bg-amber-100/20 text-amber-100",
    Confirmed: "bg-blue-100/20 text-blue-100",
    Preparing: "bg-indigo-100/20 text-indigo-100",
    "Out for Delivery": "bg-purple-100/20 text-purple-100",
    Delivered: "bg-emerald-100/20 text-emerald-100",
    Cancelled: "bg-red-100/20 text-red-100",
  };

  return (
    <span className={cn(
      "px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest",
      dark ? (darkColors[status] || darkColors.Pending) : (colors[status] || colors.Pending)
    )}>
      {status}
    </span>
  );
}
