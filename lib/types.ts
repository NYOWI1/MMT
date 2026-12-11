export type Dish = {archived?:boolean; id:number; name:string; description:string; price:number; photo:string|null; category:string; available:boolean};
export type OrderState = {
 requests:ServiceRequest[]; guest:string; name:string; table:number; menu:Dish[];
 groupOrders:{guest:string;number:number;status:string;items:{name:string;qty:number;price:number}[]}[];
 members:{id:string; name:string; items:{id:number;qty:number;note:string}[]}[];
 orders:{number:number;status:string;time:string;items:{name:string;qty:number;note:string;price:number}[]}[];
};
export const money=(satang:number)=>new Intl.NumberFormat('en-TH',{style:'currency',currency:'THB',minimumFractionDigits:0,maximumFractionDigits:2}).format(satang/100);

export type Ticket = {
 id:string; number:number; table:number; guest:string; time:string;
 status:'Received'|'Preparing'|'Ready to serve';
 items:{name:string; qty:number; note:string}[];
};
export type Kitchen = { role:'admin'|'kitchen'|'waiter'; tickets:Ticket[] };

export const serviceKinds = ['Call waiter','Need spoon','Need fork','Need tissue','Need water','Need plate','Request bill','Other request'] as const;
export type ServiceRequest = {
 id:string; kind:typeof serviceKinds[number]; status:'Pending'|'In progress'|'Completed'; time:string; message:string;
};
export type ServiceBoard = {role:Kitchen['role']; requests:(ServiceRequest & {table:number;guest:string})[]};

export type DiningTable = {
  session: string | null;
  number: number;
  token: string;
  opened: string | null;
  guests: {id: string; name: string; orders: {
    number: number; status: string; items: {name: string; qty: number; price: number}[]
  }[]}[];
};
export type TableBoard = {role: Kitchen['role']; tables: DiningTable[]};

export type Bill = {
  paymentMethod?: 'Cash'|'Scan'|null;
  orders: number[];
  number: number; guest: string | null; time: string; status: 'Unpaid' | 'Paid'; total: number;
  items: {guest: string; name: string; qty: number; price: number}[];
};

export type StaffOrders = {
  role:Kitchen['role'];
  tables:{number:number; orders:number; total:number; latest:string; stage:string; payment:string}[];
};

export type AdminMenu = {
  categories:{id:number;name:string;enabled:boolean}[];
  role:Kitchen['role'];
  items:(Omit<Dish,'archived'> & {categoryId:number; prepMinutes:number|null})[];
};

export type ReportRow = {
  metric: 'sales'|'items'|'categories'|'hours'|'tables'|'requests';
  label: string;
  count: number|null;
  amount: number|null;
};
export type StaffReport = {sales:number; orders:number; paidOrders:number; rows:ReportRow[]};

export type StaffOverview = {
  role: Kitchen['role'];
  date: string;
  activeOrders: number;
  pendingRequests?: number;
  tables?: DiningTable[];
  sales?: number;
};

export type HistoricalBill = Omit<Bill,'items'> & {
  table:number;
  closedAt:string|null;
  items?:Bill['items'];
};
export type BillHistory = {role:Kitchen['role'];bills:HistoricalBill[]};

export type PrintPaymentResult =
  | {numbers:number[];method:'Cash'|'Scan'}
  | {combinedRequired:true}
  | null;
