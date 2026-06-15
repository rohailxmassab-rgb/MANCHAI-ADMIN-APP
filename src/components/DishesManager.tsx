import React, { useState, useEffect } from 'react';
import { Plus, Edit2, Trash2, Search, X, Image as ImageIcon, RefreshCw } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Dish } from '../types';
import { collection, getDocs, addDoc, updateDoc, deleteDoc, doc, serverTimestamp, onSnapshot, query, orderBy, writeBatch } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { handleFirestoreError, OperationType } from '../lib/firestore-errors';

export default function DishesManager() {
  const [dishes, setDishes] = useState<Dish[]>([]);
  const [categories, setCategories] = useState<{id: string}[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingDish, setEditingDish] = useState<Dish | null>(null);
  const [search, setSearch] = useState('');
  
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    price: 0,
    category: '',
    imageUrl: ''
  });

  useEffect(() => {
    const unsubDishes = onSnapshot(collection(db, 'dishes'), (snapshot) => {
      const data = snapshot.docs.map(doc => {
        const d = doc.data();
        return { 
          id: doc.id, 
          ...d,
          price: Number(d.price || 0)
        } as Dish;
      });
      setDishes(data);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'dishes');
    });

    const unsubCats = onSnapshot(collection(db, 'categories'), (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id }));
      setCategories(data);
      if (data.length > 0 && !formData.category) {
        setFormData(prev => ({ ...prev, category: data[0].id }));
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'categories');
    });

    return () => {
      unsubDishes();
      unsubCats();
    };
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const batch = writeBatch(db);
      
      // Create global dish ref
      const globalDishRef = doc(collection(db, 'dishes'));
      const dishId = globalDishRef.id;
      
      const dishData = {
        ...formData,
        createdAt: Date.now()
      };
      
      batch.set(globalDishRef, dishData);
      
      // Create category-specific dish ref
      if (formData.category) {
        const categoryDishRef = doc(db, 'categories', formData.category, 'dishes', dishId);
        batch.set(categoryDishRef, dishData);
      }
      
      await batch.commit();
      closeModal();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'dishes-dual-write');
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDish) return;
    
    try {
      const batch = writeBatch(db);
      const dishId = editingDish.id;
      
      const updateData = {
        ...formData,
        updatedAt: Date.now()
      };
      
      // Update global
      batch.update(doc(db, 'dishes', dishId), updateData);
      
      // Handle category change or update
      if (editingDish.category !== formData.category) {
        // Delete from old category
        if (editingDish.category) {
          batch.delete(doc(db, 'categories', editingDish.category, 'dishes', dishId));
        }
        // Set in new category
        if (formData.category) {
          batch.set(doc(db, 'categories', formData.category, 'dishes', dishId), {
            ...updateData,
            createdAt: editingDish.createdAt || Date.now()
          });
        }
      } else if (formData.category) {
        // Just update in current category
        batch.update(doc(db, 'categories', formData.category, 'dishes', dishId), updateData);
      }
      
      await batch.commit();
      closeModal();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `dishes/${editingDish.id}`);
    }
  };

  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const showStatus = (msg: string, isError = false) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(null), 4000);
    if (isError) console.error(msg);
    else console.log(msg);
  };

  const handleSetPrimary = async (dish: Dish) => {
    try {
      const catRef = doc(db, 'categories', dish.category);
      await updateDoc(catRef, {
        dishName: dish.name,
        description: dish.description,
        price: dish.price,
        imageUrl: dish.imageUrl,
        updatedAt: Date.now()
      });
      showStatus(`Updated ${dish.category} featured dish!`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `categories/${dish.category}`);
      showStatus("Failed to update category primary dish.", true);
    }
  };

  const handleDelete = async (dish: Dish) => {
    try {
      const dishId = dish.id;
      const categoryId = dish.category;
      
      showStatus(`Deleting "${dish.name}"...`);
      
      // Delete from global collection
      await deleteDoc(doc(db, 'dishes', dishId));
      
      // Attempt to delete from category subcollection if category is known
      if (categoryId) {
        try {
          await deleteDoc(doc(db, 'categories', categoryId.trim(), 'dishes', dishId));
        } catch (subErr) {
          console.warn("Subcollection delete skipped (already gone or invalid path):", subErr);
        }
      }
      
      showStatus(`"${dish.name}" deleted successfully.`);
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      showStatus(`Error deleting dish: ${msg}`, true);
      handleFirestoreError(error, OperationType.DELETE, `dishes/${dish.id}`);
    }
  };

  const openModal = (dish?: Dish) => {
    if (dish) {
      setEditingDish(dish);
      setFormData({
        name: dish.name,
        description: dish.description,
        price: dish.price,
        category: dish.category,
        imageUrl: dish.imageUrl
      });
    } else {
      setEditingDish(null);
      setFormData({
        name: '',
        description: '',
        price: 0,
        category: categories.length > 0 ? categories[0].id : '',
        imageUrl: ''
      });
    }
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingDish(null);
  };

  const filteredDishes = dishes.filter(d => 
    d.name.toLowerCase().includes(search.toLowerCase()) || 
    (d.category && d.category.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="space-y-8">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex-1">
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">Explore Dishes</h1>
          <p className="text-slate-500 mt-1">Manage global dish library available for users.</p>
          <AnimatePresence>
            {statusMessage && (
              <motion.div 
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="mt-2 text-xs font-bold text-amber-600 bg-amber-50 px-3 py-1.5 rounded-full w-fit flex items-center gap-2"
              >
                <RefreshCw size={12} className="animate-spin-slow" />
                {statusMessage}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <button 
          onClick={() => openModal()}
          className="bg-amber-600 hover:bg-amber-700 text-white px-5 py-2.5 rounded-xl font-semibold flex items-center gap-2 transition-all shadow-lg shadow-amber-600/20 w-fit"
        >
          <Plus size={20} />
          Add New Dish
        </button>
      </header>

      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm flex items-center px-4 py-2 gap-3 max-w-md focus-within:ring-2 focus-within:ring-amber-500/20 transition-all">
        <Search size={18} className="text-slate-400" />
        <input 
          type="text" 
          placeholder="Search by name or category..." 
          className="flex-1 bg-transparent border-none outline-none py-2 text-sm"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        <AnimatePresence>
          {filteredDishes.map((dish) => (
            <motion.div
              key={dish.id}
              layout
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden group hover:shadow-xl transition-all h-full flex flex-col"
            >
              <div className="relative h-48 bg-slate-100">
                <img 
                  src={dish.imageUrl || 'https://picsum.photos/seed/placeholder/400/300'} 
                  alt={dish.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  referrerPolicy="no-referrer"
                />
                <div className="absolute top-4 left-4">
                  <span className="bg-white/90 backdrop-blur px-3 py-1 rounded-full text-xs font-bold text-amber-900 shadow-sm">
                    {dish.category}
                  </span>
                </div>
              </div>
              <div className="p-6 flex-1 flex flex-col">
                <div className="flex justify-between items-start mb-2">
                  <h3 className="font-bold text-lg text-slate-900">{dish.name}</h3>
                  <span className="text-amber-600 font-bold">${(Number(dish.price) || 0).toFixed(2)}</span>
                </div>
                <p className="text-slate-500 text-sm line-clamp-2 mb-6 flex-1">{dish.description}</p>
                <div className="flex items-center gap-2 pt-4 border-t border-slate-50">
                  <button 
                    onClick={() => openModal(dish)}
                    className="flex-1 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-600 text-xs font-bold transition-colors flex items-center justify-center gap-2"
                  >
                    <Edit2 size={14} /> Edit
                  </button>
                  <button 
                    onClick={() => handleSetPrimary(dish)}
                    className="flex-1 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-600 text-xs font-bold transition-colors flex items-center justify-center gap-2"
                    title="Set as featured dish for this category"
                  >
                    <RefreshCw size={14} /> Promote
                  </button>
                  <button 
                    onClick={() => handleDelete(dish)}
                    className="p-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-500 transition-colors"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-white rounded-[2.5rem] p-8 w-full max-w-xl shadow-2xl relative overflow-hidden"
            >
              <button 
                onClick={closeModal}
                className="absolute top-6 right-6 p-2 rounded-full hover:bg-slate-100 transition-colors"
              >
                <X size={20} className="text-slate-400" />
              </button>

              <h2 className="text-2xl font-bold mb-6">{editingDish ? 'Edit Dish' : 'Add New Dish'}</h2>

              <form onSubmit={editingDish ? handleUpdate : handleCreate} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-wider ml-1">Dish Name</label>
                    <input 
                      required
                      type="text" 
                      className="w-full bg-slate-50 rounded-2xl px-4 py-3 text-sm focus:ring-2 focus:ring-amber-500/20 outline-none border border-slate-100 transition-all font-medium"
                      placeholder="e.g. Creamy Mushroom Pasta"
                      value={formData.name}
                      onChange={e => setFormData({...formData, name: e.target.value})}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-wider ml-1">Price ($)</label>
                    <input 
                      required
                      type="number" 
                      step="0.01"
                      className="w-full bg-slate-50 rounded-2xl px-4 py-3 text-sm focus:ring-2 focus:ring-amber-500/20 outline-none border border-slate-100 transition-all font-medium"
                      placeholder="12.99"
                      value={formData.price}
                      onChange={e => setFormData({...formData, price: Number(e.target.value) || 0})}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wider ml-1">Description</label>
                  <textarea 
                    required
                    rows={3}
                    className="w-full bg-slate-50 rounded-2xl px-4 py-3 text-sm focus:ring-2 focus:ring-amber-500/20 outline-none border border-slate-100 transition-all font-medium resize-none"
                    placeholder="Describe the flavors and ingredients..."
                    value={formData.description}
                    onChange={e => setFormData({...formData, description: e.target.value})}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-wider ml-1">Category Tag</label>
                    <select 
                      required
                      className="w-full bg-slate-50 rounded-2xl px-4 py-3 text-sm focus:ring-2 focus:ring-amber-500/20 outline-none border border-slate-100 transition-all font-medium appearance-none"
                      value={formData.category}
                      onChange={e => setFormData({...formData, category: e.target.value})}
                    >
                      <option value="" disabled>Select Category</option>
                      {categories.map(cat => (
                        <option key={cat.id} value={cat.id}>{cat.id}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-wider ml-1">Image URL</label>
                    <div className="relative">
                      <input 
                        type="url" 
                        className="w-full bg-slate-50 rounded-2xl pl-10 pr-4 py-3 text-sm focus:ring-2 focus:ring-amber-500/20 outline-none border border-slate-100 transition-all font-medium"
                        placeholder="https://images.unsplash.com/..."
                        value={formData.imageUrl}
                        onChange={e => setFormData({...formData, imageUrl: e.target.value})}
                      />
                      <ImageIcon size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                    </div>
                  </div>
                </div>

                {formData.imageUrl && (
                  <div className="mt-4">
                    <p className="text-[10px] font-bold text-slate-400 uppercase mb-2 ml-1">Image Preview</p>
                    <img 
                      src={formData.imageUrl || null} 
                      alt="Preview" 
                      className="w-full h-32 object-cover rounded-2xl border border-slate-100"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                )}

                <div className="pt-6 flex gap-4">
                  <button 
                    type="button"
                    onClick={closeModal}
                    className="flex-1 py-4 rounded-2xl border border-slate-200 text-slate-600 font-bold text-sm hover:bg-slate-50 transition-colors"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit"
                    className="flex-[2] py-4 rounded-2xl bg-amber-600 text-white font-bold text-sm hover:bg-amber-700 transition-all shadow-lg shadow-amber-600/20"
                  >
                    {editingDish ? 'Update Dish' : 'Confirm & Save'}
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
