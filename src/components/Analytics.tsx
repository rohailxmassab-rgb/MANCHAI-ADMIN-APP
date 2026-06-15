import React, { useState, useEffect } from 'react';
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  AreaChart,
  Area
} from 'recharts';
import { motion } from 'motion/react';
import { TrendingUp, ShoppingCart, DollarSign, Award, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { Order } from '../types';
import { collection, getDocs, query, orderBy } from 'firebase/firestore';
import { db } from '../lib/firebase';

export default function Analytics() {
  const [data, setData] = useState<any[]>([]);
  const [metrics, setMetrics] = useState({
    totalRev: 0,
    totalOrders: 0,
    avgOrder: 0,
    peakTime: '12:00 PM'
  });

  useEffect(() => {
    const fetchAnalytics = async () => {
      try {
        const snapshot = await getDocs(collection(db, 'orders'));
        const orders = snapshot.docs.map(doc => {
          const d = doc.data();
          const createdAt = typeof d.createdAt === 'number' ? d.createdAt : (d.createdAt?.seconds ? d.createdAt.seconds * 1000 : Date.now());
          return { 
            id: doc.id, 
            ...d, 
            totalPrice: Number(d.totalPrice || d.amount || 0),
            createdAt 
          } as Order;
        });
        
        // Sort descending by date
        const sortedOrders = [...orders].sort((a, b) => b.createdAt - a.createdAt);
        
        // Group by day for simple 7-day chart
        const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        const activityMap: Record<string, { revenue: number, orders: number }> = {};
        
        sortedOrders.forEach(o => {
          const date = new Date(o.createdAt);
          const dayName = days[date.getDay()];
          if (!activityMap[dayName]) activityMap[dayName] = { revenue: 0, orders: 0 };
          
          if (o.status === 'Delivered') {
            activityMap[dayName].revenue += o.totalPrice;
          }
          activityMap[dayName].orders += 1;
        });

        const chartData = days.map(day => ({
          name: day,
          revenue: activityMap[day]?.revenue || 0,
          orders: activityMap[day]?.orders || 0
        }));

        setData(chartData);

        const delivered = orders.filter(o => o.status === 'Delivered');
        const totalRev = delivered.reduce((acc, o) => acc + o.totalPrice, 0);
        setMetrics({
          totalRev,
          totalOrders: orders.length,
          avgOrder: orders.length > 0 ? totalRev / orders.length : 0,
          peakTime: '1:30 PM'
        });
      } catch (error) {
        console.error("Error fetching analytics:", error);
      }
    };

    fetchAnalytics();
  }, []);

  return (
    <div className="space-y-10">
       <header>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">Business Analytics</h1>
        <p className="text-slate-500 mt-1">Deep insights into revenue, order trends, and performance.</p>
      </header>

      {/* Hero Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <MetricItem 
          label="Cumulative Revenue" 
          value={`$${(Number(metrics.totalRev) || 0).toFixed(2)}`} 
          trend="+15.3%" 
          up icon={DollarSign} 
        />
         <MetricItem 
          label="Lifetime Orders" 
          value={metrics.totalOrders.toString()} 
          trend="+2.1%" 
          up icon={ShoppingCart} 
        />
         <MetricItem 
          label="Avg. Order size" 
          value={`$${(Number(metrics.avgOrder) || 0).toFixed(2)}`} 
          trend="-0.8%" 
          icon={Award} 
        />
         <MetricItem 
          label="Busiest Hour" 
          value={metrics.peakTime} 
          trend="Today" 
          up icon={TrendingUp} 
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Main Chart */}
        <div className="lg:col-span-2 bg-white rounded-[2.5rem] border border-slate-200 p-8 shadow-sm">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h2 className="text-xl font-bold">Revenue Trend</h2>
              <p className="text-slate-400 text-sm">Visualizing performance across the last 7 days.</p>
            </div>
            <div className="flex gap-2">
              <span className="flex items-center gap-1.5 text-[10px] font-bold text-slate-400 uppercase">
                 <div className="w-2 h-2 rounded-full bg-amber-500" />
                 Revenue ($)
              </span>
            </div>
          </div>
          
          <div className="h-[400px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorRev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.1}/>
                    <stop offset="95%" stopColor="#f59e0b" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis 
                  dataKey="name" 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fill: '#94a3b8', fontSize: 12 }} 
                  dy={10}
                />
                <YAxis 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fill: '#94a3b8', fontSize: 12 }}
                />
                <Tooltip 
                  contentStyle={{ 
                    borderRadius: '20px', 
                    border: 'none', 
                    boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)',
                    backgroundColor: '#0f172a',
                    color: '#fff',
                    padding: '16px'
                  }}
                  itemStyle={{ color: '#fbbf24', fontWeight: 'bold' }}
                />
                <Area 
                  type="monotone" 
                  dataKey="revenue" 
                  stroke="#f59e0b" 
                  strokeWidth={4}
                  fillOpacity={1} 
                  fill="url(#colorRev)" 
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Small Stats */}
        <div className="space-y-8">
           <div className="bg-slate-900 rounded-[2.5rem] p-8 text-white">
              <h3 className="text-lg font-bold mb-6">Top Categories</h3>
              <div className="space-y-6">
                <CategoryBar label="Italian" percentage={75} color="bg-amber-500" />
                <CategoryBar label="Chinese" percentage={45} color="bg-blue-500" />
                <CategoryBar label="Asian" percentage={30} color="bg-emerald-500" />
                <CategoryBar label="Japanese" percentage={20} color="bg-purple-500" />
              </div>
           </div>

           <div className="bg-white rounded-[2.5rem] border border-slate-200 p-8 shadow-sm">
             <h3 className="text-lg font-bold mb-4">Dish Performance</h3>
             <div className="divide-y divide-slate-100">
                <TopDish name="Truffle Pasta" sales={124} />
                <TopDish name="Margherita" sales={98} />
                <TopDish name="Paneer Tikka" sales={82} />
                <TopDish name="Kung Pao" sales={45} />
             </div>
           </div>
        </div>
      </div>
    </div>
  );
}

function MetricItem({ label, value, trend, up, icon: Icon }: any) {
  return (
    <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <div className="p-2.5 bg-slate-50 rounded-xl text-slate-400">
          <Icon size={20} />
        </div>
        <div className={`flex items-center gap-1 text-xs font-bold ${up ? 'text-emerald-500' : 'text-rose-500'}`}>
          {trend}
          {up ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
        </div>
      </div>
      <div>
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{label}</p>
        <p className="text-2xl font-bold text-slate-900 mt-1">{value}</p>
      </div>
    </div>
  );
}

function CategoryBar({ label, percentage, color }: any) {
  return (
    <div className="space-y-2">
      <div className="flex justify-between text-xs font-bold text-slate-400">
        <span className="uppercase tracking-widest">{label}</span>
        <span className="text-white">{percentage}%</span>
      </div>
      <div className="h-2 bg-white/10 rounded-full overflow-hidden">
        <motion.div 
          initial={{ width: 0 }}
          animate={{ width: `${percentage}%` }}
          className={`h-full ${color}`} 
        />
      </div>
    </div>
  );
}

function TopDish({ name, sales }: { name: string, sales: number }) {
  return (
    <div className="py-4 flex items-center justify-between">
      <span className="text-sm font-semibold text-slate-600">{name}</span>
      <span className="text-sm font-bold text-slate-900">{sales} orders</span>
    </div>
  );
}
