import { openDB, DBSchema, IDBPDatabase } from 'idb';
import { InventoryItem, Customer, Bill, MOCK_INVENTORY, MOCK_CUSTOMERS, MOCK_BILLS } from './mock-data';

interface RetailDB extends DBSchema {
  inventory: {
    key: string;
    value: InventoryItem;
  };
  customers: {
    key: string;
    value: Customer;
  };
  bills: {
    key: string;
    value: Bill;
  };
}

const DB_NAME = 'retail-daddy-db';
const DB_VERSION = 1;

let dbInstance: IDBPDatabase<RetailDB> | null = null;

async function getDB(): Promise<IDBPDatabase<RetailDB>> {
  if (dbInstance) return dbInstance;

  dbInstance = await openDB<RetailDB>(DB_NAME, DB_VERSION, {
    upgrade(db) {
      // Create object stores if they don't exist
      if (!db.objectStoreNames.contains('inventory')) {
        db.createObjectStore('inventory', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('customers')) {
        db.createObjectStore('customers', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('bills')) {
        db.createObjectStore('bills', { keyPath: 'id' });
      }
    },
  });

  // Check if we need to initialize with mock data
  const inventoryCount = await dbInstance.count('inventory');
  if (inventoryCount === 0) {
    await initializeWithMockData(dbInstance);
  }

  return dbInstance;
}

async function initializeWithMockData(db: IDBPDatabase<RetailDB>) {
  const tx = db.transaction(['inventory', 'customers', 'bills'], 'readwrite');
  
  // Add mock inventory
  for (const item of MOCK_INVENTORY) {
    await tx.objectStore('inventory').add(item);
  }
  
  // Add mock customers
  for (const customer of MOCK_CUSTOMERS) {
    await tx.objectStore('customers').add(customer);
  }
  
  // Add mock bills
  for (const bill of MOCK_BILLS) {
    await tx.objectStore('bills').add(bill);
  }
  
  await tx.done;
}

// Inventory operations
export async function getAllInventory(): Promise<InventoryItem[]> {
  const db = await getDB();
  return db.getAll('inventory');
}

export async function getInventoryItem(id: string): Promise<InventoryItem | undefined> {
  const db = await getDB();
  return db.get('inventory', id);
}

export async function addInventoryItem(item: InventoryItem): Promise<void> {
  const db = await getDB();
  await db.add('inventory', item);
}

export async function updateInventoryItem(item: InventoryItem): Promise<void> {
  const db = await getDB();
  await db.put('inventory', item);
}

export async function deleteInventoryItem(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('inventory', id);
}

// Customer operations
export async function getAllCustomers(): Promise<Customer[]> {
  const db = await getDB();
  return db.getAll('customers');
}

export async function getCustomer(id: string): Promise<Customer | undefined> {
  const db = await getDB();
  return db.get('customers', id);
}

export async function addCustomer(customer: Customer): Promise<void> {
  const db = await getDB();
  await db.add('customers', customer);
}

// Bill operations
export async function getAllBills(): Promise<Bill[]> {
  const db = await getDB();
  const bills = await db.getAll('bills');
  // Sort by date, newest first
  return bills.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function getBill(id: string): Promise<Bill | undefined> {
  const db = await getDB();
  return db.get('bills', id);
}

export async function addBill(bill: Bill): Promise<void> {
  const db = await getDB();
  await db.add('bills', bill);
}

export async function updateBill(bill: Bill): Promise<void> {
  const db = await getDB();
  await db.put('bills', bill);
}
