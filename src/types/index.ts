export interface PosBranch {
  _id: string
  name: string
  nameAr: string
  code: string
}

export interface PosRegister {
  _id: string
  name: string
  nameAr: string
  code: string
}

export interface PosShift {
  _id: string
  shiftNumber: string
  status: 'open' | 'closed'
  openedAt: string
  openingBalance: number
  expectedCash: number
  register?: PosRegister
  branch?: PosBranch
}

export interface PosUser {
  _id: string
  name: string
  nameAr: string
  email: string
  role: { name: string; nameAr: string }
  isAdmin: boolean
  permissions: string[]
}

export interface PosSession {
  accessToken: string
  user: PosUser
  // null for an administrator without a branch
  branch: PosBranch | null
  activeShift: PosShift | null
}

// --- Slice 2: Catalog ---
export interface PosCategory { _id: string; name: string; nameAr: string; image?: string }
export interface PosBrand { _id: string; name: string; nameAr: string; image?: string }
export interface PosPaymentMethod { _id: string; name: string; nameAr: string; type: string; logo?: string; requiresReferenceNumber: boolean; isDefault: boolean }
export interface PosDiscount { _id: string; name: string; nameAr: string; code: string; type: 'percentage' | 'fixed'; value: number; minOrderAmount: number; maxDiscountAmount: number; appliesTo: 'sale' | 'products' }
export interface PosCurrency { code: string; symbol: string; symbolAr: string }

// --- Slice 2: Product ---
export interface PosTaxInfo { name: string; nameAr: string; rate: number; type: string; includedInPrice: boolean; shownInPrice: boolean }
export interface PosVariation { _id: string; sku: string; attributes: { name: string; value: string }[]; price: number; priceWithTax: number; priceShown: number; taxInPrice: boolean; image?: string; isActive: boolean; stock: number }
export interface PosProduct { _id: string; name: string; nameAr: string; code: string; mainImage?: string; price: number; priceWithTax: number; priceShown: number; taxInPrice: boolean; hasVariations: boolean; stock: number; category?: PosCategory; brand?: PosBrand; taxes: PosTaxInfo[]; variations: PosVariation[] }

// --- Slice 2: Bundle ---
export interface PosBundleItemVariation { _id: string; sku: string; attributes: { name: string; value: string }[]; price: number; image?: string; isActive: boolean; stock: number }
export interface PosBundleItemProduct { _id: string; name: string; nameAr: string; hasVariations: boolean; variations: PosBundleItemVariation[] }
export interface PosBundleItem { index: number; product: PosBundleItemProduct; variation: string | null; quantity: number }
export interface PosBundle { _id: string; name: string; nameAr: string; code: string; image?: string; price: number; priceWithTax: number; priceShown: number; taxInPrice: boolean; originalPrice: number; originalPriceShown: number; items: PosBundleItem[]; available: number }

// --- Slice 2: Cart ---
export interface CartProductLine { type: 'product'; productId: string; variationId?: string; quantity: number }
export interface CartBundleLine { type: 'bundle'; bundleId: string; quantity: number; choices: { itemIndex: number; variationId: string }[] }
export type CartLine = CartProductLine | CartBundleLine

// --- Slice 2: Quote ---
export interface QuoteLine { key: string; kind: 'product' | 'bundle'; productId?: string; bundleId?: string; variationId?: string; name: string; nameAr: string; attributes: string; image?: string; quantity: number; unitPriceNoAddedTax: number; lineBeforeDiscountNoAddedTax: number; lineNoAddedTax: number; taxInPrice: boolean; unitPriceWithTax: number; lineTotalBeforeDiscount: number; lineTotal: number; discount: number; /* Bundle lines: added by the website from the sent cart */ choices?: CartBundleLine['choices'] }
export interface QuoteTotals { subtotal: number; productDiscount: number; discount: number; tax: number; taxIncluded: number; taxAdded: number; grandTotal: number; itemsWithTax: number; discountWithTax: number; itemsNoAddedTax: number; discountNoAddedTax: number; taxShown: number }
export interface QuoteDiscount { id: string; name: string; nameAr: string; type: string; value: number; amount: number }
export interface QuoteTaxRow { id: string; name: string; nameAr: string; amount: number }
export interface PosQuote { lines: QuoteLine[]; discount?: QuoteDiscount; taxes: QuoteTaxRow[]; totals: QuoteTotals; stockNeeds: { product: string; variation?: string; quantity: number; label: string }[] }

