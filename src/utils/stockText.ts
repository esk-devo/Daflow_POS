// Stock wording shared by the bundle card and the details dialogs
export function stockText(stock: number, isEn: boolean): string {
  if (stock <= 0) return isEn ? 'Sold out' : 'نفدت الكمية'
  if (stock <= 5) return isEn ? `${stock} left` : `متبقي ${stock}`
  return isEn ? `Stock: ${stock}` : `المتاح: ${stock}`
}

export const stockClass = (stock: number) => (stock <= 0 ? 'text-coral-600' : 'text-muted')
