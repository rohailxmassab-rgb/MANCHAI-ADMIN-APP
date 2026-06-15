import React, { useState, useEffect } from 'react';
import { Plus, Edit2, Trash2, Tag, CalendarClock, RefreshCw, X, Save } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { FeaturedItem } from '../types';
import { doc, collection, addDoc, updateDoc, deleteDoc, onSnapshot, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { handleFirestoreError, OperationType } from '../lib/firestore-errors';

export default function OffersManager() {
  const [data, setData] = useState<{ exclusiveItems: (FeaturedItem & { id: string })[], upcomingItems: (FeaturedItem & { id: string })[] }>({ exclusiveItems: [], upcomingItems: [] });
  const [activeTab, setActiveTab] = useState<'exclusive' | 'upcoming'>('exclusive');
  const [addingType, setAddingType] = useState<'exclusive' | 'upcoming' | null>(null);
  const [editingItem, setEditingItem] = useState<(FeaturedItem & { id: string; type: 'exclusive' | 'upcoming' | 'legacy' }) | null>(null);
  const [itemForm, setItemForm] = useState({ name: '', description: '', price: 0, imageUrl: '' });

  useEffect(() => {
    // Seed initial data if empty
    import('firebase/firestore').then(async ({ getDocs }) => {
      try {
        const exclusiveSnap = await getDocs(collection(db, 'offers', 'exclusive_offers', 'items'));
        if (exclusiveSnap.empty) {
          await addDoc(collection(db, 'offers', 'exclusive_offers', 'items'), {
            name: "Weekend Special Combo",
            description: "A perfect meal for two! 2 classic burgers, fries, and drinks.",
            price: 24.99,
            imageUrl: "https://images.unsplash.com/photo-1594212848116-6f3320cce208?w=800&q=80"
          });
        }
        
        const upcomingSnap = await getDocs(collection(db, 'offers', 'upcoming_offers', 'items'));
        if (upcomingSnap.empty) {
          await addDoc(collection(db, 'offers', 'upcoming_offers', 'items'), {
            name: "Summer Mango Dessert",
            description: "Refreshing sweet dessert launching next week.",
            price: 6.99,
            imageUrl: "https://images.unsplash.com/photo-1563805042-7684c8a9e9ce?w=800&q=80"
          });
        }
      } catch (e) {
        console.error("Failed to seed offers:", e);
      }
    });

    // Exclusive Items
    const unsubExclusiveItems = onSnapshot(collection(db, 'offers', 'exclusive_offers', 'items'), (snap) => {
      const exclusiveData = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          title: data.name || data.title || '',
          name: data.name || data.title || '',
          description: data.description || data.descriptiom || '',
          price: Number(data.price || 0),
          imageUrl: data.imageurl || data.imageUrl || '',
        } as FeaturedItem & { id: string };
      });

      getDoc(doc(db, 'offers', 'exclusive_offers')).then(dSnap => {
        if (dSnap.exists() && Object.keys(dSnap.data()).length > 0) {
          const dData = dSnap.data();
          const legacyItem = {
            id: 'legacy-exclusive',
            title: dData.name || dData.title || '',
            name: dData.name || dData.title || '',
            description: dData.description || dData.descriptiom || '',
            price: Number(dData.price || 0),
            imageUrl: dData.imageurl || dData.imageUrl || '',
          };
          setData((prev) => ({ ...prev, exclusiveItems: [...exclusiveData.filter(p => p.name !== legacyItem.name), legacyItem] }));
        } else {
          setData((prev) => ({ ...prev, exclusiveItems: exclusiveData }));
        }
      });
    }, (err) => {
      handleFirestoreError(err, OperationType.LIST, 'offers/exclusive_offers/items');
    });

    // Upcoming Items
    const unsubUpcomingItems = onSnapshot(collection(db, 'offers', 'upcoming_offers', 'items'), (snap) => {
      const upcomingData = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          title: data.name || data.title || '',
          name: data.name || data.title || '',
          description: data.description || data.descriptiom || '',
          price: Number(data.price || 0),
          imageUrl: data.imageurl || data.imageUrl || '',
        } as FeaturedItem & { id: string };
      });

      getDoc(doc(db, 'offers', 'upcoming_offers')).then(dSnap => {
        if (dSnap.exists() && Object.keys(dSnap.data()).length > 0) {
          const dData = dSnap.data();
          const legacyItem = {
            id: 'legacy-upcoming',
            title: dData.name || dData.title || '',
            name: dData.name || dData.title || '',
            description: dData.description || dData.descriptiom || '',
            price: Number(dData.price || 0),
            imageUrl: dData.imageurl || dData.imageUrl || '',
          };
          setData((prev) => ({ ...prev, upcomingItems: [...upcomingData.filter(p => p.name !== legacyItem.name), legacyItem] }));
        } else {
          setData((prev) => ({ ...prev, upcomingItems: upcomingData }));
        }
      });
    }, (err) => {
      handleFirestoreError(err, OperationType.LIST, 'offers/upcoming_offers/items');
    });

    return () => {
      unsubExclusiveItems();
      unsubUpcomingItems();
    };
  }, []);

  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const showStatus = (msg: string, isError = false) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(null), 4000);
    if (isError) console.error(msg);
    else console.log(msg);
  };

  const startAdding = (type: 'exclusive' | 'upcoming') => {
    setAddingType(type);
    setItemForm({ name: '', description: '', price: 0, imageUrl: '' });
  };

  const startEditing = (item: FeaturedItem & { id: string }, type: 'exclusive' | 'upcoming') => {
    setEditingItem({ ...item, type: item.id.startsWith('legacy') ? 'legacy' : type });
    setItemForm({
      name: item.name || item.title,
      description: item.description,
      price: item.price,
      imageUrl: item.imageUrl
    });
  };

  const handleSaveItemSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemForm.name || !itemForm.description) return;

    try {
      showStatus(`Saving "${itemForm.name}"...`);
      const payload = {
        name: itemForm.name,
        description: itemForm.description, 
        price: Number(itemForm.price) || 0,
        imageUrl: itemForm.imageUrl,
        imageurl: itemForm.imageUrl, // save lowercase for legacy compat too
      };

      if (editingItem) {
        if (editingItem.type === 'legacy') {
           const colType = editingItem.id === 'legacy-exclusive' ? 'exclusive_offers' : 'upcoming_offers';
           await setDoc(doc(db, 'offers', colType), payload);
        } else {
           const colType = editingItem.type === 'exclusive' ? 'exclusive_offers' : 'upcoming_offers';
           await updateDoc(doc(db, 'offers', colType, 'items', editingItem.id), payload);
        }
        showStatus(`"${itemForm.name}" updated successfully!`);
        setEditingItem(null);
      } else if (addingType) {
        const colType = addingType === 'exclusive' ? 'exclusive_offers' : 'upcoming_offers';
        await addDoc(collection(db, 'offers', colType, 'items'), payload);
        showStatus(`"${itemForm.name}" added successfully!`);
        setAddingType(null);
      }
      
      setItemForm({ name: '', description: '', price: 0, imageUrl: '' });
      
    } catch (error) {
      showStatus(`Failed to save item.`, true);
      handleFirestoreError(error, OperationType.WRITE, `offers`);
    }
  };

  const handleDeleteItem = async (id: string, type: 'exclusive' | 'upcoming') => {
    try {
      showStatus(`Deleting item...`);
      if (id.startsWith('legacy')) {
          const colType = id === 'legacy-exclusive' ? 'exclusive_offers' : 'upcoming_offers';
          await deleteDoc(doc(db, 'offers', colType));
      } else {
          const colType = type === 'exclusive' ? 'exclusive_offers' : 'upcoming_offers';
          await deleteDoc(doc(db, 'offers', colType, 'items', id));
      }
      showStatus("Item deleted successfully.");
      
      setData(prev => {
         if (type === 'exclusive' || id === 'legacy-exclusive') {
             return { ...prev, exclusiveItems: prev.exclusiveItems.filter(p => p.id !== id) };
         } else {
             return { ...prev, upcomingItems: prev.upcomingItems.filter(p => p.id !== id) };
         }
      })
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      showStatus(`Failed to delete item: ${msg}`, true);
    }
  };

  const renderGrid = (items: (FeaturedItem & { id: string })[], type: 'exclusive' | 'upcoming', icon: React.ReactNode, title: string) => (
    <motion.div
      key={type}
      initial={{ opacity: 0, x: type === 'exclusive' ? -20 : 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: type === 'exclusive' ? 20 : -20 }}
      className="space-y-8"
    >
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold flex items-center gap-2 text-slate-900">
          {icon}
          {title}
        </h2>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {items.map((item) => (
          <div key={item.id} className="bg-white border border-slate-100 rounded-3xl p-6 flex flex-col gap-4 shadow-sm hover:shadow-md transition-shadow relative group">
            <div className="absolute top-4 right-4 flex gap-2">
               <button
                onClick={() => startEditing(item, type)}
                className="p-2 bg-slate-50 text-slate-500 rounded-xl hover:bg-slate-100 shadow-sm transition-all"
               >
                 <Edit2 size={16} />
               </button>
               <button
                onClick={() => handleDeleteItem(item.id, type)}
                className="p-2 bg-red-50 text-red-500 rounded-xl hover:bg-red-100 shadow-sm transition-all"
               >
                 <Trash2 size={16} />
               </button>
            </div>
            
            <img
              src={item.imageUrl || 'https://picsum.photos/seed/placeholder/400/300'}
              className="w-full h-40 object-cover rounded-2xl mb-2"
              referrerPolicy="no-referrer"
              alt={item.name}
            />
            <div>
              <div className="flex items-center gap-2">
                 <h3 className="font-bold text-slate-900">{item.name}</h3>
                 {item.id.startsWith('legacy') && <span className="px-1.5 py-0.5 rounded text-[9px] bg-slate-100 text-slate-500 font-bold uppercase tracking-wider">Legacy</span>}
              </div>
              <p className="text-xs text-slate-500 line-clamp-2 mt-1">{item.description}</p>
            </div>
            <div className="flex items-center justify-between mt-auto pt-4 border-t border-slate-50">
              <span className={`font-bold ${type === 'exclusive' ? 'text-blue-600' : 'text-purple-600'}`}>
                ${(Number(item.price) || 0).toFixed(2)}
              </span>
            </div>
          </div>
        ))}

        <button
          onClick={() => startAdding(type)}
          className={`bg-slate-50 border-2 border-dashed border-slate-200 rounded-3xl p-6 flex flex-col items-center justify-center gap-3 text-slate-400 hover:bg-opacity-50 transition-all group h-[260px] ${
            type === 'exclusive' ? 'hover:text-blue-600 hover:border-blue-200 hover:bg-blue-50' : 'hover:text-purple-600 hover:border-purple-200 hover:bg-purple-50'
          }`}
        >
          <Plus size={32} className="group-hover:scale-110 transition-transform" />
          <span className="font-bold text-sm">Add {title} Item</span>
        </button>
      </div>
    </motion.div>
  );

  return (
    <div className="space-y-10">
      <header>
        <div className="flex items-center justify-between">
           <div>
              <h1 className="text-3xl font-bold tracking-tight text-slate-900">Manage Offers</h1>
              <p className="text-slate-500 mt-1">Control exclusive and upcoming promotional items.</p>
           </div>
        </div>
        <AnimatePresence>
          {statusMessage && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className={`mt-2 text-xs font-bold px-3 py-1.5 rounded-full w-fit flex items-center gap-2 ${
                statusMessage.toLowerCase().includes('failed') || statusMessage.toLowerCase().includes('error')
                  ? 'text-red-600 bg-red-50'
                  : 'text-blue-600 bg-blue-50'
              }`}
            >
              <RefreshCw size={12} className="animate-spin-slow" />
              {statusMessage}
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <div className="bg-slate-200 p-1.5 rounded-2xl flex max-w-sm">
        <button
          onClick={() => setActiveTab('exclusive')}
          className={`flex-1 py-3 px-6 rounded-xl font-bold text-sm transition-all ${
            activeTab === 'exclusive' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          Exclusive Offers
        </button>
        <button
          onClick={() => setActiveTab('upcoming')}
          className={`flex-1 py-3 px-6 rounded-xl font-bold text-sm transition-all ${
            activeTab === 'upcoming' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          Upcoming Offers
        </button>
      </div>

      <AnimatePresence mode="wait">
        {activeTab === 'exclusive'
          ? renderGrid(data.exclusiveItems, 'exclusive', <Tag className="text-blue-500" size={20} />, "Exclusive Offers")
          : renderGrid(data.upcomingItems, 'upcoming', <CalendarClock className="text-purple-500" size={20} />, "Upcoming Offers")}
      </AnimatePresence>

      <AnimatePresence>
        {(addingType || editingItem) && (
          <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
              onClick={() => { setAddingType(null); setEditingItem(null); }}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-lg bg-white rounded-[2rem] p-8 shadow-2xl border border-slate-100 overflow-hidden"
            >
              <button
                onClick={() => { setAddingType(null); setEditingItem(null); }}
                className="absolute top-6 right-6 p-2 bg-slate-50 text-slate-400 hover:text-slate-900 rounded-full transition-colors"
              >
                <X size={20} />
              </button>

              <h2 className="text-2xl font-bold mb-6 flex items-center gap-2">
                 {editingItem ? <Edit2 className="text-blue-500" size={24} /> : <Plus className="text-blue-500" size={24} />}
                 {editingItem ? 'Edit Offer' : `Add ${addingType === 'exclusive' ? 'Exclusive Offer' : 'Upcoming Offer'}`}
              </h2>

              <form onSubmit={handleSaveItemSubmit} className="space-y-6">
                <div className="grid grid-cols-1 gap-6">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-wider ml-1">Offer Name</label>
                    <input
                      required
                      type="text"
                      className="w-full bg-slate-50 rounded-2xl px-4 py-3 text-sm focus:ring-2 focus:ring-blue-500/20 outline-none border border-slate-100 transition-all font-medium"
                      placeholder="e.g. Weekend Special Combo"
                      value={itemForm.name}
                      onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-wider ml-1">Price ($)</label>
                    <input
                      required
                      type="number"
                      step="0.01"
                      className="w-full bg-slate-50 rounded-2xl px-4 py-3 text-sm focus:ring-2 focus:ring-blue-500/20 outline-none border border-slate-100 transition-all font-medium"
                      placeholder="12.99"
                      value={itemForm.price || ''}
                      onChange={(e) => setItemForm({ ...itemForm, price: e.target.value ? parseFloat(e.target.value) : 0 })}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-wider ml-1">Description</label>
                    <textarea
                      required
                      rows={3}
                      className="w-full bg-slate-50 rounded-2xl px-4 py-3 text-sm focus:ring-2 focus:ring-blue-500/20 outline-none border border-slate-100 transition-all font-medium resize-none"
                      placeholder="Describe the offer details..."
                      value={itemForm.description}
                      onChange={(e) => setItemForm({ ...itemForm, description: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-wider ml-1">Image URL</label>
                    <input
                      type="url"
                      className="w-full bg-slate-50 rounded-2xl px-4 py-3 text-sm focus:ring-2 focus:ring-blue-500/20 outline-none border border-slate-100 transition-all font-medium"
                      placeholder="https://images.unsplash.com/..."
                      value={itemForm.imageUrl}
                      onChange={(e) => setItemForm({ ...itemForm, imageUrl: e.target.value })}
                    />
                  </div>
                </div>

                <div className="pt-6 flex gap-4">
                  <button
                    type="submit"
                    className="w-full py-4 rounded-2xl text-white font-bold text-sm transition-all shadow-lg bg-slate-900 hover:bg-slate-800 shadow-slate-900/20 flex items-center justify-center gap-2"
                  >
                    <Save size={18} />
                    {editingItem ? 'Save Changes' : 'Confirm & Add'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