// --- Slice 2: Receipt ---
export interface ReceiptLine { key: string; kind: 'product' | 'bundle'; name: string; nameAr: string; attributes: string; quantity: number; unitPrice: number; unitFinalPrice: number; discount: number; tax: number; lineTotal: number; unitPriceWithTax: number; lineTotalBeforeDiscount: number; items?: { name: string; nameAr: string; attributes: string; quantity: number }[] }
export interface PosReceipt { orderId: string; orderNumber: string; invoiceNumber: number; invoiceDate: string; createdAt: string; branch: { name: string; nameAr: string; address?: string; phone?: string }; register: { name: string; nameAr: string }; cashier: { name: string; nameAr: string }; lines: ReceiptLine[]; discount?: { name: string; nameAr: string; type: string; value: number; amount: number }; taxes: { name: string; nameAr: string; amount: number }[]; totals: { subtotal: number; productDiscount: number; discount: number; tax: number; taxIncluded: number; taxAdded: number; grandTotal: number; itemsWithTax: number; discountWithTax: number }; payments: { name: string; nameAr: string; type: string; amount: number; reference?: string }[]; cashReceived?: number; change?: number; customer?: { name: string; phone: string }; currency: PosCurrency }

// --- Slice 3: Orders (read-only) ---
export interface NamedRef { _id: string; name: string; nameAr: string }
export interface OrderRow { _id: string; orderNumber: string; channel: 'online' | 'pos'; status: string; paymentStatus: string; createdAt: string; grandTotal: number; refundedAmount: number; itemsCount: number; branch: NamedRef | null; cashier: NamedRef | null; invoiceNumber: number | null; invoiceDate: string | null; customer: { name: string; phone: string } | null; payments: { name: string; nameAr: string; type: string; amount: number }[]; paymentMethod: { name: string; nameAr: string; type: string } | null; currency: PosCurrency | null }
export interface OrderItem { name: string; nameAr: string; image: string | null; attributes: { name: string; value: string; nameAr?: string; valueAr?: string }[]; quantity: number; unitPrice: number; unitFinalPrice: number; lineTotal: number; bundle: { name: string; nameAr: string } | null }
export interface OrderDetails extends OrderRow { items: OrderItem[]; totals: { subtotal: number; productDiscount: number; couponDiscount: number; tax: number; taxAdded: number; shipping: number; paymentFee: number; grandTotal: number }; discount: { name: string; nameAr: string; amount: number } | null; cashReceived: number | null; change: number | null; register: NamedRef | null; shiftNumber: string | null; notes: string; canReprint: boolean }
export interface OrderReturn { returnNumber: string; status: string; createdAt: string; amount: number | null; itemsCount: number }
export interface Pagination { total: number; page: number; limit: number; pages: number }

// --- Slice 4: Returns ---
export interface ReturnSale { orderId: string; orderNumber: string; invoiceNumber: number | null; invoiceDate: string | null; createdAt: string; grandTotal: number; refundedAmount: number; customer: { name: string; phone: string } | null; payments: { methodId: string; name: string; nameAr: string; type: string; amount: number }[]; currency: PosCurrency | null }
export interface ReturnLine { itemId: string; name: string; nameAr: string; image: string | null; attributes: { name: string; value: string; nameAr?: string; valueAr?: string }[]; quantity: number; returned: number; returnable: number; lineTotal: number; nextUnitRefund: number; bundle: { key: string; name: string; nameAr: string; quantity: number; perBundle: number } | null }
export interface ReturnLookup { sale: ReturnSale; lines: ReturnLine[]; windowDays: number; blocked: { message: string; messageAr: string } | null }
export type ReturnReason = 'damaged' | 'wrong_item' | 'not_as_described' | 'size_fit' | 'changed_mind' | 'other'
export interface PosReturnReceipt { returnId: string; returnNumber: string; createdAt: string; branch: { name: string; nameAr: string; address: string; phone: string } | null; cashier: { name: string; nameAr: string } | null; register: { name: string; nameAr: string } | null; sale: { orderId: string | null; orderNumber: string; invoiceNumber: number | null; invoiceDate: string | null; createdAt: string | null }; items: { name: string; nameAr: string; attributes: ReturnLine['attributes']; quantity: number; amount: number }[]; total: number; refunds: { name: string; nameAr: string; type: string; amount: number; reference: string | null }[]; reason: ReturnReason; notes: string; currency: PosCurrency | null }
export interface ReturnResult { return: { _id: string; returnNumber: string; channel: string; status: string; source: string; restocked: boolean; order: string; orderNumber: string; createdAt: string }; receipt: PosReturnReceipt }
export interface ReturnRow { _id: string; returnNumber: string; orderId: string; orderNumber: string; createdAt: string; reason: ReturnReason; amount: number; itemsCount: number; cashier: NamedRef | null; refunds: { name: string; nameAr: string; type: string; amount: number }[] }

