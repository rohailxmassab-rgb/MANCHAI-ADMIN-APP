/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Dish {
  id: string;
  name: string;
  description: string;
  price: number;
  category: string;
  imageUrl: string;
  createdAt: number;
}

export interface CategoryData {
  id: string; // Italian, Chinese, etc.
  dishName: string;
  description: string;
  price: number;
  imageUrl: string;
  updatedAt: number;
}

export interface FeaturedItem {
  id?: string;
  title?: string;
  name?: string;
  description: string;
  price: number;
  imageUrl: string;
}

export interface FeaturedContent {
  primaryItems: (FeaturedItem & { id: string })[];
  vegetarianItems: (FeaturedItem & { id: string })[];
}

export type OrderStatus = 'Pending' | 'Pending Payment' | 'Confirmed' | 'Preparing' | 'Out for Delivery' | 'Delivered' | 'Cancelled';

export interface OrderItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
}

export interface Order {
  id: string;
  userId: string;
  customerName: string;
  phone: string;
  address: string;
  email?: string;
  items: OrderItem[];
  totalPrice: number;
  paymentMethod: 'Cash' | 'Online';
  status: OrderStatus;
  createdAt: number;
}

export interface Review {
  id: string;
  itemId: string;
  author: string;
  authorId: string;
  rating: number;
  text: string;
  createdAt: number;
}
