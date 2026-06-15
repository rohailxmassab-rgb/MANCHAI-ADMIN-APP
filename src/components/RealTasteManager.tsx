import React, { useState, useEffect } from 'react';
import { Plus, Edit2, Trash2, Star, ListFilter, RefreshCw, X, Save } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { FeaturedContent, FeaturedItem } from '../types';
import { doc, collection, addDoc, updateDoc, deleteDoc, setDoc, onSnapshot, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { handleFirestoreError, OperationType } from '../lib/firestore-errors';

export default function RealTasteManager() {
  const [data, setData] = useState<FeaturedContent>({ primaryItems: [], vegetarianItems: [] });
  const [activeTab, setActiveTab] = useState<'primary' | 'vegetarian'>('primary');
  const [addingType, setAddingType] = useState<'primary' | 'vegetarian' | null>(null);
  const [editingItem, setEditingItem] = useState<(FeaturedItem & { id: string; type: 'primary' | 'vegetarian' | 'legacy' }) | null>(null);
  const [itemForm, setItemForm] = useState({ name: '', description: '', price: 0, imageUrl: '' });

  useEffect(() => {
    // Primary - Multiple Items
    const unsubPrimaryItems = onSnapshot(collection(db, 'featured_content', 'primary', 'items'), (snap) => {
      const primaryData = snap.docs.map((d) => {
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
      
      // Also fetch legacy single item to merge
      getDoc(doc(db, 'featured_content', 'primary')).then(dSnap => {
        if (dSnap.exists() && Object.keys(dSnap.data()).length > 0) {
          const dData = dSnap.data();
          const legacyItem = {
            id: 'legacy-primary',
            title: dData.name || dData.title || '',
            name: dData.name || dData.title || '',
            description: dData.description || dData.descriptiom || '',
            price: Number(dData.price || 0),
            imageUrl: dData.imageurl || dData.imageUrl || '',
          };
          // Only add legacy item if we don't have multiple items, or prepend it
          setData((prev) => ({ ...prev, primaryItems: [...primaryData.filter(p => p.name !== legacyItem.name), legacyItem] }));
        } else {
          setData((prev) => ({ ...prev, primaryItems: primaryData }));
        }
      });
    }, (err) => {
      handleFirestoreError(err, OperationType.LIST, 'featured_content/primary/items');
    });

    // Vegetarian - Multiple Items
    const unsubVegItems = onSnapshot(collection(db, 'featured_content', 'vegetarian', 'items'), (snap) => {
      const vegData = snap.docs.map((d) => {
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

      // Also fetch legacy single item from vegetarian doc
      getDoc(doc(db, 'featured_content', 'vegetarian')).then(dSnap => {
        if (dSnap.exists() && Object.keys(dSnap.data()).length > 0) {
          const dData = dSnap.data();
          const legacyItem = {
            id: 'legacy-vegetarian',
            title: dData.name || dData.title || '',
            name: dData.name || dData.title || '',
            description: dData.description || dData.descriptiom || '',
            price: Number(dData.price || 0),
            imageUrl: dData.imageurl || dData.imageUrl || '',
          };
          setData((prev) => ({ ...prev, vegetarianItems: [...vegData.filter(v => v.name !== legacyItem.name), legacyItem] }));
        } else {
          // Check vegetarians doc just in case
          getDoc(doc(db, 'featured_content', 'vegetarians')).then(vSnap => {
             if (vSnap.exists() && Object.keys(vSnap.data()).length > 0) {
               const vData = vSnap.data();
               const legacyItem2 = {
                 id: 'legacy-vegetarians',
                 title: vData.name || vData.title || '',
                 name: vData.name || vData.title || '',
                 description: vData.description || vData.descriptiom || '',
                 price: Number(vData.price || 0),
                 imageUrl: vData.imageurl || vData.imageUrl || '',
               };
               setData((prev) => ({ ...prev, vegetarianItems: [...vegData.filter(v => v.name !== legacyItem2.name), legacyItem2] }));
             } else {
               setData((prev) => ({ ...prev, vegetarianItems: vegData }));
             }
          });
        }
      });

    }, (err) => {
      handleFirestoreError(err, OperationType.LIST, 'featured_content/vegetarian/items');
    });

    return () => {
      unsubPrimaryItems();
      unsubVegItems();
    };
  }, []);

  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const showStatus = (msg: string, isError = false) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(null), 4000);
    if (isError) console.error(msg);
    else console.log(msg);
  };

  const startAdding = (type: 'primary' | 'vegetarian') => {
    setAddingType(type);
    setItemForm({ name: '', description: '', price: 0, imageUrl: '' });
  };

  const startEditing = (item: FeaturedItem & { id: string }, type: 'primary' | 'vegetarian') => {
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
        descriptiom: itemForm.description, // using typo to match user db as requested
        description: itemForm.description, // also save correct spelling for safety
        price: Number(itemForm.price) || 0,
        imageurl: itemForm.imageUrl,
      };

      if (editingItem) {
        // Edit Mode
        if (editingItem.type === 'legacy') {
           // It's a legacy item, update the main document
           const colType = editingItem.id === 'legacy-primary' ? 'primary' : (editingItem.id === 'legacy-vegetarians' ? 'vegetarians' : 'vegetarian');
           await setDoc(doc(db, 'featured_content', colType), payload);
        } else {
           // Update subcollection item
           await updateDoc(doc(db, 'featured_content', editingItem.type, 'items', editingItem.id), payload);
        }
        showStatus(`"${itemForm.name}" updated successfully!`);
        setEditingItem(null);
      } else if (addingType) {
        // Add Mode
        await addDoc(collection(db, 'featured_content', addingType, 'items'), payload);
        
        showStatus(`"${itemForm.name}" added successfully!`);
        setAddingType(null);
      }
      
      setItemForm({ name: '', description: '', price: 0, imageUrl: '' });
      
    } catch (error) {
      showStatus(`Failed to save item.`, true);
      handleFirestoreError(error, OperationType.WRITE, `featured_content`);
    }
  };

  const handleDeleteItem = async (id: string, type: 'primary' | 'vegetarian') => {
    try {
      showStatus(`Deleting item...`);
      if (id.startsWith('legacy')) {
          const colType = id === 'legacy-primary' ? 'primary' : (id === 'legacy-vegetarians' ? 'vegetarians' : 'vegetarian');
          await deleteDoc(doc(db, 'featured_content', colType));
      } else {
          await deleteDoc(doc(db, 'featured_content', type, 'items', id));
      }
      showStatus("Item deleted successfully.");
      
      // trigger a refresh by removing it from local state immediately for fast feedback
      setData(prev => {
         if (type === 'primary' || id === 'legacy-primary') {
             return { ...prev, primaryItems: prev.primaryItems.filter(p => p.id !== id) };
         } else {
             return { ...prev, vegetarianItems: prev.vegetarianItems.filter(p => p.id !== id) };
         }
      })
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      showStatus(`Failed to delete item: ${msg}`, true);
    }
  };

  const renderGrid = (items: (FeaturedItem & { id: string })[], type: 'primary' | 'vegetarian', icon: React.ReactNode, title: string) => (
    <motion.div
      key={type}
      initial={{ opacity: 0, x: type === 'primary' ? -20 : 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: type === 'primary' ? 20 : -20 }}
      className="space-y-8"
    >
      <div className="flex items-center justify-between">
        <h2 className={`text-xl font-bold flex items-center gap-2 text-slate-900`}>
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
              <span className={`font-bold ${type === 'primary' ? 'text-amber-600' : 'text-emerald-600'}`}>
                ${(Number(item.price) || 0).toFixed(2)}
              </span>
            </div>
          </div>
        ))}

        <button
          onClick={() => startAdding(type)}
          className={`bg-slate-50 border-2 border-dashed border-slate-200 rounded-3xl p-6 flex flex-col items-center justify-center gap-3 text-slate-400 hover:bg-opacity-50 transition-all group h-[260px] ${
            type === 'primary' ? 'hover:text-amber-600 hover:border-amber-200 hover:bg-amber-50' : 'hover:text-emerald-600 hover:border-emerald-200 hover:bg-emerald-50'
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
              <h1 className="text-3xl font-bold tracking-tight text-slate-900">Explore Real Taste</h1>
              <p className="text-slate-500 mt-1">Control multiple premium items for each featured section.</p>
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
                  : 'text-amber-600 bg-amber-50'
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
          onClick={() => setActiveTab('primary')}
          className={`flex-1 py-3 px-6 rounded-xl font-bold text-sm transition-all ${
            activeTab === 'primary' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          Primary Hero
        </button>
        <button
          onClick={() => setActiveTab('vegetarian')}
          className={`flex-1 py-3 px-6 rounded-xl font-bold text-sm transition-all ${
            activeTab === 'vegetarian' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          Vegetarian List
        </button>
      </div>

      <AnimatePresence mode="wait">
        {activeTab === 'primary'
          ? renderGrid(data.primaryItems, 'primary', <Star className="text-amber-500 fill-amber-500" size={20} />, "Primary Hero")
          : renderGrid(data.vegetarianItems, 'vegetarian', <ListFilter className="text-emerald-500" size={20} />, "Vegetarian List")}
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
                 {editingItem ? <Edit2 className="text-blue-500" size={24} /> : <Plus className="text-amber-500" size={24} />}
                 {editingItem ? 'Edit Item' : `Add ${addingType === 'primary' ? 'Primary Hero' : 'Vegetarian'} Item`}
              </h2>

              <form onSubmit={handleSaveItemSubmit} className="space-y-6">
                <div className="grid grid-cols-1 gap-6">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-wider ml-1">Dish Name</label>
                    <input
                      required
                      type="text"
                      className="w-full bg-slate-50 rounded-2xl px-4 py-3 text-sm focus:ring-2 focus:ring-blue-500/20 outline-none border border-slate-100 transition-all font-medium"
                      placeholder="e.g. Avocado Toast"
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
                      placeholder="Describe the flavors and ingredients..."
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