// --- Slice 5: Customers ---
export interface PosCustomer { _id: string; name: string; avatar: string | null; phone: string; secondaryPhone: string; email: string; customerType: 'individual' | 'corporate'; companyName: string; taxNumber: string; notes: string; group: string; isActive: boolean; hasAccount: boolean; source: 'admin' | 'pos' | 'online'; totalOrders: number; totalSpent: number; lastOrderAt: string | null; lastOrderNumber: string | null; createdAt: string }
export interface CustomerOrder { _id: string; orderNumber: string; channel: 'online' | 'pos'; status: string; paymentStatus: string; createdAt: string; grandTotal: number; refundedAmount: number; invoiceNumber: number | null; branch: NamedRef | null; canOpen: boolean }
// The customer picked for a sale; name and phone are kept only to show them in the cart
export interface CartCustomer { _id: string; name: string; phone: string }

// --- Slice 6: Expenses ---
export interface ExpenseCategory { _id: string; name: string; nameAr: string }
export interface PosExpense { _id: string; title: string; titleAr: string; category: ExpenseCategory | null; amount: number; expenseDate: string; notes: string; receipt: string | null; recordedBy: NamedRef | null; shift: { shiftNumber: string; status: 'open' | 'closed' } | null; createdAt: string; canEdit: boolean }

// --- Slice 7: Transfers ---
export interface TransferPlace { _id: string; name: string; nameAr: string; code: string; type: 'warehouse' | 'branch' }
export interface TransferItem { productId: string; variationId: string | null; name: string; nameAr: string; code: string; attributes: { name: string; value: string; nameAr?: string; valueAr?: string }[]; quantity: number }
// direction is null only for an administrator without a branch or a shift
export interface PosTransfer { _id: string; transferNumber: string; direction: 'in' | 'out' | null; from: TransferPlace | null; to: TransferPlace | null; lines: number; units: number; items: TransferItem[]; status: string; source: string; notes: string; createdBy: NamedRef | null; transferDate: string; createdAt: string }

// --- Slice 8: Reports ---
export interface ReportShift { _id: string; shiftNumber: string; status: 'open' | 'closed'; cashier: NamedRef | null; register: NamedRef | null; openedAt: string; closedAt: string | null; totalSales: number; ordersCount: number; expectedCash: number; /* null while the shift is open */ actualCash: number | null; difference: number | null }
export interface ReportProduct { productId: string; variationId: string | null; name: string; nameAr: string; image: string | null; attributes: { name: string; value: string; nameAr?: string; valueAr?: string }[]; quantity: number; total: number }
export interface ReportSummary { range: { from: string; to: string }; sales: { count: number; total: number; average: number; tax: number; discounts: number }; returns: { count: number; total: number }; netSales: number; expenses: { count: number; total: number }; cash: { in: number; out: number }; byPaymentMethod: { methodId: string; name: string; nameAr: string; type: string; count: number; amount: number }[]; byCashier: { cashierId: string | null; name: string; nameAr: string; count: number; total: number }[]; byHour: { hour: number; count: number; total: number }[]; topProducts: ReportProduct[]; shifts: ReportShift[] }

// --- Slice 8: Profile ---
export interface PosProfile { _id: string; name: string; nameAr: string; email: string; role: { name: string; nameAr: string } | null; isAdmin: boolean; branch: PosBranch | null; register: PosRegister | null; shift: { _id: string; shiftNumber: string; openedAt: string } | null; lastLogin: string | null; createdAt: string }
