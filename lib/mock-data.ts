export type InventoryItem = {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  price: number;
};

export type Customer = {
  id: string;
  name: string;
  phone: string;
};

export type BillItem = {
  inventoryId: string;
  quantity: number;
  price: number;
};

export type Bill = {
  id: string;
  customerId: string | null;
  customerName: string;
  items: BillItem[];
  total: number;
  createdAt: string;
};

export const MOCK_INVENTORY: InventoryItem[] = [
  { id: '1', name: 'Lux Soap', quantity: 500, unit: 'pieces', price: 20 },
  { id: '2', name: 'Sugar', quantity: 100, unit: 'kg', price: 50 },
  { id: '3', name: 'Rice', quantity: 150, unit: 'kg', price: 60 },
  { id: '4', name: 'Tata Salt', quantity: 200, unit: 'kg', price: 25 },
  { id: '5', name: 'Amul Milk', quantity: 50, unit: 'liters', price: 55 },
  { id: '6', name: 'Britannia Biscuit', quantity: 300, unit: 'packets', price: 10 },
  { id: '7', name: 'Colgate Toothpaste', quantity: 80, unit: 'pieces', price: 85 },
  { id: '8', name: 'Maggi Noodles', quantity: 150, unit: 'packets', price: 12 },
  { id: '9', name: 'Clinic Plus Shampoo', quantity: 60, unit: 'bottles', price: 120 },
  { id: '10', name: 'Vim Bar', quantity: 100, unit: 'pieces', price: 15 },
];

export const MOCK_CUSTOMERS: Customer[] = [
  { id: 'c1', name: 'Rajesh Kumar', phone: '+91 98765 43210' },
  { id: 'c2', name: 'Walk-in Customer', phone: '' },
  { id: 'c3', name: 'Priya Sharma', phone: '+91 98234 56789' },
];

export const MOCK_BILLS: Bill[] = [
  {
    id: 'b1',
    customerId: 'c1',
    customerName: 'Rajesh Kumar',
    items: [
      { inventoryId: '1', quantity: 3, price: 20 },
      { inventoryId: '2', quantity: 2, price: 50 },
    ],
    total: 160,
    createdAt: new Date(Date.now() - 86400000).toISOString(), // 1 day ago
  },
  {
    id: 'b2',
    customerId: 'c2',
    customerName: 'Walk-in Customer',
    items: [
      { inventoryId: '6', quantity: 10, price: 10 },
      { inventoryId: '8', quantity: 5, price: 12 },
    ],
    total: 160,
    createdAt: new Date(Date.now() - 43200000).toISOString(), // 12 hours ago
  },
];
