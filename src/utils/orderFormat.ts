import type { PosCurrency } from '../types'

const TIME_ZONE = 'Africa/Cairo'

// Cairo time, 12-hour, digits 0-9 in both languages
export function formatDateTime(iso: string, isAr: boolean): string {
  return new Date(iso).toLocaleString(isAr ? 'ar-EG-u-nu-latn' : 'en-US', {
    timeZone: TIME_ZONE,
    dateStyle: 'short',
    timeStyle: 'short',
    hour12: true,
  })
}

export function formatMoney(amount: number, currency: PosCurrency | null, isAr: boolean): string {
  const symbol = (isAr ? currency?.symbolAr : currency?.symbol) ?? currency?.symbol ?? ''
  return `${amount.toFixed(2)} ${symbol}`.trim()
}

// How far Cairo is ahead of UTC at a given moment (it changes with summer time)
function cairoOffset(time: number): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: TIME_ZONE,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  }).formatToParts(time)
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value)
  const wall = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'))
  return wall - Math.floor(time / 1000) * 1000
}

// The ISO instant of a Cairo wall-clock time on a "YYYY-MM-DD" day
export function cairoInstant(day: string, time: '00:00:00.000' | '23:59:59.999'): string {
  const wall = Date.parse(`${day}T${time}Z`)
  return new Date(wall - cairoOffset(wall - cairoOffset(wall))).toISOString()
}

// An hour of the day (0-23), already in business time, as a 12-hour label
export function formatHour(hour: number, isAr: boolean): string {
  return new Date(Date.UTC(2000, 0, 1, hour)).toLocaleTimeString(isAr ? 'ar-EG-u-nu-latn' : 'en-US', {
    timeZone: 'UTC',
    hour: 'numeric',
    hour12: true,
  })
}
